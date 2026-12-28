// Files dropped on Friday: new names for smaller or changed pictures, and zip files.
// The picture itself is made in the popup's page. The user's own file is never touched.
const { spawn } = require('child_process');
const fs = require('fs/promises');
const path = require('path');
const PICTURE = /\.(?:jpe?g|png|webp|bmp|gif|avif)$/i, MOST = 80e6;

// Writes next to the original, under a name that is still free.
async function writeNew(dir, stem, ext, data) {
  for (let i = 1; i < 500; i++) {
    const file = path.join(dir, `${stem}${i > 1 ? ` (${i})` : ''}${ext}`);
    try { await fs.writeFile(file, data, { flag: 'wx' }); return file; } catch (err) { if (err.code !== 'EEXIST') throw err; }
  }
  throw new Error('no free name');
}
const stemOf = (file) => path.basename(file, path.extname(file));
const savePicture = (file, { size, type }, data) => writeNew(path.dirname(file), `${stemOf(file)}${size ? ` ${size}px` : ''}`, type === 'image/png' ? '.png' : '.jpg', data);

async function zip(files) {
  const dir = path.dirname(files[0]), out = await writeNew(dir, files.length === 1 ? stemOf(files[0]) : path.basename(dir) || 'files', '.zip', '');
  try {
    await new Promise((done, fail) => {
      const p = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'zip.ps1')], { windowsHide: true });
      let err = '';
      p.stderr.on('data', (d) => { err += d; });
      p.on('error', fail); p.on('exit', (code) => (code ? fail(new Error(err || `zip ${code}`)) : done()));
      p.stdin.on('error', () => {});
      p.stdin.end(Buffer.from(JSON.stringify({ out, files }), 'utf8').toString('base64'));
    });
  } catch (err) { await fs.rm(out, { force: true }); throw err; }
  return out;
}
module.exports = { PICTURE, MOST, savePicture, zip };
