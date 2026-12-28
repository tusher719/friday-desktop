// What kind of song is playing: 'sad', 'dj', 'rock', 'happy' or 'soft'. Decided from how it
// sounds (renderer/hear.js) and from words in its title. The title is only compared here,
// never stored or passed on.
const WORDS = [
  ['dj', /\bdj\b|\bedm\b|\bclub\b|\bparty\b|\bremix\b|\btrance\b|\btechno\b|\bdubstep\b|bass ?boost|non ?stop|\bdance\b|\bitem song\b|ডিজে|রিমিক্স|নাচ/i],
  ['rock', /\bmetal\b|\brock\b|\bpunk\b|headbang|\bheavy\b|\bartcell\b|\bwarfaze\b|\bmetallica\b|slipknot|linkin park|\bnirvana\b|rammstein|রক\b|মেটাল/i],
  ['sad', /\bsad\b|\bkosto\b|\bkoster\b|\bdukkho\b|\bduk(h)?er\b|\bbiroho\b|\bbirohe\b|\bbedona\b|\bkanna\b|broken|heart ?break|break ?up|\balone\b|\blonely\b|\bcry(ing)?\b|\btears?\b|\bjudai\b|\bbewafa\b|কষ্ট|দুঃখ|বিরহ|বেদনা|কান্না|একা/i],
  ['soft', /\blo-?fi\b|acoustic|unplugged|relax|\bcalm\b|\bpiano\b|\bsleep\b|\bghazal\b|rabindra|nazrul|\bnasheed\b|\bromantic\b|instrumental|রবীন্দ্র|নজরুল|গজল|প্রেম/i],
];
const ARTISTS = [
  ['dj', /garrix|skrillex|\bavicii\b|ti[eë]sto|guetta|alan walker|marshmello|dj snake|hardwell|swedish house|armin van|calvin harris|chainsmokers|\bzedd\b|deadmau5|\bmashup\b|box kapano|\bnucleya\b/i],
  ['rock', /ac\/?dc|system of a down|iron maiden|black sabbath|green day|disturbed|aurthohin|guns n.? roses|foo fighters|evanescence|arbovirus|cryptic fate|megadeth|slayer|pantera|\bkorn\b|\bnemesis\b|\bmotorhead\b|avenged sevenfold|bring me the horizon|আর্টসেল|ওয়ারফেজ|অর্থহীন/i],
  ['soft', /yiruma|einaudi|norah jones|\bstudy\b|meditation|\bflute\b|\bguitar\b|\bvocals only\b|সঙ্গীত|সংগীত|গীতি|\bgeeti\b|\bsangeet\b/i],
  ['sad', /arijit|\badele\b|lewis capaldi|sam smith|tanveer evan|tum hi ho|channa mereya|agar tum saath|oporadhi|let her go|someone like you|\bhurt\b|\bmad world\b|fix you|mon kharap|\bviraha?\b|\bbiraha?\b|অপরাধী|মন খারাপ/i],
];
const among = (list, title) => (list.find(([, words]) => words.test(title)) || [null])[0];
const hintOf = (title) => among(WORDS, title) || among(ARTISTS, title);
// How much the title counts against the sound: "DJ remix" says more than who plays.
const trust = (title) => (among(WORDS, title) ? 9 : 5);

// Learnt from the numbers of real songs of each kind (only the numbers were kept): how far each number
// speaks for it. Whether a calm song is a sad one cannot be heard; for that the title is needed.
const NUMBERS = [(s) => s.kick, (s) => s.hit, (s) => s.regular, (s) => Math.log(s.rough + 0.01), (s) => s.deep, (s) => Math.min(s.swing, 9), (s) => s.bright / 1000, (s) => s.minor, (s) => s.still];
const MODEL = /*MODEL*/{ mean: [1.991, 1.828, 0.4, -2.248, 0.36, 3.644, 2.229, -0.045, 0.596], spread: [0.969, 0.701, 0.178, 0.912, 0.189, 1.868, 0.656, 0.164, 0.149],
  kinds: [['dj', [0.01, 0.47, 0.3, 0.3, 0.28, -0.09, 1.23, 0.3, -0.08, -0.44]],
    ['rock', [-0.03, -0.61, -0.58, 1.36, 0.17, -0.26, -0.4, 0.04, 0.23, 0.04]],
    ['happy', [0.74, 0.15, 0.43, -0.26, -0.19, 0.2, -0.23, 0.05, -0.34, 0.23]],
    ['calm', [-0.71, -0.01, -0.14, -1.4, -0.25, 0.15, -0.6, -0.38, 0.19, 0.17]]] }/*END*/;
const ramp = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));
// How likely each kind is, 0 to 1.
function scores(s, hint = null, times = 1) {
  const x = NUMBERS.map((f, i) => Math.max(-3, Math.min(3, (f(s) - MODEL.mean[i]) / MODEL.spread[i])));
  const e = MODEL.kinds.map(([, w]) => Math.exp(w.reduce((a, v, i) => a + v * (i < x.length ? x[i] : 1), 0))), all = e.reduce((a, b) => a + b);
  const { calm, ...loud } = Object.fromEntries(MODEL.kinds.map(([kind], i) => [kind, e[i] / all])), sad = s.minor > 0.1 ? 0.6 : 0.4;
  const p = { ...loud, sad: calm * sad, soft: calm * (1 - sad) };
  if (hint) { p[hint] = p[hint] * times + 0.02 * times; const sum = Object.values(p).reduce((a, b) => a + b); for (const k of Object.keys(p)) p[k] /= sum; }
  return p;
}

function createSongs() {
  let title = '', hint = null, kind = null, smooth = null, other = null, since = 0, fresh = 0;
  const reset = () => { smooth = null; other = null; since = 0; };
  return {
    get kind() { return kind; },
    // Another title is another song: she listens afresh. True when it changed.
    title(text, now) {
      const t = String(text).replace(/^\(\d+\)\s*/, ''); // "(3) ..." counts messages, not songs
      if (t === title) return false;
      title = t; hint = hintOf(t); reset(); fresh = now;
      return true;
    },
    // Returns the kind when it changed, undefined otherwise. `s`: from hear.js, or null.
    feed(s, now) {
      if (!s && !hint) return undefined;
      const heard = s ? scores(s, hint, trust(title)) : { [hint]: 1 };
      smooth = smooth ? Object.fromEntries(Object.entries(heard).map(([k, v]) => [k, (smooth[k] ?? v) * 0.8 + v * 0.2])) : heard;
      const [next, score] = Object.entries(smooth).sort((a, b) => b[1] - a[1])[0];
      if (next === kind) { other = null; return undefined; }
      // A quiet part does not make it another song.
      if (next !== other) { other = next; since = now; }
      const wait = kind === null || now - fresh < 35000 ? 2500 : 8000;
      if (now - since < wait || (kind && smooth[kind] > score - 0.08)) return undefined;
      kind = next; other = null;
      return kind;
    },
    clear() { title = ''; hint = null; kind = null; reset(); },
  };
}
// Whether it is music at all and not someone talking: music has no pauses, its tones stand
// still for a moment and it often has a beat. 0 to 1.
const musical = (s) => 0.4 * ramp(s.gaps, 0.22, 0.04) + 0.3 * ramp(s.swing, 9, 4.5) + 0.3 * Math.max(ramp(s.still, 0.22, 0.5), ramp(s.regular, 0.3, 0.65));
function createJudge() {
  let is = false, since = null;
  return {
    get music() { return is; },
    feed(s, now) {
      const v = s ? musical(s) : 0.5, other = is ? v < 0.4 : v > 0.65;
      if (!other) since = null; else since ??= now;
      if (since !== null && now - since >= (is ? 9000 : 3000)) { is = !is; since = null; }
      return is;
    },
    clear() { is = false; since = null; },
  };
}
module.exports = { createJudge, musical, createSongs, hintOf, scores };
