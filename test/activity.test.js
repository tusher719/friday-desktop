const test = require('node:test');
const assert = require('node:assert');
const { classify, needsTitle, createWatcher } = require('../src/activity');
const chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';

for (const [path, title, want] of [
  [chrome, 'Funny cats compilation - YouTube - Google Chrome', 'video'],
  [chrome, '(3) Tahsan - Alo (Lyrics) - YouTube - Google Chrome', 'music'],
  [chrome, 'তোমার জন্য | বাংলা গান - YouTube - Google Chrome', 'music'],
  [chrome, 'YouTube - Google Chrome', null],
  [chrome, 'thesis.pdf - Google Chrome', 'read'],
  [edge, 'Bangladesh - Wikipedia and 4 more pages - Personal - Microsoft\u200b Edge', 'read'],
  [edge, 'Cats - YouTube and 2 more pages - Personal - Microsoft\u200b Edge', 'video'],
  [chrome, 'Inbox - Gmail - Google Chrome', null],
  [chrome, 'Cats - YouTube - Google Chrome (Incognito)', null],
  [edge, 'Bangladesh - Wikipedia - [InPrivate] - Microsoft Edge', null],
  [chrome, 'statement.pdf - City Bank - Google Chrome', null],
  [chrome, 'Sign in - Netflix - Google Chrome', null],
  ['C:\\x\\Spotify.exe', 'Artcell - Oniket Prantor', 'music'],
  ['C:\\x\\Spotify.exe', 'Spotify Premium', null],
  ['C:\\x\\vlc.exe', 'film.mkv - VLC media player', 'video'],
  ['C:\\x\\vlc.exe', 'song.mp3 - VLC media player', 'music'],
  ['C:\\x\\WINWORD.EXE', '', 'read'],
  ['D:\\SteamLibrary\\steamapps\\common\\Hades\\Hades.exe', '', 'game'],
  ['C:\\Program Files\\Epic Games\\UE_5.4\\Engine\\Binaries\\Win64\\UnrealEditor.exe', '', 'design'],
  ['C:\\Users\\x\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe', '', 'code'],
  ['C:\\Program Files\\Adobe\\Photoshop.exe', '', 'design'],
  ['C:\\Program Files\\Unity\\Hub\\Editor\\Unity.exe', '', 'design'],
  ['C:\\Program Files\\Unity Hub\\Unity Hub.exe', '', null],
  ['C:\\Program Files (x86)\\Epic Games\\Launcher\\Portal\\EpicGamesLauncher.exe', '', null],
  ['C:\\Steam\\steamapps\\common\\Desktop Mate\\DesktopMate.exe', '', null],
  ['C:\\Windows\\notepad.exe', '', null],
  ['', '', null],
]) test(`activity: ${path.split('\\').pop()} "${title}" -> ${want}`, () => assert.strictEqual(classify(path, title), want));

test('titles are only wanted from browsers and players', () => {
  assert.ok(needsTitle(chrome) && needsTitle('C:\\x\\Spotify.exe'));
  for (const p of ['KeePass', 'WhatsApp', 'WINWORD', 'notepad', 'Code']) assert.ok(!needsTitle(`C:\\x\\${p}.exe`));
});

test('quick switches are ignored and her own window changes nothing', () => {
  const w = createWatcher();
  assert.deepStrictEqual([w.feed('read', 0), w.feed(null, 1000), w.feed('read', 2000), w.feed('read', 4000)], [undefined, undefined, undefined, undefined]);
  assert.strictEqual(w.feed('read', 4600), 'read');
  assert.strictEqual(w.feed(null, 5000), undefined);
  assert.strictEqual(w.feed(undefined, 20000), undefined);
  assert.strictEqual(w.feed(null, 21000), undefined);
  assert.strictEqual(w.feed(null, 26000), null);
});
