// Guesses what the user is doing from the app in front. Titles are needed only for
// browsers and media players; they are looked at here and never stored or passed on.
const BROWSERS = new Set(['chrome', 'msedge', 'firefox', 'brave', 'opera', 'vivaldi', 'comet']);
const MUSIC = new Set(['spotify', 'itunes', 'applemusic', 'aimp', 'winamp', 'musicbee', 'foobar2000']);
const VIDEO = new Set(['vlc', 'kmplayer', 'kmplayer64', 'potplayer', 'potplayermini', 'potplayermini64', 'mpc-hc', 'mpc-hc64', 'mpc-be64', 'mpv', 'wmplayer', 'microsoft.media.player', 'video.ui', 'netflix']);
const READERS = new Set(['winword', 'acrobat', 'acrord32', 'sumatrapdf', 'foxitpdfreader', 'foxitreader', 'pdfxedit', 'kindle', 'calibre', 'ebook-viewer', 'wps', 'wpspdf']);
const GAMES = new Set(['cs2', 'csgo', 'valorant-win64-shipping', 'league of legends', 'fortniteclient-win64-shipping', 'robloxplayerbeta', 'minecraft.windows', 'gta5', 'dota2', 'pubg', 'tslgame', 'r5apex', 'fifa23', 'fc24', 'fc25', 'fc26', 'efootball', 'genshinimpact']);
const CODE = new Set(['code', 'code - insiders', 'cursor', 'windsurf', 'antigravity', 'antigravity ide', 'devenv', 'idea64', 'pycharm64', 'webstorm64', 'phpstorm64', 'clion64', 'rider64', 'goland64', 'studio64', 'sublime_text', 'notepad++', 'zed', 'eclipse', 'netbeans64']);
const DESIGN = new Set(['photoshop', 'illustrator', 'indesign', 'afterfx', 'adobe premiere pro', 'lightroom', 'figma', 'figma beta', 'blender', 'maya', '3dsmax', 'cinema 4d', 'zbrush', 'unity', 'unrealeditor', 'ue4editor', 'godot', 'krita', 'gimp-2.10', 'gimp-3', 'inkscape', 'coreldrw', 'd5 render', 'd5render', 'sketchup', 'lumion', 'acad', 'revit', 'rhino', 'arcmap', 'arcgispro', 'qgis-bin', 'resolve', 'mspaint', 'canva']);
const GAME_FOLDER = /\\(steamapps\\common|epic games|riot games|xboxgames|gog galaxy\\games|gog games|ea games|ubisoft game launcher\\games)\\/i;
const NOT_A_GAME = /\\(launcher|directxredist|riot client|wallpaper_engine|desktop mate|blender|obs studio|steamvr|ue_[^\\]*|unrealengine[^\\]*)\\/i;

const PRIVATE = /incognito|inprivate|private browsing|\(private\)|ইনকগনিটো|\bbank|banking|bkash|বিকাশ|\bnagad\b|নগদ|ব্যাংক|paypal|payoneer|\bwallet\b|checkout|payment|password|passcode|\botp\b|log ?in\b|sign ?in\b|লগ ?ইন/i;
const SONG = /\b(songs?|lyrics?|lyrical|music|audio|gaan|gan|remix|ost|soundtrack|album|playlist|lo-?fi|karaoke|unplugged|dj|mashup|slowed|reverb|coke studio|official (?:music |lyrical |lyric )?(?:video|audio)|nasheed|ghazal|rabindra ?sangeet|nazrul ?geeti)\b|গান|সঙ্গীত|সংগীত|গজল|♪|🎵|🎶/i;
const AUDIO_FILE = /\.(mp3|flac|wav|m4a|ogg|opus|aac|wma)\b/i;
const MUSIC_SITE = /youtube music|spotify|soundcloud|jiosaavn|gaana/i;
const VIDEO_SITE = /\S.* - youtube$|netflix|prime video|twitch|bongo ?bd|chorki|hoichoi|bilibili|vimeo|disney\+/i;
const SOCIAL_SITE = /\binstagram\b|\bfacebook\b|\btiktok\b|\bthreads\b|\bpinterest\b|\breddit\b|^x\b.* \/ x$| \/ x$/i;
const READING_SITE = /\.pdf\b|wikipedia|উইকিপিডিয়া|\| medium$|substack|prothom ?alo|প্রথম আলো|bdnews24|the daily star|bbc (news|বাংলা)|wattpad|goodreads|project gutenberg|arxiv|google docs/i;
const TALK = /trailer|teaser|vlog|\bnews\b|tutorial|how to|\bepisode\b|\bep ?\.? ?\d|natok|\bmovie\b|full film|review|podcast|highlights|gameplay|unboxing|interview|cartoon|\bwaz\b|lecture|\bclass\b|খবর|সংবাদ|নাটক|ওয়াজ|পর্ব|সিনেমা/i;
const BROWSER_NAME = /( and \d+ more pages?)?( [-–—] (personal|profile \d+|work))?( [-–—] )(google chrome|microsoft\W? edge|mozilla firefox|brave|opera|vivaldi|comet)$/i;

const nameOf = (path) => path.split('\\').pop().replace(/\.exe$/i, '').toLowerCase();
// Browsers whose window title does not reveal a private window.
const hidesPrivacy = (path) => { const n = nameOf(path); return BROWSERS.has(n) && n !== 'msedge' && n !== 'firefox'; };
const needsTitle = (path) => { const n = nameOf(path); return BROWSERS.has(n) || MUSIC.has(n) || VIDEO.has(n); };

// A YouTube video that may well be a song: only its sound can tell.
const isBrowser = (path) => BROWSERS.has(nameOf(path));
const couldBeSong = (title) => /\S.* - youtube\b/i.test(title) && !TALK.test(title) && !PRIVATE.test(title);
// path: the program's full path. title: '' unless needsTitle(path).
// Returns 'read', 'game', 'music', 'video', 'social', 'code', 'design' or null.
function classify(path, title = '') {
  if (!path) return null;
  const name = nameOf(path);
  if (BROWSERS.has(name)) {
    if (PRIVATE.test(title)) return null;
    const page = title.replace(/[\u200b\u200e\u200f]/g, '').replace(BROWSER_NAME, '').trim();
    if (MUSIC_SITE.test(page)) return 'music';
    if (VIDEO_SITE.test(page)) return SONG.test(page) ? 'music' : 'video';
    if (SOCIAL_SITE.test(page)) return 'social';
    return READING_SITE.test(page) ? 'read' : null;
  }
  if (name === 'spotify') return / - /.test(title) ? 'music' : null; // shows the song only while playing
  if (MUSIC.has(name)) return 'music';
  if (VIDEO.has(name)) return AUDIO_FILE.test(title) ? 'music' : 'video';
  if (READERS.has(name)) return 'read';
  if (CODE.has(name)) return 'code';
  if (DESIGN.has(name)) return 'design';
  if (GAMES.has(name) || (GAME_FOLDER.test(path) && !NOT_A_GAME.test(path))) return 'game';
  return null;
}

// Ignores quick switches between windows. feed() returns the new activity when it
// changes and undefined otherwise. Feed undefined to leave things as they are.
function createWatcher({ start = 2500, stop = 5000 } = {}) {
  let current = null;
  let next = null;
  let since = 0;
  return {
    get current() { return current; },
    feed(kind, now) {
      if (kind === undefined || kind === current) { next = current; return undefined; }
      if (kind !== next) { next = kind; since = now; }
      if (now - since < (kind ? start : stop)) return undefined;
      current = kind;
      return kind;
    },
  };
}

module.exports = { isBrowser, couldBeSong, classify, needsTitle, hidesPrivacy, createWatcher };
