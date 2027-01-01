// Notices files that have arrived in the Download folder. Only names, sizes and times are looked at.
const fs = require('fs/promises');
const path = require('path');

const PART = /\.(?:crdownload|part|partial|tmp|temp|download|opdownload|fdmdownload|aria2|!ut|!qb|bc!|dwnl|idm)$/i;
const SKIP = /^(?:~\$|\.|desktop\.ini$|thumbs\.db$)/i;
const RECENT = 10 * 60 * 1000;
const lookAt = (dir) => async () => (await fs.readdir(dir, { withFileTypes: true })).filter((f) => f.isFile()).map((f) => f.name);

// check() is called every few seconds and gives the names of the files that are completely there now.
function createDownloads(dir, { names = lookAt(dir), stat = (n) => fs.stat(path.join(dir, n)), now = Date.now } = {}) {
  let known = null, parts = new Set(), busy = false, endedAt = -Infinity;
  const waiting = new Map(); // name -> size at the last look
  return {
    async check() {
      if (busy) return [];
      busy = true;
      try {
        const list = await names(), here = new Set(list), t = now();
        const partsNow = new Set(list.filter((n) => PART.test(n)));
        if ([...parts].some((n) => !here.has(n))) endedAt = t; // a browser has just finished (or stopped) one
        parts = partsNow;
        const files = list.filter((n) => !PART.test(n) && !SKIP.test(n));
        if (!known) { known = new Set(files); return []; } // what was there before is no news
        for (const n of [...known]) if (!here.has(n)) known.delete(n);
        for (const n of [...waiting.keys()]) if (!here.has(n)) waiting.delete(n);
        const done = [];
        for (const n of files) {
          if (known.has(n)) continue;
          let s; try { s = await stat(n); } catch { continue; }
          if (!waiting.has(n) && t - s.birthtimeMs > RECENT && t - endedAt > 6000) { known.add(n); continue; } // an old file, renamed or put back
          const before = waiting.get(n);
          waiting.set(n, s.size);
          if (!s.size || before !== s.size || [...partsNow].some((p) => p.startsWith(`${n}.`))) continue; // still growing
          waiting.delete(n); known.add(n); done.push(n);
        }
        return done;
      } catch { return []; } finally { busy = false; } // the folder is away for a moment
    },
  };
}
const short = (name, most = 44) => { if (name.length <= most) return name; const ext = path.extname(name).slice(0, 8); return `${name.slice(0, most - ext.length - 3)}...${ext}`; };
const sayArrived = (list) => (list.length === 1 ? `Download finished!\n${short(list[0])}` : `${list.length} downloads finished!\n${list.slice(0, 3).map((n) => short(n)).join('\n')}${list.length > 3 ? `\nand ${list.length - 3} more` : ''}`);
module.exports = { createDownloads, sayArrived, short };
