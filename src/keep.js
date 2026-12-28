// Older versions of design files in the projects where the user switched it on.
// It copies, and only ever deletes its own copies.
const fs = require('fs/promises');
const path = require('path');
const DESIGN = /\.(?:ai|psd|psb|aep|prproj|c4d|ma|mb|blend|dwg|skp|indd|fig|fla|xd|max|mxd|d5a)$/i;
const SKIP = /^(?:[.$].*|node_modules|library|temp|cache|.*auto-?save.*|friday copy)$/i;
const VERSIONS = 5, APART = 30 * 60e3, BIGGEST = 500e6, ALL = 5e9, FREE = 10e9, CALM = 20e3;
const two = (n) => String(n).padStart(2, '0');
const stamp = (at) => { const d = new Date(at); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${two(d.getSeconds())}`; };
const NAME = /^(\d{4})-(\d\d)-(\d\d) (\d\d)\.(\d\d)\.(\d\d)(\.[^.]+)$/;
const timeOf = (n) => { const m = n.match(NAME); return m ? new Date(m[1], m[2] - 1, m[3], m[4], m[5], m[6]).getTime() : null; };
const safe = (s) => s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '') || '_';

// home: the folder of the copies: <home>\<project>\<file, with its folders joined by " - ">\<time>.ai
function createKeeper({ home, free = async (d) => { const s = await fs.statfs(d); return s.bavail * s.bsize; }, limits = {} }) {
  const L = { versions: VERSIONS, apart: APART, biggest: BIGGEST, all: ALL, free: FREE, calm: CALM, ...limits };
  let busy = false;
  const boxOf = (p) => path.join(home, `${safe(p.name)} ${p.id}`), nameOf = (p, file) => safe(path.relative(p.dir, file).split(path.sep).join(' - '));
  const versions = async (box) => (await fs.readdir(box).catch(() => [])).map((n) => ({ n, at: timeOf(n) })).filter((v) => v.at).sort((a, b) => b.at - a.at);
  async function designs(dir) {
    const todo = [[dir, 0]], out = []; let seen = 0;
    while (todo.length && seen < 5000) {
      const [d, deep] = todo.pop(); seen++;
      for (const e of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) { if (e.isDirectory()) { if (deep < 6 && !SKIP.test(e.name)) todo.push([path.join(d, e.name), deep + 1]); } else if (e.isFile() && DESIGN.test(e.name)) out.push(path.join(d, e.name)); }
    }
    return out;
  }
  async function total() {
    const all = [];
    for (const p of await fs.readdir(home).catch(() => [])) for (const f of await fs.readdir(path.join(home, p)).catch(() => [])) for (const v of await versions(path.join(home, p, f))) { const file = path.join(home, p, f, v.n), s = await fs.stat(file).catch(() => null); if (s) all.push({ file, at: v.at, size: s.size, box: path.join(p, f) }); }
    return all;
  }
  return {
    // Copies what changed since the last copy. Returns how many, or null while still at it.
    async run(projects, now = Date.now()) {
      if (busy) return null;
      busy = true;
      try {
        let made = 0;
        for (const p of projects) for (const file of await designs(p.dir)) {
          const s = await fs.stat(file).catch(() => null);
          if (!s || !s.size || s.size > L.biggest || now - s.mtimeMs < L.calm) continue; // still being saved
          const box = path.join(boxOf(p), nameOf(p, file)), old = await versions(box);
          // The name of a copy is the time its file was saved.
          if (old.some((v) => Math.abs(v.at - s.mtimeMs) < 1000) || (old[0] && s.mtimeMs - old[0].at < L.apart)) continue;
          await fs.mkdir(box, { recursive: true });
          if (await free(home) - s.size < L.free) return made;
          const to = path.join(box, stamp(s.mtimeMs) + path.extname(file)), part = `${to}.part`;
          try {
            await fs.copyFile(file, part);
            const again = await fs.stat(file);
            if (again.mtimeMs !== s.mtimeMs || again.size !== s.size) { await fs.rm(part, { force: true }); continue; } // saved meanwhile
            await fs.rename(part, to); made++;
          } catch (err) { console.error('No copy kept:', err.message); await fs.rm(part, { force: true }).catch(() => {}); continue; }
          for (const v of (await versions(box)).slice(L.versions)) await fs.rm(path.join(box, v.n), { force: true });
        }
        if (made) {
          // Over the limit the oldest go, but of every file its newest copy stays.
          const all = (await total()).sort((a, b) => a.at - b.at); let sum = all.reduce((n, f) => n + f.size, 0);
          for (const f of all) { if (sum <= L.all) break; if (!all.some((x) => x.box === f.box && x.at > f.at)) continue; await fs.rm(f.file, { force: true }); sum -= f.size; f.box = null; }
        }
        return made;
      } finally { busy = false; }
    },
    async list(p) {
      const out = [];
      for (const f of (await fs.readdir(boxOf(p)).catch(() => [])).sort()) { const v = await Promise.all((await versions(path.join(boxOf(p), f))).map(async (x) => ({ file: path.join(boxOf(p), f, x.n), at: x.at, size: (await fs.stat(path.join(boxOf(p), f, x.n)).catch(() => ({ size: 0 }))).size }))); if (v.length) out.push({ name: f, versions: v }); }
      return out;
    },
    // Puts an old version beside the files of the project, under a new name.
    async back(p, { name, version }) {
      const ext = path.extname(name), m = stamp(version.at).slice(0, 16), parts = name.split(' - ');
      // The folder it came from, when that can still be told.
      let dir = p.dir; while (parts.length > 1 && (await fs.stat(path.join(dir, parts[0])).catch(() => null))?.isDirectory()) dir = path.join(dir, parts.shift());
      const stem = path.basename(parts.join(' - '), ext);
      for (let i = 1; i < 100; i++) { const to = path.join(dir, `${stem} (${m})${i > 1 ? ` ${i}` : ''}${ext}`); try { await fs.copyFile(version.file, to, require('fs').constants.COPYFILE_EXCL); return to; } catch (err) { if (err.code !== 'EEXIST') throw err; } }
      throw new Error('no free name');
    },
    folder: boxOf,
  };
}
module.exports = { createKeeper, DESIGN };
