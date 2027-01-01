// The popup with the games. Friday plays along on the desktop: api.game tells her how she feels.
/* global createRps, createTtt, createMemory, createWords, createChess */
const api = window.assistant;
const el = (id) => document.getElementById(id);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const TITLES = { rps: 'Rock paper scissors', ttt: 'Tic-Tac-Toe', memory: 'Memory', word: 'Word game', chess: 'Chess' };
const she = (mood, ms = 3000, more = {}) => api.game({ do: 'feel', mood, ms, ...more });
const over = (win) => api.game({ do: 'over', win });
let tab = 'rps';
let timer = null; // while something is still going on, clicks wait
const later = (next, ms) => { timer = setTimeout(() => { timer = null; next(); }, ms); };
const said = {}; // what stands above each game
function tell(text) { said[tab] = text; el('say').textContent = text; }

// ---- Rock, paper, scissors.
let rps = createRps();
function playRps(yours) {
  if (timer) return;
  putIcon(el('mine'), yours); putIcon(el('hers'), 'rock'); el('hers').className = 'shake';
  tell('Hmm...'); she('think', 1500);
  later(() => {
    const { hers, result, you, her, winner } = rps.play(yours);
    el('hers').className = ''; putIcon(el('hers'), hers); el('points').textContent = `${you} - ${her}`;
    const text = { win: pick(['Aww, you won!', 'How did you know?!']), lose: pick(['Hehe, I won!', 'Yes! My point!']), draw: 'Same! Again!' }[result];
    tell(winner ? `${text}\n${winner === 'you' ? 'You are the champion!' : 'I am the champion!'}` : text);
    she(winner ? (winner === 'you' ? 'sad' : 'happy') : { win: 'surprised', lose: 'happy', draw: 'shy' }[result], 2600);
    if (winner) over(winner === 'you' ? 'rps-win' : null);
  }, 900);
}
el('hands').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) playRps(b.dataset.hand); });

// ---- Tic-tac-toe.
const MARK = { you: 'cross', her: 'ring' };
let ttt = createTtt();
for (let i = 0; i < 9; i++) { const b = document.createElement('button'); b.addEventListener('click', () => playTtt(i)); el('cells').append(b); }
function drawTtt() {
  const end = ttt.over();
  ttt.cells.forEach((v, i) => { const b = el('cells').children[i]; putIcon(b, MARK[v]); b.dataset.by = v || ''; b.setAttribute('aria-label', `Square ${i + 1}: ${v === 'you' ? 'yours' : v ? 'Friday' : 'empty'}`); b.classList.toggle('won', Boolean(end?.line.includes(i))); });
}
function endTtt() {
  const end = ttt.over();
  if (!end) return false;
  const [text, feeling] = { you: ['You won!', 'surprised'], her: ['I won!', 'happy'], draw: ['Draw! Nobody lost', 'shy'] }[end.winner];
  tell(text); she(feeling); over(end.winner === 'you' ? 'ttt-win' : null);
  return true;
}
function playTtt(i) {
  if (timer || ttt.over() || !ttt.you(i)) return;
  drawTtt();
  if (endTtt()) return;
  tell('Hmm... thinking'); she('think', 1200);
  later(() => { ttt.her(); drawTtt(); if (!endTtt()) tell('Your turn!'); }, 800);
}

// ---- Memory.
let memory = createMemory();
for (let i = 0; i < 12; i++) { const b = document.createElement('button'); b.addEventListener('click', () => playMemory(i)); el('cards').append(b); }
function drawMemory(text) {
  memory.cards.forEach((c, i) => { const b = el('cards').children[i]; putIcon(b, c.picture); b.className = c.by || (c.picture ? 'up' : ''); b.setAttribute('aria-label', `Card ${i + 1}: ${c.picture || 'face down'}`); });
  const { you, her } = memory.score;
  tell(`${text}\nYou ${you} - ${her} me`);
}
function playMemory(i) {
  if (timer || memory.over() || !memory.flip(i, 'you')) return;
  drawMemory(memory.open < 2 ? 'Turn over one more.' : 'Let me see...');
  if (memory.open === 2) later(settleMemory, 1000);
}
function settleMemory() {
  const who = memory.turn, pair = memory.settle(), end = memory.over();
  if (end) {
    const [text, feeling] = { you: ['You won!', 'surprised'], her: ['I won!', 'happy'], draw: ['It is a tie!', 'shy'] }[end];
    drawMemory(text); she(feeling); over(end === 'you' ? 'memory-win' : null);
    return;
  }
  if (pair) she(who === 'her' ? 'happy' : 'surprised', 1500);
  if (memory.turn === 'you') { drawMemory(pair ? 'A match! You go again.' : 'Your turn!'); return; }
  drawMemory(pair ? 'Got it! My turn again.' : 'My turn');
  later(() => { memory.flip(memory.pick(), 'her'); drawMemory('Hmm...'); later(() => { memory.flip(memory.pick(), 'her'); drawMemory('And this one!'); later(settleMemory, 1300); }, 900); }, 900);
}

// ---- The word game.
let words = createWords();
function drawWord(text) {
  const { letters, hint, number, of, points, start, open } = words.now, answer = words.answer;
  tell(`${text}\nWord ${number} / ${of} - points ${points}`);
  el('hint').textContent = `${hint}${start && open ? `\nStarts with: ${start.toUpperCase()}...` : ''}`;
  el('letters').replaceChildren(...(answer ? [...answer] : letters).map((c) => {
    const b = document.createElement('button');
    b.textContent = c; b.type = 'button'; b.className = answer ? 'right' : '';
    b.addEventListener('click', () => { if (words.now.open) { el('word').value += c; markLetters(); el('word').focus(); } });
    return b;
  }));
  el('word').disabled = el('help').disabled = !open;
  el('skip').textContent = open ? 'Skip' : words.last ? 'New game' : 'Next word';
}
// Letters already typed fade.
function markLetters() {
  const typed = [...el('word').value.toLowerCase()];
  for (const b of el('letters').children) { const at = typed.indexOf(b.textContent); b.classList.toggle('used', at >= 0); if (at >= 0) typed.splice(at, 1); }
}
function nextWord() { words.next(); el('word').value = ''; drawWord('Which word is it?'); el('word').focus(); }
function closeWord(text, mood) {
  const { points, most } = words.now;
  if (words.last) { drawWord(`${text} Game over! ${points >= most * 0.7 ? '' : ''}`); she(points >= most * 0.7 ? 'happy' : mood); over(null); } else { drawWord(text); she(mood, 2000); }
  el('skip').focus();
}
el('word').addEventListener('input', markLetters);
el('guess').addEventListener('submit', (e) => {
  e.preventDefault();
  const r = words.guess(el('word').value);
  if (r === 'right') { api.game({ do: 'word' }); closeWord(pick(['Right!', 'Great! You are a master!', 'Exactly right!']), 'surprised'); } else if (r) drawWord(r === 'letters' ? 'Use only the letters shown' : 'Nope, think again');
  if (r && r !== 'right') { markLetters(); el('word').select(); }
});
el('help').addEventListener('click', () => { words.help(); drawWord('Here is a little help'); markLetters(); el('word').focus(); });
el('skip').addEventListener('click', () => { if (!words.now.open) { nextWord(); return; } const answer = words.skip(); closeWord(`It was "${answer}"`, 'happy'); });

// ---- Chess.
const PIECE = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }, NAMES = { k: 'king', q: 'queen', r: 'rook', b: 'bishop', n: 'knight', p: 'pawn' };
let chess = createChess(), hand = -1;
for (let i = 0; i < 64; i++) { const b = document.createElement('button'); if ((i + (i >> 3)) % 2) b.className = 'dark'; b.addEventListener('click', () => playChess(i)); el('board').append(b); }
function drawChess() {
  const can = hand < 0 ? [] : chess.from(hand), last = chess.last, check = chess.check;
  chess.board.forEach((p, i) => {
    const b = el('board').children[i], white = p !== '.' && p < 'a';
    b.textContent = p === '.' ? '' : `${PIECE[p.toLowerCase()]}\uFE0E`;
    b.className = [(i + (i >> 3)) % 2 && 'dark', p !== '.' && (white ? 'white' : 'black'), i === hand && 'hand', can.includes(i) && (p === '.' ? 'can' : 'take'), last && (last.from === i || last.to === i) && 'last', check === i && 'check'].filter(Boolean).join(' ');
    b.setAttribute('aria-label', `${'abcdefgh'[i % 8]}${8 - (i >> 3)}${p === '.' ? '' : ` ${white ? 'your' : 'my'} ${NAMES[p.toLowerCase()]}`}`);
  });
}
function endChess() {
  const end = chess.over();
  if (!end) return false;
  const [text, feeling] = { you: ['Checkmate! You won!', 'surprised'], her: ['Checkmate! I won', 'happy'], draw: ['Draw! Nobody lost', 'shy'] }[end];
  tell(text); she(feeling, 4000); over(end === 'you' ? 'chess-win' : null);
  return true;
}
function playChess(i) {
  if (timer || chess.over()) return;
  if (hand >= 0 && chess.you(hand, i)) {
    hand = -1; drawChess();
    if (endChess()) return;
    tell('Hmm... thinking'); she('think', 1500);
    later(() => { chess.her(); drawChess(); if (!endChess()) tell(chess.check >= 0 ? 'Check! Save your king.' : 'Your turn!'); }, 600);
    return;
  }
  hand = i !== hand && chess.from(i).length ? i : -1;
  drawChess();
}

// ---- The popup itself.
const START = {
  rps() { rps = createRps(); putIcon(el('mine'), 'ask'); putIcon(el('hers'), 'ask'); el('hers').className = ''; el('points').textContent = '0 - 0'; tell('First to 3 wins is the champion!\nChoose your hand.'); },
  ttt() { ttt = createTtt(); drawTtt(); tell('You are X, I am O\nYour turn!'); },
  memory() { memory = createMemory(); drawMemory('Turn over two cards, find a pair.'); },
  chess() { chess = createChess(); hand = -1; drawChess(); tell('You are white, you go first.\nClick a piece, then a square.'); },
  word() { words = createWords(); el('word').value = ''; drawWord('Which word is it?'); },
};
function begin() { clearTimeout(timer); timer = null; START[tab](); if (tab === 'word') el('word').focus(); }
function show(next) {
  if (!START[next]) return;
  if (timer) { clearTimeout(timer); timer = null; delete said[tab]; } // left in the middle of a move: that game begins anew
  tab = next;
  el('title').textContent = TITLES[tab];
  document.querySelectorAll('nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
  document.querySelectorAll('section').forEach((s) => s.classList.toggle('on', s.dataset.game === tab));
  if (said[tab] === undefined) begin(); else el('say').textContent = said[tab];
  if (tab === 'word') el('word').focus();
}
el('again').addEventListener('click', begin);
document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));
el('close').addEventListener('click', () => api.game({ do: 'close' }));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') api.game({ do: 'close' }); });
api.onGame(show);
api.game({ do: 'ready' }).then(show);
