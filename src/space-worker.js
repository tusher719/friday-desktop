// Runs beside the app in a process of its own, so that reading slow disks never holds Friday up.
const { scan } = require('./space');
process.parentPort.on('message', async ({ data }) => {
  try { process.parentPort.postMessage({ done: await scan(data.root, (t) => process.parentPort.postMessage({ tell: t })) }); } catch (err) { process.parentPort.postMessage({ failed: err.message }); }
});
