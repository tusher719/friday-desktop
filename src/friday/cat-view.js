// Draws Friday's cat in his own small window.
import * as THREE from 'three';
import { createCat } from './cat.js';
const FLOOR = 0.15, TALL = 1.8; // same as CAT in main.js, in his own units
const canvas = document.getElementById('cat'), seen = { pose: 'sit', dir: 1, v: 0, swing: 0, joy: false, food: null, side: 0, lean: 0 };
const food = document.getElementById('food');
let eatenAt = 0;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
const scene = new THREE.Scene(), sun = new THREE.DirectionalLight(0xffffff, Math.PI * 0.62), camera = new THREE.OrthographicCamera(-1, 1, TALL - FLOOR, -FLOOR, 0.1, 20);
sun.position.set(0.7, 1.6, 2.2); scene.add(sun, new THREE.AmbientLight(0xffffff, Math.PI * 0.4));
camera.position.set(0, 0.9, 6); camera.rotation.x = -0.15;
const cat = createCat(); scene.add(cat.group);
let wide = 0, high = 0, last = performance.now(), due = 0;
function fit() {
  if (innerWidth === wide && innerHeight === high) return;
  wide = innerWidth; high = innerHeight;
  renderer.setPixelRatio(Math.max(2, devicePixelRatio)); renderer.setSize(wide, high, false);
  camera.right = TALL * wide / high / 2; camera.left = -camera.right; camera.updateProjectionMatrix();
}
function draw(now) {
  requestAnimationFrame(draw);
  if (now < due) return;
  due = now + ({ walk: 0, run: 0, held: 0, fall: 0, sleep: seen.joy ? 28 : 60 }[seen.pose] ?? 28); // slow breathing needs few pictures
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000); last = now;
  fit(); cat.update(dt, seen); trimmings(now); document.body.classList.toggle('off', seen.pose === 'held' || seen.pose === 'fall'); document.body.classList.toggle('asleep', seen.pose === 'sleep'); renderer.render(scene, camera);
}
// Food gets smaller bite by bite.
function trimmings(now) {
  const left = seen.food ? Math.max(0.35, 1 - Math.floor((now - eatenAt) / 1100) * 0.2) : 0;
  food.style.transform = `scale(${left})`;
}
// The mouse: moving it over him strokes him, a click too; dragging lifts him, right-click opens his menu.
let pressed = null, held = false, path = 0, lastX = null, strokedAt = 0;
function stroke(x) { seen.side = x < innerWidth / 2 ? 1 : -1; window.assistant?.pet('cuddle'); }
addEventListener('pointerdown', (e) => { if (e.button !== 0) return; pressed = { x: e.screenX, y: e.screenY }; document.body.setPointerCapture?.(e.pointerId); });
addEventListener('pointermove', (e) => {
  if (pressed) { if (!held && Math.hypot(e.screenX - pressed.x, e.screenY - pressed.y) > 5) { held = true; window.assistant?.pet('grab'); } return; }
  const now = performance.now();
  if (now - strokedAt > 700 || lastX === null) path = 0; else path += Math.abs(e.clientX - lastX);
  strokedAt = now; lastX = e.clientX;
  if (path > innerWidth * 0.7) { path = 0; stroke(e.clientX); }
});
function letGo(e) { if (!pressed) return; const was = held; pressed = null; held = false; path = 0; if (was) window.assistant?.pet('release'); else if (e.type === 'pointerup') stroke(e.clientX); }
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
addEventListener('contextmenu', (e) => { e.preventDefault(); window.assistant?.pet('menu'); });
window.assistant?.onPet((data) => {
  if (data.food && data.food !== seen.food) { eatenAt = performance.now(); food.innerHTML = ''; const f = document.createElement('span'); f.textContent = data.food; food.append(f); }
  Object.assign(seen, data);
  document.body.classList.toggle('left', seen.dir < 0);
  if (!data.fresh) return;
  document.body.classList.remove('here'); setTimeout(() => document.body.classList.add('here'), 60);
});
requestAnimationFrame(draw);
window.assistant?.petReady();
export { cat, scene, camera, renderer };
