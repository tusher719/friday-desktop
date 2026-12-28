// Starts everything for a project with one word: its editor with the folder, other apps, the browser.
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const EDITORS = [['code', 'VS Code', /^code\.exe$/i], ['cursor', 'Cursor', /^cursor\.exe$/i], ['antigravity', 'Antigravity', /^antigravity(?: ide)?\.exe$/i], ['devenv', 'Visual Studio', /^devenv\.exe$/i], ['phpstorm', 'PhpStorm', /^phpstorm64\.exe$/i], ['webstorm', 'WebStorm', /^webstorm64\.exe$/i], ['pycharm', 'PyCharm', /^pycharm64\.exe$/i], ['sublime', 'Sublime Text', /^sublime_text\.exe$/i]];

// menus: the Start menu folders. target(link): where a shortcut leads. Returns [{ id, name, exe }].
function findEditors(menus, target, there = fs.existsSync) {
  const found = new Map();
  for (const menu of menus) {
    let names = []; try { names = fs.readdirSync(menu, { recursive: true }).map(String).filter((n) => /\.lnk$/i.test(n)); } catch { continue; }
    for (const n of names) {
      const exe = target(path.join(menu, n)), e = exe && EDITORS.find(([, , r]) => r.test(path.win32.basename(exe)));
      // "Antigravity IDE" is the editor; the other program of that name is not.
      if (e && there(exe) && (!found.has(e[0]) || / ide\.exe$/i.test(exe))) found.set(e[0], { id: e[0], name: e[1], exe });
    }
  }
  return EDITORS.map(([id]) => found.get(id)).filter(Boolean);
}
// "localhost:3000" -> "http://localhost:3000/". Null when it is no web address.
function webAddress(text) {
  const t = String(text).trim();
  if (!t || /\s/.test(t)) return null;
  const local = /^(?:localhost|127\.0\.0\.1|\[::1\]|[\w-]+\.(?:test|local|localhost))(?=[:/]|$)/i.test(t);
  try { const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(t) ? t : `${local ? 'http' : 'https'}://${t}`); return ['http:', 'https:'].includes(u.protocol) && (local || /[.:]/.test(u.hostname) || u.hostname === 'localhost') && !u.username && !u.password ? u.href : null; } catch { return null; }
}
const run = (exe, dir) => new Promise((done, fail) => { const p = spawn(exe, [dir], { detached: true, stdio: 'ignore', cwd: dir }); p.once('error', fail); p.once('spawn', () => { p.unref(); done(); }); });

// p: a project with open: { editor, apps: [{ id, name }], url }.
async function startProject(p, { editors, apps, count, open, browse, edit = run, wait = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const what = p.open || {}, r = { opened: [], already: [], missing: [] };
  const all = what.apps?.length ? await apps() : [];
  for (const a of what.apps || []) {
    const app = all.find((x) => x.AppID === a.id);
    if (!app) r.missing.push(a.name); else if (count(a.name.toLowerCase())) r.already.push(a.name); else { open(app); r.opened.push(a.name); await wait(400); }
  }
  if (what.editor) {
    const e = editors.find((x) => x.id === what.editor);
    if (!e || !p.dir || !fs.existsSync(p.dir)) r.missing.push(e ? 'project er folder' : 'editor');
    else { try { await edit(e.exe, p.dir); r.opened.push(e.name); } catch (err) { console.error('Editor failed:', err.message); r.missing.push(e.name); } }
  }
  // A server such as Laragon needs a moment before its page can be shown.
  if (what.url) { if (r.opened.length > (what.editor ? 1 : 0)) await wait(4000); await browse(what.url); r.opened.push('browser'); }
  return r;
}
const sayStart = (p, r) => [r.opened.length ? `${p.name} er kaj shuru! Khulchi: ${r.opened.join(', ')}` : r.already.length ? `${p.name} er shob to khola-i ache` : '', r.opened.length && r.already.length ? `Age thekei khola: ${r.already.join(', ')}` : '', r.missing.length ? `Pelam na: ${r.missing.join(', ')}` : ''].filter(Boolean).join('\n');
module.exports = { findEditors, webAddress, startProject, sayStart };
