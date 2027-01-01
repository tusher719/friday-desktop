// Giving a file another name and copying it. Nothing that exists is ever written over.
const fs = require('fs/promises');
const { constants } = require('fs');
const path = require('path');
const there = (f) => fs.lstat(f).then(() => true, () => false);
const RESERVED = /^(?:con|prn|aux|nul|com\d|lpt\d)$/i;

// Only the name before the dot changes; the kind of file stays. Gives { file } or { why }.
async function rename(file, wanted) {
  const { dir, ext, name } = path.parse(file);
  let stem = String(wanted).trim();
  if (ext && stem.toLowerCase().endsWith(ext.toLowerCase())) stem = stem.slice(0, -ext.length).trim();
  stem = stem.replace(/[. ]+$/, '');
  if (!stem) return { why: 'empty' };
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(stem) || RESERVED.test(stem.split('.')[0]) || stem.length + ext.length > 200) return { why: 'letters' };
  if (stem === name) return { file, same: true };
  const to = path.join(dir, stem + ext);
  if (!await there(file)) return { why: 'gone' };
  if (to.toLowerCase() !== file.toLowerCase() && await there(to)) return { why: 'taken' };
  try { await fs.rename(file, to); return { file: to }; } catch { return { why: 'open' }; }
}
async function copyTo(file, dir) {
  if (!await there(file)) return { why: 'gone' };
  const { name, ext } = path.parse(file);
  for (let n = 1; n < 1000; n++) {
    const to = path.join(dir, n === 1 ? name + ext : `${name} (${n})${ext}`);
    try { await fs.copyFile(file, to, constants.COPYFILE_EXCL); return { file: to }; } catch (err) { if (err.code !== 'EEXIST') return { why: 'failed' }; }
  }
  return { why: 'failed' };
}
const WHY = { empty: 'Please type a name', letters: 'Windows does not allow this name. Leave out \\ / : * ? " < > |', taken: 'Another file already has this name. Pick another one.', gone: 'The file is not there any more', open: 'I could not rename it. The file may be open.', failed: 'I could not copy it. Maybe there is no room or no permission.' };
module.exports = { rename, copyTo, WHY };
