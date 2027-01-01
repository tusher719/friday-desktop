// Word game: she mixes up the letters, you make the word. Five words in a round.
const WORDS = [
  ['rain', 'It falls from the clouds'], ['river', 'Water runs through it'], ['ocean', 'Ships cross it'], ['island', 'Land with water all around'], ['mountain', 'You climb it to the top'],
  ['desert', 'Sand, and very little rain'], ['forest', 'Full of trees'], ['rainbow', 'Seven colours after the rain'], ['moon', 'The soft light of the night'], ['star', 'It twinkles in the night sky'],
  ['snow', 'White and cold, it falls in winter'], ['umbrella', 'You open it in the rain'], ['garden', 'Flowers grow here'], ['flower', 'Bees love it'], ['butterfly', 'An insect with colourful wings'],
  ['elephant', 'Big ears and a trunk'], ['rabbit', 'Long ears, and it hops'], ['turtle', 'It walks slowly and carries its house'], ['penguin', 'A bird that swims but cannot fly'], ['kitten', 'A small Mochi'],
  ['tiger', 'A big cat with stripes'], ['monkey', 'It loves bananas'], ['chocolate', 'Sweet, and Friday loves it'], ['popcorn', 'You eat it at the cinema'], ['banana', 'Long, yellow and sweet'],
  ['mango', 'The king of fruits'], ['orange', 'A fruit and a colour'], ['lemon', 'Yellow and very sour'], ['noodles', 'Long, and you eat them with a fork or chopsticks'], ['sandwich', 'Something tasty between two slices of bread'],
  ['cookie', 'It goes well with milk'], ['breakfast', 'The first meal of the day'], ['guitar', 'It usually has six strings'], ['piano', 'It has black and white keys'], ['camera', 'It takes pictures'],
  ['bicycle', 'Two wheels and no engine'], ['rocket', 'It flies to space'], ['train', 'It runs on rails'], ['airplane', 'It flies above the clouds'], ['pencil', 'You write with it, and you can rub it out'],
  ['school', 'Friday has an outfit for it'], ['library', 'A quiet place full of books'], ['computer', 'Friday lives here'], ['keyboard', 'You are typing on it'], ['window', 'Friday likes to sit on top of it'],
  ['mouse', 'Friday chases it'], ['reminder', 'Friday rings you about it'], ['friend', 'What Friday is to you'], ['birthday', 'It comes once a year, with cake'], ['cricket', 'A game with a bat and a ball'],
  ['football', 'The most popular sport in the world'], ['chess', 'A board game with a king and a queen'], ['pillow', 'Your head rests on it'], ['blanket', 'It keeps you warm in bed'], ['dream', 'You see it while you sleep'],
  ['holiday', 'No work today'],
];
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
