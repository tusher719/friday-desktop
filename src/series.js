// Which episode of a series was watched last, from the names of the video files the user opened.
// Only names like "Show S01E05" count; nothing is looked up on the internet.
const fs = require('fs/promises');
const path = require('path');
const VIDEO = /\.(?:mkv|mp4|avi|mov|webm|m4v|wmv|ts)$/i;

// "Show.Name.S01E05.1080p.mkv" -> { show, season, ep }
function episodeOf(name) {
  const m = name.match(/^(.*?)[\s._[(-]*\b(?:s(\d{1,2})[\s._-]*e(?:p(?:isode)?)?[\s._-]*(\d{1,3})|(\d{1,2})x(\d{2,3})|(?:season[\s._-]*(\d{1,2})[\s._-]*)?(?:episode|ep)[\s._-]*(\d{1,3}))(?!\d)/i);
  if (!m) return null;
  const show = m[1].replace(/[._]+/g, ' ').replace(/^\s*\[[^\]]*\]\s*/, '').replace(/\s+/g, ' ').replace(/[\s([-]+$/, '').trim();
  return show ? { show, season: Number(m[2] ?? m[4] ?? m[6] ?? 1), ep: Number(m[3] ?? m[5] ?? m[7]) } : null;
}
const keyOf = (show) => show.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const order = (e) => e.season * 1000 + e.ep;

function createSeries(store, { recent, target }) {
  const all = () => store.get('series') || {};
  // A new file of a show: the one opened last counts, also when that is an earlier episode.
  function note(file, at) {
    const e = VIDEO.test(file) && episodeOf(path.win32.basename(file)), list = all(), key = e && keyOf(e.show);
    if (!e || (list[key] && (list[key].at >= at || list[key].file === file))) return false;
    if (list[key]?.gone && list[key].gone >= at) return false;
    store.set('series', { ...list, [key]: { ...e, file, at } });
    return true;
  }
  const mine = {
    note,
    // Windows' own list of files opened lately.
    async look() {
      const names = (await fs.readdir(recent).catch(() => [])).filter((n) => /\.lnk$/i.test(n) && episodeOf(n));
      const links = (await Promise.all(names.map((n) => fs.stat(path.join(recent, n)).then((s) => ({ n, at: s.mtimeMs }), () => null)))).filter(Boolean).sort((a, b) => a.at - b.at);
      for (const { n, at } of links) { const file = target(path.join(recent, n)); if (file && path.isAbsolute(file)) note(file, at); }
    },
    // The player went on to the next file by itself: its title tells, the folder is known.
    async playing(title, now) {
      const e = episodeOf(title), had = e && all()[keyOf(e.show)];
      if (!had || had.gone || order(had) === order(e)) return false;
      const file = (await files(path.dirname(had.file))).find((f) => order(f) === order(e) && keyOf(f.show) === keyOf(e.show));
      return file ? note(file.file, now) : false;
    },
    async next(key) {
      const had = all()[key];
      if (!had) return null;
      const near = [path.dirname(had.file)], up = path.dirname(near[0]);
      let list = (await files(near[0])).filter((f) => keyOf(f.show) === key && order(f) > order(had));
      // The next season is often in the folder beside this one.
      if (!list.length && up !== near[0] && up !== path.parse(up).root) for (const d of await fs.readdir(up, { withFileTypes: true }).catch(() => [])) if (d.isDirectory()) list.push(...(await files(path.join(up, d.name))).filter((f) => keyOf(f.show) === key && order(f) > order(had)));
      list = list.sort((a, b) => order(a) - order(b));
      return list[0] || null;
    },
    async list() {
      const out = [];
      for (const [key, e] of Object.entries(all()).filter(([, x]) => !x.gone).sort((a, b) => b[1].at - a[1].at).slice(0, 40)) { const n = await mine.next(key); out.push({ key, show: e.show, season: e.season, ep: e.ep, at: e.at, next: n && { season: n.season, ep: n.ep } }); }
      return out;
    },
    get: (key) => all()[key] || null,
    find: (name) => { const k = keyOf(name); return Object.keys(all()).filter((x) => !all()[x].gone).find((x) => x === k || (k.length > 2 && x.includes(k))) || null; },
    // Off the list until it is watched again.
    drop(key) { const l = all(); if (!l[key]) return false; store.set('series', { ...l, [key]: { ...l[key], gone: Date.now() } }); return true; },
  };
  const files = async (dir) => (await fs.readdir(dir).catch(() => [])).filter((n) => VIDEO.test(n)).map((n) => ({ ...episodeOf(n), file: path.join(dir, n) })).filter((f) => f.show);
  return mine;
}
module.exports = { createSeries, episodeOf };
