// Puts loose files on the desktop, in Downloads or in a folder the user picks into folders there, and back again. Only files of a well
// known kind; shortcuts, folders, hidden and unfinished files stay where they are.
const fs = require('fs/promises');
const path = require('path');

const KINDS = {
  Pictures: 'jpg jpeg png gif webp avif bmp heic',
  Documents: 'pdf doc docx txt rtf odt ppt pptx xls xlsx csv',
  Videos: 'mp4 mkv mov avi webm',
  Music: 'mp3 wav m4a flac ogg aac',
  Zip: 'zip rar 7z',
};
const FOLDER = Object.fromEntries(Object.entries(KINDS).flatMap(([folder, kinds]) => kinds.split(' ').map((k) => [`.${k}`, folder])));

// In Downloads and picked folders also programs' installers; in Downloads nothing that a browser may still be writing.
const INSTALLER = /\.msi$|(?:setup|install).*\.exe$/i;
async function plan(dir, { downloads = false, installers = downloads, now = Date.now() } = {}) {
  const list = await fs.readdir(dir, { withFileTypes: true });
  const names = new Set(list.map((f) => f.name)), order = [...Object.keys(KINDS), 'Installers'];
  const files = list.filter((f) => f.isFile() && !/^(?:~\$|\.)/.test(f.name))
    .map((f) => ({ name: f.name, folder: FOLDER[path.extname(f.name).toLowerCase()] || (installers && INSTALLER.test(f.name) ? 'Installers' : null) }))
    .filter((f) => f.folder && !names.has(`${f.name}.part`) && !names.has(`${f.name}.crdownload`));
  const settled = downloads ? await Promise.all(files.map((f) => fs.stat(path.join(dir, f.name)).then((s) => s.size > 0 && now - Math.max(s.mtimeMs, s.birthtimeMs) > FRESH, () => false))) : null;
  return files.filter((_, i) => !settled || settled[i]).sort((a, b) => order.indexOf(a.folder) - order.indexOf(b.folder) || a.name.localeCompare(b.name));
}
const FRESH = 60 * 1000;
const there = (file) => fs.lstat(file).then(() => true, () => false);
// A name nobody has yet: "a.pdf", "a (2).pdf", ...
async function freeName(folder, name) {
  const { name: stem, ext } = path.parse(name);
  for (let n = 1; ; n++) { const next = n === 1 ? name : `${stem} (${n})${ext}`; if (!await there(path.join(folder, next))) return next; }
}
// Moves exactly the files in `files`. `onMove(done)` is told after every step, so that nothing is forgotten if the PC stops halfway.
async function tidy(dir, files, onMove = () => {}) {
  const done = { dir, moves: [], made: [] }, failed = [];
  for (const { name, folder } of files) {
    try {
      const to = path.join(dir, folder);
      if (!await there(to)) { await fs.mkdir(to); done.made.push(folder); onMove(done); }
      const as = await freeName(to, name);
      await fs.rename(path.join(dir, name), path.join(to, as));
      done.moves.push({ name, folder, as });
      onMove(done);
    } catch { failed.push(name); } // open in another program, or gone meanwhile
  }
  return { done, failed };
}
// Back to where they were; a file whose old place is taken stays in its folder.
async function untidy({ dir, moves, made }) {
  const left = [];
  let back = 0, gone = 0;
  for (const m of moves) {
    const from = path.join(dir, m.folder, m.as), to = path.join(dir, m.name);
    if (!await there(from)) { gone++; continue; }
    if (await there(to)) { left.push(m); continue; }
    try { await fs.rename(from, to); back++; } catch { left.push(m); }
  }
  for (const folder of made) await fs.rmdir(path.join(dir, folder)).catch(() => {}); // only when it is empty
  return { back, gone, left };
}
// A folder the user picked: Windows' and the programs' own are never touched. `own` are such folders; `whole` are
// refused only themselves, not what is in them. Gives why not, or null.
const low = (dir) => path.resolve(dir).toLowerCase();
function refuse(dir, { own = [], whole = [] }) {
  const d = low(dir), inside = (o) => { const r = path.relative(low(o), d); return r === '' || (!r.startsWith('..') && !path.isAbsolute(r)); };
  if (own.filter(Boolean).some(inside)) return 'This folder belongs to Windows or an app. Moving its files would break things, so I will not tidy it.';
  if (whole.filter(Boolean).some((w) => low(w) === d)) return 'This is a whole drive or a user folder. Please choose a folder inside it.';
  return null;
}
// Files of a project belong next to each other: worth a warning.
const PROJECT = /^(?:\.git|\.svn|package\.json|requirements\.txt|pyproject\.toml|cargo\.toml|makefile|cmakelists\.txt|.+\.(?:sln|csproj|uproject|xcodeproj|exe\.config))$/i;
const isProject = async (dir) => (await fs.readdir(dir)).some((n) => PROJECT.test(n));

// The places, for the popup. `pathOf(where)` is the folder; the ways back, oldest first, are kept in the store.
const PLACES = { desktop: 'tidy', downloads: 'tidyDownloads', folder: 'tidyOther' };
const KEEP = 30; // so many times can be taken back
function createTidier(store, pathOf) {
  let busy = false;
  const alone = async (work) => { if (busy) return null; busy = true; try { return await work(); } finally { busy = false; } };
  const files = (where) => plan(pathOf(where), { downloads: where === 'downloads', installers: where !== 'desktop' });
  // Before, only the last time was kept, by itself.
  const all = (where) => [store.get(PLACES[where]) || []].flat().filter((t) => t.moves.length);
  // Picked folders share one list; each has its own ways back.
  const here = (where) => { if (where !== 'folder') return () => true; const dir = pathOf(where); return (t) => Boolean(dir) && low(t.dir) === low(dir); };
  const past = (where) => all(where).filter(here(where));
  const keep = (where, times) => { const mine = here(where); store.set(PLACES[where], [...all(where).filter((t) => !mine(t)).slice(-KEEP * 4), ...times.slice(-KEEP)]); };
  return {
    known: (where) => Object.hasOwn(PLACES, where),
    async look(where) {
      const dir = pathOf(where), times = past(where);
      if (!dir) return { where, dir: null, files: [], back: 0, times: 0 };
      if (where === 'folder' && !await there(dir)) return { where, dir, missing: true, files: [], back: 0, times: 0 };
      return { where, dir, project: where === 'folder' && await isProject(dir), files: await files(where), back: times.at(-1)?.moves.length || 0, times: times.length };
    },
    // Only what the user saw and left ticked, and only if it is still there.
    run: (where, names) => alone(async () => {
      const wanted = new Set(names), chosen = (await files(where)).filter((f) => wanted.has(f.name)), before = past(where);
      const { done, failed } = await tidy(pathOf(where), chosen, (d) => { if (d.moves.length) keep(where, [...before, d]); });
      if (!done.moves.length) await untidy(done); // no empty folders for nothing
      return { moved: done.moves.length, failed };
    }),
    // One time back; pressed again, the time before that.
    undo: (where) => alone(async () => {
      const times = past(where), last = times.pop();
      if (!last) return { back: 0, gone: 0, left: 0, more: 0 };
      const { back, gone, left } = await untidy(last), more = times.length;
      if (left.length) times.unshift({ ...last, moves: left }); // tried again at the very end, not in the way of the others
      if (times.length) times[0] = { ...times[0], made: [...new Set([...times[0].made, ...last.made])] }; // her folders that still hold something go with the last file
      keep(where, times);
      return { back, gone, left: left.length, more };
    }),
  };
}
module.exports = { plan, tidy, untidy, refuse, createTidier };
