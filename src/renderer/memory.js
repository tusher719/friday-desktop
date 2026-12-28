// Memory: twelve cards, six pairs. You begin; a pair counts for who finds it and gives another turn.
const PICTURES = ['cat', 'flower', 'leaf', 'ball', 'moon', 'cone', 'house', 'melon'] // drawn by icons.js;
const KEEPS = 0.6; // how many of the cards she sees stay in her head

function createMemory(random = Math.random) {
  let cards, up, turn, score;
  const known = new Map(); // her head: card -> picture
  const mix = (list) => { for (let i = list.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [list[i], list[k]] = [list[k], list[i]]; } return list; };
  const any = (list) => list[Math.floor(random() * list.length)];
  const shut = () => cards.flatMap((c, i) => (c.by || up.includes(i) ? [] : [i]));
  const game = {
    again() {
      const six = mix([...PICTURES]).slice(0, 6);
      cards = mix([...six, ...six]).map((picture) => ({ picture, by: null }));
      up = []; turn = 'you'; score = { you: 0, her: 0 }; known.clear();
    },
    get cards() { return cards.map((c, i) => ({ by: c.by, picture: c.by || up.includes(i) ? c.picture : null })); },
    get turn() { return turn; },
    get score() { return { ...score }; },
    get open() { return up.length; },
    // Turns a card over; false when that is not possible now.
    flip(i, who) {
      if (who !== turn || up.length > 1 || !shut().includes(i)) return false;
      up.push(i);
      if (random() < KEEPS) known.set(i, cards[i].picture);
      return true;
    },
    // After the second card: a pair is taken, others are closed again and the turn passes.
    settle() {
      if (up.length < 2) return null;
      const [a, b] = up, pair = cards[a].picture === cards[b].picture;
      if (pair) { cards[a].by = cards[b].by = turn; score[turn] += 1; known.delete(a); known.delete(b); } else turn = turn === 'you' ? 'her' : 'you';
      up = [];
      return pair;
    },
    // The card she wants next: only from what she has seen herself.
    pick() {
      const free = shut(), mates = (i) => free.find((k) => k !== i && known.get(k) === known.get(i));
      if (up.length) { const mate = free.find((k) => known.get(k) === cards[up[0]].picture); return mate ?? any(free.filter((k) => !known.has(k)).length ? free.filter((k) => !known.has(k)) : free); }
      const sure = free.find((i) => known.has(i) && mates(i) !== undefined), fresh = free.filter((k) => !known.has(k));
      return sure ?? any(fresh.length ? fresh : free);
    },
    over() { return score.you + score.her < 6 ? null : score.you === score.her ? 'draw' : score.you > score.her ? 'you' : 'her'; },
  };
  game.again();
  return game;
}
if (typeof module !== 'undefined') module.exports = { createMemory };
