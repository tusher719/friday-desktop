const { app, clipboard, shell, desktopCapturer, screen } = require('electron');
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const run = promisify(execFile);
const powershell = (args) => run('powershell.exe', ['-NoProfile', '-NonInteractive', ...args], { windowsHide: true, timeout: 20000 });

let appsPromise = null;

// Everything in the Start menu, Store apps included.
function loadApps() {
  if (!appsPromise) {
    appsPromise = powershell(['-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; ConvertTo-Json -Compress @(Get-StartApps | Select-Object Name,AppID)'])
      .then(({ stdout }) => JSON.parse(stdout))
      .catch((err) => { appsPromise = null; throw err; });
  }
  return appsPromise;
}

function findApp(apps, wanted) {
  const query = wanted.toLowerCase();
  const usable = apps.filter((a) => !/uninstall|help|website|manual|documentation|readme/i.test(a.Name) && !/^https?:/i.test(a.AppID));
  const shortest = (list) => list.sort((a, b) => a.Name.length - b.Name.length)[0];
  const words = query.split(' ');
  return apps.find((a) => a.Name.toLowerCase() === query)
    || shortest(usable.filter((a) => a.Name.toLowerCase().startsWith(query)))
    || shortest(usable.filter((a) => { const parts = a.Name.toLowerCase().split(/[\s()-]+/); return words.every((w) => parts.includes(w)); }));
}

// explorer.exe returns a non-zero code even on success, so its result is ignored.
const startApp = (found) => { execFile('explorer.exe', [`shell:AppsFolder\\${found.AppID}`], () => {}); };
async function openApp(name) {
  const found = findApp(await loadApps(), name);
  if (!found) return null;
  startApp(found);
  return found.Name;
}

async function openFolder(key) {
  const error = await shell.openPath(app.getPath(key));
  if (error) throw new Error(error);
}

async function openUrl(url) {
  if (!['http:', 'https:'].includes(new URL(url).protocol)) throw new Error('Only web links can be opened');
  await shell.openExternal(url);
}

async function volume(action, value = 0) {
  const { stdout } = await powershell(['-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'volume.ps1'), '-Action', action, '-Value', String(value)]);
  return JSON.parse(stdout);
}

async function media(action) {
  const { stdout } = await powershell(['-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'media.ps1'), '-Action', action]);
  return JSON.parse(stdout);
}

async function screenshot(win) {
  const display = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const size = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
  win.hide();
  let source;
  try {
    await new Promise((r) => setTimeout(r, 250));
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    source = sources.find((s) => s.display_id === String(display.id)) || sources[0];
  } finally {
    win.show();
  }
  if (!source || source.thumbnail.isEmpty()) throw new Error('Screen capture failed');
  const dir = path.join(app.getPath('pictures'), 'Assistant');
  await fs.mkdir(dir, { recursive: true });
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  const file = path.join(dir, `screenshot-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`);
  await fs.writeFile(file, source.thumbnail.toPNG());
  return file;
}

function cpuTimes() {
  return os.cpus().reduce((sum, c) => {
    const total = Object.values(c.times).reduce((a, b) => a + b, 0);
    return { idle: sum.idle + c.times.idle, total: sum.total + total };
  }, { idle: 0, total: 0 });
}

// NVIDIA cards only; null when there is none.
const gpu = () => run('nvidia-smi.exe', ['--query-gpu=utilization.gpu,temperature.gpu,memory.used,memory.total', '--format=csv,noheader,nounits'], { windowsHide: true, timeout: 4000 })
  .then(({ stdout }) => { const [load, heat, used, total] = stdout.split('\n')[0].split(',').map(Number); return [load, heat, used, total].every(Number.isFinite) ? { load, heat, used: (used / 1024).toFixed(1), total: (total / 1024).toFixed(1) } : null; })
  .catch(() => null);

async function systemInfo() {
  const card = gpu();
  const a = cpuTimes();
  await new Promise((r) => setTimeout(r, 500));
  const b = cpuTimes();
  const drive = `${process.env.SystemDrive || 'C:'}\\`;
  const disk = await fs.statfs(drive);
  const gb = (n) => (n / 1024 ** 3).toFixed(1);
  return {
    gpu: await card,
    cpu: Math.round(100 * (1 - (b.idle - a.idle) / Math.max(1, b.total - a.total))),
    ramUsed: gb(os.totalmem() - os.freemem()), ramTotal: gb(os.totalmem()),
    drive, diskFree: gb(disk.bavail * disk.bsize), diskTotal: gb(disk.blocks * disk.bsize),
  };
}

async function brightness(action, value = 0) {
  const { stdout } = await powershell(['-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'brightness.ps1'), '-Action', action, '-Value', String(value)]);
  return JSON.parse(stdout).levels;
}
// How busy the processor was since the last call, in percent.
let busyBefore = null;
function cpuBusy() {
  const now = cpuTimes(), a = busyBefore; busyBefore = now;
  return a && now.total > a.total ? 100 * (1 - (now.idle - a.idle) / (now.total - a.total)) : NaN;
}
const copied = () => clipboard.readText();
const copy = (text) => clipboard.writeText(text);

const lock = () => run('rundll32.exe', ['user32.dll,LockWorkStation']);
const shutdown = (seconds) => run('shutdown.exe', ['/s', '/t', String(seconds)]);
const cancelShutdown = () => run('shutdown.exe', ['/a']);

module.exports = { loadApps, findApp, brightness, cpuBusy, openApp, startApp, openFolder, openUrl, volume, media, screenshot, systemInfo, copied, copy, lock, shutdown, cancelShutdown };
