// How she swings while she is held up by her collar: a damped pendulum.
// Plain rules, no Electron. Angles in degrees, + swings her feet to the right.
const NECK = 1.36; // where she is held, metres above her feet (same as in girl.js)
const MOST = 30;
const still = () => ({ angle: 0, speed: 0 });
// `pull` is how fast the hand moves to the right, in metres a second. Her feet stay behind.
function swing(s, pull, dt, held = true) {
  const target = held ? -24 * Math.tanh(pull / 4) : 0;
  const pace = held ? 5.6 : 9, calm = held ? 0.16 : 0.8;
  let { angle, speed } = s;
  for (let left = dt; left > 1e-6; left -= 0.004) {
    const h = Math.min(0.004, left);
    speed += (pace * pace * (target - angle) - 2 * calm * pace * speed) * h;
    angle += speed * h;
    if (Math.abs(angle) > MOST) { angle = Math.sign(angle) * MOST; speed = 0; }
  }
  return !held && Math.abs(angle) < 0.05 && Math.abs(speed) < 0.5 ? still() : { angle, speed };
}
module.exports = { NECK, MOST, still, swing };
