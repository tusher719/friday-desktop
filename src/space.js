// Finds big files and files that are there twice. It only reads; deleting is the user's choice.
const fs = require('fs/promises');
const path = require('path');
const { createHash } = require('crypto');

const SKIP = /^(?:[.$].*|node_modules|system volume information|windows(?:\.old)?|program files(?: \(x86\))?|programdata|appdata|__pycache__|steamapps|steamlibrary|epic games|riot games|xboxgames|windowsapps|recovery|msocache|laragon|xampp|library)$/i;
// Kinds a person keeps. Parts of programs and games are left alone.
const KIND = { Videos: /\.(?:mp4|mkv|mov|avi|webm|wmv|flv|m4v|mpe?g|ts|mts)$/i, Pictures: /\.(?:jpe?g|png|gif|webp|bmp|heic|tiff?|cr2|nef|arw|dng)$/i, Music: /\.(?:mp3|wav|flac|m4a|ogg|aac|wma|aiff?)$/i, Zip: /\.(?:zip|rar|7z|tar|gz|iso)$/i, Installers: /\.(?:msi|apk|dmg|ipa)$|(?:setup|install)[^\\]*\.exe$/i, Documents: /\.(?:pdf|docx?|pptx?|xlsx?|epub)$/i, Design: /\.(?:psd|psb|ai|aep|prproj|c4d|blend|ma|mb|fbx|obj|skp|dwg|indd)$/i };
const PROJECT = /^(?:\.git|package\.json|composer\.json|pubspec\.yaml|pyproject\.toml|requirements\.txt|projectsettings|.+\.(?:sln|csproj|uproject|aep|prproj|c4d))$/i;
const kindOf = (name) => Object.keys(KIND).find((k) => KIND[k].test(name)) || null;
const BIG = 100e6, TWICE = 1e6, LIMIT = 100;

// Very large files are compared at 64 places instead of read whole, which takes minutes on a hard disk.
const HUGE = 200e6;
async function hash(file, size, part) {
  const h = await fs.open(file, 'r'), sum = createHash('sha256');
  try {
    if (part || size > HUGE) for (const at of part ? [0, Math.max(0, size - 65536)] : Array.from({ length: 64 }, (_, i) => Math.floor(((size - 65536) * i) / 63))) { const b = Buffer.alloc(Math.min(65536, size)); const { bytesRead } = await h.read(b, 0, b.length, at); sum.update(b.subarray(0, bytesRead)); }
    else { const b = Buffer.allocUnsafe(1 << 20); for (;;) { const { bytesRead } = await h.read(b, 0, b.length, null); if (!bytesRead) break; sum.update(b.subarray(0, bytesRead)); } }
  } finally { await h.close(); }
  return sum.digest('hex');
}
async function sort(list, key) { const m = new Map(); for (const f of list) { const k = await key(f).catch(() => null); if (k !== null) m.set(k, [...(m.get(k) || []), f]); } return [...m.values()].filter((g) => g.length > 1); }

// tell({ step, n }) is called now and then. Returns { big: [file], twice: [[file, ...]] } with file { file, size, time, kind }.
async function scan(root, tell = () => {}, { big = BIG, twice = TWICE } = {}) {
  const todo = [[root, false]], files = [];
  let n = 0;
  while (todo.length) {
    const [dir, inside] = todo.pop(), list = await fs.readdir(dir, { withFileTypes: true }).catch(() => []), project = inside || list.some((e) => PROJECT.test(e.name));
    for (const e of list) {
      if (e.isDirectory()) { if (!SKIP.test(e.name)) todo.push([path.join(dir, e.name), project]); continue; }
      const kind = e.isFile() ? kindOf(e.name) : null;
      if (!kind) continue;
      const file = path.join(dir, e.name), s = await fs.lstat(file).catch(() => null);
      if (s && s.size >= Math.min(big, twice)) files.push({ file, size: s.size, time: s.mtimeMs, node: `${s.dev}:${s.ino}`, links: s.nlink, kind, project });
      if (++n % 500 === 0) tell({ step: 'look', n });
    }
  }
  const out = (f) => ({ file: f.file, size: f.size, time: f.time, kind: f.kind });
  const large = files.filter((f) => f.size >= big).sort((a, b) => b.size - a.size).slice(0, LIMIT).map(out);
  // A project needs its own copies, and two names of one file take no room.
  const seen = new Set(), alone = files.filter((f) => f.size >= twice && !f.project && (f.links < 2 || (!seen.has(f.node) && seen.add(f.node))));
  const alike = [];
  const sizes = await sort(alone, async (f) => f.size);
  for (const [i, g] of sizes.entries()) { if (i % 20 === 0) tell({ step: 'sort', n: i, of: sizes.length }); alike.push(...await sort(g, (f) => hash(f.file, f.size, true))); }
  alike.sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1));
  const groups = [];
  for (const [i, g] of alike.slice(0, LIMIT).entries()) { tell({ step: 'compare', n: i + 1, of: Math.min(alike.length, LIMIT) }); groups.push(...await sort(g, (f) => hash(f.file, f.size, false))); }
  // The first one is the one to keep: the oldest, and of those the shortest way.
  return { big: large, twice: groups.map((g) => g.sort((a, b) => a.time - b.time || a.file.length - b.file.length).map(out)) };
}

// Which of the picked files may go: unchanged since they were seen, and of twins one always stays.
async function mayGo(picked, groups, stat = fs.lstat) {
  const ok = [], kept = [], same = async (f) => { const s = await stat(f.file).catch(() => null); return Boolean(s && s.size === f.size && s.mtimeMs === f.time); };
  for (const f of picked) (await same(f) ? ok : kept).push(f);
  for (const g of groups) {
    if (!g.some((f) => ok.some((o) => o.file === f.file))) continue;
    let stays = false;
    for (const f of g) if (!ok.some((o) => o.file === f.file) && await same(f)) { stays = true; break; }
    if (!stays) { const first = ok.findIndex((o) => g.some((f) => f.file === o.file)); kept.push(...ok.splice(first, 1)); }
  }
  return { ok, kept };
}
const saySize = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${Math.round(n / 1e6)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
module.exports = { scan, mayGo, saySize, kindOf };
