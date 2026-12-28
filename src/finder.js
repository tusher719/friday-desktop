// Finds files by name. Only names are read, never what is inside, and they stay in memory while the popup is used.
const fs = require('fs/promises');
const path = require('path');

const SKIP = /^(?:[.$]|(?:node_modules|system volume information|windows|program files(?: \(x86\))?|programdata|appdata|__pycache__|steamapps|windowsapps)$)/i;
const PROJECT = /^(?:\.git|package\.json|composer\.json|pubspec\.yaml|requirements\.txt|pyproject\.toml|cargo\.toml|go\.mod|pom\.xml|build\.gradle|cmakelists\.txt|wp-config\.php|.+\.(?:sln|csproj|uproject))$/i;
const MOST = 1500000;
const plain = (text) => String(text).normalize('NFC').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
// Files that would start a program: those are shown in their folder instead of being opened.
const RUNS = /\.(?:exe|msi|msix|appx|appinstaller|bat|cmd|com|scr|pif|cpl|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|hta|reg|lnk|url|jar|py|pyw|msc|application|gadget|inf|chm|iso|img|vhdx?)$/i;
const runs = (name) => RUNS.test(name.replace(/[. ]+$/, ''));

// How well a name fits: 0 not at all, 4 exactly.
function fits(name, words, whole) {
  for (const w of words) if (!name.includes(w)) return 0;
  const stem = name.replace(/\.[^.]*$/, '');
  if (name === whole || stem === whole) return 4;
  if (name.startsWith(whole)) return 3;
  return words.every((w) => new RegExp(`(?:^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(name)) ? 2 : 1;
}

// `near`: the user's own folders, read first. `far`: other drives, only read once something is looked for.
function createFinder({ near, far = [], readdir = (d) => fs.readdir(d, { withFileTypes: true }), atOnce = 3 }) {
  const names = [], plains = [], where = [], dirs = [], projects = new Set(), seen = new Set();
  let reading = 0, began = false;
  // Reads one tree, a few folders at a time.
  function read(root) {
    const todo = [root]; let busy = 0;
    reading++;
    return new Promise((done) => {
      const next = () => {
        if (names.length >= MOST) todo.length = 0;
        if (!todo.length && !busy) { reading--; done(); return; }
        while (todo.length && busy < atOnce) {
          const dir = todo.pop(), key = dir.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key); busy++;
          readdir(dir).then((list) => {
            const at = dirs.push(dir) - 1;
            for (const e of list) {
              if (PROJECT.test(e.name)) projects.add(at);
              if (e.isDirectory()) { if (!SKIP.test(e.name)) todo.push(path.join(dir, e.name)); }
              else if (e.isFile() && !/^(?:~\$|\.|desktop\.ini$|thumbs\.db$)/i.test(e.name)) { names.push(e.name); plains.push(plain(e.name)); where.push(at); }
            }
          }, () => {}).then(() => { busy--; next(); }); // a folder that may not be read is left out
        }
        if (!todo.length && !busy) next();
      };
      next();
    });
  }
  const own = Promise.all(near.map(read));
  let nearEnd = Infinity, nearDirs = Infinity;
  own.then(() => { nearEnd = names.length; nearDirs = dirs.length; });
  let all = own;
  const further = () => { if (!began) { began = true; all = own.then(() => Promise.all(far.map(read))); } }, more = () => reading > 0 || nearEnd === Infinity;
  return {
    // Folders: those that hold a project come first; without a name only those.
    folders(query, limit = 60) {
      const whole = plain(query), words = whole.split(' ').filter(Boolean), found = [];
      further();
      for (let i = 0; i < dirs.length; i++) { const is = projects.has(i); if (!words.length && !is) continue; const s = words.length ? fits(plain(path.basename(dirs[i])), words, whole) : 1; if (s) found.push([s + (is ? 10 : 0), i]); }
      found.sort((a, b) => b[0] - a[0] || (b[1] < nearDirs) - (a[1] < nearDirs) || dirs[a[1]].length - dirs[b[1]].length || a[1] - b[1]);
      return { total: found.length, files: found.slice(0, limit).map(([, i]) => ({ id: `d${i}`, name: path.basename(dirs[i]) || dirs[i], dir: path.dirname(dirs[i]), project: projects.has(i) })), reading: more() };
    },
    renamed(id, name) { if (id in names) { names[id] = name; plains[id] = plain(name); } },
    added(dir, name) { let at = dirs.indexOf(dir); if (at < 0) at = dirs.push(dir) - 1; names.push(name); plains.push(plain(name)); where.push(at); },
    find(query, limit = 60) {
      const whole = plain(query), words = whole.split(' ').filter(Boolean), found = [];
      if (!words.length) return { total: 0, files: [], reading: false };
      further();
      for (let i = 0; i < names.length; i++) { const s = fits(plains[i], words, whole); if (s) found.push([s, i]); }
      found.sort((a, b) => b[0] - a[0] || (b[1] < nearEnd) - (a[1] < nearEnd) || names[a[1]].length - names[b[1]].length || a[1] - b[1]);
      return { total: found.length, files: found.slice(0, limit).map(([, i]) => ({ id: i, name: names[i], dir: dirs[where[i]] })), reading: more() };
    },
    idle: () => all,
  };
}
module.exports = { createFinder, runs, plain };
