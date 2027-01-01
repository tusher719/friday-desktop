const { parse } = require('./parser');
const { hello, dayName, span } = require('./moments');
const { sayLength, sayLeft } = require('./timer');
const { sayNumber } = require('./calc');
const { sayWhen, sayDate } = require('./when');
const { undone } = require('./friday/tidy-view');

const HELP = `Things I understand:
• walk / run / sit / lie down / sleep / stand up
• sit on the window / sit inside the window / come down
• sit on notepad / sit inside chrome
• sorry (when I am angry)
• dance, read a book, play video games, eat popcorn, write code, draw
• rock paper scissors / tic tac toe / memory / word game / hide and seek / chess / catch the cursor
• blue theme / dark mode / change theme
• eat chocolate / eat a wrap / ice cream / tea
• pet mochi / pick up mochi / put mochi down / give mochi fish
• play ball with mochi / throw the ball / put the ball away
• wear pajamas / change clothes / show clothes / give mochi milk
• friendship (our level) / achievements
• be happy / be angry / cry / be shy / be scared
• open chrome / open downloads folder
• minimize chrome / minimize all
• close chrome (I ask first)
• search youtube for lofi music
• volume 40 / volume up / mute
• pause music / play music / next song / previous song / what song is this
• take a screenshot
• find file report / where is report.pdf (I search by name)
• open last download / show last download
• work mode / change work mode (which apps it opens)
• project book / website project task: login page tomorrow / website project left
• start website project on monday with React
• start website project (opens its editor, apps and browser)
• commit message for website / pending commits
• convert copied text to bijoy / convert copied text to unicode (Bangla)
• screen time / series / next episode of Dark
• shrink a file (or drop a file on me) / free up space
• find project website / what did i do yesterday
• calculator / start stopwatch / copy history
• brightness 60 / brightness down
• weather London / will it rain tomorrow? (needs internet)
• tidy desktop / tidy downloads (I show you first) / undo downloads
• tidy a folder (any folder) / tidy documents folder
• pc status
• show clipboard / copy: text / save clipboard as note
• 5 min timer / tea 3 min timer / timer left / stop timer
• start pomodoro / pomodoro left / stop pomodoro
• my birthday is 5 march
• 250 * 12 / 15% of 800
• what time is it / what is the date
• lock pc
• today / task: write report / task list / task 1 done / delete task 1
• task: send report tomorrow / task: pay bill 5 january (shown in the Today tab on that day)
• make a backup / restore backup
• remind me to drink water in 10 minutes
• meeting at 5 pm reminder / show reminders / delete reminder 1
• remind me tomorrow at 5 pm ... / on monday at 10 am ... / 5 january ...
• drink water every 2 hours / stretch every 30 minutes
• drink water every 2 hours from 9 am to 10 pm
• water the plants every 2 days
• remind me every day at 10 am to drink water / every monday at 1 pm ...
• break every 45 minutes / no breaks
• note: buy milk / show notes / delete note 1
• shut down the pc in 30 minutes (I ask first)`;

const CHAT = {
  hello: 'Hello! Tell me what you need',
  how: 'I am doing great! How are you?',
  who: 'I am Friday, your desktop assistant. I live right here on your PC',
  called: 'Yes! What can I do for you?',
  night: 'Good night! Sleep well',
  love: 'Hehe... you are really sweet too',
  thanks: 'You are welcome!',
};

const ACTS = {
  walk: 'Okay, a little walk', run: 'Running!', sit: 'Sitting down', lie: 'Let me lie down a bit', stand: 'I am up!', sleep: 'Going to sleep...',
  happy: 'I am so happy!', sad: 'I feel sad...', angry: 'Hmph! I am angry', shy: 'Hehe... I am shy',
  surprised: 'Oh my! Really?', scared: 'I am scared!', bored: 'I am bored...', sleepy: 'Yawn... so sleepy',
};
const SULK = 'Hmph! Say sorry first';
const CHAT_MOOD = { called: 'happy', hello: 'happy', how: 'happy', day: 'happy', night: 'shy', who: 'shy', thanks: 'shy', love: 'shy' };

const duration = (s) => (s < 60 ? `${s} second${s === 1 ? '' : 's'}` : span(Math.round(s / 60)));

const PLACE = { desktop: 'Desktop', downloads: 'Downloads folder', folder: 'Chosen folder' };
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
        if (cmd.which === 'hide') { actions.act({ game: 'hide' }); return 'I am going to hide, close your eyes! Click me when you find me.'; }
        actions.showGame(cmd.which);
        return { rps: 'Let us play! First to 3 wins', ttt: 'Let us play! You first, then me', memory: 'Let us play! Find the matching pairs', word: 'Let us play! Put the letters in order' }[cmd.which];
      case 'game-list': if (actions.angry?.()) return SULK; actions.showGame(); return 'Games are open, pick one at the top';
      case 'calc': { const n = sayNumber(cmd.value); return n === null ? 'I cannot work that out. Are you dividing by zero?' : `= ${n}`; }
      case 'break': {
        if (cmd.minutes === undefined) { const m = actions.breakAfter(); return m ? `I suggest a break after ${span(m)} of work. To change it, type "break every 45 minutes".` : 'I am not reminding you about breaks. Type "break every 45 minutes" and I will.'; }
        if (cmd.minutes && (cmd.minutes < 10 || cmd.minutes > 240)) return 'Pick something between 10 minutes and 4 hours';
        actions.setBreak(cmd.minutes);
        if (!cmd.minutes) return 'Okay, no more break reminders.';
        return `Okay, I will suggest a break after ${span(cmd.minutes)} of work${actions.talks() ? '' : '\nBut "Talk now and then" is off in Settings > What Friday does by herself. Please turn it on.'}`;
      }
      case 'food': return actions.feed(cmd.what);
      case 'cat': return actions.careFor(cmd.what);
      case 'wear': return actions.angry?.() ? SULK : actions.wear(cmd.what);
      case 'friend': return actions.friendText();
      case 'play':
        if (actions.angry?.()) return SULK;
        actions.act({ play: cmd.what });
        return { read: 'Okay, time for a book', music: 'Let us dance!', game: 'Where is the controller... found it!', video: 'Popcorn is ready!', social: 'Just a little scrolling!', code: 'Laptop open, time to code!', design: 'Look what I am drawing!' }[cmd.what];
      case 'sorry': {
        const was = actions.angry?.();
        actions.act({ forgive: true });
        return was ? 'Hmm... okay, I forgive you. No more poking!' : 'Sorry for what? I am not angry';
      }
      case 'rude': actions.act({ annoy: 3 }); return 'What did you say?!';
      case 'climb':
        if (actions.angry?.()) return SULK;
        if (cmd.where === 'down') return actions.climb('down') ? 'Coming down!' : 'I am already down here';
        if (cmd.name) {
          const app = cmd.name.replace(/^./, (c) => c.toUpperCase());
          return {
            going: cmd.where === 'top' ? `Climbing onto ${app}!` : `Going inside ${app}!`, here: `I am already sitting on ${app}`,
            closed: `${app} is not open. Type "open ${cmd.name}" first.`, small: `${app} is minimized. Open it up first, then I will sit there`, busy: 'One minute, ask me again in a moment',
            room: cmd.where === 'top' ? `There is no room on top of ${app}. Make the window a bit smaller and move it down, and move away any window covering it.` : `There is no room inside ${app}. Move away any window covering it.`,
          }[actions.climb(cmd.where, cmd.name)];
        }
        if (!actions.climb(cmd.where)) return 'I cannot find a window to sit on. Make a window a bit smaller and leave some room above it.';
        return cmd.where === 'top' ? 'Climbing up!' : 'Going inside!';
      case 'act':
        if (actions.angry?.() && cmd.pose && cmd.pose !== 'sleep') return SULK;
        actions.act(cmd.pose ? { pose: cmd.pose } : { mood: cmd.mood, quiet: true });
        return ACTS[cmd.pose || cmd.mood];
      case 'app': {
        const name = await actions.openApp(cmd.name);
        return name ? `Opening ${name}` : `I could not find an app called "${cmd.name}".`;
      }
      case 'find': actions.showFind({ tab: 'file', query: cmd.query }); return cmd.query ? `Searching for "${cmd.query}", see the popup` : 'Type the file name in the popup';
      case 'tool': if (cmd.turn) actions.watchTurn(cmd.turn); actions.showTool(cmd.tab); return { calc: 'Calculator is open', watch: cmd.turn === 'start' ? 'Stopwatch started!' : cmd.turn ? 'Stopwatch stopped' : 'Stopwatch is open', clip: 'Everything you copied is in the popup' }[cmd.tab];
      case 'diary': actions.showFind({ tab: 'diary', back: cmd.back }); return `What you did ${['today', 'yesterday', '2 days ago'][cmd.back]} is in the popup`;
      case 'project': actions.showFind({ tab: 'project', query: cmd.query }); return cmd.query ? `Looking for the folder "${cmd.query}", see the popup` : 'Your projects are in the popup';
      case 'projects': actions.projects.show(); return 'The project book is open';
      case 'project-task': case 'project-plan': case 'project-left': case 'project-start': case 'commit': case 'commit-left': return actions.projects.told(cmd);
      case 'app-time': actions.projects.showTime(cmd.tab); return 'Time spent in each app is in the popup';
      case 'series': return actions.projects.askSeries(cmd.name);
      case 'bangla': return actions.projects.bangla(cmd.to);
      case 'convert': actions.projects.showDrop(); return 'Choose files, or drop them on me';
      case 'space': actions.projects.showSpace(); return 'Choose a drive in the popup. I delete nothing until you say so.';
      case 'theme': return actions.paint(cmd.what);
      case 'chase': return actions.angry?.() ? SULK : actions.chase();
      case 'weather': return actions.weather(cmd);
      case 'brightness': {
        const l = await actions.brightness(cmd.action, cmd.value), ok = l.filter((n) => n >= 0);
        if (!ok.length) return 'I cannot change the brightness of your monitor. Please use the buttons on it.';
        const all = [...new Set(ok)];
        return `Brightness ${cmd.action === 'get' ? 'is' : 'set to'} ${all.length === 1 ? `${all[0]}%` : ok.map((n) => `${n}%`).join(', ')}${ok.length < l.length ? `\nIt did not work on ${l.length - ok.length} monitor${l.length - ok.length === 1 ? '' : 's'}.` : ''}`;
      }
      case 'last-download': return actions.lastDownload(cmd.show);
      case 'work': return actions.startWork();
      case 'work-edit': actions.showFind({ tab: 'work' }); return 'Choose the work mode apps in the popup';
      case 'folder': await actions.openFolder(cmd.key); return `Opening the ${cmd.key} folder`;
      case 'minimise': {
        const n = actions.minimise(cmd.name);
        if (!cmd.name) return n ? 'All windows are minimized' : 'There are no open windows.';
        return n ? `Minimized ${cmd.name}` : `I could not find an open window of "${cmd.name}".`;
      }
      case 'close': {
        const n = actions.count(cmd.name);
        if (!n) return `I could not find an open window of "${cmd.name}".`;
        pending = async () => (actions.close(cmd.name) ? `Closing ${cmd.name}. If it asks you to save, look at its window.` : 'It is already closed.');
        return `Close ${n} window${n === 1 ? '' : 's'} of ${cmd.name}? Save your work first. Type "yes" or "no".`;
      }
      case 'clipboard': {
        const text = (await actions.copied()).trim();
        return text ? `On the clipboard:\n${text.length > 400 ? `${text.slice(0, 400)}...` : text}` : 'There is no text on the clipboard.';
      }
      case 'tidy':
        actions.showTidy(cmd.where, cmd.at);
        if (cmd.where === 'folder' && !cmd.at) return 'Choose a folder in the popup. I move nothing until you say so.';
        return `${PLACE[cmd.where]}: the list is in the popup. I move nothing until you say so.`;
      case 'tidy-undo': {
        const r = await actions.tidy.undo(cmd.where);
        if (!r) return 'One minute, I am still tidying';
        if (!r.back && !r.gone && !r.left) return 'There is nothing to put back';
        return `${PLACE[cmd.where]}: ${undone(r)}`;
      }
      case 'copy': await actions.copy(cmd.text); return cmd.text ? 'Copied. Press Ctrl+V to paste.' : 'The clipboard is empty now.';
      case 'clipboard-note': {
        const text = (await actions.copied()).trim();
        if (!text) return 'There is no text on the clipboard.';
        store.addNote(text.slice(0, 2000));
        actions.did?.('note');
        return 'Saved the clipboard text as a note';
      }
      case 'timer': actions.lists.timer(cmd); return `Okay, I will ring in ${sayLength(cmd.seconds)}${cmd.label ? ` (${cmd.label})` : ''}\nType "stop timer" to stop it.`;
      case 'timer-stop': { const n = actions.lists.stopTimers(); return n ? `Stopped ${n > 1 ? `${n} timers` : 'the timer'}.` : 'No timer is running.'; }
      case 'timer-left': { const on = actions.lists.timers(); return on.length ? on.map((r) => `${r.text}: ${sayLeft(r.at - Date.now())} left`).join('\n') : 'No timer is running. Type "5 min timer".'; }
      case 'timer-help': return 'How long should the timer be? For example: "5 min timer" or "tea 3 min timer" (24 hours at most).';
      case 'backup': return actions.backup();
      case 'backup-back': return actions.restore();
      case 'pomodoro': actions.pomodoro.start(cmd.minutes); return `Pomodoro started! Focus for ${cmd.minutes} minute${cmd.minutes === 1 ? '' : 's'}, I will stay quiet.`;
      case 'pomodoro-stop': return actions.pomodoro.stop() ? 'Pomodoro stopped.' : 'No Pomodoro is running.';
      case 'pomodoro-left': {
        const p = actions.pomodoro.left();
        return p ? `${p.phase === 'work' ? 'Work' : 'Break'}: ${p.minutes} minute${p.minutes === 1 ? '' : 's'} left (${p.done} done)` : 'No Pomodoro is running. Type "start pomodoro".';
      }
      case 'birthday': store.set('birthday', { day: cmd.day, month: cmd.month }); return `I will remember: ${dayName(cmd)}`;
      case 'birthday-when': { const b = store.get('birthday'); return b ? `Your birthday is ${dayName(b)}` : 'When is it? For example: "my birthday is 5 march"'; }
      case 'trophies': return actions.trophies();
      case 'url': await actions.openUrl(cmd.url); return `Opening ${cmd.label}`;
      case 'search': {
        const q = encodeURIComponent(cmd.query);
        await actions.openUrl(cmd.site === 'youtube' ? `https://www.youtube.com/results?search_query=${q}` : `https://www.google.com/search?q=${q}`);
        return `Searching ${cmd.site} for "${cmd.query}"`;
      }
      case 'volume': {
        const v = await actions.volume(cmd.action, cmd.value);
        return v.muted ? `The sound is muted (volume ${v.level}%)` : `Volume is ${v.level}%`;
      }
      case 'media': {
        const m = await actions.media(cmd.action);
        if (cmd.action === 'pause') return !m.playing ? 'Nothing is playing right now.' : m.ok ? 'Music paused' : 'I could not pause this one';
        if (!m.found) return 'No music is open. Start a song in Spotify or YouTube first.';
        if (cmd.action === 'what') return m.title ? `${m.playing ? 'Now playing' : 'Paused'}\n${m.title}${m.artist ? `\n${m.artist}` : ''}` : 'I could not find the name of the song.';
        if (cmd.action === 'play' && m.playing) return 'The music is already playing';
        if (!m.ok) return cmd.action === 'play' ? 'I could not play this one' : 'I cannot change songs in this player';
        return { play: 'Music is on ▶️', next: 'Next song', previous: 'Previous song' }[cmd.action];
      }
      case 'screenshot': return `Screenshot saved\n${await actions.screenshot()}`;
      case 'system': {
        const s = await actions.systemInfo();
        return `CPU: ${s.cpu}%\nRAM: ${s.ramUsed} / ${s.ramTotal} GB\n${s.gpu ? `GPU: ${s.gpu.load}%, ${s.gpu.heat}°C, ${s.gpu.used} / ${s.gpu.total} GB\n` : ''}Disk ${s.drive} ${s.diskFree} GB free (of ${s.diskTotal} GB)`;
      }
      case 'time': return `It is ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
      case 'date': return `Today: ${sayDate(Date.now(), Date.now(), true)}`;
      case 'reminder': {
        store.addReminder(cmd.at, cmd.text, cmd.repeat);
        actions.did?.('reminder');
        if (['number', 'object'].includes(typeof cmd.repeat)) return `Okay, I will remind you: "${cmd.text}"\n${sayWhen(cmd).replace(/ \(.*/, '')}. First time: ${sayWhen({ at: cmd.at })}.\nTo stop it, type "show reminders".`;
        return `Okay, I will remind you: "${cmd.text}"\n${sayWhen(cmd)}${cmd.named ? '\nIf you meant the day, type "on friday". "Friday" alone is my name' : ''}`;
      }
      case 'reminder-every': return cmd.why === 'short' ? 'That is too often for me. At least 5 minutes apart, please.' : 'I did not quite get that. I know "every 2 hours drink water", "drink water every 2 hours from 9 am to 10 pm", "every day at 10 am" or "every monday at 5 pm".';
      case 'reminder-past': return 'That time has already passed today. Add "tomorrow", or pick another time.';
      case 'reminder-help': return 'When should I remind you? For example:\n"remind me to drink water in 10 minutes", "meeting tomorrow at 5 pm reminder" or "remind me every day at 10 am to drink water"';
      case 'reminder-list': actions.showList('reminder'); return 'Your reminders are open';
      case 'reminder-delete': {
        const r = store.removeReminder(cmd.number);
        return r ? `Deleted: "${r.text}"` : 'Which one should I delete? Type "show reminders" to see the numbers.';
      }
      case 'note': store.addNote(cmd.text); actions.did?.('note'); return 'Note saved';
      case 'note-list': actions.showList('note'); return 'Your notes are open';
      case 'todo': { const r = actions.lists.add('todo', cmd.text); actions.showList('todo'); return `Added to your tasks: "${r?.text || cmd.text}"${r?.day ? `\n${r.day}` : ''}`; }
      case 'today': actions.showList('today'); return 'Here is your day';
      case 'todo-list': actions.showList('todo'); return 'Your task list is open';
      case 'todo-done': {
        const t = actions.lists.tick(cmd.number - 1, true);
        return t ? `Done: "${t.text}"` : 'There is no task with that number. Type "task list" to see the numbers.';
      }
      case 'todo-delete': {
        const r = actions.lists.remove('todo', cmd.number - 1);
        return r ? `Deleted: "${r.item.text}"` : 'There is no task with that number. Type "task list" to see the numbers.';
      }
      case 'note-delete': {
        const n = store.removeNote(cmd.number);
        return n ? `Deleted: "${n.text}"` : 'There is no note with that number.';
      }
      case 'lock': await actions.lock(); return 'PC locked';
      case 'shutdown': {
        if (cmd.cannot === 'repeat') return 'I cannot shut down the PC every day by myself. Ask me for one time, like "shut down the pc at 11 pm".';
        if (cmd.cannot === 'past') return 'That time has already passed. Please give me another time.';
        const at = Date.now() + cmd.seconds * 1000, time = cmd.seconds < 300 ? '' : ` (${new Date(Math.round(at / 60e3) * 60e3).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })})`;
        const left = () => Math.max(30, Math.round((at - Date.now()) / 1000));
        pending = async () => { await actions.shutdown(cmd.seconds < 300 ? cmd.seconds : left()); return `The PC will shut down in ${duration(cmd.seconds)}${time}. Save your work. To stop it, type "cancel shutdown".`; };
        return `Shut down the PC in ${duration(cmd.seconds)}${time}? Type "yes" or "no".`;
      }
      case 'shutdown-cancel': await actions.cancelShutdown(); return 'Shutdown cancelled';
      default: return 'I do not understand that yet. Type "help" to see what I can do.';
    }
  }

  return async function reply(text) {
    const cmd = parse(text);
    // A confirmation only counts as the very next message.
    const waiting = pending;
    pending = null;
    try {
      if (cmd.type === 'yes') return waiting ? await waiting() : 'Okay';
      if (cmd.type === 'no') return waiting ? 'Okay, I will not.' : 'Okay';
      return await handle(cmd);
    } catch (err) {
      console.error(err);
      feel('sad');
      return cmd.type === 'shutdown-cancel' ? 'No shutdown was planned.' : 'I could not do that';
    }
  };
}

module.exports = { createBrain };
