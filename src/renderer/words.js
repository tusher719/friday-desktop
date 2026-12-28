// Word game: she mixes up the letters, you make the word. Five words in a round.
const WORDS = [
  ['phuchka', 'Tok-jhal, rastar pasher khabar'], ['biral', 'Mochi o eta'], ['chocolate', 'Mishti, Friday r khub priyo'], ['icecream', 'Thanda ar mishti'], ['brishti', 'Akash theke pore'], ['chata', 'Brishtite lage'],
  ['shapla', 'Bangladesh er jatiyo phul'], ['ilish', 'Padma r mach'], ['golap', 'Lal phul, kanta ache'], ['nodi', 'Pani boye jay'], ['pahar', 'Khub uchu jayga'], ['shomudro', "Cox's Bazar e ache"], ['rickshaw', 'Tin chakar gari'], ['nouka', 'Nodi te chole'],
  ['chandni', 'Rater narom alo'], ['tara', 'Rater akashe jole'], ['surjo', 'Diner alo dey'], ['pakhi', 'Akashe ore'], ['projapoti', 'Rongin danar poka'], ['haati', 'Boro kan ar shur ache'], ['khorgosh', 'Lomba kan, laf dey'], ['kochchop', 'Khub aste hate'],
  ['bondhu', 'Friday tomar eta'], ['kolom', 'Lekha jay'], ['school', 'Friday r jama o er'], ['computer', 'Friday ekhane thake'], ['keyboard', 'Ekhon eta diye likhcho'], ['mouse', 'Eta diye Friday ke dhoro'], ['window', 'Friday er upore bose'],
  ['reminder', 'Friday mone koriye dey'], ['cricket', 'Bat ar ball er khela'], ['football', 'Pa diye khele'], ['guitar', 'Char ba chhoy tar er bajna'], ['gaan', 'Shunle Friday nache'], ['cinema', 'Popcorn niye dekhe'], ['mango', 'Fol er raja, English e'], ['kathal', 'Jatiyo fol'],
  ['lichu', 'Choto lal-khosha r fol'], ['tormuj', 'Bhitore lal, baire shobuj'], ['biriyani', 'Biye barir khabar'], ['khichuri', 'Brishtir diner khabar'], ['pitha', 'Shiter khabar'], ['kombol', 'Shite gaye dey'], ['ghum', 'Raat hole ashe'],
  ['shopno', 'Ghumer moddhe dekhe'], ['rongdhonu', 'Shat rong er'], ['boishakh', 'Bangla bochorer prothom mash'], ['dhaka', 'Rajdhani'], ['sylhet', 'Cha bagan er jayga'], ['sundarban', 'Bagh er bari'],
].filter(([w]) => w.length > 3);
const ROUND = 5;

function createWords(random = Math.random) {
  let left = [], word, hint, letters, shown, number, points, open;
  const mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; } return list; };
  const game = {
    get now() { return { letters: [...letters], hint, number, of: ROUND, points, most: ROUND * 2, open, start: word.slice(0, shown) }; },
    next() {
      if (number >= ROUND) { number = 0; points = 0; }
      if (!left.length) left = mix(WORDS.map((_, i) => i));
      [word, hint] = WORDS[left.pop()];
      do letters = mix([...word]); while (letters.join('') === word);
      shown = 0; open = true; number += 1;
    },
    // 'right', 'letters' when it is made of other letters, or 'wrong'.
    guess(text) {
      const said = String(text).toLowerCase().replace(/[^a-z]/g, '');
      if (!open || !said) return null;
      if (said === word) { points += shown ? 1 : 2; open = false; return 'right'; }
      return [...said].sort().join('') === [...word].sort().join('') ? 'wrong' : 'letters';
    },
    // One more letter from the front, never the whole word.
    help() { if (open && shown < word.length - 2) shown += 1; return word.slice(0, shown); },
    skip() { if (!open) return null; open = false; return word; },
    get answer() { return open ? null : word; },
    get last() { return number >= ROUND && !open; },
  };
  number = 0; points = 0;
  game.next();
  return game;
}
if (typeof module !== 'undefined') module.exports = { createWords, WORDS };
