// Chess: you are white and begin, she is black. Squares 0 to 63, a8 first; capital letters are white.
const START_BOARD = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const STEPS = { n: [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]] };
STEPS.q = STEPS.k = [...STEPS.b, ...STEPS.r];
const WORTH = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const isWhite = (p) => p !== '.' && p < 'a';
const mine = (p, white) => p !== '.' && isWhite(p) === white;

function attacked(b, at, byWhite) {
  const x = at % 8, y = at >> 3, own = (c) => (byWhite ? c.toUpperCase() : c);
  const see = (dx, dy) => { const X = x + dx, Y = y + dy; return X >= 0 && X < 8 && Y >= 0 && Y < 8 ? b[Y * 8 + X] : null; };
  const py = byWhite ? 1 : -1; // a white pawn stands below what it takes
  if (see(-1, py) === own('p') || see(1, py) === own('p')) return true;
  if (STEPS.n.some(([dx, dy]) => see(dx, dy) === own('n')) || STEPS.k.some(([dx, dy]) => see(dx, dy) === own('k'))) return true;
  for (const kind of ['b', 'r']) for (const [dx, dy] of STEPS[kind]) for (let n = 1; n < 8; n++) {
    const p = see(dx * n, dy * n);
    if (p === null) break;
    if (p !== '.') { if (p === own(kind) || p === own('q')) return true; break; }
  }
  return false;
}
const inCheck = (s, white = s.white) => attacked(s.b, s.b.indexOf(white ? 'K' : 'k'), !white);

function play(s, m) {
  const b = s.b.slice(), p = b[m.from], low = p.toLowerCase(), took = b[m.to] !== '.' || m.passant;
  b[m.to] = m.promote ? (s.white ? m.promote.toUpperCase() : m.promote) : p; b[m.from] = '.';
  if (m.passant) b[m.to + (s.white ? 8 : -8)] = '.';
  if (low === 'k' && Math.abs(m.to - m.from) === 2) { const right = m.to > m.from; b[(m.from + m.to) / 2] = b[right ? m.from + 3 : m.from - 4]; b[right ? m.from + 3 : m.from - 4] = '.'; }
  let castle = s.castle;
  for (const [sq, c] of [[60, 'KQ'], [4, 'kq'], [63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.from === sq || m.to === sq) for (const l of c) castle = castle.replace(l, '');
  return { b, white: !s.white, castle, ep: low === 'p' && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1, quiet: took || low === 'p' ? 0 : s.quiet + 1 };
}
// takes: only the moves that take something.
function moves(s, takes = false) {
  const out = [], { b, white } = s;
  for (let from = 0; from < 64; from++) {
    const p = b[from];
    if (!mine(p, white)) continue;
    const x = from % 8, y = from >> 3, low = p.toLowerCase();
    if (low === 'p') {
      const d = white ? -1 : 1, last = white ? 0 : 7;
      const add = (to, more) => { if (to >> 3 === last) for (const promote of takes ? ['q'] : ['q', 'n', 'r', 'b']) out.push({ from, to, promote }); else out.push({ from, to, ...more }); };
      const one = from + d * 8;
      if (b[one] === '.' && (!takes || one >> 3 === last)) { add(one); if (!takes && y === (white ? 6 : 1) && b[one + d * 8] === '.') out.push({ from, to: one + d * 8 }); }
      for (const dx of [-1, 1]) { if (x + dx < 0 || x + dx > 7) continue; const to = one + dx; if (mine(b[to], !white)) add(to); else if (to === s.ep) add(to, { passant: true }); }
      continue;
    }
    const far = 'brq'.includes(low) ? 7 : 1;
    for (const [dx, dy] of STEPS[low]) for (let n = 1; n <= far; n++) {
      const X = x + dx * n, Y = y + dy * n;
      if (X < 0 || X > 7 || Y < 0 || Y > 7) break;
      const to = Y * 8 + X;
      if (b[to] === '.') { if (!takes) out.push({ from, to }); continue; }
      if (mine(b[to], !white)) out.push({ from, to });
      break;
    }
    if (low === 'k' && !takes) {
      const can = (letter, empty, over) => s.castle.includes(white ? letter.toUpperCase() : letter) && empty.every((i) => b[from + i] === '.') && over.every((i) => !attacked(b, from + i, !white));
      if (can('k', [1, 2], [0, 1, 2])) out.push({ from, to: from + 2 });
      if (can('q', [-1, -2, -3], [0, -1, -2])) out.push({ from, to: from - 2 });
    }
  }
  return out.filter((m) => !inCheck(play(s, m), white));
}

// How good it stands for the one to move: the pieces, and the middle of the board.
function value(s) {
  let sum = 0, heavy = 0;
  for (const p of s.b) if ('nbrqNBRQ'.includes(p)) heavy++;
  for (let i = 0; i < 64; i++) {
    const p = s.b[i]; if (p === '.') continue;
    const white = isWhite(p), low = p.toLowerCase(), x = i % 8, y = white ? 7 - (i >> 3) : i >> 3, middle = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
    const place = low === 'p' ? y * (heavy > 5 ? 5 : 14) + (x > 1 && x < 6 ? middle * 5 : 0) : low === 'k' ? (heavy > 5 ? -middle * 14 - y * 8 : middle * 10) : low === 'n' || low === 'b' ? middle * 10 : low === 'q' ? middle * 2 : y === 6 ? 15 : 0;
    sum += (WORTH[low] + place) * (white === s.white ? 1 : -1);
  }
  return sum;
}
const order = (s, list) => { const n = (m) => (s.b[m.to] === '.' ? 0 : 10 * WORTH[s.b[m.to].toLowerCase()] - WORTH[s.b[m.from].toLowerCase()] + 1000) + (m.promote === 'q' ? 900 : 0); return list.map((m) => [n(m), m]).sort((a, b) => b[0] - a[0]).map(([, m]) => m); };
function search(s, depth, low, high, until) {
  const check = inCheck(s);
  if (depth <= 0 && !check) { // only takes from here, so that no half exchange is counted
    const now = value(s);
    if (now >= high || depth < -5) return now;
    low = Math.max(low, now);
    for (const m of order(s, moves(s, true))) { const v = -search(play(s, m), depth - 1, -high, -low, until); if (v >= high) return v; low = Math.max(low, v); }
    return low;
  }
  const list = moves(s);
  if (!list.length) return check ? -100000 - depth : 0;
  if (depth < -5 || Date.now() > until) return value(s);
  for (const m of order(s, list)) { const v = -search(play(s, m), depth - 1, -high, -low, until); if (v >= high) return v; low = Math.max(low, v); }
  return low;
}

function createChess(random = Math.random) {
  let s = { b: [...START_BOARD], white: true, castle: 'KQkq', ep: -1, quiet: 0 }, last = null;
  const seen = {}, key = () => s.b.join('') + s.white + s.castle + s.ep, count = () => { seen[key()] = (seen[key()] || 0) + 1; };
  count();
  function over() {
    if (!moves(s).length) return inCheck(s) ? (s.white ? 'her' : 'you') : 'draw';
    const left = s.b.filter((p) => !'.kK'.includes(p));
    return s.quiet >= 100 || seen[key()] >= 3 || (left.length < 2 && !/[prq]/i.test(left[0] || '')) ? 'draw' : null;
  }
  const go = (m) => { s = play(s, m); last = m; count(); };
  return {
    get board() { return [...s.b]; }, get last() { return last; }, get turn() { return s.white ? 'you' : 'her'; },
    get check() { return inCheck(s) ? s.b.indexOf(s.white ? 'K' : 'k') : -1; },
    over,
    from: (at) => (s.white && !over() ? [...new Set(moves(s).filter((m) => m.from === at).map((m) => m.to))] : []),
    // A pawn at the far end always becomes a queen.
    you(from, to) { if (!s.white || over()) return false; const m = moves(s).find((x) => x.from === from && x.to === to); if (!m) return false; go(m); return true; },
    her(ms = 700) {
      if (s.white || over()) return null;
      const until = Date.now() + ms;
      // She sees two moves ahead, and does not always take the very best: she can be beaten.
      const rated = order(s, moves(s)).map((m) => [-search(play(s, m), 1, -Infinity, Infinity, until) + random() * 45, m]).sort((a, b) => b[0] - a[0]);
      go(rated[0][1]); return rated[0][1];
    },
  };
}
if (typeof module !== 'undefined') module.exports = { createChess, moves, play, inCheck };
