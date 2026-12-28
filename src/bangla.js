// Bangla text between Bijoy (SutonnyMJ and other old fonts) and Unicode (Avro, web).
// Bijoy keeps letters in the order they are seen, Unicode in the order they are spoken.
const PAIRS = `ক K,খ L,গ M,ঘ N,ঙ O,চ P,ছ Q,জ R,ঝ S,ঞ T,ট U,ঠ V,ড W,ঢ X,ণ Y,ত Z,থ _,দ \`,ধ a,ন b,প c,ফ d,ব e,ভ f,ম g,য h,র i,ল j,শ k,ষ l,স m,হ n,\u09dc o,\u09dd p,\u09df q,ৎ r,
ক্ক °,ক্ট ±,ক্ত ³,ক্ব K¡,ক্ম K¥,ক্র µ,ক্ল K¬,ক্ষ ¶,ক্ষ্ম ²,ক্স ·,গ্ধ »,গ্ন Mœ,গ্ম M¥,গ্র MÖ,গ্ল Mø,ঘ্ন Nœ,ঙ্ক ¼,ঙ্ক্ষ •¶,ঙ্ক্ত •³,ঙ্খ •L,ঙ্গ ½,ঙ্ঘ •N,চ্চ ”P,চ্ছ ”Q,চ্ছ্ব ”Q¡,চ্ঞ ”T,
জ্জ ¾,জ্জ্ব ¾¡,জ্ঝ À,জ্ঞ Á,জ্ব R¡,ঞ্চ Â,ঞ্ছ Ã,ঞ্জ Ä,ঞ্ঝ Å,ট্ট Æ,ট্ব U¡,ট্ম U¥,ড্ড Ç,ণ্ট È,ণ্ঠ É,ণ্ড Ê,ণ্ব Y^,ণ্ণ Yœ,ত্ত Ë,ত্ত্ব Ë¡,ত্থ Ì,ত্ন Zœ,ত্ব Z¡,ত্ম Z¥,ত্র Î,থ্ব _¡,
দ্গ ˜M,দ্ঘ ˜N,দ্দ Ï,দ্ধ ×,দ্ব Ø,দ্ভ ™¢,দ্ম Ù,ধ্ব aŸ,ধ্ম a¥,ন্ট ›U,ন্ঠ Ú,ন্ড Û,ন্ত šÍ,ন্ত্ব šÍ¡,ন্ত্র š¿,ন্থ š’,ন্দ ›\`,ন্দ্ব ›Ø,ন্ধ Ü,ন্ন bœ,ন্ব š^,ন্ম b¥,ন্স Ý,
প্ট Þ,প্ত ß,প্ন cœ,প্প à,প্র cÖ,প্ল cø,প্স á,ফ্ল d¬,ব্জ â,ব্দ ã,ব্ধ ä,ব্ব eŸ,ব্ল eø,ভ্র å,ম্ন gœ,ম্প ¤ú,ম্ফ ç,ম্ব ¤^,ম্ভ ¤¢,ম্ভ্র ¤£,ম্ম ¤§,ম্ল ¤ø,
ল্ক é,ল্গ ê,ল্ট ë,ল্ড ì,ল্প í,ল্ফ î,ল্ব j¦,ল্ম j¥,ল্ল jø,শ্চ ð,শ্ছ ñ,শ্ন kœ,শ্ব k¦,শ্ম k¥,শ্র kÖ,শ্ল kø,ষ্ক ®‹,ষ্ক্র ®Œ,ষ্ট ó,ষ্ঠ ô,ষ্ণ ò,ষ্প ®ú,ষ্ফ õ,ষ্ম ®§,
স্ক ¯‹,স্ক্র ¯Œ,স্ট ÷,স্খ ö,স্ত ¯Í,স্ত্র ¯¿,স্থ ¯’,স্ন mœ,স্প ¯ú,স্ফ ù,স্ব ¯^,স্ম ¯§,স্ল mø,হ্ণ nè,হ্ন ý,হ্ম þ,হ্ল n¬,হ্ব nŸ`.split(/,\s*/).map((p) => { const i = p.indexOf(' '); return [p.slice(0, i), p.slice(i + 1)]; });
const TO = new Map(PAIRS);
const VOWELS = { আ: 'Av', অ: 'A', ই: 'B', ঈ: 'C', উ: 'D', ঊ: 'E', ঋ: 'F', এ: 'G', ঐ: 'H', ও: 'I', ঔ: 'J', 'ং': 's', 'ঃ': 't', 'ঁ': 'u', '।': '|', '“': 'Ò', '”': 'Ó', '‘': 'Ô', '’': 'Õ', '–': 'Ñ', '—': 'Ñ' };
const DIGITS = '০১২৩৪৫৬৭৮৯';
// With a vowel sign some letters have a form of their own.
const WHOLE = { 'রু': 'iæ', 'রূ': 'iƒ', 'গু': '¸', 'শু': 'ï', 'হু': 'û', 'হৃ': 'ü', 'ন্তু': 'š‘', 'স্তু': '¯‘' };
const LOW = /[কছটডঢতফভঝ\u09dc]$/; // letters whose sign below stands further to the side
const C = '[ক-হ\u09dc\u09dd\u09dfৎ]';
const fold = (text) => text.normalize('NFC').replace(/\u09a1\u09bc/g, '\u09dc').replace(/\u09a2\u09bc/g, '\u09dd').replace(/\u09af\u09bc/g, '\u09df').replace(/\u09c7\u09be/g, '\u09cb').replace(/\u09c7\u09d7/g, '\u09cc');

function shape(cluster) {
  if (TO.has(cluster)) return TO.get(cluster);
  if (cluster.endsWith('্য')) return `${shape(cluster.slice(0, -2))}¨`;
  if (cluster.endsWith('্র')) return `${shape(cluster.slice(0, -2))}${/[পগশ]$/.test(cluster.slice(0, -2)) ? 'Ö' : /ফ$/.test(cluster.slice(0, -2)) ? '«' : 'ª'}`;
  // The longest known part first; what cannot be joined gets a visible hasanta.
  const parts = cluster.split('্');
  for (let n = parts.length - 1; n > 0; n--) { const head = parts.slice(0, n).join('্'); if (TO.has(head)) return `${TO.get(head)}&${shape(parts.slice(n).join('্'))}`; }
  return cluster;
}
function toBijoy(input) {
  const text = fold(input).replace(/র[\u200c\u200d]্য/g, '\ue001').replace(/[\u200b-\u200d]/g, '');
  const syllable = new RegExp(`(র্(?=${C}))?(${C}(?:্${C})*|\ue001)(্(?!${C}))?([\u09be-\u09cc])?(ঁ)?`, 'g');
  let out = '', at = 0;
  const plain = (s) => [...s].map((c) => VOWELS[c] ?? (DIGITS.includes(c) ? String(DIGITS.indexOf(c)) : c)).join('');
  for (const m of text.matchAll(syllable)) {
    const before = text.slice(at, m.index), [all, reph, body, stop, sign = '', moon] = m, start = !/[\u0980-\u09ff\ue001]$/.test(text.slice(0, m.index)) || /।$/.test(before);
    out += plain(before); at = m.index + all.length;
    let core = body === '\ue001' ? 'i¨' : shape(body), front = '', after = '';
    if ('েো\u09cc'.includes(sign) && sign) front = start ? '†' : '‡';
    if (sign === 'ৈ') front = start ? 'ˆ' : '‰';
    if (sign === 'ি') front = 'w';
    if ('াো'.includes(sign) && sign) after = 'v';
    if (sign === '\u09cc') after = 'Š';
    if (sign === 'ী') after = 'x';
    if ('ুূৃ'.includes(sign) && sign) { if (WHOLE[body + sign]) core = WHOLE[body + sign]; else after = { 'ু': LOW.test(body) ? 'z' : 'y', 'ূ': LOW.test(body) ? '‚' : '~', 'ৃ': LOW.test(body) ? '…' : '„' }[sign]; }
    out += front + core + (stop ? '&' : '') + (reph ? '©' : '') + after + (moon ? 'u' : '');
  }
  return out + plain(text.slice(at));
}

const REPH = '\ue000';
// Everything Bijoy writes, also the parts that only stand before or behind another letter.
const FROM = new Map([...PAIRS.map(([u, b]) => [b, u]), ...Object.entries(WHOLE).map(([u, b]) => [b, u]), ...Object.entries(VOWELS).map(([u, b]) => [b, u]), ...[...DIGITS].map((d, i) => [String(i), d]),
  ...Object.entries({ v: 'া', w: 'ি', x: 'ী', y: 'ু', z: 'ু', '–': 'ু', '“': 'ু', '~': 'ূ', 'ƒ': 'ূ', '‚': 'ূ', '„': 'ৃ', '…': 'ৃ', '†': 'ে', '‡': 'ে', 'ˆ': 'ৈ', '‰': 'ৈ', 'Š': '\u09d7', '©': REPH, '&': '্\u200c', '¨': '্য', 'ª': '্র', '«': '্র', 'Ö': '্র', 'i¨': 'র\u200d্য', 'i“': 'রু', 'ÿ': 'ক্ষ', 'n…': 'হৃ', 'Ñ': '–',
    '¤': 'ম্', '®': 'ষ্', '¯': 'স্', '”': 'চ্', '•': 'ঙ্', '˜': 'দ্', '™': 'দ্', 'š': 'ন্', '›': 'ন্', '‹': '্ক', 'Œ': '্ক্র', 'Í': '্ত', '—': '্ত', '‘': '্তু', '’': '্থ', '¿': '্ত্র', 'œ': '্ন', '¡': '্ব', '¦': '্ব', 'Ÿ': '্ব', '^': '্ব', '§': '্ম', '¥': '্ম', '¢': '্ভ', '£': '্ভ্র', '¬': '্ল', '\u00ad': '্ল', 'ø': '্ল', 'ú': '্প', 'è': '্ণ' })]);
const LONGEST = Math.max(...[...FROM.keys()].map((k) => k.length));
function toUnicode(input) {
  let s = '';
  for (let i = 0; i < input.length;) {
    let n = Math.min(LONGEST, input.length - i);
    while (n > 0 && !FROM.has(input.slice(i, i + n))) n--;
    s += n ? FROM.get(input.slice(i, i + n)) : input[i];
    i += n || 1;
  }
  s = s.replace(/্\u200c?্/g, '্');
  const cluster = `${C}\u200d?(?:্${C})*`;
  return s.replace(new RegExp(`([িেৈ])(${cluster})(${REPH})?`, 'g'), '$2$3$1').replace(new RegExp(`(${cluster})([\u09be-\u09cc\u09d7ঁ]*)${REPH}`, 'g'), 'র্$1$2').replace(/\ue000/g, 'র্')
    .replace(/\u09c7(ঁ?)\u09be/g, '\u09cb$1').replace(/\u09c7(ঁ?)\u09d7/g, '\u09cc$1').replace(/্\u200c(?=\s|$|[^\u0980-\u09ff])/g, '্');
}
const isUnicode = (text) => /[\u0980-\u09ff]/.test(text);
// Which way to go is seen from the text itself.
const change = (text) => (isUnicode(text) ? { to: 'bijoy', text: toBijoy(text) } : { to: 'unicode', text: toUnicode(text) });
module.exports = { toBijoy, toUnicode, isUnicode, change };
