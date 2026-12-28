// Friday's picture on the page: draws her, puts words, chat and mouse area where she is.
/* global connect, reportHitAreas, sulking, pressed */
import { createGirl, VIEW } from './girl.js';
import { createCat } from './cat.js';
import { createPetting } from './pet.mjs';
const api = window.assistant;
const el = (id) => document.getElementById(id);
const canvas = el('view'), box = el('girl'), bubble = el('bubble'), chat = el('chat'), stage = el('stage');

try {
  const chibi = !new URLSearchParams(location.search).has('tall');
  const girl = await createGirl(canvas, './assets/shino.vrm', { chibi });
  girl.company.cat = createCat({ cell: 0.014, poses: ['sit', 'sleep'] });
  const S = girl.state;
  let ppm = 158, body = 'stand', shown = {}, bell = false, nextBell = 0;

  // How far she reaches above and below the ground line or edge, and to each side, in metres.
  const REACH = chibi ? { stand: [1.5, 0.02, 0.32], sit: [1.08, 0.4, 0.34], lie: [0.75, 0.15, 0.75] } : { stand: [1.62, 0.02, 0.3], sit: [0.95, 0.45, 0.33], lie: [0.7, 0.3, 0.8] };
  const WORDS = chibi ? { stand: 1.6, sit: 1.2, getup: 1.1, lie: 0.86, peek: 0.62 } : { stand: 1.74, sit: 1.02, getup: 1.02, lie: 0.8, peek: 0.42 };
  const HIDE = chibi ? { down: 0.9, deep: 1.55, wide: 0.3, high: 0.55, head: 0.3 } : { down: 1.24, deep: 1.5, wide: 0.2, high: 0.36, head: 0.16 };
  const reach = () => REACH[body === 'getup' || body === 'lie' ? 'lie' : body === 'sit' || body === 'rise' ? 'sit' : 'stand'];
  function place() {
    const [up, down, side] = reach(), ground = VIEW.below * ppm, hidden = shown.pose === 'peek';
    Object.assign(box.style, { left: `calc(50% - ${side * ppm}px)`, width: `${2 * side * ppm}px`, bottom: `${ground - down * ppm}px`, height: `${(up + down) * ppm}px` });
    const words = ground + (WORDS[hidden ? 'peek' : body] || WORDS.stand) * ppm;
    bubble.style.bottom = `min(${words}px, calc(100% - var(--room, 0px) - 64px))`;
    chat.style.bottom = `${words + 4}px`;
    stage.style.height = `${(VIEW.above) * ppm + (hidden ? 0 : ground)}px`;
    stage.style.bottom = `${hidden ? ground : 0}px`;
    canvas.style.bottom = hidden ? `${-ground}px` : 0;
    canvas.classList.toggle('peek', hidden);
    canvas.style.setProperty('--down', `${HIDE.down * ppm}px`);
    canvas.style.setProperty('--deep', `${HIDE.deep * ppm}px`);
    canvas.style.visibility = shown.pose === 'gone' ? 'hidden' : 'visible';
    reportHitAreas();
  }
  function setSize(n) {
    ppm = n;
    const w = Math.round(VIEW.width * ppm), h = Math.round((VIEW.below + VIEW.above) * ppm);
    Object.assign(canvas.style, { width: `${w}px`, height: `${h}px`, filter: `drop-shadow(${0.045 * ppm}px ${0.02 * ppm}px ${0.03 * ppm}px rgba(0, 0, 0, 0.4))` });
    girl.resize(w, h);
    girl.render();
    place();
  }
  api.onSize(setSize);
  api.onBody((d) => { Object.assign(S, d); if (d.pose && d.pose !== body) { body = d.pose; place(); } });

  function headOnPage() {
    const r = canvas.getBoundingClientRect(), h = girl.head();
    return { x: r.left + h.x * r.width, y: r.top + h.y * r.height, r: HIDE.head * ppm };
  }
  let greeted = false;
  connect({
    show(d) {
      if (d.held && d.held !== shown.held) girl.write('hold', d.held);
      Object.assign(S, { mood: d.mood, arms: d.arms, glasses: d.glasses, headphones: d.headphones, fear: d.fear });
      const moved = d.pose !== shown.pose;
      if (d.bell !== bell) { bell = d.bell; nextBell = 0; }
      shown = d;
      if (moved) place();
    },
    bump: (deep) => girl.bump(deep),
    little: (name) => girl.little(name),
    // Two pictures later he is surely seen here, and his own window can go; the other way round at the end.
    company(d) {
      if (d.hide) { setTimeout(() => girl.company.hide(), d.now ? 0 : 130); return true; }
      if (d.stop) { girl.company.stop(() => api.bond('put')); return true; }
      if (!girl.company.start(d.go, d.side, d.gap)) return false;
      requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => api.bond('taken'), 40)));
      return true;
    },
    beat: (found) => girl.beat(found),
    look(x, y) { const h = headOnPage(), k = (v) => Math.max(-1, Math.min(1, v / 700)); girl.look(k(x - h.x), k(h.y - y)); },
    overHead(x, y) { const h = headOnPage(); return Math.hypot(x - h.x, y - h.y) < h.r * 1.2; },
    peekArea() { const r = stage.getBoundingClientRect(); return { x: r.x + r.width / 2 - HIDE.wide * ppm, y: r.bottom - HIDE.high * ppm, width: 2 * HIDE.wide * ppm, height: HIDE.high * ppm }; },
  });
  api.onOutfit((name) => girl.outfit(name));
  new MutationObserver(() => girl.write('board', el('board').textContent || ' ')).observe(el('board'), { childList: true, characterData: true, subtree: true });

  // Her mouth moves while her words appear.
  const speak = (text) => { S.talk = Math.min(3, 0.4 + text.length * 0.045); };
  let spoken = '';
  new MutationObserver(() => {
    if (bubble.classList.contains('hidden')) { spoken = ''; return; }
    if (bubble.textContent !== spoken) { spoken = bubble.textContent; speak(spoken); if (!greeted) { greeted = true; girl.little('hello'); } }
  }).observe(bubble, { attributes: true, childList: true, characterData: true, subtree: true });
  new MutationObserver((list) => { for (const m of list) { const t = m.target.nodeType === 3 ? m.target.parentElement : m.target; if (t.classList?.contains('bot') && t.textContent !== '...') speak(t.textContent); } }).observe(el('log'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(() => { S.eating = box.classList.contains('eating'); if (box.classList.contains('poked')) { box.classList.remove('poked'); girl.bump(0.2); } }).observe(box, { attributes: true, attributeFilter: ['class'] });

  // The bell of a reminder rises beside her head; nothing else does.
  function ringBell() {
    const h = headOnPage(), e = document.createElement('div');
    e.className = 'float';
    e.append(window.icon('bell'));
    Object.assign(e.style, { left: `${h.x + (Math.random() < 0.5 ? -1 : 1) * (chibi ? 0.8 + Math.random() * 0.3 : 0.7 + Math.random() * 0.6) * h.r}px`, top: `${h.y - h.r * 0.7}px`, fontSize: `${Math.round(0.17 * ppm)}px` });
    e.addEventListener('animationend', () => e.remove());
    document.body.append(e);
  }

  // Stroking her head: she leans into it for as long as it lasts. What she thinks of it
  // (feelings, words) is decided in renderer.js.
  const petting = createPetting();
  box.addEventListener('pointermove', (e) => {
    if (e.buttons || pressed || sulking || !['stand', 'sit', 'lie'].includes(body) || shown.pose === 'sleep') { petting.stop(); return; }
    const head = headOnPage();
    petting.move(e.clientX, e.clientY, head, performance.now() / 1000);
    S.lean = Math.max(-1, Math.min(1, (e.clientX - head.x) / head.r));
  });

  // Smooth while she moves, 30 pictures a second when she is calm, to spare the PC.
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - last < (girl.calm() ? 31 : 15)) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    S.pet = petting.check(now / 1000);
    if (bell && now > nextBell && shown.pose !== 'peek' && shown.pose !== 'gone') { nextBell = now + 1100; ringBell(); }
    girl.update(dt);
    girl.render();
  }
  requestAnimationFrame(frame);
  api.ready(true);
} catch (err) {
  console.error('Friday could not be drawn:', err);
  api.ready(false);
}
