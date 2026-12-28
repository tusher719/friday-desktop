// Runs beside the app in a process of its own, so that reading slow disks never holds Friday up.
const fs = require('fs/promises');
const { createFinder } = require('./finder');
let finder = null;
async function start({ near, home }) {
  const letters = 'DEFGHIJKLMNOPQRSTUVWXYZC'.split('').map((l) => `${l}:\\`).filter((d) => d[0] !== home);
  const far = (await Promise.all(letters.map((d) => fs.access(d).then(() => d, () => null)))).filter(Boolean);
  return createFinder({ near, far });
}
process.parentPort.on('message', async ({ data }) => {
  if (data.do === 'start') { finder = start(data); return; }
  const f = await finder;
  if (data.do === 'renamed') f.renamed(data.id, data.name);
  else if (data.do === 'added') f.added(data.dir, data.name);
  else process.parentPort.postMessage({ ask: data.ask, ...(data.do === 'folders' ? f.folders(data.query) : f.find(data.query)) });
});
