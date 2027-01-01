// Friday: loads the model, poses its bones, blends moods, blinks and looks around.
import * as THREE from 'three';
import { GLTFLoader } from '/node_modules/three/examples/jsm/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { createProps, createStars, createWardrobe, createFurniture, scarfOf } from './props.js';
import { createSewn, SEWN } from './clothes.js';
import { toChibi, HEAD } from './chibi.mjs';

const RAD = Math.PI / 180;
const PETTED = { face: { happy: 1 } };
const wave = (t, speed, shift = 0) => Math.sin(t * speed + shift);
// Never quite repeats, so she does not look like a machine. About -1..1.
const drift = (t, seed) => (Math.sin(t * 0.61 + seed * 1.7) + Math.sin(t * 1.07 + seed * 2.9) * 0.6 + Math.sin(t * 1.93 + seed * 4.3) * 0.35) / 1.6;
// Every part follows in its own time: her body first, then neck and head, then arms and at
// last her hands, which swing past a little. [speed, calmness]
const FOLLOW = { spine: [10, 0.85], chest: [8.5, 0.8], upperChest: [8, 0.78], neck: [8, 0.75], head: [7, 0.66], Shoulder: [10, 0.85], UpperArm: [9, 0.72], LowerArm: [8, 0.62], Hand: [7, 0.52] };
const followOf = (name) => FOLLOW[name] || FOLLOW[name.replace(/^(left|right)/, '')];

// Bone angles in degrees [x, y, z] for a girl facing +Z. x < 0 swings a limb forward.
// `hips` is her height above standing (metres), `turn` her heading.
const ARMS = { leftUpperArm: [0, 0, -72], rightUpperArm: [0, 0, 72], leftLowerArm: [0, -12, 0], rightLowerArm: [0, 12, 0] };
const POSES = {
  fall: (t) => ({ spine: [0, 0, wave(t, 5) * 5], head: [8, 0, wave(t, 5, 1) * 6], leftUpperArm: [0, 0, 48 + wave(t, 9) * 8], rightUpperArm: [0, 0, -48 - wave(t, 9) * 8],
    leftLowerArm: [0, -20, 0], rightLowerArm: [0, 20, 0], leftUpperLeg: [wave(t, 7) * 20, 0, 4], rightUpperLeg: [-wave(t, 7) * 20, 0, -4], leftLowerLeg: [28, 0, 0], rightLowerLeg: [28, 0, 0] }),
};
// Climbing up the front of a window, her back to you.
POSES.climb = (t) => { const a = wave(t, 5), b = wave(t, 5, 0.5); return { turn: 180, pelvis: [0, 0, a * 6], spine: [4, 0, a * 7], chest: [0, 0, a * 4], head: [-8, a * 8, a * -5],
  leftUpperArm: [-28, 0, 38 + b * 26], rightUpperArm: [-28, 0, -38 + b * 26], leftLowerArm: [0, -24, 34 - b * 22], rightLowerArm: [0, 24, -34 - b * 22],
  leftUpperLeg: [-42 + a * 30, 0, 16], rightUpperLeg: [-42 - a * 30, 0, -16], leftLowerLeg: [66 - a * 34, 0, 0], rightLowerLeg: [66 + a * 34, 0, 0], leftFoot: [18, 0, 0], rightFoot: [18, 0, 0] }; };
// Held up by her collar: limp, legs dangling and trailing a little behind the swing.
POSES.drag = (t, dir, trail) => ({ turn: 12, spine: [7 + wave(t, 1.6), 0, trail * 0.3], chest: [3, 0, 0], head: [9 + wave(t, 1.1) * 2, 0, 5 - trail * 0.5],
  leftUpperArm: [-20 + wave(t, 1.7) * 3, 0, -70 + trail * 0.6], rightUpperArm: [-20 + wave(t, 1.7, 1) * 3, 0, 70 + trail * 0.6], leftLowerArm: [0, -26, 0], rightLowerArm: [0, 26, 0],
  leftUpperLeg: [-24 + wave(t, 1.9) * 5, 0, 3 + trail], rightUpperLeg: [-9 - wave(t, 1.9) * 5, 0, -3 + trail], leftLowerLeg: [42 + wave(t, 1.9, 1) * 6, 0, 0], rightLowerLeg: [20 - wave(t, 1.9, 1) * 6, 0, 0],
  leftFoot: [30, 0, 0], rightFoot: [28, 0, 0] });
// Held far too high: knees drawn up, arms around herself, shaking, and now and then a kick.
const FRIGHT = (t) => { const kick = Math.max(0, wave(t, 2.3)) * wave(t, 13); return { turn: 12, spine: [15, 0, wave(t, 37) * 1.3], chest: [5, 0, 0], head: [8, wave(t, 5) * 13, wave(t, 33) * 1.4],
  leftUpperArm: [-38, 0, -74], rightUpperArm: [-38, 0, 74], leftLowerArm: [0, -118, -6], rightLowerArm: [0, 118, 6],
  leftUpperLeg: [-66 + kick * 26, 0, 5], rightUpperLeg: [-58 - kick * 26, 0, -5], leftLowerLeg: [88 - kick * 22, 0, 0], rightLowerLeg: [80 + kick * 22, 0, 0], leftFoot: [22, 0, 0], rightFoot: [22, 0, 0] }; };
const SONG_FACES = { sadsong: { sad: 0.85, blink: 0.45 }, party: { happy: 1 }, rock: { angry: 0.45, blink: 0.7, oh: 0.3 } };
const FEARS = [{}, { sad: 0.5 }, { sad: 0.75, oh: 0.35 }, { sad: 0.9, oh: 0.75 }]; // her face
// Walking and running are one movement: the faster she goes, the longer and higher her steps.
// `p` is where she is in the step, `g` 0..1 from standing to walking, `k` 0..1 from walking to running,
// `q` 0..1 how much she steps on the spot while turning.
const swingOf = (g, k) => g * (16 + 16 * k); // degrees each leg swings to the front and back
function gait(p, g, k, q) {
  const s = Math.sin(p), swing = swingOf(g, k), arm = g * (15 + 27 * k), elbow = 14 + 62 * k;
  const leg = (sign) => {
    const lift = Math.max(0, sign * Math.cos(p)); // in the air while it swings forward
    const up = lift * q * 15;
    const thigh = -sign * s * swing - up - lift * k * 14, knee = 4 * g + lift * g * (30 + 42 * k) + up * 2;
    return [[thigh, 0, 0], [knee, 0, 0], [-(thigh + knee) * (1 - lift * 0.7 * g), 0, 0]];
  };
  const l = leg(1), r = leg(-1);
  const c = Math.cos(p);
  return { hips: -0.8 * (1 - Math.cos(s * swing * RAD)) + k * 0.05 * Math.abs(s), shift: -c * 0.02 * g, pelvis: [0, -s * 5 * g, -c * 2.5 * g],
    spine: [3 * g + 9 * k, s * 6 * g, c * 2.5 * g], chest: [k * 2, s * 6 * g, c * 1.5 * g], head: [-2 * g - 7 * k, -s * 6 * g, -c * 2 * g],
    leftUpperLeg: l[0], leftLowerLeg: l[1], leftFoot: l[2], rightUpperLeg: r[0], rightLowerLeg: r[1], rightFoot: r[2],
    leftUpperArm: [s * arm, 0, -73 + c * 2 * g], rightUpperArm: [-s * arm, 0, 73 + c * 2 * g], leftLowerArm: [0, -elbow - Math.max(0, -s) * 16 * g, -4], rightLowerArm: [0, elbow + Math.max(0, s) * 16 * g, 4] };
}

// Sitting on an edge, facing you, legs hanging. `knee` is the bend that lets her feet
// hang straight, or stick out a little where there is no room below (the taskbar).
const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const breath = (t) => wave(t, 1.6) * 1.2;
const seated = (knee, more) => ({ hips: 'seat', leftUpperLeg: [-88, 0, 2], rightUpperLeg: [-88, 0, -2], leftLowerLeg: [knee, 0, 0], rightLowerLeg: [knee, 0, 0], leftFoot: [18, 0, 0], rightFoot: [18, 0, 0], ...more });
const LEFT_PROP = { leftUpperArm: [14, 0, -71], leftLowerArm: [0, -4, 0], leftHand: [0, 0, 40] };
const RIGHT_PROP = { rightUpperArm: [14, 0, 71], rightLowerArm: [0, 4, 0], rightHand: [0, 0, -40] };
const LEFT_LAP = { leftUpperArm: [-20, 0, -76], leftLowerArm: [0, -48, -34] };
const RIGHT_LAP = { rightUpperArm: [-20, 0, 76], rightLowerArm: [0, 48, 34] };
export const SITS = [
  // One hand on the edge, legs slanted, head tilted.
  (t, k) => seated(k, { ...RIGHT_PROP, ...LEFT_LAP, turn: -10, spine: [2 + breath(t), 0, 6], chest: [0, 0, 3], head: [2, 8, -10 + wave(t, 0.8) * 3],
    leftUpperLeg: [-88, 12, 2], rightUpperLeg: [-88, 12, -2], leftLowerLeg: [k, 0, 8], rightLowerLeg: [k - 5, 0, 8] }),
  // Both hands in her lap, knees together.
  (t, k) => seated(k, { ...LEFT_LAP, ...RIGHT_LAP, turn: 6, spine: [5 + breath(t), 0, 0], head: [9 + wave(t, 0.7) * 3, wave(t, 0.4) * 6, 3] }),
  // Hands on the edge, swinging her legs.
  (t, k) => seated(k, { ...LEFT_PROP, ...RIGHT_PROP, spine: [-3 + breath(t), 0, wave(t, 1.6) * 2], head: [-2, wave(t, 0.5) * 8, wave(t, 1.6) * 5],
    leftLowerLeg: [k - 16 + wave(t, 3.2) * 20, 0, 0], rightLowerLeg: [k - 16 - wave(t, 3.2) * 20, 0, 0] }),
  // Leaning forward, cheek on her hand.
  (t, k) => seated(k, { ...LEFT_LAP, turn: 12, spine: [17 + breath(t), 0, 0], chest: [9, 0, -3], head: [-14, 0, -9 + wave(t, 0.6) * 2],
    rightUpperArm: [-46, 0, 66], rightLowerArm: [0, 128, 0], rightHand: [0, 0, 0] }),
];
const PUSH = (knee) => seated(knee, { ...LEFT_PROP, ...RIGHT_PROP, spine: [16, 0, 0], head: [-8, 0, 0] });
// Squatting with her feet flat: `a` is how far her thighs have folded.
const squat = (a) => ({ squat: a, spine: [a * 0.3, 0, 0], head: [-a * 0.2, 0, 0], leftUpperLeg: [-a, 0, 1], rightUpperLeg: [-a, 0, -1], leftLowerLeg: [a * 2, 0, 0], rightLowerLeg: [a * 2, 0, 0],
  leftFoot: [-a, 0, 0], rightFoot: [-a, 0, 0], leftUpperArm: [-a * 0.25, 0, -72 + a * 0.12], rightUpperArm: [-a * 0.25, 0, 72 - a * 0.12], leftLowerArm: [0, -12, 0], rightLowerArm: [0, 12, 0] });
// Lying on her front along the edge, up on her elbows, legs in the air. `at` is the height of
// her hip joints above the edge. On the way she kneels, then goes on her hands and knees.
const KNEEL = (dir) => ({ at: 0.2, turn: 80 * dir, spine: [10, 0, 0], head: [6, 0, 0], leftUpperLeg: [-86, 0, 2], rightUpperLeg: [-86, 0, -2], leftLowerLeg: [160, 0, 0], rightLowerLeg: [160, 0, 0], leftFoot: [40, 0, 0], rightFoot: [40, 0, 0],
  leftUpperArm: [-34, 0, -72], rightUpperArm: [-34, 0, 72], leftLowerArm: [0, -20, 0], rightLowerArm: [0, 20, 0] });
const CRAWL = (dir) => ({ at: 0.42, turn: 82 * dir, pelvis: [74, 0, 0], spine: [4, 0, 0], head: [-34, 0, 0], leftUpperLeg: [-74, 0, 2], rightUpperLeg: [-74, 0, -2], leftLowerLeg: [88, 0, 0], rightLowerLeg: [88, 0, 0], leftFoot: [50, 0, 0], rightFoot: [50, 0, 0],
  leftUpperArm: [-76, 0, -78], rightUpperArm: [-76, 0, 78], leftLowerArm: [0, -14, 0], rightLowerArm: [0, 14, 0] });
const LIE = (t, dir) => ({ at: 0.125, turn: 82 * dir, pelvis: [86, 0, 0], spine: [-17, 0, 0], chest: [-15 + wave(t, 1.6), 0, 0], head: [-24 + wave(t, 0.7) * 3, -dir * (42 + wave(t, 0.45) * 10), wave(t, 0.9) * 5],
  leftUpperLeg: [4, 0, 3], rightUpperLeg: [4, 0, -3], leftLowerLeg: [72 + wave(t, 2.4) * 34, 0, 0], rightLowerLeg: [72 - wave(t, 2.4) * 34, 0, 0], leftFoot: [30, 0, 0], rightFoot: [30, 0, 0],
  leftUpperArm: [-62, 0, -80], rightUpperArm: [-62, 0, 80], leftLowerArm: [0, -70, -14], rightLowerArm: [0, 70, 14] });
// Asleep: down flat, her head on her folded arms.
const NAPS = { chibi: (t, dir) => ({ at: 0.14, turn: 84 * dir, pelvis: [88, 0, 0], spine: [-8, 0, 0], chest: [-8 + wave(t, 1.1) * 1.4, 0, 0], head: [-10 + wave(t, 1.1), -dir * 80, -dir * 14],
  leftUpperLeg: [3, 0, 4], rightUpperLeg: [-4, 0, -4], leftLowerLeg: [6, 0, 0], rightLowerLeg: [10, 0, 0], leftFoot: [50, 0, 0], rightFoot: [46, 0, 0],
  leftUpperArm: [20, 0, -76], rightUpperArm: [20, 0, 76], leftLowerArm: [0, -10, 0], rightLowerArm: [0, 10, 0] }) };
const NAP = (t, dir) => ({ at: 0.105, turn: 82 * dir, pelvis: [89, 0, 0], spine: [-7, 0, 0], chest: [-9 + wave(t, 1.1) * 1.6, 0, 0], head: [-4 + wave(t, 1.1), -dir * 58, -dir * 4],
  leftUpperLeg: [3, 0, 4], rightUpperLeg: [-14, 0, -7], leftLowerLeg: [6, 0, 0], rightLowerLeg: [26, 0, 0], leftFoot: [50, 0, 0], rightFoot: [46, 0, 0],
  leftUpperArm: [-108, 0, -62], rightUpperArm: [-108, 0, 62], leftLowerArm: [0, -96, 0], rightLowerArm: [0, 96, 0] });
// Jumping: crouch with the arms back, then `k` 0..1 through the air: stretch, tuck, reach for the edge.
const CROUCH = (aim) => ({ ...squat(58), turn: aim, spine: [26, 0, 0], head: [-18, 0, 0], leftUpperArm: [48, 0, -66], rightUpperArm: [48, 0, 66] });
const LEAP = [
  (aim) => ({ turn: aim, spine: [8, 0, 0], head: [-14, 0, 0], leftUpperLeg: [-14, 0, 0], rightUpperLeg: [16, 0, 0], leftLowerLeg: [26, 0, 0], rightLowerLeg: [30, 0, 0], leftFoot: [35, 0, 0], rightFoot: [35, 0, 0], leftUpperArm: [-20, 0, 52], rightUpperArm: [-20, 0, -52], leftLowerArm: [0, -12, 0], rightLowerArm: [0, 12, 0] }),
  (aim) => ({ turn: aim * 0.7, spine: [14, 0, 0], head: [-6, 0, 0], leftUpperLeg: [-78, 0, 3], rightUpperLeg: [-58, 0, -3], leftLowerLeg: [96, 0, 0], rightLowerLeg: [92, 0, 0], leftFoot: [25, 0, 0], rightFoot: [25, 0, 0], leftUpperArm: [-10, 0, 14], rightUpperArm: [-10, 0, -14], leftLowerArm: [0, -24, 0], rightLowerArm: [0, 24, 0] }),
  (aim) => ({ turn: aim * 0.25, spine: [12, 0, 0], head: [4, 0, 0], leftUpperLeg: [-30, 0, 3], rightUpperLeg: [-26, 0, -3], leftLowerLeg: [34, 0, 0], rightLowerLeg: [30, 0, 0], leftFoot: [8, 0, 0], rightFoot: [8, 0, 0], leftUpperArm: [-24, 0, -24], rightUpperArm: [-24, 0, 24], leftLowerArm: [0, -20, 0], rightLowerArm: [0, 20, 0] }),
];
const LIE_TIME = 2.6;
export const GETUP_TIME = 2.6;
const SIT_TIME = 1.5;
export const RISE_TIME = 1.6;

// Standing. Her weight rests on one leg: `side` moves her hips over it (metres, + is her
// left), `tilt` lifts that hip, and the legs are turned back so both feet stay where they
// are. The other leg can bend, step out or step forward.
let LEG = 0.8; // how long her legs are, set when she is loaded
function stance({ side: wide = 0, tilt = 0, left = {}, right = {} }, more) {
  const side = wide * LEG / 0.8, back = -Math.asin(side / LEG) / RAD;
  const leg = ({ out = 0, front = 0, bend = 0, toe = 0 }, sign) => [[-front - bend, 0, back - tilt + sign * out], [bend * 2, 0, 0], [front - bend + toe, sign * 8, -back - sign * out]];
  const l = leg(left, 1), r = leg(right, -1);
  return { shift: side, pelvis: [0, 0, tilt], leftUpperLeg: l[0], leftLowerLeg: l[1], leftFoot: l[2], rightUpperLeg: r[0], rightLowerLeg: r[1], rightFoot: r[2], ...more };
}
const LEFT_DOWN = (t) => ({ leftUpperArm: [wave(t, 1.6) * 2, 0, -73 + wave(t, 1.6) * 1.5], leftLowerArm: [0, -14, 0] });
const RIGHT_DOWN = (t) => ({ rightUpperArm: [wave(t, 1.6) * 2, 0, 73 - wave(t, 1.6) * 1.5], rightLowerArm: [0, 14, 0] });
const air = (t) => wave(t, 1.6) * 1.2; // breathing
export const STANDS = [
  // At ease, weight on her left leg.
  (t) => stance({ side: 0.035 + wave(t, 0.7) * 0.006, tilt: 4, right: { bend: 9, out: 3, toe: 5 } }, { ...LEFT_DOWN(t), ...RIGHT_DOWN(t), spine: [air(t), 0, -5], chest: [air(t), 0, -2], head: [1, wave(t, 0.5) * 5, 5 + wave(t, 0.7) * 2] }),
  // A hand on her hip, weight on her right leg.
  (t) => stance({ side: -0.05 + wave(t, 0.6) * 0.006, tilt: -6, left: { bend: 11, out: 6, toe: 6 } }, { ...LEFT_DOWN(t), turn: 10, rightUpperArm: [14, 0, 42], rightLowerArm: [0, 25, 98], spine: [air(t), 0, 7], chest: [air(t), 0, 3], head: [0, wave(t, 0.5) * 5, -8 + wave(t, 0.6) * 2] }),
  // Arms folded.
  (t) => stance({ side: 0.04, tilt: 4, right: { front: 8, bend: 4, out: 4 } }, { turn: -8, spine: [-2 + air(t), 0, -4], chest: [air(t), 0, -2], head: [2, 6 + wave(t, 0.4) * 6, 4],
    leftUpperArm: [-30, 0, -70], leftLowerArm: [0, -34, -82], rightUpperArm: [-24, 0, 72], rightLowerArm: [0, 38, 74] }),
  // Thinking, finger to her cheek.
  (t) => stance({ side: -0.04, tilt: -4, left: { bend: 8, out: 3, toe: 4 } }, { turn: 8, spine: [2 + air(t), 0, 5], chest: [air(t), 0, 2], head: [4 + wave(t, 0.8) * 2, -8, -9 + wave(t, 0.5) * 2],
    rightUpperArm: [-36, 0, 66], rightLowerArm: [0, 126, -4], leftUpperArm: [-22, 0, -76], leftLowerArm: [0, -40, -74] }),
  // Hands behind her back, swaying a little.
  (t) => stance({ side: wave(t, 1.1) * 0.022, tilt: wave(t, 1.1) * 2 }, { turn: wave(t, 1.1) * 7, spine: [4 + air(t), 0, wave(t, 1.1) * -3], head: [-2, 0, 7 + wave(t, 1.1) * 3],
    leftUpperArm: [30, 0, -68], leftLowerArm: [0, 20, -52], rightUpperArm: [30, 0, 68], rightLowerArm: [0, -20, 52] }),
  // Hands together in front.
  (t) => stance({ side: 0.02 + wave(t, 0.6) * 0.008, tilt: 2, right: { bend: 5, toe: 3 } }, { spine: [2 + air(t), 0, -2], head: [5 + wave(t, 0.7) * 2, wave(t, 0.4) * 6, -4],
    leftUpperArm: [-14, 0, -72], leftLowerArm: [0, -46, -46], rightUpperArm: [-14, 0, 72], rightLowerArm: [0, 46, 46] }),
  // A hand to her forehead.
  (t) => stance({ side: 0.05, tilt: 6, right: { bend: 10, out: 5, toe: 6 } }, { ...LEFT_DOWN(t), turn: -6, spine: [-2 + air(t), 0, -7], chest: [air(t), 0, -3], head: [4, 0, 9 + wave(t, 0.6) * 2],
    rightUpperArm: [0, 0, -52 + wave(t, 1.6)], rightLowerArm: [0, -48, -118] }),
  // Both hands on her hips, tapping a foot.
  (t) => stance({ side: -0.03, tilt: -3, left: { front: 9, out: 5, toe: -5 - Math.max(0, wave(t, 5)) * 11 } }, { spine: [3 + air(t), 0, 3], head: [5, 0, -5 + wave(t, 2.5) * 2],
    leftUpperArm: [14, 0, -42], leftLowerArm: [0, -25, -98], rightUpperArm: [14, 0, 42], rightLowerArm: [0, 25, 98] }),
];

// Face weights and, while standing, what the body adds.
const MOODS = {
  normal: { face: {} },
  happy: { face: { happy: 1 }, body: (t) => ({ hips: Math.abs(wave(t, 9)) * 0.04, leftUpperArm: [0, 0, 40 + wave(t, 9) * 10], rightUpperArm: [0, 0, -40 - wave(t, 9) * 10], leftLowerArm: [0, -25, 0], rightLowerArm: [0, 25, 0] }) },
  sad: { face: { sad: 0.9 }, body: (t) => ({ spine: [8, 0, 0], head: [6 + wave(t, 0.8) * 3, wave(t, 0.5) * 5, 4], leftUpperArm: [-12, 0, -76], rightUpperArm: [-12, 0, 76] }) },
  angry: { face: { angry: 1 }, body: (t) => ({ spine: [6, 0, 0], head: [6, 0, wave(t, 30) * 0.8], leftUpperArm: [14, 0, -42], rightUpperArm: [14, 0, 42], leftLowerArm: [0, -25, -98], rightLowerArm: [0, 25, 98] }) },
  shy: { face: { relaxed: 0.7 }, body: (t) => ({ spine: [4, wave(t, 2) * 8, 0], head: [12, 16, 8], leftUpperArm: [-14, 0, -70], rightUpperArm: [-14, 0, 70], leftLowerArm: [0, -50, -48], rightLowerArm: [0, 50, 48] }) },
  surprised: { face: { surprised: 0.75, Surprised: 0.75 }, body: () => ({ spine: [-6, 0, 0], head: [-6, 0, 0], leftUpperArm: [-10, 0, -30], rightUpperArm: [-10, 0, 30], leftLowerArm: [0, -60, 0], rightLowerArm: [0, 60, 0] }) },
  // Her hand before her mouth, the other arm stretched.
  yawn: { face: { blink: 0.95, oh: 0.95 }, body: (t) => ({ head: [-9 + wave(t, 1.6) * 2, -6, 5], spine: [-5, 0, 3], rightUpperArm: [-36, 0, 66], rightLowerArm: [0, 122, -4], leftUpperArm: [-8, 0, 40 + wave(t, 1.6) * 5], leftLowerArm: [0, -18, 0] }) },
  sleepy: { face: { blink: 0.75, oh: 0.2 }, body: (t) => ({ head: [14 + wave(t, 1.5) * 9, 0, 6], spine: [5, 0, 0] }) },
  bored: { face: { blink: 0.4 }, body: (t) => ({ head: [6, wave(t, 0.8) * 14, 12], spine: [4, 0, 4] }) },
  love: { face: { happy: 1 }, body: (t) => ({ spine: [2, wave(t, 2.2) * 6, wave(t, 2.2) * 3], head: [4, 0, 8 + wave(t, 2.2) * 5], leftUpperArm: [-34, 0, -72], rightUpperArm: [-34, 0, 72], leftLowerArm: [0, -112, -12], rightLowerArm: [0, 112, 12] }) },
  scared: { face: { sad: 0.7, oh: 0.35 }, body: (t) => ({ hips: -0.02, spine: [9, 0, wave(t, 34) * 0.9], head: [4, wave(t, 2.6) * 14, wave(t, 31)], leftUpperArm: [-38, 0, -74], rightUpperArm: [-38, 0, 74], leftLowerArm: [0, -118, -6], rightLowerArm: [0, 118, 6] }) },
  hot: { face: { sad: 0.4, blink: 0.45, oh: 0.35 }, body: (t) => ({ spine: [9 + wave(t, 3.2) * 2, 0, 0], head: [11 + wave(t, 3.2) * 3, 0, 5], rightUpperArm: [-44, 0, 62], rightLowerArm: [0, 118, 4 + wave(t, 11) * 13], leftUpperArm: [4, 0, -72] }) },
  ouch: { face: { sad: 0.8, blink: 1 }, body: (t) => ({ spine: [12, 0, 5], head: [14, wave(t, 9) * 3, 8], rightUpperArm: [-10, 0, -52], rightLowerArm: [0, -48, -112] }) },
  annoyed: { face: { angry: 0.55, blink: 0.25 }, body: () => ({ spine: [-2, 8, 0], head: [2, 12, 8], leftUpperArm: [14, 0, -42], leftLowerArm: [0, -25, -98] }) },
  refuse: { face: { angry: 0.7, blink: 0.9 }, body: (t) => ({ spine: [-4, 10, 0], head: [-8, 18 + wave(t, 6) * 12, 0], leftUpperArm: [-30, 0, -70], leftLowerArm: [0, -34, -82], rightUpperArm: [-24, 0, 72], rightLowerArm: [0, 38, 74] }) },
  // Sitting she holds her head with both hands.
  dizzy: { seat: (t) => ({ spine: [8, 0, wave(t, 2.6, 1.6) * 5], head: [9 + wave(t, 5.2) * 2, 0, wave(t, 2.6, 2.2) * 7], leftUpperArm: [-39, 0, -72], rightUpperArm: [-39, 0, 72], leftLowerArm: [0, -112, -12], rightLowerArm: [0, 112, 12] }), face: { sad: 0.75, blink: 0.45, oh: 0.3 }, body: (t) => ({ spine: [wave(t, 3.1) * 6, 0, wave(t, 3.1, 1.6) * 9], head: [wave(t, 3.1, 0.6) * 11, 0, wave(t, 3.1, 2.2) * 14], leftUpperArm: [0, 0, -44 + wave(t, 3.1) * 10], rightUpperArm: [0, 0, 44 + wave(t, 3.1) * 10] }) },
  think: { face: {}, body: (t) => ({ head: [-9, -14, -8 + wave(t, 1.2) * 3], spine: [0, 0, 3], rightUpperArm: [-36, 0, 66], rightLowerArm: [0, 122, -4], leftUpperArm: [-22, 0, -76], leftLowerArm: [0, -40, -74] }) },
  asleep: { face: { blink: 1 }, body: (t) => ({ head: [24 + wave(t, 1.1) * 3, 0, 8], spine: [8 + wave(t, 1.1), 0, 0] }) },
};

// Hands busy with something, standing or sitting; the thing itself is in props.js.
const both = (x, z, y, across, more) => ({ leftUpperArm: [x, 0, -z], rightUpperArm: [x, 0, z], leftLowerArm: [0, -y, -across], rightLowerArm: [0, y, across], ...more });
const HOLDING = {
  book: (t) => both(-30, 74, 84, 14, { spine: [5 + drift(t, 3) * 1.5, 0, 0], head: [17 + drift(t, 1) * 3, wave(t, 0.9) * 9, drift(t, 2) * 4] }),
  pad: (t) => both(-24, 74, 78, 20, { spine: [8 + drift(t * 2, 3) * 3, 0, wave(t, 1.9) * 4], head: [12 + drift(t * 2, 1) * 4, drift(t * 2, 5) * 6, wave(t, 1.9, 1) * 6] }),
  phone: (t) => ({ leftUpperArm: [-20, 0, -76], leftLowerArm: [0, -46, -40], rightUpperArm: [-28, 0, 72], rightLowerArm: [0, 96, 14 + Math.max(0, wave(t, 3.1)) * 5], spine: [5, 0, drift(t, 3) * 2], head: [13 + drift(t, 1) * 3, -9 + drift(t, 5) * 4, -5 + drift(t, 2) * 4] }),
  // One arm carries it, the fingers of the other hand are busy.
  laptop: (t) => both(-26, 74, 80 + Math.sin(t * 13) * 1.6, 12, { spine: [6 + drift(t, 3) * 2, 0, 0], head: [13 + drift(t, 1) * 3, wave(t, 0.7) * 7, drift(t, 2) * 5] }),
  sketch: (t) => ({ leftUpperArm: [-26, 0, -74], leftLowerArm: [0, -80, -16], rightUpperArm: [-34 + wave(t, 2.3) * 3, 0, 66], rightLowerArm: [0, 88 + wave(t, 4.1) * 9, 14 + wave(t, 2.9) * 9], spine: [4, 0, drift(t, 3) * 3], head: [11 + drift(t, 1) * 4, 6 + wave(t, 0.8) * 8, 7 + drift(t, 2) * 5] }),
  board: (t) => both(-20, 72, 66, 0, { spine: [-2, 0, wave(t, 2.4) * 3], head: [-3, 0, wave(t, 2.4, 0.8) * 6] }),
  // One hand holds the cup, the other goes to her mouth and back.
  // To a sad song: head low, both hands at her heart, rocking slowly.
  sadsong: (t, eating, b) => { const a = Math.sin(b / 4); return { spine: [11, a * 3, a * 4], head: [17 + a * 2, a * 4, 7 + a * 5], leftUpperArm: [-30, 0, -74], rightUpperArm: [-30, 0, 74], leftLowerArm: [0, -104, -20], rightLowerArm: [0, 104, 20] }; },
  // To a DJ: hops on every beat with her hands in the air.
  party: (t, eating, b) => { const up = Math.abs(Math.cos(b)), low = 1 - up, a = Math.sin(b), c = Math.sin(b / 2); return { shift: c * 0.05, hips: -0.03 + up * 0.1, turn: c * 20, pelvis: [0, 0, a * 5], spine: [-2 + low * 8, a * 5, -c * 8], head: [low * 10 - 2, c * 8, c * 10],
    leftUpperLeg: [-20 * low - 4 * up, 0, 5], rightUpperLeg: [-20 * low - 14 * up, 0, -5], leftLowerLeg: [40 * low + 6 * up, 0, 0], rightLowerLeg: [40 * low + 26 * up, 0, 0], leftFoot: [-20 * low, 0, 0], rightFoot: [-20 * low, 0, 0],
    leftUpperArm: [-12, 0, 34 + c * 26], rightUpperArm: [-12, 0, -34 + c * 26], leftLowerArm: [0, -16, 20 + 34 * low], rightLowerArm: [0, 16, -20 - 34 * low] }; },
  // To rock: feet apart, an air guitar, and her head thrown down on every beat.
  rock: (t, eating, b) => { const low = 1 - Math.abs(Math.cos(b)), c = Math.sin(b / 4); return { hips: -0.045 - low * 0.02, turn: c * 14, spine: [4 + low * 13, 0, c * 5], head: [-4 + low * 30, c * 6, c * 8],
    leftUpperLeg: [-16 - low * 7, 0, 11], rightUpperLeg: [-16 - low * 7, 0, -11], leftLowerLeg: [32 + low * 14, 0, 0], rightLowerLeg: [32 + low * 14, 0, 0], leftFoot: [-16 - low * 7, 0, -11], rightFoot: [-16 - low * 7, 0, 11],
    leftUpperArm: [-34, 0, -36], leftLowerArm: [0, -58, 34 + Math.sin(b / 2) * 8], rightUpperArm: [-14, 0, 64], rightLowerArm: [0, 72, 6 + Math.sin(b * 2) * 20] }; },
  // Headphones on: one hand at her ear, her head goes with it.
  listen: (t, eating, b) => { const a = Math.sin(b / 2); return { spine: [3 + Math.cos(b) * 1.5, a * 5, a * 4], head: [6 + Math.cos(b) * 4, 0, 6 + a * 9], rightUpperArm: [-26, 0, 40], rightLowerArm: [0, 128, -24], leftUpperArm: [-16, 0, -74], leftLowerArm: [0, -46, -14] }; },
  popcorn: (t) => { const k = smooth(1.6 * Math.sin(t * 1.9) - 0.2); return { leftUpperArm: [-28, 0, -76], leftLowerArm: [0, -78, -24], rightUpperArm: [-28 - 14 * k, 0, 76 - 8 * k], rightLowerArm: [0, 78 + 50 * k, 24 - 22 * k], head: [5 - 3 * k, 0, 3 + drift(t, 2) * 5], spine: [3, 0, drift(t, 4) * 2] }; },
  hold: (t, eating) => { const k = eating ? 0.5 + 0.5 * Math.sin(t * 6) : 0; return { rightUpperArm: [-34 - 8 * k, 0, 66], rightLowerArm: [0, 96 + 26 * k, 8], head: [4 + 6 * k, -5, -4] }; },
  dance: (t, eating, b) => { const a = Math.sin(b), c = Math.sin(b / 2); return { shift: a * 0.045, hips: -0.02 + Math.abs(Math.cos(b)) * 0.025, turn: c * 16, pelvis: [0, 0, a * 6], spine: [2, a * 6, -a * 9], chest: [0, a * 5, -a * 4], head: [2 + Math.cos(b) * 5, c * 10, a * 12],
    leftUpperLeg: [-10 - 8 * a, 0, -a * 9], rightUpperLeg: [-10 + 8 * a, 0, -a * 9], leftLowerLeg: [20 + 16 * a, 0, 0], rightLowerLeg: [20 - 16 * a, 0, 0], leftFoot: [-10 - 8 * a, 0, a * 3], rightFoot: [-10 + 8 * a, 0, a * 3],
    leftUpperArm: [-20, 0, -8 + 46 * c], rightUpperArm: [-20, 0, 8 + 46 * c], leftLowerArm: [0, -56, 24 + a * 22], rightLowerArm: [0, 56, -24 + a * 22] }; },
};
// With her cat: reaching down to him on her side `s` (1: her left), stroking him there, holding
// him in front of her, and with him on her lap.
const DOWN = (s) => ({ ...squat(80), turn: 48 * s, spine: [20, 0, 0], head: [2, 0, -4 * s], leftUpperArm: [-46, 0, -66], rightUpperArm: [-46, 0, 66], leftLowerArm: [0, -30, 0], rightLowerArm: [0, 30, 0] });
const STROKE = (t, s) => { const [near, far] = s > 0 ? ['left', 'right'] : ['right', 'left']; return { ...squat(80), turn: 48 * s, spine: [18, 0, 0], head: [4 + wave(t, 1.3) * 2, 0, (-9 + wave(t, 2.6) * 3) * s],
  [`${near}UpperArm`]: [-64 + wave(t, 4.4) * 5, 0, -62 * s], [`${near}LowerArm`]: [0, (-20 + wave(t, 4.4, 0.8) * 12) * s, 0], [`${near}Hand`]: [0, 0, -16 * s], [`${far}UpperArm`]: [-22, 0, 78 * s], [`${far}LowerArm`]: [0, 26 * s, 10 * s] }; };
const CARRY = (t) => ({ spine: [-3, 0, wave(t, 1.2) * 2], head: [9 + wave(t, 0.8) * 2, wave(t, 0.5) * 5, -7 + wave(t, 1.2) * 3], leftUpperArm: [-4, 0, -72], leftLowerArm: [0, -66, -30], rightUpperArm: [-10 + wave(t, 3.4) * 2, 0, 72], rightLowerArm: [0, 68 + wave(t, 3.4, 1) * 5, 12 + wave(t, 3.4) * 7] });
const LAP = (t) => ({ spine: [6, 0, 0], head: [12 + wave(t, 0.8) * 2, wave(t, 0.5) * 5, -6 + wave(t, 1.2) * 2], leftUpperArm: [-28, 0, -80], leftLowerArm: [0, -48, -38], rightUpperArm: [-26 + wave(t, 3) * 3, 0, 74], rightLowerArm: [0, 76 + wave(t, 3, 0.8) * 7, 24] });
// Little things she does by herself. `seconds` long, eased in and out.
const LITTLE = {
  tuck: { seconds: 2.8, pose: (t) => ({ rightUpperArm: [-30, 0, 48], rightLowerArm: [0, 134, -16], head: [7, 6, -13 + wave(t, 3) * 2], spine: [2, 0, 3] }) },
  stretch: { seconds: 3.8, feet: true, face: { blink: 0.9 }, pose: (t) => ({ hips: 0.012, leftUpperArm: [-6, 0, 66], rightUpperArm: [-6, 0, -66], leftLowerArm: [0, -12, 72], rightLowerArm: [0, 12, -72], spine: [-7, 0, wave(t, 2) * 7], chest: [-6, 0, wave(t, 2) * 4], head: [-12, 0, wave(t, 2) * -6] }) },
  look: { seconds: 3.4, pose: (t, u) => { const y = Math.sin(u * Math.PI * 2) * 34; return { chest: [0, y * 0.3, 0], head: [-3, y, y * 0.12] }; } },
  hello: { seconds: 2.4, face: { happy: 0.9 }, pose: (t) => ({ rightUpperArm: [-12, 0, -22], rightLowerArm: [0, -34, -62 + wave(t, 11) * 20], head: [0, 0, -8 + wave(t, 5.5) * 3], spine: [0, 0, 4] }) },
  giggle: { seconds: 2.2, face: { happy: 0.8 }, pose: (t) => ({ rightUpperArm: [-40, 0, 68], rightLowerArm: [0, 124, 10], spine: [6 + wave(t, 13) * 1.6, 0, 2], head: [10 + wave(t, 13) * 2.4, 5, -6] }) },
  // Throws Mochi's ball to her left (the right of the picture) or her right: the arm swings back, then out and up.
  throwL: { seconds: 1.7, face: { happy: 0.7 }, pose: (t, u) => { const up = smooth((u - 0.28) / 0.22), back = smooth(u / 0.2) * (1 - up); return { leftUpperArm: [back * 24, 0, -62 + up * 92], leftLowerArm: [0, -8 - back * 14, 6], chest: [back * 5, up * 16 - back * 12, 0], spine: [back * 7, up * 8 - back * 6, up * -5], head: [2, 12, 0] }; } },
  throwR: { seconds: 1.7, face: { happy: 0.7 }, pose: (t, u) => { const up = smooth((u - 0.28) / 0.22), back = smooth(u / 0.2) * (1 - up); return { rightUpperArm: [back * 24, 0, 62 - up * 92], rightLowerArm: [0, 8 + back * 14, -6], chest: [back * 5, back * 12 - up * 16, 0], spine: [back * 7, back * 6 - up * 8, up * 5], head: [2, -12, 0] }; } },
  sway: { seconds: 4, feet: true, pose: (t) => ({ turn: wave(t, 2.4) * 16, chest: [0, wave(t, 2.4, -0.6) * 12, 0], head: [2, wave(t, 2.4, -1.2) * -10, wave(t, 2.4) * 5], leftUpperArm: [wave(t, 2.4, -0.9) * 14, 0, -66], rightUpperArm: [-wave(t, 2.4, -0.9) * 14, 0, 66] }) },
};
// How far her fingers are bent, in degrees at each joint.
const CURL = { normal: 17, angry: 62, refuse: 30, surprised: 4, scared: 34, love: 26, shy: 22 };
const CURL_HOLD = { book: 34, pad: 42, board: 46, popcorn: 36, phone: 36, laptop: 26, sketch: 40, hold: 40, dance: 24, listen: 22, sadsong: 40, party: 12, rock: 58 };
const FINGERS = [['Index', 0.8], ['Middle', 1], ['Ring', 1.15], ['Little', 1.25]];

// Dark shorts under her skirt: the part of her body around the hips, a few millimetres larger.
function addShorts(root) {
  const bodies = [];
  root.traverse((o) => { if (o.isSkinnedMesh && [o.material].flat().some((m) => /body/i.test(m.name) && /skin/i.test(m.name))) bodies.push(o); });
  for (const body of bodies) {
    const { position, normal } = body.geometry.attributes;
    const index = body.geometry.index;
    const inside = (i) => position.getY(i) > 0.73 && position.getY(i) < 1.0 && Math.abs(position.getX(i)) < 0.25;
    const keep = [];
    for (let i = 0; i < index.count; i += 3) {
      const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (tri.every(inside)) keep.push(...tri);
    }
    if (!keep.length) continue;
    const geometry = body.geometry.clone();
    geometry.morphAttributes = {};
    geometry.clearGroups();
    geometry.setIndex(keep);
    const p = geometry.attributes.position.clone();
    for (const i of new Set(keep)) p.setXYZ(i, position.getX(i) + normal.getX(i) * 0.005, position.getY(i) + normal.getY(i) * 0.005, position.getZ(i) + normal.getZ(i) * 0.005);
    geometry.setAttribute('position', p);
    const shorts = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial({ color: 0x20212e, side: THREE.DoubleSide }));
    shorts.name = 'shorts';
    shorts.position.copy(body.position); shorts.quaternion.copy(body.quaternion); shorts.scale.copy(body.scale);
    shorts.bind(body.skeleton, body.bindMatrix);
    body.parent.add(shorts);
  }
}

// Her sneakers, shaded like her other clothes.
const SNEAKERS = { upper: '#ffffff', panel: '#5b6184', mid: '#ffffff', out: '#3b3f5c', lace: '#ffffff', dark: '#5b6184', star: '#ffc940' };
function paintSneakers(root) {
  const found = {}; let like;
  root.traverse((o) => { if (!o.isMesh) return; const m = [o.material].flat()[0], k = m.name.match(/^Chibi_kick_(\w+)/); if (k) found[k[1]] = o; else if (/Tops/.test(m.name) && m.isMToonMaterial) like = m; });
  for (const o of Object.values(found)) { const m = like.clone(); for (const t of ['map', 'shadeMultiplyTexture', 'normalMap', 'matcapTexture', 'rimMultiplyTexture', 'emissiveMap', 'shadingShiftTexture', 'uvAnimationMaskTexture', 'outlineWidthMultiplyTexture']) m[t] = null; m.name = 'Sneaker'; m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = 0; m.shadingToonyFactor = 0.1; m.shadingShiftFactor = -0.12; m.needsUpdate = true; o.material = m; }
  for (const [k, o] of Object.entries(found)) { o.material.color.set(SNEAKERS[k]); o.material.shadeColorFactor.set(SNEAKERS[k]).multiply(new THREE.Color('#b8abc9')); }
}
// Her throat gets the colour of her face.
function skinThroat(root) {
  let mesh, like;
  root.traverse((o) => { if (!o.isMesh) return; const m = [o.material].flat()[0]; if (m.name === 'Chibi_throat') mesh = o; else if (/Body.*_SKIN/.test(m.name) && m.isMToonMaterial) like = m; });
  const m = like.clone(); m.name = 'Throat'; m.map = null; m.shadeMultiplyTexture = null; m.normalMap = null; m.emissiveMap = null; m.shadingShiftTexture = null; m.side = THREE.DoubleSide; m.needsUpdate = true;
  m.color.set('#fbd3bb'); m.shadeColorFactor.set('#efb59b');
  mesh.material = m;
}
// Her full trousers get the same cloth shading as the rest of her clothes, with drawn folds and seams.
const TROUSERS = { school: '#5b6184', pink: '#8ea4d8', cat: '#4b5178', boishakh: '#fbead2', princess: '#efe3ff' };
function clothTrousers(root) {
  let mesh, like;
  root.traverse((o) => { if (!o.isMesh) return; const m = [o.material].flat()[0]; if (m.name === 'Chibi_pants') mesh = o; else if (/Tops/.test(m.name) && m.isMToonMaterial) like = m; });
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const ink = c.getContext('2d'); ink.fillStyle = '#fff'; ink.fillRect(0, 0, 512, 1024);
  const line = (x0, y0, x1, y1, bend, w, a) => { ink.filter = `blur(${w / 2.5}px)`; ink.strokeStyle = `rgba(70,60,110,${a})`; ink.lineWidth = w; ink.beginPath(); ink.moveTo(x0, y0); ink.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + bend, x1, y1); ink.stroke(); };
  for (const [y, a] of [[70, 0.2], [130, 0.14], [470, 0.2], [520, 0.24], [565, 0.16], [880, 0.2], [925, 0.24], [962, 0.18]]) for (const x of [60, 300]) line(x, y, x + 170, y + 24, 22, 12, a);
  line(0, 0, 0, 1024, 0, 9, 0.28); line(256, 0, 256, 1024, 0, 4, 0.34); // crease in front, seam at the side
  line(0, 1004, 512, 1004, 0, 4, 0.36);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 8;
  const m = like.clone(); m.name = 'Trousers'; m.map = map; m.shadeMultiplyTexture = map; m.normalMap = null; m.matcapTexture = null; m.rimMultiplyTexture = null; m.emissiveMap = null; m.shadingShiftTexture = null; m.uvAnimationMaskTexture = null; m.outlineWidthMultiplyTexture = null; m.side = THREE.DoubleSide; m.transparent = false; m.alphaTest = 0; m.needsUpdate = true;
  mesh.material = m;
  return (name) => { m.color.set(TROUSERS[name] || TROUSERS.school); m.shadeColorFactor.set(m.color).multiply(new THREE.Color('#b9b2d6')); };
}

// The tall girl and the chibi one: where she is held (same as in hang.js), her middle, the size
// of her head, how high her eyes are, the length of her legs and how far she reaches forward.
const TALL = { neck: 1.36, middle: 0.8, head: 1, eyes: 1.45, leg: 0.8, front: 0 };
const CHIBI = { neck: 0.83, middle: 0.52, head: HEAD * 1.08, eyes: 1.03, leg: 0.43, front: 0.06 };
const CAT_SIZE = 0.34; // metres for each unit of his body, same as in main.js
const WARM = ['nightcap', 'beanie', 'beret'];
const SEAT = 0.1; // her hip joints above the edge she sits on, in metres
export const VIEW = { below: 0.74, above: 1.8, width: 2.2 }; // what the picture shows around her feet, in metres

export async function createGirl(canvas, url, { chibi = true } = {}) {
  const IS = chibi ? CHIBI : TALL;
  LEG = IS.leg;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(16, 1, 0.1, 30);
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI * 0.85);
  sun.position.set(0.6, 1.4, 2);
  scene.add(sun, new THREE.AmbientLight(0xffffff, 0.75));

  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const { vrm } = (await loader.parseAsync(await (async () => { const file = await (await fetch(url)).arrayBuffer(); return chibi ? toChibi(file) : file; })(), '')).userData;
  VRMUtils.removeUnnecessaryVertices(vrm.scene);
  VRMUtils.combineSkeletons(vrm.scene);
  VRMUtils.rotateVRM0(vrm);
  const flip = vrm.meta.metaVersion === '0' ? -1 : 1; // older models face the other way
  const stage = new THREE.Group();
  stage.add(vrm.scene);
  // Swings around her collar when she is held.
  const hand = new THREE.Group();
  hand.position.y = IS.neck - IS.middle;
  stage.position.y = -IS.neck;
  hand.add(stage);
  // Tumbles around her middle when she is thrown.
  const roll = new THREE.Group();
  roll.position.y = IS.middle;
  roll.add(hand);
  scene.add(roll);
  // A soft dark patch where she touches the ground or the edge she sits on.
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const ink = dot.getContext('2d'), fade = ink.createRadialGradient(32, 32, 0, 32, 32, 32);
  fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.5, 'rgba(0,0,0,.5)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
  ink.fillStyle = fade; ink.fillRect(0, 0, 64, 64);
  const patch = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, opacity: 0 }));
  patch.position.set(0, 0.012, -0.4);
  patch.renderOrder = -1;
  scene.add(patch);
  vrm.scene.traverse((o) => { o.frustumCulled = false; });

  if (chibi) vrm.scene.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) {
    if (/hair/i.test(m.name)) { m.transparent = false; m.alphaTest = 0.5; m.depthWrite = true; m.matcapTexture = null; m.parametricRimColorFactor?.set(0, 0, 0); if (m.outlineWidthFactor !== undefined) m.outlineWidthFactor = 0; m.needsUpdate = true; } // no pale edges
    if (m.outlineWidthFactor !== undefined && /face|skin/i.test(m.name)) m.outlineWidthFactor = 0;
    if (/_SKIN/.test(m.name)) m.color.set('#fff0e4'); // a little warmer
    if (/CLOTH|SKIN/.test(m.name)) { m.parametricRimColorFactor?.set(0, 0, 0); m.matcapTexture = null; m.rimMultiplyTexture = null; m.needsUpdate = true; if (m.outlineWidthFactor !== undefined) m.outlineWidthFactor = 0; } // no golden edges
    if (chibi && /Body.*SKIN .Outline/.test(m.name)) { m.outlineColorFactor.set('#efb59b'); m.outlineLightingMixFactor = 0; } // the inside of her collar, seen under a raised chin
  } });
  const bone = (name) => vrm.humanoid.getNormalizedBoneNode(name === 'pelvis' ? 'hips' : name);
  const hips = bone('hips');
  const rest = hips.position.y;
  const restX = hips.position.x;
  vrm.scene.updateWorldMatrix(true, true);
  const height = new THREE.Box3().setFromObject(vrm.scene).max.y;
  if (!chibi) addShorts(vrm.scene);
  const dress = createWardrobe(vrm.scene), trousers = chibi && clothTrousers(vrm.scene);
  const wear = (name) => { dress(name); if (trousers) trousers(name); };
  if (chibi) { wear('school'); skinThroat(vrm.scene); }
  if (chibi) paintSneakers(vrm.scene);
  const props = createProps();
  // The clothes of clothes.js are cut for the chibi girl only.
  const sewn = chibi && createSewn(vrm), hats = Object.keys(props.head).filter((n) => !['glasses', 'headphones'].includes(n));
  let hat = null, scarf = null;
  if (chibi) { scarf = scarfOf(SEWN.winter.scarf); scarf.visible = false; vrm.humanoid.getRawBoneNode('neck').getWorldPosition(scarf.position); scene.add(scarf); scarf.updateMatrixWorld(true); (vrm.humanoid.getRawBoneNode('upperChest') || vrm.humanoid.getRawBoneNode('chest')).attach(scarf); }
  const crown = new THREE.Group(); // the middle of her head, facing the way she does
  crown.rotation.y = flip < 0 ? Math.PI : 0;
  crown.position.set(0, 0.1 * IS.head, 0);
  crown.scale.setScalar(IS.head);
  vrm.humanoid.getRawBoneNode('head').add(crown);
  for (const p of Object.values(props.head)) { p.visible = false; crown.add(p); }
  for (const p of Object.values(props.hands)) { p.visible = false; p.scale.setScalar(0.01); scene.add(p); }
  const stars = createStars(); scene.add(stars);
  const furniture = createFurniture();
  for (const f of Object.values(furniture)) { f.visible = false; f.userData.k = 0; scene.add(f); }
  // Pops in and out; `size` 0..1.
  const showing = (f, on, dt) => { const k = f.userData.k += ((on ? 1 : 0) - f.userData.k) * (1 - Math.exp(-dt * 7)); f.visible = k > 0.03; f.scale.setScalar(Math.max(0.01, k)); };
  const palm = (side) => vrm.humanoid.getRawBoneNode(`${side}Hand`).getWorldPosition(new THREE.Vector3());
  const fingers = ['left', 'right'].flatMap((side) => [...FINGERS.flatMap(([f, k]) => ['Proximal', 'Intermediate', 'Distal'].map((j, i) => ({ side, k: k * [1, 1.25, 0.8][i], seed: f.length + i, node: vrm.humanoid.getNormalizedBoneNode(side + f + j) })))].filter((b) => b.node));
  // Hair and skirt swing with her movements, but do not fly up when she sits down.
  const pelvis = vrm.humanoid.getRawBoneNode('hips');
  for (const joint of vrm.springBoneManager?.joints || []) joint.center = pelvis;
  vrm.springBoneManager?.setInitState();
  const target = new THREE.Object3D();
  scene.add(target);
  vrm.lookAt.target = target;

  const legs = Math.abs(bone('leftLowerLeg').position.y) + Math.abs(bone('leftFoot').position.y);
  const height0 = (p) => (p.at !== undefined ? p.at - rest : p.hips === 'seat' ? SEAT - rest : p.squat ? -legs * (1 - Math.cos(p.squat * RAD)) : p.hips || 0);
  const mix = (a, b, k) => {
    const out = { shift: (a.shift || 0) + ((b.shift || 0) - (a.shift || 0)) * k, hips: height0(a) + (height0(b) - height0(a)) * k, turn: (a.turn || 0) + ((b.turn || 0) - (a.turn || 0)) * k };
    for (const n of names) { const p = a[n] || [0, 0, 0], q = b[n] || [0, 0, 0]; out[n] = p.map((v, i) => v + (q[i] - v) * k); }
    return out;
  };
  // Poses follow each other without a jump, however soon the next one is asked for.
  const sway = { from: STANDS[0], to: 0, blend: 1 };
  function standing(dt) {
    if (state.stand !== sway.to && sway.blend >= 1) { sway.from = STANDS[sway.to]; sway.to = state.stand; sway.blend = 0; }
    sway.blend = Math.min(1, sway.blend + dt / 1.7);
    return mix(sway.from(time), STANDS[sway.to](time), smooth(sway.blend));
  }
  // On her feet: standing, setting off, walking, running, slowing down and turning.
  const legwork = { p: 0, v: 0, spin: 0 };
  function onFeet(dt, moving, body) {
    legwork.v += ((moving ? state.v : 0) - legwork.v) * (1 - Math.exp(-dt * 14));
    const v = legwork.v < 0.004 ? 0 : legwork.v;
    const g = Math.min(1, v / 0.6), k = smooth((v - 0.7) / 1.2), q = Math.min(1, Math.abs(legwork.spin) / 150) * (1 - g);
    // Her feet go back as fast as she goes forward, so they do not slide.
    const length = 2 * LEG * Math.sin(swingOf(1, k) * RAD) * Math.max(g, 0.15) * (1.15 + 0.25 * k);
    legwork.p += (v * Math.PI / length + q * 8) * dt;
    const still = { ...standing(dt), ...body };
    const out = mix(still, gait(legwork.p, g, k, q), smooth(Math.max(g * 2, q * 1.3)));
    out.turn = moving ? 72 * state.dir : still.turn || 0;
    const ahead = Math.max(-22, Math.min(22, (out.turn - now.turn) * 0.35)); // she looks where she turns
    out.head = [out.head[0], out.head[1] + ahead, out.head[2]];
    return out;
  }
  function leaping() {
    if (state.pose === 'crouch') { const c = CROUCH(state.aim); return mix(c, c, 0); } // mix also works out how low her hips are
    const k = state.air, [up, tuck, reach] = LEAP.map((f) => f(state.aim));
    return k < 0.5 ? mix(up, tuck, smooth((k - 0.12) / 0.38)) : mix(tuck, reach, smooth((k - 0.5) / 0.4));
  }
  let before = 'stand';
  const sit = { p: 0, from: 0, to: 0, blend: 1, push: 0, lie: 0, nap: 0 };
  // Down: fold into a squat, then swing the legs over. Up: hands on the edge, then the same backwards.
  function sitting(dt) {
    const up = state.pose === 'rise';
    if (state.sit !== sit.to && sit.blend >= 1) { sit.from = sit.to; sit.to = state.sit; sit.blend = sit.p > 0.1 ? 0 : 1; }
    sit.blend = Math.min(1, sit.blend + dt / 1.4);
    sit.push = up ? Math.min(1, sit.push + dt / 0.35) : 0;
    if (!up) sit.p = Math.min(1, sit.p + dt / SIT_TIME);
    else if (sit.push >= 1 && !sit.lie) sit.p = Math.max(0, sit.p - dt / (RISE_TIME - 0.45));
    const knee = 88 - Math.min(58, Math.acos(Math.min(1, Math.max(0, (state.room - 0.04) / (legs / 2)))) / RAD);
    const rest1 = mix(mix(SITS[sit.from](time, knee), SITS[sit.to](time, knee), smooth(sit.blend)), PUSH(knee), smooth(sit.push));
    if (state.pose === 'lie' && sit.p >= 1) sit.lie = Math.min(1, sit.lie + dt / LIE_TIME);
    else if (state.pose !== 'lie') sit.lie = Math.max(0, sit.lie - dt / GETUP_TIME);
    if (sit.lie > 0) {
      const l = sit.lie, d = state.dir;
      if (l < 0.36) return mix(rest1, KNEEL(d), smooth(l / 0.36));
      if (l < 0.66) return mix(KNEEL(d), CRAWL(d), smooth((l - 0.36) / 0.3));
      sit.nap += ((state.mood === 'asleep' ? 1 : 0) - sit.nap) * (1 - Math.exp(-dt * 2.2));
      return mix(CRAWL(d), mix(LIE(time, d), (chibi ? NAPS.chibi : NAP)(time, d), smooth(sit.nap)), smooth((l - 0.66) / 0.34));
    }
    if (sit.p < 0.55) return mix(standing(dt), squat(84), smooth(sit.p / 0.55));
    return mix(squat(84), rest1, smooth((sit.p - 0.55) / 0.45));
  }

  const names = ['pelvis', 'spine', 'chest', 'head', ...['left', 'right'].flatMap((s) => ['UpperArm', 'LowerArm', 'UpperLeg', 'LowerLeg', 'Foot', 'Hand'].map((b) => s + b))];
  const now = { turn: 0, hips: 0, shift: 0 }; // (angles in degrees)
  const faces = Object.fromEntries(vrm.expressionManager.expressions.map((e) => [e.expressionName, 0]));
  const state = { pose: 'stand', mood: 'normal', dir: 1, aim: 0, air: 0, pet: false, lean: 0, arms: null, eating: false, glasses: false, headphones: false, thrown: false, talk: 0, v: 0, stand: 0, sit: 0, room: 1, swing: 0, speed: 0, height, faces: Object.keys(faces) };
  let time = 0;
  let nextBlink = 2;
  let heldFor = 0, fright = 0;
  const petted = { k: 0, lean: 0 }; // how much she feels the hand, and on which side it is (-1..1)
  const eyes = { x: 0, y: 0 };

  function resize(w, h) {
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const metres = VIEW.below + VIEW.above, middle = metres / 2 - VIEW.below;
    camera.position.set(0, middle, metres / 2 / Math.tan(camera.fov * RAD / 2));
    camera.lookAt(0, middle, 0);
    camera.updateProjectionMatrix();
  }

  // Her cat, while he is with her in this picture instead of in his own window.
  const company = { cat: null, holder: new THREE.Group(), kind: null, on: false, t: 0, side: 1, gap: 0.45, k: 0, done: null };
  company.holder.visible = false; scene.add(company.holder);
  function together(pose, dt, seat) {
    const c = company;
    c.t = Math.min(1, Math.max(0, c.t + (c.on ? dt : -dt) / (c.kind === 'stroke' ? 0.9 : seat ? 1.1 : 1.9)));
    if (!c.on && !c.t) { const { done } = c; c.done = null; done?.(); return pose; } // stays in sight until hide()
    if (c.kind === 'stroke') { c.k = 0; return mix(pose, STROKE(time, c.side), smooth(c.t)); }
    if (seat) { c.k = smooth(c.t); return mix(pose, { ...pose, ...LAP(time) }, c.k); }
    c.k = smooth((c.t - 0.42) / 0.58);
    return c.t < 0.42 ? mix(pose, DOWN(c.side), smooth(c.t / 0.42)) : mix(DOWN(c.side), { ...pose, ...CARRY(time) }, c.k);
  }
  function placeCat(dt, seat) {
    const c = company;
    if (!c.kind) return;
    const front = new THREE.Vector3(Math.sin(now.turn * RAD), 0, Math.cos(now.turn * RAD)), chest = vrm.humanoid.getRawBoneNode('chest').getWorldPosition(new THREE.Vector3());
    const floor = new THREE.Vector3(c.side * c.gap, 0, -0.12), arms = seat ? new THREE.Vector3(0, 0.12, 0).addScaledVector(front, 0.17) : chest.addScaledVector(front, 0.15).add(new THREE.Vector3(0, -0.3, 0));
    c.holder.position.copy(floor).lerp(arms, c.k); c.holder.position.y += Math.sin(Math.PI * c.k) * (seat ? 0.22 : 0);
    c.holder.rotation.y = now.turn * RAD * c.k; c.holder.scale.setScalar(CAT_SIZE * (1 - (seat ? 0.2 : 0.12) * c.k));
    c.cat.update(dt, { pose: seat && c.k > 0.8 ? 'sleep' : 'sit', dir: -c.side, v: 0, joy: c.t > 0.9, side: c.side });
  }

  const moving3 = {}; // angle and speed of every bone that follows softly
  // Follows its target like something with weight: starts late, arrives softly, overshoots a little.
  function follow(name, want, dt, quick) {
    const m = moving3[name] ||= { a: [...want], v: [0, 0, 0] };
    const [pace, calm] = followOf(name), w = pace * quick, n = Math.ceil(dt / 0.012), h = dt / n;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { m.v[k] += (w * w * (want[k] - m.a[k]) - 2 * calm * w * m.v[k]) * h; m.a[k] += m.v[k] * h; }
    return m.a;
  }
  const little = { name: null, t: 0, next: 5 };
  function doLittle(name) { if (LITTLE[name]) { little.name = name; little.t = 0; } }
  // Adds the little thing she is doing to `pose`.
  function addLittle(pose, dt, allowed, seat) {
    const free = allowed && !state.pet && !state.arms && !company.kind;
    if (!little.name) {
      if (free && state.mood === 'normal' && time > little.next) { const list = seat ? ['tuck', 'look', 'giggle'] : ['tuck', 'look', 'stretch', 'sway', 'giggle']; doLittle(list[Math.floor(Math.random() * list.length)]); }
      if (!little.name) return null;
    }
    const g = LITTLE[little.name];
    little.t += dt / g.seconds;
    if (little.t >= 1 || !free) { little.name = null; little.next = time + 4 + Math.random() * 7; return null; }
    const k = smooth(little.t / 0.22) * smooth((1 - little.t) / 0.25), add = g.pose(time, little.t);
    for (const [n, v] of Object.entries(add)) {
      if (!Array.isArray(v)) { if (!seat) pose[n] = (pose[n] || 0) * (1 - k) + v * k; continue; }
      const was = pose[n] || [0, 0, 0];
      pose[n] = was.map((a, i) => a + (v[i] - a) * k);
    }
    return g.face && Object.fromEntries(Object.entries(g.face).map(([n, v]) => [n, v * k]));
  }
  // Half a turn for each beat; she sinks lowest exactly on it.
  const groove = { phase: 0, rate: 6.5, want: 6.5, off: 0 };
  const bend = { t: 1, deep: 0 }; // knees giving way when she lands
  const glance = { x: 0, y: 0, next: 0 }; // eyes wander a little by themselves
  let tumble = 0;

  function update(dt) {
    time += dt;
    const catchUp = groove.off * (1 - Math.exp(-dt * 2.5));
    groove.off -= catchUp;
    groove.rate += (groove.want - groove.rate) * (1 - Math.exp(-dt * 3));
    groove.phase += groove.rate * dt + catchUp;
    const ease = 1 - Math.exp(-dt * 11);
    const moving = state.pose === 'walk' || state.pose === 'run';
    const mood = MOODS[state.mood] || MOODS.normal;
    const onSeat = ['sit', 'rise', 'lie', 'getup'].includes(state.pose);
    if (!onSeat) sit.p = sit.lie = sit.nap = 0;
    heldFor = state.pose === 'drag' ? heldFor + dt : 0;
    const trail = Math.max(-14, Math.min(14, state.speed * -0.09));
    petted.k += ((state.pet ? 1 : 0) - petted.k) * (1 - Math.exp(-dt * 6));
    petted.lean += ((state.pet ? state.lean : 0) - petted.lean) * (1 - Math.exp(-dt * 5));
    const onFoot = moving || state.pose === 'stand';
    if (!onFoot) legwork.v = 0;
    const inJump = state.pose === 'crouch' || state.pose === 'leap';
    if (onSeat && ['leap', 'climb', 'fall'].includes(before)) sit.p = 0.4; // lands in a squat
    before = state.pose;
    const calmSeat = state.pose === 'sit' && sit.p >= 1 && !sit.lie;
    const holding = !moving && (state.pose === 'stand' || calmSeat) && HOLDING[state.arms];
    const speed0 = legwork.v;
    let pose;
    if (onSeat) pose = sitting(dt);
    else if (inJump) pose = leaping();
    else if (onFoot) pose = onFeet(dt, moving, !moving && !state.pet && !holding && mood.body ? mood.body(time) : {});
    else pose = POSES[state.pose](time, state.dir, trail);
    fright += ((state.pose === 'drag' ? [0, 0.12, 0.6, 1][state.fear || 0] : 0) - fright) * (1 - Math.exp(-dt * 5));
    if (state.pose === 'drag' && fright > 0.01) pose = mix(pose, FRIGHT(time), fright);
    pose = { ...pose };
    if (state.pose === 'walk' && state.mood === 'think') { const m = MOODS.think.body(time); for (const n of ['head', 'rightUpperArm', 'rightLowerArm']) pose[n] = m[n]; } // hand at her chin
    // On a seat a mood moves her upper half only.
    if (calmSeat && !holding && !state.pet && mood.body) for (const [n, v] of Object.entries((mood.seat || mood.body)(time))) if (Array.isArray(v)) pose[n] = v;
    if (holding) for (const [n, v] of Object.entries(holding(time, state.eating, groove.phase))) if (calmSeat ? /spine|chest|head|Arm/.test(n) : true) pose[n] = v;
    const smile = addLittle(pose, dt, (state.pose === 'stand' && legwork.v < 0.01) || calmSeat, onSeat);
    if (company.kind) { if (state.pose === 'stand' || calmSeat) pose = together(pose, dt, calmSeat); else company.on = false; }
    if (bend.t < 1) { // soft knees after a landing
      bend.t = Math.min(1, bend.t + dt / 0.55);
      if (state.pose === 'stand') { const k = Math.sin(Math.PI * Math.pow(bend.t, 0.6)) * bend.deep; pose = { ...mix(pose, squat(70), k), head: pose.head || [0, 0, 0] }; }
    }

    // Turning starts and ends softly.
    legwork.spin += (((pose.turn || 0) - now.turn) * 49 - 14 * legwork.spin) * dt;
    now.turn += legwork.spin * dt;
    now.hips += ((pose.hips || 0) - now.hips) * (onSeat || moving || inJump || bend.t < 1 ? 1 - Math.exp(-dt * 22) : ease);
    stage.rotation.y = (now.turn + (state.view || 0)) * RAD;
    hand.rotation.z = state.swing * RAD;
    tumble = state.thrown ? tumble + dt * 620 * -(state.dir || 1) : (Math.abs(tumble % 360) < 2 ? 0 : (((tumble % 360) + 540) % 360 - 180) * (1 - Math.min(1, dt * 14)));
    roll.rotation.z = tumble * RAD;
    const flying = state.pose === 'leap' || ['drag', 'fall', 'climb'].includes(state.pose);
    patch.material.opacity += ((flying ? 0 : 0.6) - patch.material.opacity) * ease;
    patch.scale.x += ((onSeat ? 0.72 + sit.lie * 0.75 : moving ? 0.62 : 0.5) - patch.scale.x) * ease;
    patch.scale.y = 0.07;
    hips.position.y = rest + now.hips;
    now.shift += ((pose.shift || 0) - now.shift) * (moving ? 1 - Math.exp(-dt * 22) : ease);
    hips.position.x = restX + now.shift * flip;

    const quick = moving || inJump || flying ? 2 : onSeat && !calmSeat ? 1.8 : holding ? 1.5 : 1;
    const alive = moving || inJump || flying ? 0.3 : 1; // how much she drifts by herself
    const set = (node, [x, y, z]) => node.rotation.set(x * RAD * flip, y * RAD, z * RAD * flip);
    // Legs and hips stay exact, so her feet do not slide.
    for (const name of names) {
      if (followOf(name)) continue;
      const node = bone(name), [x, y, z] = pose[name] || [0, 0, 0], k = moving || onSeat || inJump || bend.t < 1 ? 1 - Math.exp(-dt * 22) : ease;
      node.rotation.x += (x * RAD * flip - node.rotation.x) * k;
      node.rotation.y += (y * RAD - node.rotation.y) * k;
      node.rotation.z += (z * RAD * flip - node.rotation.z) * k;
    }
    const at = (n) => pose[n] || [0, 0, 0];
    const push = Math.max(-9, Math.min(9, (legwork.v - speed0) / Math.max(dt, 0.001) * 3.5)); // leans into starting, back when stopping
    const [cx, cy, cz] = at('chest'), [sx, sy, sz] = at('spine');
    set(bone('spine'), follow('spine', [sx + push + drift(time, 1) * 1.2 * alive, sy + drift(time * 0.8, 2) * 2 * alive, sz + drift(time * 0.7, 3) * 1.4 * alive], dt, quick));
    set(bone('chest'), follow('chest', [cx * 0.6 + drift(time, 4) * alive, cy * 0.6 + drift(time * 0.8, 5) * 1.6 * alive, cz * 0.6 + drift(time * 0.7, 6) * 1.2 * alive], dt, quick));
    const lungs = wave(time, state.mood === 'asleep' ? 1.1 : 1.6);
    if (bone('upperChest')) set(bone('upperChest'), follow('upperChest', [cx * 0.4 - lungs * 0.9, cy * 0.4, cz * 0.4], dt, quick));

    // Her neck does part of what her head does, and starts sooner.
    let [hx, hy, hz] = at('head');
    if (time > glance.next) { glance.next = time + 0.7 + Math.random() * 2.6; glance.x = (Math.random() - 0.5) * 0.28; glance.y = (Math.random() - 0.5) * 0.14; }
    if (!moving && state.mood !== 'asleep') {
      const free = 1 - petted.k, side = now.turn * RAD, lean = petted.lean * 15, busy = holding && state.arms !== 'hold' ? 0.25 : 1;
      hy += eyes.x * 20 * free * busy; hx -= eyes.y * 15 * free * busy;
      // Leans her head into the hand, whichever way she faces.
      hz += petted.k * wave(time, 3.2) * 2.5 - lean * Math.cos(side);
      hx += petted.k * 5 + lean * 0.8 * Math.sin(side);
    }
    if (chibi && hx < 0 && !onSeat) hx *= 0.35; // a big head does not lean back far
    hx += drift(time * 0.9, 7) * 2.4 * alive; hy += drift(time * 0.7, 8) * 3.6 * alive; hz += drift(time * 0.8, 9) * 2.6 * alive;
    if (state.talk > 0) { hx += wave(time, 6.3) * 2.2; hz += wave(time, 3.7) * 2; }
    set(bone('neck'), follow('neck', [hx * 0.42, hy * 0.4, hz * 0.4], dt, quick));
    set(bone('head'), follow('head', [hx * 0.58, hy * 0.6, hz * 0.6], dt, quick));

    // Shoulders lift with raised arms and with every breath.
    for (const [side, sign] of [['left', 1], ['right', -1]]) {
      const seed = sign * 3 + 12; let [ux, uy, uz] = at(`${side}UpperArm`); const [lx, ly, lz] = at(`${side}LowerArm`), [wx, wy, wz] = at(`${side}Hand`);
      const up = (uz * sign + 72) * 0.16;
      if (chibi) uz += Math.max(0, Math.min(1, (-uz * sign - 40) / 30)) * 11 * sign; // room for her roomy hoodie
      set(bone(`${side}Shoulder`), follow(`${side}Shoulder`, [0, -ux * 0.08 * sign, (up + lungs * 1.1) * sign], dt, quick));
      set(bone(`${side}UpperArm`), follow(`${side}UpperArm`, [ux + drift(time, seed) * 2.4 * alive, uy, uz - up * sign + (lungs * 0.8 + drift(time * 0.8, seed + 1) * 1.8 * alive) * sign], dt, quick));
      set(bone(`${side}LowerArm`), follow(`${side}LowerArm`, [lx, ly - (3 + drift(time * 0.9, seed + 2) * 3.5) * alive * sign, lz], dt, quick));
      set(bone(`${side}Hand`), follow(`${side}Hand`, [wx + drift(time, seed + 3) * 5 * alive, wy, wz - (wz ? 0 : 7 + drift(time * 0.8, seed + 4) * 5 * alive) * sign], dt, quick));
    }
    const curl = state.pet ? 26 : flying && !inJump ? 9 : moving ? 30 : holding ? CURL_HOLD[state.arms] : CURL[state.mood] ?? CURL.normal;
    const kc = 1 - Math.exp(-dt * 7);
    for (const f of fingers) {
      const flat = calmSeat && !holding && Math.abs(at(`${f.side}Hand`)[2]) > 20; // pressed on the edge
      const bent = ((flat ? 5 : curl) * f.k + drift(time * 0.9, f.seed + (f.side === 'left' ? 0 : 5)) * 5) * (f.side === 'left' ? -1 : 1) * RAD * flip;
      f.node.rotation.z += (bent - f.node.rotation.z) * kc;
    }

    // Blink every few seconds unless the mood already closes the eyes; now and then twice.
    if (time > nextBlink + 0.16) nextBlink = time + (Math.random() < 0.18 ? 0.12 : 2 + Math.random() * 3.5);
    // Startled when picked up or swung hard, calm again while she just hangs.
    const startled = state.pose === 'fall' || (state.pose === 'drag' && (heldFor < 0.7 || Math.abs(state.speed) > 90));
    const wants = { ...(startled ? MOODS.surprised : state.pet || state.pose === 'leap' ? PETTED : mood).face };
    if (state.pose === 'drag' && state.fear && !(startled && state.fear < 2)) { for (const n of Object.keys(wants)) delete wants[n]; Object.assign(wants, FEARS[state.fear]); if (state.fear === 3 && Math.sin(time * 1.7) > -0.5) wants.blink = 1; }
    if (state.arms === 'dance' && holding) wants.happy = 1;
    if (state.arms === 'listen' && holding) { wants.happy = 0.7; }
    if (holding && SONG_FACES[state.arms]) { delete wants.relaxed; Object.assign(wants, SONG_FACES[state.arms]); }
    if (smile) for (const [n, v] of Object.entries(smile)) wants[n] = Math.max(wants[n] || 0, v);
    if (!Object.keys(wants).length) { wants.relaxed = 0.16 + drift(time * 0.5, 20) * 0.1; if (chibi) { wants.relaxed *= 0.5; } } // never quite blank
    state.talk = Math.max(0, state.talk - dt);
    const chewing = state.eating || (holding && state.arms === 'popcorn' && Math.sin(time * 1.9) < -0.2);
    if ((state.talk > 0 || chewing) && !wants.oh) { const a = Math.max(0, Math.sin(time * 15) * 0.5 + Math.sin(time * 9.3) * 0.5); wants.aa = a * (chewing ? 0.35 : 0.6); wants.ih = Math.max(0, Math.sin(time * 11 + 2)) * 0.25; }
    if (!wants.happy && !wants.blink && time > nextBlink) wants.blink = Math.sin((time - nextBlink) / 0.16 * Math.PI);
    for (const name of Object.keys(faces)) {
      const want = Math.max(0, wants[name] || 0);
      const fast = (name === 'blink' && !mood.face.blink && !state.pet && !smile?.blink) || ((name === 'aa' || name === 'ih') && state.talk > 0);
      faces[name] = fast ? want : faces[name] + (want - faces[name]) * (1 - Math.exp(-dt * 8));
      vrm.expressionManager.setValue(name, faces[name]);
    }
    const down = holding && ['book', 'pad', 'laptop', 'sketch', 'phone'].includes(state.arms) ? 0.9 : 0;
    target.position.set((eyes.x + glance.x) * (down ? 0.3 : 1), IS.eyes + eyes.y * (down ? 0.2 : 1) + glance.y - down - (state.mood === 'sad' ? 0.55 : 0), 2.5);
    vrm.update(dt);

    placeCat(dt, calmSeat);

    // Dizzy: the stars are there at once and fade out slowly.
    const spin = stars.userData, seeing = state.mood === 'dizzy';
    spin.k += ((seeing ? 1 : 0) - spin.k) * (1 - Math.exp(-dt * (seeing ? 14 : 5)));
    stars.visible = spin.k > 0.03;
    if (stars.visible) { crown.getWorldPosition(stars.position); stars.position.y += chibi ? 0.24 : 0.13; spin.turn(time, spin.k, chibi ? 0.33 : 0.2); }

    // What she holds sits between her hands, and pops in and out.
    props.head.glasses.visible = state.glasses && Boolean(holding);
    props.head.headphones.visible = state.headphones && Boolean(holding);
    if (WARM.includes(hat)) props.head[hat].visible = !props.head.headphones.visible; // no headphones over a hat
    const d = state.dir, asleep = sit.lie > 0.9 && state.mood === 'asleep';
    showing(furniture.bag, calmSeat && state.arms === 'pad', dt);
    furniture.bag.position.z = -0.16;
    showing(furniture.pillow, asleep, dt); showing(furniture.blanket, asleep, dt);
    furniture.pillow.position.set(d * (chibi ? 0.5 : 0.62), 0.04, 0.02);
    if (!chibi) furniture.blanket.scale.x *= 1.35;
    furniture.blanket.position.set(-d * (chibi ? 0.14 : 0.3), 0.08 + lungs * 0.004, 0.0);
    let l, r0;
    for (const [name, p] of Object.entries(props.hands)) {
      const want = holding && state.arms === name ? 1 : 0;
      const k = p.scale.x + (want - p.scale.x) * (1 - Math.exp(-dt * 9));
      p.scale.setScalar(Math.max(0.01, k));
      p.visible = k > 0.05;
      if (!p.visible) continue;
      l ||= palm('left'); r0 ||= palm('right');
      const front = new THREE.Vector3(Math.sin(now.turn * RAD), 0, Math.cos(now.turn * RAD));
      if (name === 'hold') p.position.copy(r0).addScaledVector(front, 0.09).add(new THREE.Vector3(chibi ? -0.05 : 0, chibi ? 0.05 : 0.12, 0));
      else if (name === 'phone') p.position.copy(r0).addScaledVector(front, 0.05).add(new THREE.Vector3(0.02, 0.05, 0));
      else if (name === 'popcorn') p.position.copy(l).addScaledVector(front, 0.05).add(new THREE.Vector3(-0.05, 0.05, 0));
      else if (name === 'sketch') {
        p.position.copy(l).addScaledVector(front, 0.05).add(new THREE.Vector3(-0.07, 0.07, 0));
        p.brush.position.copy(p.worldToLocal(r0.clone().addScaledVector(front, 0.06).add(new THREE.Vector3(0, 0.05, 0))));
        p.brush.rotation.set(-0.35, 0, -0.5);
      }
      else p.position.copy(l).add(r0).multiplyScalar(0.5).addScaledVector(front, { book: 0.08, pad: 0.11, laptop: 0.07, board: 0.12 }[name]).add(new THREE.Vector3(0, { book: 0.03, pad: 0.03, laptop: 0.01, board: -0.02 }[name], 0));
      p.rotation.set({ book: 0.6, pad: 0.5, phone: 0.35, laptop: 0.12, sketch: 0.35, board: -0.05 }[name] || 0, now.turn * RAD, name === 'board' ? wave(time, 2.4, 0.4) * 0.04 : 0);
    }
  }
  return {
    state, resize, update,
    little: doLittle,
    // Her cat comes over: `kind` 'stroke' or 'carry', from her side `side` (1: her left), `gap` metres away.
    company: {
      set cat(cat) { company.cat = cat; company.holder.add(cat.group); },
            start(kind, side, gap) { if (!company.cat) return false; Object.assign(company, { kind, side, gap, on: true, t: 0, k: 0, done: null }); company.holder.visible = true; return true; },
      stop(done) { company.on = false; company.done = done; },
      hide() { company.holder.visible = false; company.kind = null; company.t = 0; },
    },
    // The music's beat: { period, ago } in ms, or null to dance at her own pace.
    beat(found) {
      if (!found) { groove.want = 6.5; groove.off = 0; return; }
      let ms = found.period;
      while (ms > 760) ms /= 2;
      groove.want = Math.PI / (ms / 1000);
      const at = Math.PI / 2 + found.ago / ms * Math.PI - groove.phase; // where she should be now
      groove.off = at - Math.round(at / Math.PI) * Math.PI;
    },
    groove,
    // Her knees give way for a moment; `deep` 0..1.
    bump(deep = 0.45) { bend.t = 0; bend.deep = deep; },
    outfit(name) {
      const j = sewn && SEWN[name];
      if (!j) sewn?.wear(name); // first her own clothes back, then their colour
      wear(name);
      if (sewn) { if (j) sewn.wear(name); scarf.visible = Boolean(j?.scarf); }
      hat = j ? j.head : name;
      for (const n of hats) props.head[n].visible = n === hat;
    },
    write: (what, text) => props.hands[what].write(text),
    render: () => renderer.render(scene, camera),
    calm: () => (['stand', 'sit'].includes(state.pose) || sit.lie === 1) && legwork.v < 0.01 && Math.abs(legwork.spin) < 6 && bend.t >= 1 && !stars.visible && !company.kind && !['dance', 'listen', 'party', 'rock', 'sadsong'].includes(state.arms) && !little.name,
    look(x, y) { eyes.x = x; eyes.y = y; },
    moods: Object.keys(MOODS),
    feet: () => ['leftFoot', 'rightFoot'].map((n) => vrm.humanoid.getRawBoneNode(n).getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3))),
    joints: () => Object.fromEntries(['neck', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightLowerArm', 'rightHand', 'hips', 'leftLowerLeg', 'leftFoot', 'rightFoot'].map((n) => [n, vrm.humanoid.getRawBoneNode(n).getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)).join(' ')])),
    // Where her head is in the picture, from its left and top edge.
    head() {
      const p = vrm.humanoid.getRawBoneNode('head').localToWorld(new THREE.Vector3(0, 0.1 * IS.head, 0)).project(camera);
      return { x: (p.x + 1) / 2, y: (1 - p.y) / 2 };
    },
    neck: () => vrm.humanoid.getRawBoneNode('neck').getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(3)),
    info: () => ({ shorts: (() => { const n = []; vrm.scene.traverse((o) => { if (o.name === 'shorts') n.push(o.geometry.index.count / 3); }); return n; })(), hipHeight: rest, height, triangles: renderer.info.render.triangles, calls: renderer.info.render.calls, version: vrm.meta.metaVersion, faces: state.faces }),
  };
}
