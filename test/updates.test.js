const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), { createHash } = require('crypto');
const { createUpdater, newer, read } = require('../src/updates');
const repo = 'me/friday', body = Buffer.from('installer'), sum = createHash('sha256').update(body).digest('hex');
const release = (v, more = {}) => ({ tag_name: `v${v}`, body: 'notun', assets: [{ name: `Friday-Setup-${v}.exe`, size: 9, digest: `sha256:${sum}`, browser_download_url: `https://github.com/${repo}/releases/download/v${v}/Friday-Setup-${v}.exe`, ...more }] });
function setup(rel, answer, file = body) {
  const kept = {}, seen = { asked: 0, urls: [], installed: [] }, dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'friday-up-')), 'u');
  const updater = createUpdater({ version: '1.0.0', repo, dir, store: { get: (k) => kept[k], set: (k, v) => { kept[k] = v; } }, say() {},
    ask: async () => { seen.asked++; return answer; }, install: (f) => seen.installed.push(fs.readFileSync(f, 'utf8')),
    get: async (url) => { seen.urls.push(url); if (rel instanceof Error) throw rel; return url.includes('api.github.com') ? new Response(JSON.stringify(rel), { status: rel ? 200 : 404 }) : new Response(file); } });
  return { updater, seen };
}
test('versions are compared as numbers', () => {
  assert.ok(newer('1.10.0', '1.9.9')); assert.ok(newer('v2.0.0', '1.9.9')); assert.ok(!newer('1.0.0', '1.0.0')); assert.ok(!newer('0.9.9', '1.0.0')); assert.ok(!newer('abc', '1.0.0'));
});
test('yes: downloads, checks and installs', async () => {
  const { updater, seen } = setup(release('1.1.0'), true); await updater.check(); assert.deepEqual(seen.installed, ['installer']);
});
test('no: nothing is downloaded, and the same version is not offered again unless asked', async () => {
  const { updater, seen } = setup(release('1.1.0'), false);
  await updater.check(); await updater.check(); assert.equal(seen.asked, 1);
  assert.match(await updater.check(true), /korlam na/); assert.equal(seen.asked, 2);
  assert.ok(seen.urls.every((u) => u.includes('api.github.com'))); assert.equal(seen.installed.length, 0);
});
test('a changed file is never run', async () => {
  const { updater, seen } = setup(release('1.1.0'), true, Buffer.from('other')); assert.match(await updater.check(), /parlam na/); assert.equal(seen.installed.length, 0);
});
test('only this project, with a checksum, and only full releases', () => {
  assert.ok(read(release('1.1.0'), repo)); assert.equal(read(release('1.1.0', { digest: null }), repo), null);
  assert.equal(read(release('1.1.0', { browser_download_url: 'https://github.com/x/y/releases/download/a.exe' }), repo), null); assert.equal(read({ ...release('1.1.0'), prerelease: true }, repo), null);
});
test('nothing new, no release yet, no internet: quiet, and an answer when asked', async () => {
  for (const [rel, words] of [[release('1.0.0'), /shobcheye notun/], [null, /shobcheye notun/], [new Error('offline'), /Internet/]]) {
    const { updater, seen } = setup(rel, true); assert.equal(await updater.check(), ''); assert.match(await updater.check(true), words); assert.equal(seen.asked, 0);
  }
});
