// Draws Friday's poses side by side, for checking.
import { createGirl } from './girl.js';
const canvas = document.createElement('canvas');
const girl = await createGirl(canvas, './assets/shino.vrm', { chibi: !new URLSearchParams(location.search).has('tall') });
girl.resize(560, 790);
const S = girl.state;
async function shot(text) {
  girl.render();
  const cell = document.createElement('div'), img = new Image();
  img.src = canvas.toDataURL(); img.width = 215;
  cell.append(img, document.createElement('br'), text);
  document.getElementById('sheet').append(cell);
  await img.decode();
}
const run = (s) => { for (let t = 0; t < s; t += 1 / 60) girl.update(1 / 60); };
const part = new URLSearchParams(location.search).get('part');
if (part === 'j') { // the clothes of jama.js in every situation; ?part=j
  const { createCat } = await import('./cat.js'); girl.company.cat = createCat({ cell: 0.014, poses: ['sit', 'sleep'] });
  document.getElementById('sheet').style.cssText = 'display:grid;grid-template-columns:repeat(6,250px);margin:0;padding:0;gap:0'; girl.resize(1100, 1270);
  const cell = async (text, up = -8) => { girl.render(); const c = document.createElement('div'), img = new Image(); c.style.cssText = 'position:relative;width:250px;height:326px;overflow:hidden'; img.src = canvas.toDataURL(); await img.decode(); img.style.cssText = `position:absolute;left:${/lie|sleep/.test(text) ? -20 : -75}px;top:${up}px;width:${/lie|sleep/.test(text) ? 290 : 400}px`; c.append(img, text); document.getElementById('sheet').append(c); };
  for (const o of (new URLSearchParams(location.search).has('first') ? ['pajama', 'winter'] : ['winter', 'eid', 'denim'])) { S.pose = 'stand'; S.arms = null; S.headphones = false; S.mood = 'normal'; run(1.5); const T = performance.now(); girl.outfit(o); girl.render(); console.log(o, 'ms', Math.round(performance.now() - T));
    S.pose = 'lie'; run(8); await cell('lie', -90); S.mood = 'asleep'; run(4); await cell('sleep', -90); S.dir = -S.dir || 1; S.mood = 'normal'; S.arms = null; S.mood = 'normal'; S.pose = 'stand'; run(5);
    S.arms = 'dance'; S.headphones = true; run(2); await cell('music'); S.headphones = false; S.arms = 'book'; S.glasses = true; run(2); await cell('book'); S.arms = null; S.glasses = false; run(1.5);
    girl.company.start('carry', 1, 0.45); run(3.5); await cell('carry'); girl.company.stop(); run(2.2); girl.company.hide(); S.pose = 'run'; S.dir = -1; S.v = 2; run(1.2); await cell('run'); S.v = 0; S.dir = 1; }
  girl.outfit('school');
} else if (part === 'komla') {
  const { createCat } = await import('./cat.js'), T = performance.now(); girl.company.cat = createCat({ cell: 0.014, poses: ['sit', 'sleep'] }); console.log('cat ms', Math.round(performance.now() - T));
  document.getElementById('sheet').style.cssText = 'display:grid;grid-template-columns:repeat(4,375px);margin:0;padding:0;gap:0';
  const big = async (t) => { girl.render(); const cell = document.createElement('div'), img = new Image(); cell.style.cssText = 'position:relative;height:320px;overflow:hidden;margin:0;padding:0'; img.src = canvas.toDataURL(); await img.decode(); img.style.cssText = `position:absolute;left:-60px;top:${S.pose === 'sit' ? -165 : -65}px;width:495px`; cell.append(img, t); document.getElementById('sheet').append(cell); };
  girl.resize(900, 1040); run(2); S.mood = 'happy';
  for (const side of [1, -1]) { girl.company.start('stroke', side, 0.45); run(1.6); await big('stroke'); if (side > 0) { run(0.4); await big('stroke'); } girl.company.stop(); run(1.3); girl.company.hide(); }
  S.mood = 'normal'; girl.company.start('carry', 1, 0.45); run(0.75); await big('down'); run(0.6); await big('up'); run(2); await big('carry'); S.mood = 'happy'; run(1); await big('carry happy'); run(.5); girl.company.stop(); run(2.2); girl.company.hide();
  S.pose = 'sit'; S.mood = 'normal'; run(3); girl.company.start('carry', -1, 0.6); run(0.5); await big('hop'); run(2.5); await big('lap'); console.log(JSON.stringify(girl.joints()));
} else if (part === 'h') { // her face, close
  girl.resize(2200, 3104);
  document.getElementById('sheet').style.cssText = 'display:grid;grid-template-columns:repeat(4,376px);margin:0;padding:0;gap:0';
  for (const m of ['normal', 'happy', 'sad', 'angry', 'surprised', 'love', 'shy', 'sleepy']) {
    S.mood = m; run(2.6); girl.render();
    const cell = document.createElement('div'), img = new Image(); cell.style.cssText = 'position:relative;height:490px;overflow:hidden;margin:0;padding:0';
    img.src = canvas.toDataURL(); await img.decode(); img.style.cssText = 'position:absolute;left:50%;top:-390px;height:1900px;transform:translateX(-50%)';
    cell.append(img); document.getElementById('sheet').append(cell);
  }
} else if (part === 'o') { // every outfit standing, sitting and lying
  girl.resize(1400, 1975);
  document.getElementById('sheet').style.cssText = 'display:grid;grid-template-columns:repeat(5,300px);margin:0;padding:0;gap:0';
  for (const pose of ['stand', 'sit', 'lie']) {
    S.pose = pose; run(pose === 'lie' ? 8 : 4);
    for (const o of ['school', 'pink', 'cat', 'boishakh', 'princess']) {
      girl.outfit(o); run(0.3); girl.render();
      const cell = document.createElement('div'), img = new Image(); cell.style.cssText = 'height:320px;overflow:hidden;position:relative';
      img.src = canvas.toDataURL(); await img.decode(); img.style.cssText = `position:absolute;left:0;width:300px;top:${pose === 'stand' ? -30 : -100}px`;
      cell.append(img); document.getElementById('sheet').append(cell);
    }
  }
} else if (part === 'c') {
  girl.resize(1100, 1552); run(2);
  const wide = async (t) => { await shot(t); document.querySelectorAll('#sheet img').forEach((i) => { i.width = 480; i.style.margin = '-40px 0 -120px'; }); };
  await wide('stand'); S.mood = 'happy'; run(1.3); await wide('happy'); S.mood = 'normal'; S.pose = 'walk'; S.v = 0.4; run(1.4); await wide('walk'); S.pose = 'climb'; run(1.3); await wide('climb');
  S.pose = 'sit'; S.arms = 'pad'; run(4); await wide('pad'); S.arms = null; S.mood = 'asleep'; S.pose = 'lie'; run(8); await wide('asleep'); S.mood = 'normal'; run(3); await wide('lie');
} else if (part === 'a') {
  run(2); await shot('stand');
  for (const g of ['tuck', 'stretch', 'look', 'hello', 'giggle', 'sway']) { girl.little(g); run({ look: 0.9 }[g] || 1.2); await shot(g); run(3.5); }
  for (const m of ['happy', 'love', 'scared', 'ouch', 'annoyed', 'refuse', 'dizzy', 'think', 'angry', 'shy']) { S.mood = m; run(1.3); await shot(m); }
  S.mood = 'normal'; S.pose = 'walk'; S.v = 0.6; run(1.5); await shot('walk'); run(0.3); await shot('walk'); S.v = 1.9; run(1); await shot('run'); run(0.2); await shot('run');
} else {
  girl.write('board', 'Bikal 5 tay meeting'); girl.write('hold', '🍫');
  run(1);
  for (const pose of ['stand', 'sit']) {
    Object.assign(S, { pose, sit: 1 }); run(3);
    for (const a of ['book', 'pad', 'popcorn', 'phone', 'laptop', 'sketch', 'board', 'hold', ...(pose === 'stand' ? ['dance', 'dance'] : [])]) { Object.assign(S, { arms: a, glasses: a === 'book', headphones: a === 'dance' }); run(1.45); await shot(`${pose} ${a}`); }
    S.arms = null; run(1);
  }
  // Dancing to 104 beats a minute: on each beat she should be at her lowest (0 here).
  S.arms = 'dance'; const ms = 577, off = [];
  for (let t = 0; t < 12; t += 1 / 60) { const now = t * 1000, k = Math.floor(now / ms); if (Math.floor(t) !== Math.floor(t - 1 / 60)) girl.beat({ period: ms, ago: now - k * ms }); girl.update(1 / 60); if (t > 6 && now - k * ms < 17) off.push(Math.abs(Math.cos(girl.groove.phase)).toFixed(2)); }
  console.log('beat', off.join(' ')); S.arms = null; girl.beat(null); run(1);
  S.mood = 'asleep'; run(1); await shot('sit asleep'); S.pose = 'lie'; run(5); await shot('asleep'); S.dir = -1; run(2); await shot('asleep other way');
  S.mood = 'normal'; S.pose = 'stand'; run(2);
  for (const o of ['pink', 'cat', 'boishakh', 'princess', 'school']) { girl.outfit(o); run(0.3); await shot(o); }
}
console.log('faces', JSON.stringify(S.faces));
document.title = 'done';
