// Draws Mochi's ball in its own small window, and tells what the mouse does with it.
const ball = document.getElementById('ball'), turn = document.getElementById('turn'), shade = document.getElementById('shade');
window.assistant?.onBall(({ size, angle, height, gone }) => {
  ball.style.width = ball.style.height = `${size}px`;
  turn.setAttribute('transform', `rotate(${angle * 180 / Math.PI})`);
  // Its shadow is on the floor, and fades as it rises.
  shade.style.width = `${size * 1.15}px`; shade.style.height = `${size * 0.3}px`;
  shade.style.top = `calc(50% + ${size / 2 + height}px)`; shade.style.opacity = Math.max(0, 1 - height / size);
  document.body.classList.toggle('here', !gone);
});
let pressed = null, held = false;
addEventListener('pointerdown', (e) => { if (e.button !== 0) return; pressed = { x: e.screenX, y: e.screenY }; ball.setPointerCapture(e.pointerId); });
addEventListener('pointermove', (e) => { if (pressed && !held && Math.hypot(e.screenX - pressed.x, e.screenY - pressed.y) > 3) { held = true; document.body.classList.add('held'); window.assistant?.ball('grab'); } });
function letGo(e) { if (!pressed) return; const was = held; pressed = null; held = false; document.body.classList.remove('held'); if (was) window.assistant?.ball('release'); else if (e.type === 'pointerup') window.assistant?.ball('kick'); }
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
addEventListener('contextmenu', (e) => { e.preventDefault(); window.assistant?.ball('menu'); });
window.assistant?.ballReady();
