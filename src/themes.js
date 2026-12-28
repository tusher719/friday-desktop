// The colours of the chat and the popups. What each one looks like is in renderer/theme.css.
const THEMES = [['golapi', 'Golapi'], ['lal', 'Lal'], ['komla', 'Komla rong'], ['shobuj', 'Shobuj'], ['akashi', 'Akashi'], ['beguni', 'Beguni'], ['coffee', 'Coffee'], ['raat', 'Raat (kalo)']];
const known = (id) => THEMES.some(([t]) => t === id);
const WORDS = { golapi: 'golapi|pink|গোলাপি', lal: 'lal|red|লাল', komla: 'komla|orange|কমলা', shobuj: 'shobuj|sobuj|green|সবুজ', akashi: 'akashi|nil|neel|blue|আকাশি|নীল', beguni: 'beguni|purple|violet|বেগুনি', coffee: 'coffee|badami|brown|কফি|বাদামি', raat: 'kalo|black|dark|raat|raater|কালো|রাতের' };
const IS = 'rong|color|colour|theme|mode|রং|রঙ|থিম';
// "rong nil koro", "nil theme", "dark mode": an id, 'list', 'next', or null.
function askedTheme(text) {
  if (new RegExp(`^(?:ki ki |kon kon |কি কি )?(?:rong|color|colour|theme|রং|রঙ|থিম)(?: ?(?:gulo|gula))?(?: (?:ache|dekhao|list|আছে|দেখাও))?$`).test(text)) return 'list';
  if (new RegExp(`^(?:onno |ektu )*(?:rong|color|colour|theme|রং|রঙ|থিম)(?: ?(?:ta|টা))? (?:bodlao|change|change koro|বদলাও)$`).test(text)) return 'next';
  for (const [id, words] of Object.entries(WORDS)) if (new RegExp(`^(?:(?:chat|popup) ?(?:er|r)? )?(?:(?:${IS})(?: ?(?:ta|টা))? (?:${words})|(?:${words}) (?:${IS}))(?: (?:koro|kore dao|dao|on koro|lagao|করো|দাও))?$`).test(text)) return id;
  return null;
}
module.exports = { THEMES, known, askedTheme };
