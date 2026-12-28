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
  const show = (id = null, tab = 'todo') => open('project', 'Project khata', { id, tab });
  answer('project', async (what, w) => {
    const now = Date.now(), id = Number(what.id), i = Number(what.index), text = String(what.text ?? '');
    let say = '', ok = true, made;
    switch (what.do) {
      case 'look': break;
      case 'add': made = book.add(text)?.id; ok = Boolean(made); break;
      case 'remove': ok = Boolean(book.remove(id)); break;
      case 'undo': made = book.undo()?.id; ok = Boolean(made); break;
      case 'task': ok = Boolean(book.addTask(id, text, now)); break;
      case 'tick': ok = Boolean(book.tick(id, i, Boolean(what.on), text)); if (ok && what.on && free()) send('act', { mood: 'happy', quiet: true, soft: true, say: 'Shabash! Ekta kaj kome gelo' }); break;
      case 'drop': ok = Boolean(book.dropTask(id, i, text)); break;
      case 'langs': ok = Boolean(book.setLangs(id, text)); break;
      case 'start': ok = Boolean(book.setStart(id, text, now)); if (!ok) say = 'Din ta bujhlam na. "tomorrow", "next friday" ba "5 january" likho'; break;
      case 'dir': {
        const p = book.get(id);
        if (!p) return null;
        const r = await dialog.showOpenDialog(w, { title: `${p.name} er folder kon ta?`, buttonLabel: 'Eta', defaultPath: p.dir && fs.existsSync(p.dir) ? p.dir : undefined, properties: ['openDirectory'] });
        if (!r.canceled && r.filePaths[0]) book.setDir(id, path.resolve(r.filePaths[0]));
        break;
      }
      case 'commit': {
        const p = book.get(id);
        if (!p?.dir) return { why: 'Age "Plan" tab e project er folder ta dekhiye dao.' };
        if (!fs.existsSync(p.dir)) return { why: 'Project er folder ta ekhon pacchi na.' };
        try { const r = await describe(p.dir); return r.why ? { why: WHY[r.why] } : r; } catch (err) { console.error('Commit message failed:', err.message); return { why: 'Git theke bodol gulo porte parlam na.' }; }
      }
      case 'copy': clipboard.writeText(text.slice(0, 20000)); return true;
      case 'pending': return pending();
      case 'apps': return { editors: editorList().map(({ id: e, name }) => ({ id: e, name })), apps: (await usable().catch(() => [])).map((a) => ({ id: a.AppID, name: a.Name })).sort((a, b) => a.name.localeCompare(b.name)) };
      case 'editor': ok = text === '' || editorList().some((e) => e.id === text); if (ok) book.setOpen(id, { editor: text }); break;
      case 'url': { const url = text.trim() ? webAddress(text) : ''; ok = url !== null; if (ok) book.setOpen(id, { url }); else say = 'Link ta thik moto likho, jemon localhost:3000'; break; }
      case 'app': {
        const p = book.get(id), now2 = (p?.open?.apps || []).filter((a) => a.id !== what.app), found2 = what.on && (await usable()).find((a) => a.AppID === what.app);
        ok = Boolean(p) && (!what.on || Boolean(found2)) && now2.length < 8;
        if (ok) book.setOpen(id, { apps: [...now2, ...(found2 ? [{ id: found2.AppID, name: found2.Name }] : [])] }); else say = 'Shobcheye beshi 8 ta app rakha jay';
        break;
      }
      case 'go': { const p = book.get(id); return p ? { say: await start(p) } : null; }
      case 'keep': ok = Boolean(book.setKeep(id, what.on)); if (ok && what.on) await keepNow().catch((err) => console.error('Copies failed:', err.message)); break;
      case 'copies': { const p = book.get(id); return p ? copies(p) : null; }
      case 'back': {
        const p = book.get(id), f = p && (await keeper.list(p)).find((x) => x.name === text), v = f?.versions.find((x) => x.at === what.at);
        if (!v || !p.dir || !fs.existsSync(p.dir)) return { say: 'Oi copy ta ba project er folder ta pelam na' };
        try { const to = await keeper.back(p, { name: f.name, version: v }); shell.showItemInFolder(to); return { say: `Ferot anlam: ${path.basename(to)}\nEkhonkar file ta jemon chilo temon-i ache.` }; } catch (err) { console.error('Not brought back:', err.message); return { say: 'Ferot ante parlam na' }; }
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
      show(); return `"${cmd.name}" name kono project khata e nei. Popup e add koro, tarpor "Chalu" tab e ki ki khulbe beche dao.`;
    }
    if (cmd.type === 'commit-left') {
      const n = Object.keys(await pending()).length;
      if (n) { show(); return `${n} ta project e commit baki, popup e dekho`; }
      return book.all().some((p) => p.dir) ? 'Kono project e commit baki nei. Shabash!' : 'Age project khata te project er folder dekhiye dao, "Plan" tab e.';
    }
    if (cmd.type === 'commit') {
      const all = book.all(), p = cmd.name ? book.find(cmd.name) : book.last() || (all.length === 1 ? all[0] : null);
      show(p?.id ?? null, 'commit');
      if (p) return `${p.name} er bodol dekhe commit message likhchi, popup e dekho`;
      return cmd.name ? `"${cmd.name}" name kono project khata e nei. Popup e add kore folder ta dekhiye dao.` : all.length ? 'Kon project er? Popup e beche nao' : 'Age project ta khata e add kore folder dekhiye dao.';
    }
    let p = book.find(cmd.name), fresh = false;
    if (!p) { if (cmd.type === 'project-left') return `"${cmd.name}" name kono project khata e nei. "project khata" likhe dekho.`; p = book.add(cmd.name); fresh = true; }
    if (!p) return 'Khata bhore geche, purono project muche nao.';
    const intro = fresh ? `Notun project "${p.name}" khata e tullam.\n` : '';
    if (cmd.type === 'project-task') {
      const t = book.addTask(p.id, cmd.text, now)?.tasks.at(-1);
      return t ? `${intro}${p.name}: "${t.text}" likhe rakhlam${t.due ? `\n${sayDue(t.due, now)} e mone koriye debo` : ''}` : 'Kaj ta ki, seta o likho';
    }
    if (cmd.type === 'project-plan') {
      if (cmd.due) book.setDay(p.id, cmd.due);
      if (cmd.langs) book.setLangs(p.id, cmd.langs);
      return `${intro}${p.name}: ${[cmd.due && `${sayDue(cmd.due, now)} e shuru`, cmd.langs && `${cmd.langs} diye`].filter(Boolean).join(', ')}. Mone rakhlam${cmd.due ? ', oi din mone koriye debo' : ''}.`;
    }
    show(p.id);
    const n = book.left(p).length;
    return n ? `${p.name} er ${n} ta kaj baki, popup e dekho` : `${p.name} er kono kaj baki nei`;
  }

  // ---- Starting a project
  let editors = null;
  const editorList = () => (editors ||= findEditors([path.join(app.getPath('appData'), 'Microsoft/Windows/Start Menu'), path.join(process.env.ProgramData || 'C:/ProgramData', 'Microsoft/Windows/Start Menu')], link));
  const usable = async () => (await actions.loadApps()).filter((a) => a.Name && a.AppID && !/uninstall|help|website|manual|documentation|readme/i.test(a.Name) && !/^https?:/i.test(a.AppID));
  const ready = (p) => Boolean(p.open?.editor || p.open?.url || p.open?.apps?.length);
  let starting = false;
  async function start(p) {
    if (!ready(p)) { show(p.id, 'open'); return `${p.name} er jonno ki ki khulbo? Popup e beche dao, porer bar ek kothay khulbe.`; }
    if (starting) return 'Khulchi to, ek minute';
    starting = true;
    try { return sayStart(p, await startProject(p, { editors: editorList(), apps: usable, count: windows.count, open: actions.startApp, browse: actions.openUrl })); } finally { starting = false; }
  }
  const startItems = () => { const list = book.all().filter(ready).slice(0, 12); return list.length ? [{ label: 'Project shuru koro', submenu: list.map((p) => ({ label: p.name.replace(/&/g, '&&'), click: async () => send('act', { answer: await start(p) }) })) }] : []; };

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
      send('act', { answer: `Commit baki:\n${list.slice(0, 2).map((p) => `${p.name.slice(0, 20)} ${left[p.id]} ta file`).join(', ')}${list.length > 2 ? ` ar aro ${list.length - 2} ta` : ''}\n"commit baki" likhle dekhabo` });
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
  const showTime = (tab = 'apps') => open('time', 'Koto somoy', { tab });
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
    if (!n) return { say: `${had?.show || 'Etar'} porer episode ta folder e pelam na` };
    const failed = await shell.openPath(n.file);
    if (failed) return { say: 'Eta chalate parlam na' };
    series.note(n.file, Date.now());
    return { ok: true, say: `${n.show} S${n.season} E${n.ep} chalalam` };
  }
  answer('series', async (what) => {
    const key = String(what.key ?? '');
    if (what.do === 'look') { if (settings().series) await series.look(); return { on: settings().series, list: (await series.list()).map((s) => ({ ...s, when: sayDay(s.at, Date.now()) })) }; }
    if (what.do === 'next') return playNext(key);
    if (what.do === 'drop') return series.drop(key);
    return null;
  });
  async function askSeries(name) {
    if (!name) { showSeries(); return 'Kon episode porjonto dekhecho, popup e dekho'; }
    if (settings().series) await series.look();
    const key = series.find(name);
    if (key) return (await playNext(key)).say;
    showSeries(); return `"${name}" name kono series pelam na, popup e dekho`;
  }

  // ---- The copied text to Bijoy or Unicode
  async function bangla(to) {
    const text = await clipboard.readText();
    if (!text.trim()) return 'Age Bangla lekha ta copy koro (Ctrl+C), tarpor abar bolo.';
    if (text.length > 50000) return 'Lekha ta onek boro, ektu kore copy koro.';
    if (to === 'bijoy' && !isUnicode(text)) return 'Copy kora lekhay Unicode Bangla pelam na.';
    if (to === 'unicode' && isUnicode(text)) return 'Eta to age thekei Unicode.';
    await clipboard.writeText(to === 'bijoy' ? toBijoy(text) : toUnicode(text));
    return to === 'bijoy' ? 'Bijoy korlam. Ctrl+V dao, ar font SutonnyMJ dio.' : 'Unicode korlam. Ctrl+V dilei hobe.';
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
          if (!rendering) { teaAt = now; send('act', { mood: 'happy', quiet: true, soft: true, say: 'Render cholche. Ami cha niye opekkha kori!' }); setTimeout(() => { if (free()) send('act', { eat: '🍵' }); }, 5000); } else if (now - teaAt > 15 * 60e3) { teaAt = now; send('act', { eat: '🍵' }); }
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
  const showDrop = () => open('drop', 'File', null);
  ipcMain.on('dropped', (_e, list) => { if (Array.isArray(list) && take(list)) { send('act', { mood: 'surprised', quiet: true, soft: true, say: `${files.length} ta file pelam! Ki korbo?` }); showDrop(); } });
  answer('drop', async (what, w) => {
    const f = files[Number(what.id)];
    try {
      switch (what.do) {
        case 'look': return dropped();
        case 'pick': { const r = await dialog.showOpenDialog(w, { title: 'Kon file gulo?', buttonLabel: 'Egulo', properties: ['openFile', 'multiSelections'] }); if (!r.canceled) take(r.filePaths); return dropped(); }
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
  const showSpace = () => open('space', 'Jayga', null);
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
        const mine = child = utilityProcess.fork(path.join(__dirname, 'space-worker.js'), [], { serviceName: 'Friday jayga khoja' });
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
