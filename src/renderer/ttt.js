// Tic-tac-toe: you are X and begin, she is O.
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

function createTtt(random = Math.random) {
  let cells = Array(9).fill(null);
  const free = (c) => c.flatMap((v, i) => (v ? [] : [i]));
  const lineOf = (c) => LINES.find(([a, b, d]) => c[a] && c[a] === c[b] && c[a] === c[d]) || null;
  const over = () => { const line = lineOf(cells); return line ? { winner: cells[line[0]], line } : free(cells).length ? null : { winner: 'draw', line: [] }; };
  const finishes = (who) => free(cells).find((i) => lineOf(cells.map((v, n) => (n === i ? who : v))));
  function choose() {
    // She takes a win and mostly sees yours coming, but she can be beaten.
    const win = finishes('her');
    if (win !== undefined) return win;
    const block = finishes('you');
    if (block !== undefined && random() < 0.8) return block;
    const good = [4, 0, 2, 6, 8].filter((i) => !cells[i]);
    const from = good.length && random() < 0.65 ? good : free(cells);
    return from[Math.floor(random() * from.length)];
  }
  return {
    get cells() { return [...cells]; },
    over,
    you(i) { if (over() || !(i in cells) || cells[i]) return false; cells[i] = 'you'; return true; },
    her() { if (over()) return null; const i = choose(); cells[i] = 'her'; return i; },
    again() { cells = Array(9).fill(null); },
  };
}
if (typeof module !== 'undefined') module.exports = { createTtt };
