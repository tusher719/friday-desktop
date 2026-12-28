// Where the open windows are, and which app is in front. Titles are read only for
// browsers and media players (see activity.js), for editors when there is a project book, and for Windows' own apps when the user
// asks to close or minimise one by name; window contents are never read.
const { execFile } = require('child_process');
const path = require('path');
const { screen } = require('electron');
const koffi = require('koffi');
const { needsTitle, hidesPrivacy, classify, isBrowser, couldBeSong } = require('./activity');
const { matching } = require('./control');

const user32 = koffi.load('user32.dll');
const kernel32 = koffi.load('kernel32.dll');
const dwmapi = koffi.load('dwmapi.dll');
koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' });
const GetTopWindow = user32.func('intptr_t __stdcall GetTopWindow(intptr_t hwnd)');
const GetWindow = user32.func('intptr_t __stdcall GetWindow(intptr_t hwnd, uint32 cmd)');
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hwnd)');
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t hwnd)');
const GetWindowLongW = user32.func('int32 __stdcall GetWindowLongW(intptr_t hwnd, int index)');
const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(intptr_t hwnd)');
const GetWindowThreadProcessId = user32.func('uint32 __stdcall GetWindowThreadProcessId(intptr_t hwnd, _Out_ uint32 *pid)');
const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(intptr_t hwnd, _Out_ void *text, int max)');
const PostMessageW = user32.func('bool __stdcall PostMessageW(intptr_t hwnd, uint32 message, intptr_t w, intptr_t l)');
const ShowWindowAsync = user32.func('bool __stdcall ShowWindowAsync(intptr_t hwnd, int how)');
const OpenProcess = kernel32.func('intptr_t __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)');
const CloseHandle = kernel32.func('bool __stdcall CloseHandle(intptr_t handle)');
const QueryFullProcessImageNameW = kernel32.func('bool __stdcall QueryFullProcessImageNameW(intptr_t handle, uint32 flags, _Out_ void *name, _Inout_ uint32 *size)');
const frameBounds = dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attr, _Out_ RECT *value, uint32 size)');
const cloakState = dwmapi.func('int32 __stdcall DwmGetWindowAttribute(intptr_t hwnd, uint32 attr, _Out_ uint32 *value, uint32 size)');

const NEXT = 2;
const STYLE = -16;
const EX_STYLE = -20;
const FRAME = 0x00c40000; // caption or resizable border: a normal app window, not an overlay
const SKIP_EX = 0x08000000 | 0x80 | 0x20; // no-activate, tool window, click-through
const EXTENDED_FRAME = 9;
const CLOAKED = 14;

function isOpen(hwnd) {
  if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
  const cloaked = [0];
  return cloakState(hwnd, CLOAKED, cloaked, 4) !== 0 || cloaked[0] === 0; // cloaked: other desktop or suspended
}

function bounds(hwnd) {
  const r = {};
  if (frameBounds(hwnd, EXTENDED_FRAME, r, 16) !== 0) return null;
  const d = screen.screenToDipRect(null, { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top });
  return { id: hwnd, left: d.x, top: d.y, right: d.x + d.width, bottom: d.y + d.height };
}

// The window's place now, or null when it is closed, minimised or hidden.
const rect = (hwnd) => (isOpen(hwnd) ? bounds(hwnd) : null);

// App windows from front to back.
function list() {
  const out = [];
  let hwnd = GetTopWindow(0);
  for (let i = 0; hwnd && i < 2000; i++, hwnd = GetWindow(hwnd, NEXT)) {
    if (!isOpen(hwnd)) continue;
    if (!(GetWindowLongW(hwnd, STYLE) & FRAME) || GetWindowLongW(hwnd, EX_STYLE) & SKIP_EX) continue;
    if (!GetWindowTextLengthW(hwnd)) continue;
    const pid = [0];
    GetWindowThreadProcessId(hwnd, pid);
    if (pid[0] === process.pid) continue;
    const b = bounds(hwnd);
    if (b && b.right - b.left >= 160 && b.bottom - b.top >= 60) out.push(b);
  }
  return out;
}

const text = Buffer.alloc(2048);
let paths = new Map(); // pid -> program path, forgotten every minute because pids are reused
let pathsAt = 0;
function programOf(pid) {
  if (Date.now() - pathsAt > 60000) { paths = new Map(); pathsAt = Date.now(); }
  if (!paths.has(pid)) {
    let path = '';
    const handle = OpenProcess(0x1000, false, pid); // may only ask for its name
    if (handle) {
      const size = [text.length / 2];
      if (QueryFullProcessImageNameW(handle, 0, text, size)) path = text.toString('utf16le', 0, size[0] * 2);
      CloseHandle(handle);
    }
    paths.set(pid, path);
  }
  return paths.get(pid);
}
const pidOf = (hwnd) => { const pid = [0]; GetWindowThreadProcessId(hwnd, pid); return pid[0]; };

// Chrome's titles do not say when a window is incognito, so its toolbar is asked, once
// per window. Until a window is known to be a normal one she does not react to it.
let checked = new Map(); // "window:process" -> { state, tries, at }
function isNormalWindow(hwnd) {
  const key = `${hwnd}:${pidOf(hwnd)}`;
  const known = checked.get(key) || { state: 'unknown', tries: 0, at: 0 };
  if (known.state === 'unknown' && known.tries < 4 && Date.now() - known.at > 3000) {
    if (checked.size > 200) checked = new Map();
    checked.set(key, known);
    known.state = 'asking';
    known.tries += 1;
    execFile('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'private.ps1'), '-Window', String(hwnd)], { windowsHide: true, timeout: 15000 }, (err, out) => {
      const answer = String(out).trim();
      known.state = !err && (answer === 'normal' || answer === 'private') ? answer : 'unknown';
      known.at = Date.now();
    });
  }
  return known.state === 'normal';
}

let seenTitle = '';
// front: the video in front may be a song. behind: a browser behind may be playing one.
let clue = { front: false, behind: false };
let song = ''; // the title of the music seen last, for songmood.js
function kindOf(hwnd, path) {
  if (!needsTitle(path)) return classify(path);
  const title = text.toString('utf16le', 0, GetWindowTextW(hwnd, text, text.length / 2) * 2);
  text.fill(0);
  const seen = classify(path, title);
  const kind = seen && hidesPrivacy(path) && !isNormalWindow(hwnd) ? null : seen;
  seenTitle = title;
  if (kind === 'music') song = title;
  return kind;
}

// What the user is doing: 'read', 'game', 'music', 'video', null, or undefined
// while the assistant's own window is in front.
function activity() {
  const front = GetForegroundWindow();
  const pid = front ? pidOf(front) : 0;
  if (pid === process.pid) return undefined;
  const kind = pid ? kindOf(front, programOf(pid)) : null;
  clue = { front: false, behind: false };
  if (kind === 'video' && isBrowser(programOf(pid)) && couldBeSong(seenTitle)) { clue.front = true; song = seenTitle; }
  if (kind) return kind;
  // Music usually plays behind other windows. Only Spotify tells when it is playing; for a
  // browser that shows a song or a video, main.js listens whether there is music.
  let behind = '';
  let hwnd = GetTopWindow(0);
  for (let i = 0; hwnd && i < 2000; i++, hwnd = GetWindow(hwnd, NEXT)) {
    if (!IsWindowVisible(hwnd) || !GetWindowTextLengthW(hwnd)) continue;
    const path = programOf(pidOf(hwnd));
    if (/\\spotify\.exe$/i.test(path) && kindOf(hwnd, path)) return 'music';
    if (behind || !isBrowser(path)) continue;
    const seen = kindOf(hwnd, path);
    if (seen === 'music' || (seen === 'video' && couldBeSong(seenTitle))) behind = seenTitle;
  }
  if (behind) { clue.behind = true; song = behind; }
  return null;
}

// The name of the program in front, undefined while it is Friday herself.
function frontApp() {
  const front = GetForegroundWindow(), pid = front ? pidOf(front) : 0;
  return pid === process.pid ? undefined : pid ? programOf(pid).split('\\').pop().replace(/\.exe$/i, '').toLowerCase() : '';
}
// The title of a video player in front, for the episode that is playing. '' for anything else.
function playerTitle() {
  const front = GetForegroundWindow(), pid = front ? pidOf(front) : 0;
  if (!pid || pid === process.pid || isBrowser(programOf(pid)) || classify(programOf(pid)) !== 'video') return '';
  const title = text.toString('utf16le', 0, GetWindowTextW(front, text, text.length / 2) * 2);
  text.fill(0);
  return title;
}
// The title of the code or design program in front, to know which project is open. '' for
// anything else, undefined while Friday's own window is in front.
function editorTitle() {
  const front = GetForegroundWindow(), pid = front ? pidOf(front) : 0;
  if (pid === process.pid) return undefined;
  if (!pid || !['code', 'design'].includes(classify(programOf(pid)))) return '';
  const title = text.toString('utf16le', 0, GetWindowTextW(front, text, text.length / 2) * 2);
  text.fill(0);
  return title;
}

// The screen covered by a fullscreen game or video in front, or null.
function fullscreen() {
  const front = GetForegroundWindow();
  const pid = front ? pidOf(front) : 0;
  if (!pid || pid === process.pid || !isOpen(front)) return null;
  const style = GetWindowLongW(front, STYLE);
  if ((style & 0x00c00000) === 0x00c00000 || GetWindowLongW(front, EX_STYLE) & SKIP_EX) return null; // has a title bar, or is an overlay
  if (/\\(explorer|desktopmate|searchhost|searchapp|startmenuexperiencehost|shellexperiencehost|lockapp|screenclippinghost|snippingtool)\.exe$/i.test(programOf(pid))) return null;
  const b = bounds(front);
  if (!b) return null;
  const display = screen.getDisplayMatching({ x: b.left, y: b.top, width: b.right - b.left, height: b.bottom - b.top });
  const d = display.bounds;
  return b.left <= d.x + 1 && b.top <= d.y + 1 && b.right >= d.x + d.width - 1 && b.bottom >= d.y + d.height - 1 ? display.id : null;
}

// Every app window, minimised ones too: { id, exe, title }. The title is only read for
// Windows' own apps, which all share one program.
function appWindows() {
  const out = [];
  let hwnd = GetTopWindow(0);
  for (let i = 0; hwnd && i < 2000; i++, hwnd = GetWindow(hwnd, NEXT)) {
    if (!IsWindowVisible(hwnd) || !(GetWindowLongW(hwnd, STYLE) & FRAME) || GetWindowLongW(hwnd, EX_STYLE) & SKIP_EX || !GetWindowTextLengthW(hwnd)) continue;
    if (!IsIconic(hwnd) && !isOpen(hwnd)) continue;
    const pid = pidOf(hwnd);
    if (pid === process.pid) continue;
    const exe = programOf(pid).split('\\').pop().replace(/\.exe$/i, '').toLowerCase();
    let title = '';
    if (exe === 'applicationframehost') { title = text.toString('utf16le', 0, GetWindowTextW(hwnd, text, text.length / 2) * 2); text.fill(0); }
    out.push({ id: hwnd, exe, title });
  }
  return out;
}
const find = (name) => matching(appWindows(), name);
// Asks the windows to close, like their own X: a program can still offer to save.
function close(name) { const found = find(name); found.forEach((w) => PostMessageW(w.id, 0x10, 0, 0)); return found.length; }
// Without a name: all of them.
function minimise(name) {
  const found = (name ? find(name) : appWindows()).filter((w) => !IsIconic(w.id));
  found.forEach((w) => ShowWindowAsync(w.id, 6));
  return found.length;
}

module.exports = { clue: () => clue, song: () => song, list, rect, find, activity, editorTitle, playerTitle, frontApp, fullscreen, count: (name) => find(name).length, close, minimise };
