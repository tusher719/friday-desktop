// Serves Friday's page and what it needs as app://friday/..., nothing else on the PC.
const { protocol, net } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const ROOT = path.join(__dirname, '..');
const OPEN = ['src/friday', 'src/renderer', 'node_modules/three', 'node_modules/@pixiv'].map((p) => path.join(ROOT, p) + path.sep);
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
module.exports = () => protocol.handle('app', (req) => {
  const file = path.join(ROOT, decodeURIComponent(new URL(req.url).pathname));
  if (!OPEN.some((dir) => file.startsWith(dir))) return new Response('no', { status: 403 });
  return net.fetch(pathToFileURL(file).toString());
});
