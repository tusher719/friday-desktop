const { parse } = require('./parser');
const { hello, dayName, span } = require('./moments');
const { sayLength, sayLeft } = require('./timer');
const { sayNumber } = require('./calc');
const { sayWhen, sayDate } = require('./when');
const { undone } = require('./friday/tidy-view');

const HELP = `Ami ja ja pari:
• hato / dourao / bosho / shuye thako / ghumao / uthe darao
• window er upore bosho / window er bhitore bosho / niche namo
• notepad er upore bosho / chrome er bhitore bosho
• sorry (raag korle)
• nacho, boi poro, game khelo, popcorn khao, code koro, chobi ako
• rock paper scissors / tic tac toe / memory / shobdo khela / lukochuri / chess kheli / cursor dhoro
• rong akashi / dark mode (popup er rong)
• chocolate khao / phuchka / ice cream / cha
• mochi ke ador koro / kole nao / namao / mach dao
• mochi r shathe ball kheli / tumi ball chhuro / ball rekhe dao
• pajama poro / jama bodlao / ki ki jama ache / dudh dao / murgi dao
• bondhutto (level dekhte) / achievement
• khushi hou / raag koro / kado / lojja pao / bhoy pao
• chrome kholo / downloads folder kholo
• chrome minimize koro / shob minimize koro
• chrome bondho koro (age confirm korbo)
• youtube e lofi song khojo
• volume 40 / volume barao / mute
• gaan thamao / gaan chalao / porer gaan / ager gaan / ki gaan cholche
• screenshot nao
• file khojo: report / report.pdf kothay (name diye khoje)
• shesh download kholo / shesh download dekhao
• work mode / work mode bodlao (kon app khulbe)
• project khata / website project er kaj: login page kal / website project er ki baki
• website project shukrobar shuru korbo React diye
• website er kaj shuru (editor, app ar browser eksathe khulbe)
• website er commit message likho / commit baki
• copy kora lekha bijoy koro / unicode koro
• kon app e koto somoy / series / Dark er porer episode
• file chhoto koro (ba file amar upore chharo) / jayga khali koro
• project khojo: website / yesterday ki ki korechi
• hishab (calculator) / stopwatch shuru / copy history
• brightness 60 / brightness komao
• weather Dhaka / kal brishti hobe? (internet lage)
• desktop gochao / download gochao (age dekhabo) / download ager moto koro
• folder gochao (je kono folder) / documents folder gochao
• pc status
• clipboard dekhao / copy koro: lekha / clipboard note rakho
• 5 min timer / cha 3 min timer / timer koto baki / timer bondho
• pomodoro shuru koro / pomodoro koto baki / pomodoro thamao
• amar jonmodin 5 march
• 250 * 12 koto / 15% of 800 / 800 er 15%
• koyta baje / aj koto tarikh
• pc lock koro
• ajker khobor / kaj: report lekha / kajer list / kaj 1 shesh / kaj 1 delete
• kaj: kal report joma / kaj: 5 january bill dewa (shei din Today tab e ashbe)
• backup rakho / backup ferot ano
• 10 min pore pani khabo mone koriyo
• bikal 5 tay meeting reminder / reminder dekhao / reminder 1 delete
• kal 5 tay / shukrobar shokal 10 tay / 5 january ... reminder
• 2 ghonta por por pani / 30 minute por por uthe hatbo
• shokal 9 ta theke raat 10 ta porjonto 2 ghonta por por pani
• 2 din por por gach e pani
• protidin 10 tay pani khabo mone koriyo / proti shukrobar 1 tay ...
• note: bazar korte hobe / note dekhao / note 1 delete
• 30 min pore pc bondho koro (age confirm korbo)`;

const CHAT = {
  hello: 'Hello! Ki korte pari bolo',
  how: 'Ami valo achi! Tumi kemon acho?',
  who: 'Ami Friday, tomar desktop assistant. Ami tomar PC tei thaki',
  called: 'Ji! Bolo, ki korte hobe?',
  night: 'Good Night! Bhalo kore ghumao',
  love: 'Eheh... tumio onek bhalo',
  thanks: 'Tomakeo dhonnobad!',
};

const ACTS = {
  walk: 'Thik ache, ektu hati', run: 'Douracchi!', sit: 'Boslam', lie: 'Ektu shuye thaki', stand: 'Uthe daralam!', sleep: 'Ghumate jai...',
  happy: 'Ami onek khushi!', sad: 'Amar mon kharap...', angry: 'Hmph! Raag korechi', shy: 'Eheh... lojja lage',
  surprised: 'Oma! Shotti?', scared: 'Bhoy lagche!', bored: 'Bore lagche...', sleepy: 'Haaai... ghum pacche',
};
const SULK = 'Hmph! Age sorry bolo';
const CHAT_MOOD = { called: 'happy', hello: 'happy', how: 'happy', day: 'happy', night: 'shy', who: 'shy', thanks: 'shy', love: 'shy' };

const duration = (s) => (s < 60 ? `${s} second` : span(Math.round(s / 60)));

const PLACE = { desktop: 'Desktop', downloads: 'Download folder', folder: 'Bacha folder' };
// `actions` is passed in so tests can check decisions without touching the PC.
function createBrain(actions, store) {
  const feel = (mood) => actions.act?.({ mood, quiet: true });
  let pending = null;

  async function handle(cmd) {
    switch (cmd.type) {
      case 'empty': return '';
      case 'help': return HELP;
      case 'chat':
        if (cmd.topic === 'night') { actions.act?.({ night: true }); return CHAT.night; }
        feel(CHAT_MOOD[cmd.topic]); return cmd.topic === 'day' ? hello(new Date().getHours()) : CHAT[cmd.topic];
      case 'game':
        if (actions.angry?.()) return SULK;
        if (cmd.which === 'hide') { actions.act({ game: 'hide' }); return 'Ami lukacchi, chokh bondho koro! Amake dekhle click koro.'; }
        actions.showGame(cmd.which);
        return { rps: 'Cholo! Je age 3 bar jitbe, shei winner', ttt: 'Cholo! Tumi, ami', memory: 'Cholo! Eki chobir jora khojo', word: 'Cholo! Okkhor gulo thik koro' }[cmd.which];
      case 'game-list': if (actions.angry?.()) return SULK; actions.showGame(); return 'Khela khullam, upor theke beche nao';
      case 'calc': { const n = sayNumber(cmd.value); return n === null ? 'Eta hishab kora jay na. Shunno diye bhag hocche na to?' : `= ${n}`; }
      case 'break': {
        if (cmd.minutes === undefined) { const m = actions.breakAfter(); return m ? `Ekhon ${span(m)} ektana kaj korle break nite boli. Bodlate likho "45 minute por por break".` : 'Ekhon break er kotha boli na. "45 minute por por break" likhle bolbo.'; }
        if (cmd.minutes && (cmd.minutes < 10 || cmd.minutes > 240)) return '10 minute theke 4 ghontar moddhe bolo';
        actions.setBreak(cmd.minutes);
        if (!cmd.minutes) return 'Accha, ar break er kotha bolbo na.';
        return `Thik ache, ${span(cmd.minutes)} ektana kaj korle break nite bolbo${actions.talks() ? '' : '\nTobe Setting > Friday nije ki ki korbe te "Somoy bujhe kotha bolbe" bondho ache, ota on koro.'}`;
      }
      case 'food': return actions.feed(cmd.what);
      case 'cat': return actions.careFor(cmd.what);
      case 'wear': return actions.angry?.() ? SULK : actions.wear(cmd.what);
      case 'friend': return actions.friendText();
      case 'play':
        if (actions.angry?.()) return SULK;
        actions.act({ play: cmd.what });
        return { read: 'Accha, boi niye boslam', music: 'Cholo nachi!', game: 'Controller ta koi... pailam!', video: 'Popcorn ready!', social: 'Ektu scroll kori!', code: 'Laptop khullam, code likhi!', design: 'Dekho ki aki!' }[cmd.what];
      case 'sorry': {
        const was = actions.angry?.();
        actions.act({ forgive: true });
        return was ? 'Hmm... thik ache, maaf korlam. Ar khocha dio na!' : 'Sorry keno? Ami to raag kori nai';
      }
      case 'rude': actions.act({ annoy: 3 }); return 'Ki bolle?!';
      case 'climb':
        if (actions.angry?.()) return SULK;
        if (cmd.where === 'down') return actions.climb('down') ? 'Namchi!' : 'Ami to nichei achi';
        if (cmd.name) {
          const app = cmd.name.replace(/^./, (c) => c.toUpperCase());
          return {
            going: cmd.where === 'top' ? `${app} er upore uthchi!` : `${app} er bhitore dhukchi!`, here: `Ami to ${app} ei boshe achi`,
            closed: `${app} to khola nei. Age "${cmd.name} kholo" likho.`, small: `${app} minimize kora ache. Oita age khule dao, tarpor bosbo`, busy: 'Ek minute, ektu por abar bolo',
            room: cmd.where === 'top' ? `${app} er upore bosar jayga pacchi na. Window ta ektu choto kore niche namao, ar onno window upore thakle shoriye dao.` : `${app} er bhitore jayga pacchi na. Onno window upore thakle shoriye dao.`,
          }[actions.climb(cmd.where, cmd.name)];
        }
        if (!actions.climb(cmd.where)) return 'Bosar moto kono window pelam na. Ekta window ektu choto kore, upore jayga rekhe dao.';
        return cmd.where === 'top' ? 'Uthchi!' : 'Bhitore dhukchi!';
      case 'act':
        if (actions.angry?.() && cmd.pose && cmd.pose !== 'sleep') return SULK;
        actions.act(cmd.pose ? { pose: cmd.pose } : { mood: cmd.mood, quiet: true });
        return ACTS[cmd.pose || cmd.mood];
      case 'app': {
        const name = await actions.openApp(cmd.name);
        return name ? `${name} khulchi` : `"${cmd.name}" namer kono app pelam na.`;
      }
      case 'find': actions.showFind({ tab: 'file', query: cmd.query }); return cmd.query ? `"${cmd.query}" khujchi, popup e dekho` : 'Popup e file er nam likho';
      case 'tool': if (cmd.turn) actions.watchTurn(cmd.turn); actions.showTool(cmd.tab); return { calc: 'Calculator khullam', watch: cmd.turn === 'start' ? 'Stopwatch shuru!' : cmd.turn ? 'Stopwatch thamalam' : 'Stopwatch khullam', clip: 'Ja ja copy korecho, popup e dekho' }[cmd.tab];
      case 'diary': actions.showFind({ tab: 'diary', back: cmd.back }); return `${['Today', 'Yesterday', '2 days ago'][cmd.back]} ki ki korecho, popup e dekho`;
      case 'project': actions.showFind({ tab: 'project', query: cmd.query }); return cmd.query ? `"${cmd.query}" folder khujchi, popup e dekho` : 'Tomar project gulo popup e dekho';
      case 'projects': actions.projects.show(); return 'Project khata khullam';
      case 'project-task': case 'project-plan': case 'project-left': case 'project-start': case 'commit': case 'commit-left': return actions.projects.told(cmd);
      case 'time': actions.projects.showTime(cmd.tab); return 'Kon app e koto somoy, popup e dekho';
      case 'series': return actions.projects.askSeries(cmd.name);
      case 'bangla': return actions.projects.bangla(cmd.to);
      case 'convert': actions.projects.showDrop(); return 'File beche nao, ba amar upore chhere dao';
      case 'space': actions.projects.showSpace(); return 'Kon drive dekhbo, popup e beche nao. Tumi bolle tobei muchbo.';
      case 'theme': return actions.paint(cmd.what);
      case 'chase': return actions.angry?.() ? SULK : actions.chase();
      case 'weather': return actions.weather(cmd);
      case 'brightness': {
        const l = await actions.brightness(cmd.action, cmd.value), ok = l.filter((n) => n >= 0);
        if (!ok.length) return 'Tomar monitor er brightness ami bodlate pari na. Monitor er button diye korte hobe.';
        const all = [...new Set(ok)];
        return `Brightness ${cmd.action === 'get' ? 'ekhon' : 'korlam'} ${all.length === 1 ? `${all[0]}%` : ok.map((n) => `${n}%`).join(', ')}${ok.length < l.length ? `\n${l.length - ok.length} ta monitor e pari ni.` : ''}`;
      }
      case 'last-download': return actions.lastDownload(cmd.show);
      case 'work': return actions.startWork();
      case 'work-edit': actions.showFind({ tab: 'work' }); return 'Work mode er app gulo popup e beche nao';
      case 'folder': await actions.openFolder(cmd.key); return `${cmd.key} folder khulchi`;
      case 'minimise': {
        const n = actions.minimise(cmd.name);
        if (!cmd.name) return n ? 'Shob window namiye dilam' : 'Khola kono window nei.';
        return n ? `${cmd.name} minimize korlam` : `"${cmd.name}" er khola window pelam na.`;
      }
      case 'close': {
        const n = actions.count(cmd.name);
        if (!n) return `"${cmd.name}" er khola window pelam na.`;
        pending = async () => (actions.close(cmd.name) ? `${cmd.name} bondho korchi. Save korte bolle oi window tei dekho.` : 'Ota to age e bondho hoye geche.');
        return `${cmd.name} er ${n} ta window bondho korbo? Save na kora kaj thakle age save koro. "ha" ba "na" likho.`;
      }
      case 'clipboard': {
        const text = (await actions.copied()).trim();
        return text ? `Clipboard e ache\n${text.length > 400 ? `${text.slice(0, 400)}...` : text}` : 'Clipboard e kono lekha nei.';
      }
      case 'tidy':
        actions.showTidy(cmd.where, cmd.at);
        if (cmd.where === 'folder' && !cmd.at) return 'Kon folder gochabo, popup e beche nao. Tumi bolle tobei shorabo.';
        return `${PLACE[cmd.where]} er list popup e dekho. Tumi bolle tobei shorabo.`;
      case 'tidy-undo': {
        const r = await actions.tidy.undo(cmd.where);
        if (!r) return 'Ek minute, ekhono gochacchi';
        if (!r.back && !r.gone && !r.left) return 'Ferot neyar moto kichu nei';
        return `${PLACE[cmd.where]}: ${undone(r)}`;
      }
      case 'copy': await actions.copy(cmd.text); return cmd.text ? 'Copy korlam. Ctrl+V dilei hobe.' : 'Clipboard khali korlam.';
      case 'clipboard-note': {
        const text = (await actions.copied()).trim();
        if (!text) return 'Clipboard e kono lekha nei.';
        store.addNote(text.slice(0, 2000));
        actions.did?.('note');
        return 'Clipboard er lekha note e rakhlam';
      }
      case 'timer': actions.lists.timer(cmd); return `Thik ache, ${sayLength(cmd.seconds)} por ghonta bajabo${cmd.label ? ` (${cmd.label})` : ''}\nThamate "timer bondho" likho.`;
      case 'timer-stop': { const n = actions.lists.stopTimers(); return n ? `${n > 1 ? `${n} ta timer` : 'Timer'} bondho korlam.` : 'Kono timer cholche na.'; }
      case 'timer-left': { const on = actions.lists.timers(); return on.length ? on.map((r) => `${r.text}: ar ${sayLeft(r.at - Date.now())}`).join('\n') : 'Kono timer cholche na. "5 min timer" likho.'; }
      case 'timer-help': return 'Koto somoy er timer? Emon likho: "5 min timer" ba "cha 3 min timer" (shobcheye beshi 24 ghonta).';
      case 'backup': return actions.backup();
      case 'backup-back': return actions.restore();
      case 'pomodoro': actions.pomodoro.start(cmd.minutes); return `Pomodoro shuru! ${cmd.minutes} minute mon diye kaj koro, ami chup thakbo.`;
      case 'pomodoro-stop': return actions.pomodoro.stop() ? 'Pomodoro thamalam.' : 'Kono Pomodoro cholche na.';
      case 'pomodoro-left': {
        const p = actions.pomodoro.left();
        return p ? `${p.phase === 'work' ? 'Kaj' : 'Break'}: ar ${p.minutes} minute (shesh hoyeche ${p.done} ta)` : 'Kono Pomodoro cholche na. "pomodoro shuru koro" likho.';
      }
      case 'birthday': store.set('birthday', { day: cmd.day, month: cmd.month }); return `Mone rakhlam: ${dayName(cmd)}`;
      case 'birthday-when': { const b = store.get('birthday'); return b ? `Tomar jonmodin ${dayName(b)}` : 'Kobe? Emon likho: "amar jonmodin 5 march"'; }
      case 'trophies': return actions.trophies();
      case 'url': await actions.openUrl(cmd.url); return `${cmd.label} khulchi`;
      case 'search': {
        const q = encodeURIComponent(cmd.query);
        await actions.openUrl(cmd.site === 'youtube' ? `https://www.youtube.com/results?search_query=${q}` : `https://www.google.com/search?q=${q}`);
        return `${cmd.site} e "${cmd.query}" khujchi`;
      }
      case 'volume': {
        const v = await actions.volume(cmd.action, cmd.value);
        return v.muted ? `Sound mute ache (volume ${v.level}%)` : `Volume ekhon ${v.level}%`;
      }
      case 'media': {
        const m = await actions.media(cmd.action);
        if (cmd.action === 'pause') return !m.playing ? 'Ekhon kono gaan cholche na.' : m.ok ? 'Gaan thamalam' : 'Eta thamate parlam na';
        if (!m.found) return 'Kono gaan khola nei. Age Spotify ba YouTube e ekta gaan chalao.';
        if (cmd.action === 'what') return m.title ? `${m.playing ? 'Ekhon cholche' : 'Thamano ache'}\n${m.title}${m.artist ? `\n${m.artist}` : ''}` : 'Gaan er nam ta pelam na.';
        if (cmd.action === 'play' && m.playing) return 'Gaan to cholchei';
        if (!m.ok) return cmd.action === 'play' ? 'Eta chalate parlam na' : 'Ei player e gaan bodlate parlam na';
        return { play: 'Gaan chalalam ▶️', next: 'Porer gaan', previous: 'Ager gaan' }[cmd.action];
      }
      case 'screenshot': return `Screenshot save korechi\n${await actions.screenshot()}`;
      case 'system': {
        const s = await actions.systemInfo();
        return `CPU: ${s.cpu}%\nRAM: ${s.ramUsed} / ${s.ramTotal} GB\n${s.gpu ? `GPU: ${s.gpu.load}%, ${s.gpu.heat}°C, ${s.gpu.used} / ${s.gpu.total} GB\n` : ''}Disk ${s.drive} ${s.diskFree} GB khali (mot ${s.diskTotal} GB)`;
      }
      case 'time': return `Ekhon ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
      case 'date': return `Today: ${sayDate(Date.now(), Date.now(), true)}`;
      case 'reminder': {
        store.addReminder(cmd.at, cmd.text, cmd.repeat);
        actions.did?.('reminder');
        if (['number', 'object'].includes(typeof cmd.repeat)) return `Thik ache, ${sayWhen(cmd).replace(/ \(.*/, '')} mone koriye debo: "${cmd.text}"\nProthom bar ${sayWhen({ at: cmd.at })} e. Bondho korte "reminder dekhao" likhe number dekho.`;
        return `Thik ache, ${sayWhen(cmd)} e mone koriye debo: "${cmd.text}"${cmd.named ? '\nDin bojhate chaile "shukrobar" likho, "Friday" to amar nam' : ''}`;
      }
      case 'reminder-every': return cmd.why === 'short' ? 'Eto ghono ghono parbo na. Kompokkhe 5 minute por por bolo.' : 'Eta thik bujhlam na "2 ghonta por por pani", "shokal 9 ta theke raat 10 ta porjonto 2 ghonta por por pani", "protidin 10 tay" ba "proti shukrobar 5 tay" pari.';
      case 'reminder-past': return 'Today oi somoy to par hoye geche. "tomorrow" likhe dao, ba onno somoy bolo.';
      case 'reminder-help': return 'Kokhon mone korabo? Emon likho:\n"10 min pore pani khabo mone koriyo" ba "kal bikal 5 tay meeting reminder" ba "protidin 10 tay pani khabo mone koriyo"';
      case 'reminder-list': actions.showList('reminder'); return 'Reminder er list khullam';
      case 'reminder-delete': {
        const r = store.removeReminder(cmd.number);
        return r ? `Muche dilam: "${r.text}"` : 'Kon ta muchbo? "reminder dekhao" likhe number dekho.';
      }
      case 'note': store.addNote(cmd.text); actions.did?.('note'); return 'Note rakhlam';
      case 'note-list': actions.showList('note'); return 'Note gulo khullam';
      case 'todo': { const r = actions.lists.add('todo', cmd.text); actions.showList('todo'); return `Kajer list e rakhlam: "${r?.text || cmd.text}"${r?.day ? `\n${r.day}` : ''}`; }
      case 'today': actions.showList('today'); return 'Today-r khobor khullam';
      case 'todo-list': actions.showList('todo'); return 'Kajer list khullam';
      case 'todo-done': {
        const t = actions.lists.tick(cmd.number - 1, true);
        return t ? `Tik dilam: "${t.text}"` : 'Oi number er kaj nei. "kajer list" likhe number dekho.';
      }
      case 'todo-delete': {
        const r = actions.lists.remove('todo', cmd.number - 1);
        return r ? `Muche dilam: "${r.item.text}"` : 'Oi number er kaj nei. "kajer list" likhe number dekho.';
      }
      case 'note-delete': {
        const n = store.removeNote(cmd.number);
        return n ? `Muche dilam: "${n.text}"` : 'Oi number er note nei.';
      }
      case 'lock': await actions.lock(); return 'PC lock korlam';
      case 'shutdown': {
        if (cmd.cannot === 'repeat') return 'Protidin nije nije PC bondho korte pari na. Ekbar er jonno bolo, jemon "raat 11 tay pc bondho koro".';
        if (cmd.cannot === 'past') return 'Oi somoy to par hoye geche. Abar somoy ta bolo.';
        const at = Date.now() + cmd.seconds * 1000, time = cmd.seconds < 300 ? '' : ` (${new Date(Math.round(at / 60e3) * 60e3).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })})`;
        const left = () => Math.max(30, Math.round((at - Date.now()) / 1000));
        pending = async () => { await actions.shutdown(cmd.seconds < 300 ? cmd.seconds : left()); return `${duration(cmd.seconds)} pore${time} PC bondho hobe. Save na kora kaj save kore rakho. Thamate "shutdown cancel" likho.`; };
        return `${duration(cmd.seconds)} pore${time} PC bondho korbo? "ha" ba "na" likho.`;
      }
      case 'shutdown-cancel': await actions.cancelShutdown(); return 'Shutdown batil korechi';
      default: return 'Eta ekhono bujhi na "help" likhle dekhabo ami ki ki pari.';
    }
  }

  return async function reply(text) {
    const cmd = parse(text);
    // A confirmation only counts as the very next message.
    const waiting = pending;
    pending = null;
    try {
      if (cmd.type === 'yes') return waiting ? await waiting() : 'Thik ache';
      if (cmd.type === 'no') return waiting ? 'Thik ache, korlam na.' : 'Accha';
      return await handle(cmd);
    } catch (err) {
      console.error(err);
      feel('sad');
      return cmd.type === 'shutdown-cancel' ? 'Kono shutdown cholchilo na.' : 'Kaj ta korte parlam na';
    }
  };
}

module.exports = { createBrain };
