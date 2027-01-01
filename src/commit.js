// Reads what changed in a git project and writes a commit message by plain rules: which files,
// which functions. It never commits, and nothing leaves the PC.
const { execFile } = require('child_process');
const fs = require('fs/promises');
const path = require('path');

// The project's own git settings must not be able to start programs.
const SAFE = ['-c', 'core.fsmonitor=false', '-c', 'core.quotepath=false', '-c', 'diff.external=', '-c', 'core.pager=cat'];
function git(cwd, args) {
  return new Promise((done, fail) => execFile('git', [...SAFE, ...args], { cwd, windowsHide: true, timeout: 20000, maxBuffer: 40e6, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0' } }, (err, out) => (err ? fail(err) : done(out))));
}

const DEFS = [
  /^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s+([A-Za-z_$][\w$]*)/, /^\s*(?:export\s+)?(?:default\s+)?(?:(?:public|private|protected|internal|abstract|final|static|sealed|partial|data)\s+)*(?:class|interface|enum|struct|trait)\s+([A-Za-z_]\w*)/,
  /^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/, /^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)/, /^\s*(?:pub\s+)?(?:func|fn|fun)\s+(?:\([^)]*\)\s*)?([A-Za-z_]\w*)/,
  /^\s*(?:(?:public|private|protected|internal|static|override|virtual|async|final|abstract)\s+)+(?:function\s+)?(?:[\w<>[\],.?]+\s+)?([A-Za-z_]\w*)\s*\([^;]*$/,
];
const defOf = (line) => { for (const r of DEFS) { const m = line.match(r); if (m) return m[1]; } return null; };

function kindOf(file) {
  const f = file.toLowerCase(), base = f.split('/').pop();
  if (/(?:^|\/)(?:tests?|__tests__|specs?)\/|[._-](?:test|spec)\.\w+$|^test_/.test(f)) return 'test';
  if (/\.(?:md|mdx|rst|txt|adoc)$|(?:^|\/)docs?\//.test(f) && base !== 'requirements.txt') return 'docs';
  if (/\.(?:css|scss|sass|less|styl)$/.test(f)) return 'style';
  if (/\.(?:png|jpe?g|gif|svg|webp|ico|ttf|woff2?|mp[34]|wav|ogg|psd|ai|fbx|obj|glb)$/.test(f)) return 'asset';
  if (/(?:^|\/)(?:\.[^/]+|package(?:-lock)?\.json|yarn\.lock|pnpm-lock\.yaml|composer\.(?:json|lock)|requirements\.txt|dockerfile|makefile|[^/]+\.(?:ya?ml|toml|ini|config|lock|csproj|sln|meta))$/.test(f)) return 'config';
  return 'code';
}

// The text of `git diff -U0`, as { file: { added, removed, near } }.
function readDiff(text) {
  const out = {};
  let at = null, body = false, near = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('diff --git ')) { at = { added: [], removed: [], near: [] }; body = false; const m = line.match(/ b\/(.*)$/); if (m) out[m[1]] = at; continue; }
    if (!at) continue;
    if (line.startsWith('@@')) { body = true; near = defOf(line.replace(/^@@.*?@@ ?/, '')); continue; }
    if (!body) { const m = line.match(/^\+\+\+ b\/(.*?)\t?$/); if (m) out[m[1]] = at; continue; }
    // Git names the function above the change; only an indented line can still be inside it.
    if (near && /^[+-].*\S/.test(line)) { if (/^[+-]\s/.test(line)) at.near.push(near); near = null; }
    if (line[0] === '+') at.added.push(line.slice(1)); else if (line[0] === '-') at.removed.push(line.slice(1));
  }
  return out;
}
// The answer of `git diff --name-status -z`.
function readNames(text) {
  const t = text.split('\0'), out = [];
  for (let i = 0; i + 1 < t.length;) { const s = t[i++][0]; if (s === 'R' || s === 'C') { out.push({ status: s === 'R' ? 'R' : 'A', old: t[i++], path: t[i++] }); } else out.push({ status: s === 'A' || s === 'D' ? s : 'M', path: t[i++] }); }
  return out;
}

const uniq = (l) => [...new Set(l)];
const join = (l, most = 2) => (l.length <= 1 ? l[0] || '' : l.length <= most ? `${l.slice(0, -1).join(', ')} and ${l.at(-1)}` : `${l.slice(0, most).join(', ')} and ${l.length - most} more`);
const nameOf = (file) => { const p = file.split('/'), stem = p.at(-1).replace(/(?!^)\.[^.]+$/, ''); return /^(?:index|main|__init__|mod|page|route)$/i.test(stem) && p.length > 1 ? p.at(-2) : stem; };
const packagesOf = (lines) => lines.map((l) => l.match(/^\s*"(@?[\w./-]+)":\s*"(?:[\^~>=<]*\d|workspace:|latest)/)?.[1]).filter((n) => n && n !== 'version');

function look(f) {
  const kind = kindOf(f.path), added = f.added || [], removed = f.removed || [];
  const plus = kind === 'code' || kind === 'test' ? uniq(added.map(defOf).filter(Boolean)) : [], minus = kind === 'code' || kind === 'test' ? uniq(removed.map(defOf).filter(Boolean)) : [];
  const fresh = plus.filter((d) => !minus.includes(d)), gone = minus.filter((d) => !plus.includes(d));
  const changed = uniq([...plus.filter((d) => minus.includes(d)), ...(kind === 'code' || kind === 'test' ? f.near || [] : [])]).filter((d) => !fresh.includes(d) && !gone.includes(d));
  const pack = /(?:^|\/)package\.json$/.test(f.path) ? { now: packagesOf(added), was: packagesOf(removed) } : null;
  return { ...f, kind, added, removed, fresh, gone, changed, packs: pack ? { fresh: uniq(pack.now.filter((n) => !pack.was.includes(n))), gone: uniq(pack.was.filter((n) => !pack.now.includes(n))) } : { fresh: [], gone: [] } };
}

const LOCKS = /(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|composer\.lock|\.meta)$/;
const MENDS = /\b(?:fix(?:e[sd])?|bug|crash|workaround)\b|\bcatch\b|\bexcept\b|(?:[!=]==?\s*(?:null|undefined|None)\b)|\?\./i;
function typeOf(files) {
  const only = (...k) => files.every((f) => k.includes(f.kind));
  if (only('docs')) return 'docs';
  if (only('test')) return 'test';
  if (only('style')) return 'style';
  if (only('config', 'asset', 'docs')) return 'chore';
  const code = files.filter((f) => f.kind === 'code');
  if (code.some((f) => f.status === 'A' || f.fresh.length)) return 'feat';
  if (code.length && code.every((f) => f.status === 'D' || f.status === 'R' || (f.gone.length && !f.added.length))) return 'refactor';
  return code.some((f) => f.added.some((l) => MENDS.test(l))) ? 'fix' : 'refactor';
}
function scopeOf(files) {
  const main = files.filter((f) => !LOCKS.test(f.path)), list = main.length ? main : files;
  if (list.length === 1) return '';
  const dirs = uniq(list.map((f) => f.path.split('/').slice(0, -1).join('/')));
  const dir = dirs.length === 1 ? dirs[0].split('/').pop() : '';
  return /^(?:|src|lib|app|scripts|assets)$/i.test(dir) ? '' : dir;
}
function subject(files) {
  const main = files.filter((f) => !LOCKS.test(f.path)), list = main.length ? main : files, code = list.filter((f) => f.kind === 'code'), of = code.length ? code : list;
  const one = of.length === 1 ? ` in ${nameOf(of[0].path)}` : '', names = (l) => join(uniq(l.map((f) => nameOf(f.path))));
  const all = (k) => uniq(of.flatMap((f) => f[k])), by = (s) => of.filter((f) => f.status === s);
  const what = { style: ' styles', test: ' tests', docs: '' }[of[0].kind] || '';
  const packs = { fresh: uniq(files.flatMap((f) => f.packs.fresh)), gone: uniq(files.flatMap((f) => f.packs.gone)) };
  if (!code.length && packs.fresh.length) return `add ${join(packs.fresh)}`;
  if (!code.length && packs.gone.length) return `remove ${join(packs.gone)}`;
  if (by('A').length) return `add ${names(by('A'))}${what}`;
  if (all('fresh').length) return `add ${join(all('fresh'))}${one}`;
  if (by('D').length === of.length) return `remove ${names(of)}${what}`;
  if (by('R').length === of.length) return of.length === 1 && nameOf(of[0].old) !== nameOf(of[0].path) ? `rename ${nameOf(of[0].old)} to ${nameOf(of[0].path)}` : `move ${names(of)}`;
  if (all('gone').length && !all('changed').length) return `remove ${join(all('gone'))}${one}`;
  if (all('changed').length) return `update ${join(all('changed'))}${one}`;
  return `update ${names(of)}${what}`;
}
function lineOf(f) {
  const bits = [f.fresh.length && f.status !== 'A' && `add ${join(f.fresh, 3)}`, f.changed.length && f.status === 'M' && `update ${join(f.changed, 3)}`, f.gone.length && f.status === 'M' && `remove ${join(f.gone, 3)}`, f.packs.fresh.length && `add ${join(f.packs.fresh, 3)}`, f.packs.gone.length && `remove ${join(f.packs.gone, 3)}`].filter(Boolean);
  const name = f.path.split('/').slice(-2).join('/');
  if (f.status === 'A') return `- add ${name}${f.fresh.length ? ` with ${join(f.fresh, 3)}` : ''}`;
  if (f.status === 'D') return `- remove ${name}`;
  if (f.status === 'R') return `- rename ${f.old.split('/').pop()} to ${name}`;
  return `- ${name}: ${bits.join(', ') || 'update'}`;
}
// files: [{ path, status: 'A'|'M'|'D'|'R', old, added, removed, near }] -> { type, subject, body }
function compose(raw) {
  const files = raw.map(look), scope = scopeOf(files), type = typeOf(files), text = subject(files), room = 72 - type.length - (scope ? scope.length + 2 : 0) - 2;
  const listed = files.filter((f) => !LOCKS.test(f.path)), lines = files.length > 1 || files[0].fresh.length + files[0].changed.length + files[0].gone.length > 2 ? listed.slice(0, 8).map(lineOf) : [];
  if (lines.length && listed.length > 8) lines.push(`- and ${listed.length - 8} more files`);
  return { type, scope, subject: text.length > room ? `${text.slice(0, room - 3).trimEnd()}...` : text, body: lines.join('\n') };
}

// Only what is staged counts when something is; else everything that changed.
async function describe(dir) {
  let top;
  try { top = path.resolve((await git(dir, ['rev-parse', '--show-toplevel'])).trim()); } catch (err) { return { why: err.code === 'ENOENT' ? 'nogit' : 'norepo' }; }
  const how = ['--no-ext-diff', '--no-textconv', '-M'];
  let names = readNames(await git(top, ['diff', '--cached', ...how, '--name-status', '-z'])), staged = names.length > 0;
  const kind = staged ? ['--cached'] : [];
  if (!staged) names = readNames(await git(top, ['diff', ...how, '--name-status', '-z']));
  const texts = names.length ? readDiff(await git(top, ['diff', ...kind, ...how, '-U0', '--no-color', '--src-prefix=a/', '--dst-prefix=b/'])) : {};
  const files = names.map((f) => ({ ...f, ...texts[f.path] }));
  if (!staged) {
    const fresh = (await git(top, ['ls-files', '-o', '--exclude-standard', '-z'])).split('\0').filter(Boolean);
    for (const [i, name] of fresh.entries()) {
      let added = [];
      if (i < 60 && ['code', 'test'].includes(kindOf(name))) { const file = path.join(top, name), s = await fs.lstat(file).catch(() => null); if (s?.isFile() && s.size < 300e3) added = (await fs.readFile(file, 'utf8').catch(() => '')).split('\n'); }
      files.push({ path: name, status: 'A', added, removed: [], near: [] });
    }
  }
  return files.length ? { ...compose(files), staged, count: files.length } : { why: 'clean' };
}
// How many files wait for a commit; null when the folder has no git.
async function waiting(dir) {
  try { return (await git(dir, ['status', '--porcelain=v1', '-z', '--no-renames', '--ignore-submodules'])).split('\0').filter(Boolean).length; } catch { return null; }
}
const WHY = { nogit: 'Git is not installed on this PC.', norepo: 'This folder has no git. Run "git init" in it first.', clean: 'No new changes, everything is committed.' };
module.exports = { compose, describe, waiting, readDiff, readNames, WHY };
