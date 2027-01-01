// Ties the project book, commit messages, the render watch, dropped files and the search for
// room on the disks to Friday and their popups.
const { app, clipboard, dialog, ipcMain, powerMonitor, shell, utilityProcess } = require('electron');
const fs = require('fs');
const path = require('path');
const { createProjects } = require('./projects');
const { describe, waiting, WHY } = require('./commit');
const { sayDue, keyOf } = require('./due');
const { createRenderWatch, sayRender, NAMES } = require('./render');
const { running } = require('./processes');
const { PICTURE, MOST, savePicture, zip } = require('./convert');
const { mayGo, saySize } = require('./space');
const { findEditors, webAddress, startProject, sayStart } = require('./launch');
const { createKeeper } = require('./keep');
const { createTimes, sayTime } = require('./times');
const { createSeries } = require('./series');
const { sayDay } = require('./when');
const { toBijoy, toUnicode, isUnicode } = require('./bangla');

function createHelpers({ store, popup, send, remind, actions, windows, sounding, editorTitle, settings, free, chatOpen, here }) {
  const link = (l) => { try { return shell.readShortcutLink(l).target || null; } catch { return null; } };
  const book = createProjects(store), renders = createRenderWatch(), wins = {}, first = {};
  // One popup of each kind; `what` is what it shows first.
  function open(key, title, what) {
    first[key] = what;
    send('close-chat');
    if (wins[key]) { wins[key].webContents.send(key, what); wins[key].show(); return; }
    const mine = wins[key] = popup(title, key);
    mine.on('closed', () => { if (wins[key] === mine) wins[key] = null; if (key === 'space') stopScan(); });
    mine.loadURL(`app://friday/src/friday/${key}.html`);
  }
  // Answers only its own popup.
  const answer = (key, fn) => ipcMain.handle(key, async (e, what) => {
    const w = wins[key];
    if (!w || e.sender !== w.webContents) return null;
    if (what.do === 'ready') { w.show(); return first[key]; }
    if (what.do === 'close') { w.close(); return null; }
    return fn(what, w);
  });

  // ---- The project book
  const view = (now = Date.now()) => book.all().map((p) => ({ ...p, left: book.left(p).length, day: p.start ? sayDue(p.start, now) : '', tasks: p.tasks.map((t) => ({ ...t, day: t.due ? sayDue(t.due, now) : '', late: Boolean(t.due && !t.done && t.due < keyOf(new Date(now))) })) }));
  const show = (id = null, tab = 'todo') => open('project', 'Project book', { id, tab });
  answer('project', async (what, w) => {
    const now = Date.now(), id = Number(what.id), i = Number(what.index), text = String(what.text ?? '');
    let say = '', ok = true, made;
    switch (what.do) {
      case 'look': break;
      case 'add': made = book.add(text)?.id; ok = Boolean(made); break;
      case 'remove': ok = Boolean(book.remove(id)); break;
      case 'undo': made = book.undo()?.id; ok = Boolean(made); break;
      case 'task': ok = Boolean(book.addTask(id, text, now)); break;
      case 'tick': ok = Boolean(book.tick(id, i, Boolean(what.on), text)); if (ok && what.on && free()) send('act', { mood: 'happy', quiet: true, soft: true, say: 'Well done! One task less' }); break;
      case 'drop': ok = Boolean(book.dropTask(id, i, text)); break;
      case 'langs': ok = Boolean(book.setLangs(id, text)); break;
      case 'start': ok = Boolean(book.setStart(id, text, now)); if (!ok) say = 'I did not understand the day. Try "tomorrow", "next monday" or "5 january"'; break;
      case 'dir': {
        const p = book.get(id);
        if (!p) return null;
        const r = await dialog.showOpenDialog(w, { title: `Where is the folder of ${p.name}?`, buttonLabel: 'This one', defaultPath: p.dir && fs.existsSync(p.dir) ? p.dir : undefined, properties: ['openDirectory'] });
        if (!r.canceled && r.filePaths[0]) book.setDir(id, path.resolve(r.filePaths[0]));
        break;
      }
      case 'commit': {
        const p = book.get(id);
        if (!p?.dir) return { why: 'Choose the project folder in the "Plan" tab first.' };
        if (!fs.existsSync(p.dir)) return { why: 'I cannot find the project folder right now.' };
        try { const r = await describe(p.dir); return r.why ? { why: WHY[r.why] } : r; } catch (err) { console.error('Commit message failed:', err.message); return { why: 'I could not read the changes from Git.' }; }
      }
      case 'copy': clipboard.writeText(text.slice(0, 20000)); return true;
      case 'pending': return pending();
      case 'apps': return { editors: editorList().map(({ id: e, name }) => ({ id: e, name })), apps: (await usable().catch(() => [])).map((a) => ({ id: a.AppID, name: a.Name })).sort((a, b) => a.name.localeCompare(b.name)) };
      case 'editor': ok = text === '' || editorList().some((e) => e.id === text); if (ok) book.setOpen(id, { editor: text }); break;
      case 'url': { const url = text.trim() ? webAddress(text) : ''; ok = url !== null; if (ok) book.setOpen(id, { url }); else say = 'Please type a proper link, like localhost:3000'; break; }
      case 'app': {
        const p = book.get(id), now2 = (p?.open?.apps || []).filter((a) => a.id !== what.app), found2 = what.on && (await usable()).find((a) => a.AppID === what.app);
        ok = Boolean(p) && (!what.on || Boolean(found2)) && now2.length < 8;
        if (ok) book.setOpen(id, { apps: [...now2, ...(found2 ? [{ id: found2.AppID, name: found2.Name }] : [])] }); else say = 'You can add 8 apps at most';
        break;
      }
      case 'go': { const p = book.get(id); return p ? { say: await start(p) } : null; }
      case 'keep': ok = Boolean(book.setKeep(id, what.on)); if (ok && what.on) await keepNow().catch((err) => console.error('Copies failed:', err.message)); break;
      case 'copies': { const p = book.get(id); return p ? copies(p) : null; }
      case 'back': {
        const p = book.get(id), f = p && (await keeper.list(p)).find((x) => x.name === text), v = f?.versions.find((x) => x.at === what.at);
        if (!v || !p.dir || !fs.existsSync(p.dir)) return { say: 'I could not find that copy or the project folder' };
        try { const to = await keeper.back(p, { name: f.name, version: v }); shell.showItemInFolder(to); return { say: `Restored: ${path.basename(to)}\nYour current file is unchanged.` }; } catch (err) { console.error('Not brought back:', err.message); return { say: 'I could not restore it' }; }
      }
      case 'copies-folder': { const p = book.get(id), d = p && keeper.folder(p); if (d && fs.existsSync(d)) await shell.openPath(d); return null; }
      default: return null;
    }
    return { list: view(now), ok, say, made };
  });
  // Answers in the chat; the lists themselves are in the popup.
  async function told(cmd) {
    const now = Date.now();
    if (cmd.type === 'project-start') {
      const p = book.find(cmd.name);
      if (p) return start(p);
      show(); return `"${cmd.name}" is not in the project book. Add it in the popup, then choose what to open in the "Start" tab.`;
    }
    if (cmd.type === 'commit-left') {
      const n = Object.keys(await pending()).length;
      if (n) { show(); return `${n} project${n === 1 ? ' has' : 's have'} changes to commit, see the popup`; }
      return book.all().some((p) => p.dir) ? 'No project has changes to commit. Well done!' : 'Choose a project folder in the project book first, in the "Plan" tab.';
    }
    if (cmd.type === 'commit') {
      const all = book.all(), p = cmd.name ? book.find(cmd.name) : book.last() || (all.length === 1 ? all[0] : null);
      show(p?.id ?? null, 'commit');
      if (p) return `Writing a commit message from the changes in ${p.name}, see the popup`;
      return cmd.name ? `"${cmd.name}" is not in the project book. Add it in the popup and choose its folder.` : all.length ? 'For which project? Choose it in the popup' : 'Add the project to the book and choose its folder first.';
    }
    let p = book.find(cmd.name), fresh = false;
    if (!p) { if (cmd.type === 'project-left') return `"${cmd.name}" is not in the project book. Type "project book" to have a look.`; p = book.add(cmd.name); fresh = true; }
    if (!p) return 'The project book is full, delete an old project first.';
    const intro = fresh ? `Added the new project "${p.name}" to the book.\n` : '';
    if (cmd.type === 'project-task') {
      const t = book.addTask(p.id, cmd.text, now)?.tasks.at(-1);
      return t ? `${intro}${p.name}: added "${t.text}"${t.due ? `\nI will remind you: ${sayDue(t.due, now)}` : ''}` : 'Tell me what the task is, too';
    }
    if (cmd.type === 'project-plan') {
      if (cmd.due) book.setDay(p.id, cmd.due);
      if (cmd.langs) book.setLangs(p.id, cmd.langs);
      return `${intro}${p.name}: ${[cmd.due && `start ${sayDue(cmd.due, now)}`, cmd.langs && `with ${cmd.langs}`].filter(Boolean).join(', ')}. Noted${cmd.due ? ', I will remind you on that day' : ''}.`;
    }
    show(p.id);
    const n = book.left(p).length;
    return n ? `${p.name} has ${n} task${n === 1 ? '' : 's'} left, see the popup` : `${p.name} has no tasks left`;
  }

  // ---- Starting a project
  let editors = null;
  const editorList = () => (editors ||= findEditors([path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu'), path.join(process.env.ProgramData || 'C:/ProgramData', 'Microsoft/Windows/Start Menu')], link));
  const usable = async () => (await actions.loadApps()).filter((a) => a.Name && a.AppID && !/uninstall|help|website|manual|documentation|readme/i.test(a.Name) && !/^https?:/i.test(a.AppID));
  const ready = (p) => Boolean(p.open?.editor || p.open?.url || p.open?.apps?.length);
  let starting = false;
  async function start(p) {
    if (!ready(p)) { show(p.id, 'open'); return `What should I open for ${p.name}? Choose it in the popup, and next time it all opens together.`; }
    if (starting) return 'I am on it, one minute';
    starting = true;
    try { return sayStart(p, await startProject(p, { editors: editorList(), apps: usable, count: windows.count, open: actions.startApp, browse: actions.openUrl })); } finally { starting = false; }
  }
  const startItems = () => { const list = book.all().filter(ready).slice(0, 12); return list.length ? [{ label: 'Start a project', submenu: list.map((p) => ({ label: p.name.replace(/&/g, '&&'), click: async () => send('act', { answer: await start(p) }) })) }] : []; };

  // ---- Commits that wait
  async function pending() { const out = {}; await Promise.all(book.all().filter((p) => p.dir).map(async (p) => { const n = await waiting(p.dir); if (n) out[p.id] = n; })); return out; }
  let asking = false, askedAt = 0;
  async function evening(now) {
    const from = settings().commitAt, h = new Date(now).getHours(), day = keyOf(new Date(now - 4 * 3600e3)); // the evening goes on until 4
    if (!from || (h < from && h >= 4) || asking || now - askedAt < 600e3 || store.get('commitTold') === day || !free() || chatOpen() || !here() || sounding()) return;
    asking = true; askedAt = now;
    try {
      const left = await pending(), list = book.all().filter((p) => left[p.id]);
      if (!list.length || !free() || chatOpen()) return;
      store.set('commitTold', day);
      send('act', { answer: `Changes to commit:\n${list.slice(0, 2).map((p) => `${p.name.slice(0, 20)} ${left[p.id]} file${left[p.id] === 1 ? '' : 's'}`).join(', ')}${list.length > 2 ? ` and ${list.length - 2} more` : ''}\nType "pending commits" to see them` });
    } finally { asking = false; }
  }

  // ---- Older versions of design files
  const kept = path.join(app.getPath('home'), 'Friday copy');
  const keeper = createKeeper({ home: kept });
  let keptAt = 0;
  const keepNow = async () => { const list = book.all().filter((p) => p.keep && p.dir && fs.existsSync(p.dir)); if (list.length) { fs.mkdirSync(kept, { recursive: true }); await keeper.run(list); } };
  const copies = async (p) => (await keeper.list(p)).map((f) => ({ name: f.name, versions: f.versions.map((v) => ({ at: v.at, size: saySize(v.size), when: `${sayDay(v.at, Date.now())}, ${new Date(v.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}` })) }));

  // ---- Time per program and project
  const times = createTimes(path.join(app.getPath('userData'), 'times.json'));
  let savedAt = 0;
  const showTime = (tab = 'apps') => open('time', 'Time spent', { tab });
  answer('time', (what) => {
    if (what.do === 'clear') { times.clear(); return true; }
    if (what.do !== 'look') return null;
    const [from, to] = [[0, 0], [1, 1], [0, 6]][what.days] || [0, 0], list = times.list(what.tab === 'projects' ? 'projects' : 'apps', from, to);
    return { on: settings().times, list: list.map((x) => ({ name: x.name, ms: x.ms, say: sayTime(x.ms) })), all: sayTime(list.reduce((n, x) => n + x.ms, 0)) };
  });

  // ---- Series
  const series = createSeries(store, { recent: path.join(app.getPath('appData'), 'Microsoft', 'Windows', 'Recent'), target: link });
  const showSeries = () => open('series', 'Series', null);
  async function playNext(key) {
    const n = await series.next(key), had = series.get(key);
    if (!n) return { say: `I could not find the next episode of ${had?.show || 'this series'} in its folder` };
    const failed = await shell.openPath(n.file);
    if (failed) return { say: 'I could not play this' };
    series.note(n.file, Date.now());
    return { ok: true, say: `Playing ${n.show} S${n.season} E${n.ep}` };
  }
  answer('series', async (what) => {
    const key = String(what.key ?? '');
    if (what.do === 'look') { if (settings().series) await series.look(); return { on: settings().series, list: (await series.list()).map((s) => ({ ...s, when: sayDay(s.at, Date.now()) })) }; }
    if (what.do === 'next') return playNext(key);
    if (what.do === 'drop') return series.drop(key);
    return null;
  });
  async function askSeries(name) {
    if (!name) { showSeries(); return 'The popup shows how far you have watched'; }
    if (settings().series) await series.look();
    const key = series.find(name);
    if (key) return (await playNext(key)).say;
    showSeries(); return `I could not find a series called "${name}", see the popup`;
  }

  // ---- The copied text to Bijoy or Unicode
  async function bangla(to) {
    const text = await clipboard.readText();
    if (!text.trim()) return 'Copy the Bangla text first (Ctrl+C), then ask me again.';
    if (text.length > 50000) return 'The text is too long, copy a smaller part.';
    if (to === 'bijoy' && !isUnicode(text)) return 'There is no Unicode Bangla in the copied text.';
    if (to === 'unicode' && isUnicode(text)) return 'It is Unicode already.';
    await clipboard.writeText(to === 'bijoy' ? toBijoy(text) : toUnicode(text));
    return to === 'bijoy' ? 'Converted to Bijoy. Press Ctrl+V, and use the font SutonnyMJ.' : 'Converted to Unicode. Press Ctrl+V to paste.';
  }

  // ---- Once every 1.5 seconds
  let looked = 0, rendering = false, teaAt = 0, episodeAt = 0;
  function tick(now) {
    const s = settings();
    let title = ''; if (book.all().length && (s.project || s.times)) try { title = editorTitle(); } catch (err) { console.error('Editor title failed:', err.message); }
    if (s.times) try { times.feed({ exe: windows.frontApp(), project: book.which(title)?.name, idle: powerMonitor.getSystemIdleTime(), watching: sounding() }, now); if (now - savedAt > 60e3) { savedAt = now; times.save(); } } catch (err) { console.error('Time failed:', err.message); }
    if (s.series && now - episodeAt > 15e3) { episodeAt = now; let name = ''; try { name = windows.playerTitle(); } catch { /* next time */ } if (name) series.playing(name, now).catch(() => {}); }
    if (now - keptAt > 5 * 60e3) { keptAt = now; keepNow().catch((err) => console.error('Copies failed:', err.message)); }
    evening(now).catch((err) => console.error('Commit look failed:', err.message));
    if (s.project && book.all().length) {
      if (title !== undefined && free() && !chatOpen()) { const say = book.working(title, now); if (say) send('act', { answer: say }); }
      // The day of a project or task: from 9 in the morning, when somebody is there.
      if (new Date(now).getHours() >= 9 && free() && here()) { const due = book.due(now); if (due.length) remind({ text: due.join('\n'), at: now, title: 'Project' }); }
    }
    if (s.render && now - looked >= 3000) {
      looked = now;
      try { for (const r of renders.feed(running(NAMES), now)) remind({ text: sayRender(r), at: now, title: 'Render', dance: true });
        // While it runs she waits with a cup of tea, now and then.
        const busy = renders.busy();
        if (busy && free() && !chatOpen()) {
          if (!rendering) { teaAt = now; send('act', { mood: 'happy', quiet: true, soft: true, say: 'Rendering... I will wait with a cup of tea!' }); setTimeout(() => { if (free()) send('act', { eat: '🍵' }); }, 5000); } else if (now - teaAt > 15 * 60e3) { teaAt = now; send('act', { eat: '🍵' }); }
          rendering = true;
        } else if (!busy) rendering = false;
      } catch (err) { console.error('Render watch failed:', err.message); }
    }
  }

  // ---- Files dropped on her
  let files = [];
  function take(list) {
    files = [...new Set(list.filter((f) => typeof f === 'string' && path.isAbsolute(f)))].slice(0, 200).map((file) => { try { const st = fs.statSync(file), folder = st.isDirectory(); return { file, folder, bytes: st.size, picture: !folder && PICTURE.test(file) && st.size < MOST }; } catch { return null; } }).filter(Boolean);
    return files.length;
  }
  const dropped = () => files.map((f, id) => ({ id, name: path.basename(f.file) || f.file, size: f.folder ? 'folder' : saySize(f.bytes), picture: f.picture }));
  const showDrop = () => open('drop', 'Files', null);
  ipcMain.on('dropped', (_e, list) => { if (Array.isArray(list) && take(list)) { send('act', { mood: 'surprised', quiet: true, soft: true, say: `I got ${files.length} file${files.length === 1 ? '' : 's'}! What should I do?` }); showDrop(); } });
  answer('drop', async (what, w) => {
    const f = files[Number(what.id)];
    try {
      switch (what.do) {
        case 'look': return dropped();
        case 'pick': { const r = await dialog.showOpenDialog(w, { title: 'Which files?', buttonLabel: 'These', properties: ['openFile', 'multiSelections'] }); if (!r.canceled) take(r.filePaths); return dropped(); }
        case 'read': return f?.picture ? await fs.promises.readFile(f.file) : null;
        case 'save': {
          if (!f?.picture || !['image/png', 'image/jpeg'].includes(what.type) || !(what.data instanceof Uint8Array) || !what.data.length) return null;
          const file = await savePicture(f.file, { size: [1920, 1280, 800].includes(what.size) ? what.size : 0, type: what.type }, what.data);
          return { name: path.basename(file), size: saySize(what.data.length), was: saySize(f.bytes) };
        }
        case 'zip': { if (!files.length) return null; const file = await zip(files.map((x) => x.file)); return { name: path.basename(file), size: saySize(fs.statSync(file).size) }; }
        case 'show': if (files[0]) shell.showItemInFolder(files[0].file); return null;
        default: return null;
      }
    } catch (err) { console.error('Dropped file failed:', err.message); return null; }
  });

  // ---- Room on the disks
  let child = null, found = null;
  function stopScan() { child?.kill(); child = null; }
  const showSpace = () => open('space', 'Free up space', null);
  const drives = async () => (await Promise.all('CDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(async (l) => { try { const s = await fs.promises.statfs(`${l}:\\`), all = s.blocks * s.bsize; return all ? { id: l, free: `${Math.round((s.bavail * s.bsize) / 2 ** 30)} GB`, part: 1 - s.bavail / s.blocks } : null; } catch { return null; } }))).filter(Boolean);
  const item = (f, id) => ({ id, name: path.basename(f.file), dir: path.dirname(f.file), size: saySize(f.size), bytes: f.size, kind: f.kind });
  // Every file gets a number; only numbers come back from the page.
  const result = () => { const all = found.big.map(item), n = all.length; let i = n; return { drive: found.drive, big: all, twice: found.twice.map((g) => g.map((f) => item(f, i++))) }; };
  const every = () => [...found.big, ...found.twice.flat()];
  answer('space', async (what, w) => {
    switch (what.do) {
      case 'drives': return { drives: await drives(), found: found && result() };
      case 'scan': {
        if (!/^[C-Z]$/.test(what.drive)) return null;
        stopScan(); found = null;
        const mine = child = utilityProcess.fork(path.join(__dirname, 'space-worker.js'), [], { serviceName: 'Friday space search' });
        return new Promise((done) => {
          mine.on('message', (m) => {
            if (mine !== child) return;
            if (m.tell) { if (!w.isDestroyed()) w.webContents.send('space', m.tell); return; }
            if (m.done) found = { drive: what.drive, ...m.done };
            stopScan(); done(m.done ? result() : null);
          });
          mine.on('exit', () => { if (mine === child) child = null; done(null); });
          mine.postMessage({ root: `${what.drive}:\\` });
        });
      }
      case 'show': { const f = found && every()[Number(what.id)]; if (f) shell.showItemInFolder(f.file); return null; }
      case 'trash': {
        if (!found || !Array.isArray(what.ids)) return null;
        const list = every(), seen = new Set(), picked = what.ids.map((i) => list[Number(i)]).filter((f) => f && !seen.has(f.file) && seen.add(f.file));
        const { ok, kept } = await mayGo(picked, found.twice), gone = new Set();
        let bytes = 0;
        for (const f of ok) { try { await shell.trashItem(f.file); gone.add(f.file); bytes += f.size; } catch (err) { console.error('Not moved to the bin:', err.message); kept.push(f); } }
        found.big = found.big.filter((f) => !gone.has(f.file)); found.twice = found.twice.map((g) => g.filter((f) => !gone.has(f.file))).filter((g) => g.length > 1);
        return { ...result(), gone: gone.size, size: saySize(bytes), kept: kept.length };
      }
      default: return null;
    }
  });
  return { show, told, tick, showDrop, showSpace, showTime, showSeries, askSeries, bangla, startItems, book, renders, save: () => { try { times.save(); } catch (err) { console.error('Times not saved:', err.message); } }, windows: () => Object.values(wins).filter(Boolean) };
}
module.exports = { createHelpers };
