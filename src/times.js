// How long each program was in front and each project was worked on, per day. Only the names of
// programs and of the user's own projects are kept, on this PC: never window titles.
const fs = require('fs');
const { keyOf } = require('./due');
const KEEP = 60, AWAY = 120;
const SYSTEM = new Set(['', 'explorer', 'searchhost', 'searchapp', 'startmenuexperiencehost', 'shellexperiencehost', 'lockapp', 'logonui', 'textinputhost', 'desktopmate', 'screenclippinghost']);
const NAMES = { code: 'VS Code', cursor: 'Cursor', antigravity: 'Antigravity', 'antigravity ide': 'Antigravity IDE', devenv: 'Visual Studio', chrome: 'Chrome', msedge: 'Edge', firefox: 'Firefox', opera: 'Opera GX', comet: 'Comet', afterfx: 'After Effects', acad: 'AutoCAD', arcmap: 'ArcMap', winword: 'Word', excel: 'Excel', powerpnt: 'PowerPoint', kmplayer: 'KMPlayer', kmplayer64: 'KMPlayer', vlc: 'VLC', obs64: 'OBS', applicationframehost: 'Windows app', githubdesktop: 'GitHub Desktop', mongodbcompass: 'MongoDB Compass', heidisql: 'HeidiSQL', windowsterminal: 'Terminal', cmd: 'Command Prompt', powershell: 'PowerShell', capcut: 'CapCut' };
const nameOf = (exe) => NAMES[exe] || exe.replace(/[_-]+/g, ' ').replace(/(^| )\p{L}/gu, (c) => c.toUpperCase());

function createTimes(file) {
  let days = {}, at = null, dirty = false;
  try { const d = JSON.parse(fs.readFileSync(file, 'utf8')).days; if (d && typeof d === 'object') days = d; } catch (err) { if (err.code !== 'ENOENT') { console.error('Times could not be read:', err.message); try { fs.renameSync(file, `${file}.broken-${Date.now()}`); } catch { /* it stays */ } } }
  const mine = {
    // exe: the program in front, undefined when unknown. idle: seconds without the mouse or keyboard.
    feed({ exe, project, idle, watching }, now) {
      const ms = at === null ? 0 : now - at;
      at = now;
      if (ms <= 0 || ms > 15000 || exe === undefined || SYSTEM.has(exe) || (idle > AWAY && !watching)) return;
      const key = keyOf(new Date(now)), d = days[key] ||= { apps: {}, projects: {} };
      if (Object.keys(days).length > KEEP) for (const old of Object.keys(days).sort().slice(0, -KEEP)) delete days[old];
      d.apps[exe] = (d.apps[exe] || 0) + ms;
      if (project && idle <= AWAY) d.projects[project] = (d.projects[project] || 0) + ms;
      dirty = true;
    },
    save() { if (!dirty) return; fs.writeFileSync(`${file}.tmp`, JSON.stringify({ days })); fs.renameSync(`${file}.tmp`, file); dirty = false; },
    // from and to: how many days back, 0 is today. Longest first, less than a minute left out.
    list(kind, from, to, now = Date.now()) {
      const sum = {}, t = new Date(now);
      for (let i = from; i <= to; i++) for (const [k, ms] of Object.entries(days[keyOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - i))]?.[kind] || {})) sum[k] = (sum[k] || 0) + ms;
      return Object.entries(sum).filter(([, ms]) => ms >= 60e3).sort((a, b) => b[1] - a[1]).map(([id, ms]) => ({ id, name: kind === 'apps' ? nameOf(id) : id, ms }));
    },
    clear() { days = {}; dirty = true; mine.save(); },
  };
  return mine;
}
const sayTime = (ms) => { const m = Math.round(ms / 60e3), h = Math.floor(m / 60); return h ? `${h} hour${h === 1 ? '' : 's'}${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`; };
module.exports = { createTimes, sayTime, nameOf };
