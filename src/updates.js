// Is there a newer Friday on GitHub? Nothing is downloaded or changed before the user says yes.
const fs = require('fs'), path = require('path'), { createHash } = require('crypto');

const parts = (v) => (/^v?(\d+)\.(\d+)\.(\d+)$/.exec(String(v).trim()) || []).slice(1).map(Number);
function newer(a, b) {
  const x = parts(a), y = parts(b);
  if (x.length !== 3 || y.length !== 3) return false;
  const i = [0, 1, 2].find((n) => x[n] !== y[n]);
  return i !== undefined && x[i] > y[i];
}

// The installer of a release: only from this project, and only with a checksum to test it against.
function read(release, repo) {
  if (!release || release.draft || release.prerelease || parts(release.tag_name).length !== 3) return null;
  const version = parts(release.tag_name).join('.'), name = `Friday-Setup-${version}.exe`;
  const file = (release.assets || []).find((a) => a.name === name), sum = /^sha256:([0-9a-f]{64})$/i.exec(file?.digest || '')?.[1];
  if (!sum || !String(file.browser_download_url).startsWith(`https://github.com/${repo}/releases/download/`)) return null;
  return { version, name, url: file.browser_download_url, size: file.size, sum: sum.toLowerCase(), notes: String(release.body || '').trim().slice(0, 600) };
}

// ask(found) -> true/false. say(text): Friday's words. install(file): runs the installer and closes the app.
function createUpdater({ version, repo, store, dir, ask, say, install, get = fetch }) {
  let busy = false;

  async function look() {
    const r = await get(`https://api.github.com/repos/${repo}/releases/latest`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'friday-desktop' }, signal: AbortSignal.timeout(15000) });
    if (r.status === 404) return null; // nothing released yet
    if (!r.ok) throw new Error(`updates ${r.status}`);
    const found = read(await r.json(), repo);
    return found && newer(found.version, version) ? found : null;
  }

  async function fetchFile({ url, name, sum }) {
    const r = await get(url, { headers: { 'user-agent': 'friday-desktop' }, signal: AbortSignal.timeout(30 * 60000) });
    if (!r.ok || !r.body) throw new Error(`download ${r.status}`);
    fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, name), out = await fs.promises.open(file, 'w'), hash = createHash('sha256');
    try { for await (const piece of r.body) { hash.update(piece); await out.write(piece); } } finally { await out.close(); }
    if (hash.digest('hex') !== sum) { fs.rmSync(file, { force: true }); throw new Error('checksum'); }
    return file;
  }

  // asked: the user wants to know now. Otherwise a version that was turned down is not offered again.
  async function check(asked = false) {
    if (busy) return asked ? 'One moment, I am checking...' : '';
    busy = true;
    try {
      let found;
      try { found = await look(); } catch (e) { console.warn('update', e.message); return asked ? 'I could not check for updates. Is the internet working?' : ''; }
      if (!found) return asked ? `You have version ${version}, the newest one` : '';
      if (!asked && store.get('updateNo') === found.version) return '';
      if (!await ask(found)) { store.set('updateNo', found.version); return asked ? 'Okay, no update' : ''; }
      say('Downloading the new version. I will close and come back when it is ready');
      try { install(await fetchFile(found)); } catch (e) { console.warn('update', e.message); return 'The update could not be downloaded. Nothing has changed, please try again later'; }
      return '';
    } finally { busy = false; }
  }
  return { check, get busy() { return busy; } };
}
module.exports = { createUpdater, newer, read };
