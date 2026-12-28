// Friday's pet cat, made from soft shapes melted together (no model file).
import * as THREE from 'three';
const { hypot, min, max, abs, sin } = Math;
const clamp = (v) => min(1, max(0, v)), ease = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const ball = (c, r) => ({ lo: c.map((v, i) => v - r[i]), hi: c.map((v, i) => v + r[i]), d: (x, y, z) => {
  const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], e = (z - c[2]) / r[2], k = hypot(a, b, e), g = hypot(a / r[0], b / r[1], e / r[2]);
  return g < 1e-6 ? -min(...r) : (k * (k - 1)) / g; } });
const limb = (a, b, r0, r1, flat = 1) => { const R = max(r0, r1), d = b.map((v, i) => v - a[i]), L = d[0] ** 2 + d[1] ** 2 + (d[2] / flat) ** 2;
  return { lo: a.map((v, i) => min(v, b[i]) - R), hi: a.map((v, i) => max(v, b[i]) + R), d: (x, y, z) => {
    const p = x - a[0], q = y - a[1], s = (z - a[2]) / flat, t = clamp((p * d[0] + q * d[1] + s * d[2] / flat) / L);
    return (hypot(p - d[0] * t, q - d[1] * t, s - d[2] * t / flat) - (r0 + (r1 - r0) * t)) * (flat < 1 ? 0.75 : 1); } }; };

// Melts the shapes into one skin (surface nets).
function melt(parts, k, cell) {
  const lo = [0, 1, 2].map((i) => min(...parts.map((p) => p.lo[i])) - 3 * cell), hi = [0, 1, 2].map((i) => max(...parts.map((p) => p.hi[i])) + 3 * cell);
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / cell) + 1), [nx, ny, nz] = n;
  const f = (x, y, z) => { let d = 9; for (const p of parts) { const e = p.d(x, y, z), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k / 4; } return d; };
  const at = (x, y, z) => x + nx * (y + ny * z), v = new Float32Array(nx * ny * nz);
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) v[at(x, y, z)] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const id = new Int32Array(v.length).fill(-1), pos = [], nor = [], idx = [];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    let c = 0, s = [0, 0, 0]; const g = (i) => v[at(x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2))];
    for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) { const p = g(i), q = g(i | b); if ((p < 0) !== (q < 0)) { const t = p / (p - q); s[0] += (i & 1) + (b === 1 ? t : 0); s[1] += ((i >> 1) & 1) + (b === 2 ? t : 0); s[2] += (i >> 2) + (b === 4 ? t : 0); c++; } }
    if (!c) continue;
    const P = [x, y, z].map((q, i) => lo[i] + (q + s[i] / c) * cell), e = cell / 2, N = [0, 1, 2].map((i) => { const a = [...P], b = [...P]; a[i] += e; b[i] -= e; return f(...a) - f(...b); }), l = hypot(...N) || 1;
    id[at(x, y, z)] = pos.length / 3; pos.push(...P); nor.push(...N.map((q) => q / l));
  }
  const quad = (a, b, c, d, flip) => { if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const a = v[at(x, y, z)] < 0, I = (i, j, l) => id[at(x - i, y - j, z - l)];
    if (a !== v[at(x + 1, y, z)] < 0) quad(I(0, 1, 1), I(0, 0, 1), I(0, 0, 0), I(0, 1, 0), !a);
    if (a !== v[at(x, y + 1, z)] < 0) quad(I(1, 0, 1), I(1, 0, 0), I(0, 0, 0), I(0, 0, 1), !a);
    if (a !== v[at(x, y, z + 1)] < 0) quad(I(1, 1, 0), I(0, 1, 0), I(0, 0, 0), I(1, 0, 0), !a);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); return geo;
}

// Coats. mark(p) gives [colour, amount] layers; h = on the head, t = 0..1 along the tail.
const stripe = (v, w) => ease(1 - w, 1 - w + 0.18, sin(v));
const muzzle = (p) => 1 - ease(0.95, 1.05, hypot(p[0] / 0.2, (p[1] + 0.2) / 0.17));
const tabby = (dark, light) => ({ p, part, t }) => part === 'head'
  ? [[dark, p[1] > 0.17 && p[2] > -0.3 ? stripe(abs(p[0]) * 42 + 1.57, 0.55) * ease(0.17, 0.22, p[1]) * (1 - ease(0.13, 0.19, abs(p[0]))) : 0], [dark, abs(p[0]) > 0.33 ? stripe(p[1] * 48 + 1, 0.5) * ease(0.35, 0.4, abs(p[0])) * (1 - ease(0.04, 0.08, p[1])) : 0], [light, p[2] > 0 ? muzzle(p) : 0]]
  : part === 'tail' ? [[dark, stripe(t * 30, 0.6)]] : [[dark, stripe((p[2] - p[1] * 0.4) * 30, 0.55) * ease(0.1, 0.15, abs(p[0]) + max(0, -p[2]))], [light, part.belly(p)], [light, part.paw(p)]];
const KOMLA = { name: 'Mochi', base: '#f6ab5c', line: '#a3561f', eye: '#5fae6a', collar: '#3f8fd6', charm: 'bell', coat: tabby('#dd7f33', '#fff3df') };

const HEAD = [ball([0, 0, 0], [0.5, 0.41, 0.4]), ball([0.21, -0.12, 0.1], [0.26, 0.23, 0.25]), ball([-0.21, -0.12, 0.1], [0.26, 0.23, 0.25]), ball([0, -0.14, 0.32], [0.13, 0.075, 0.1]),
  limb([0.28, 0.22, 0], [0.365, 0.52, -0.01], 0.17, 0.045, 0.65), limb([-0.28, 0.22, 0], [-0.365, 0.52, -0.01], 0.17, 0.045, 0.65)];
const two = (fn) => [fn(1), fn(-1)];
const curve = (pts, r0, r1) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))).getPoints(22).map((p) => p.toArray()); return { pts: c, parts: c.slice(1).map((p, i) => limb(c[i], p, r0 + (r1 - r0) * i / 21, r0 + (r1 - r0) * (i + 1) / 21)) }; };
export const POSES = {
  sit: { head: [0, 0.92, 0.08], neck: [0, 0.525, 0.04, 0.175], tail: curve([[0.05, 0.1, -0.22], [0.32, 0.08, -0.24], [0.5, 0.12, -0.08], [0.54, 0.32, 0], [0.46, 0.44, 0.02]], 0.06, 0.055),
    body: [[ball([0, 0.27, -0.05], [0.24, 0.27, 0.22]), ball([0, 0.44, 0.03], [0.17, 0.22, 0.16])], ...two((s) => [ball([s * 0.2, 0.16, 0], [0.12, 0.155, 0.18])]), ...two((s) => [ball([s * 0.245, 0.05, 0.16], [0.085, 0.052, 0.12])]), ...two((s) => [limb([s * 0.075, 0.33, 0.1], [s * 0.082, 0.07, 0.2], 0.055, 0.062), ball([s * 0.082, 0.052, 0.24], [0.08, 0.056, 0.095])])],
    belly: (p) => p[2] > 0 ? 1 - ease(0.9, 1.05, hypot(p[0] / 0.13, (p[1] - 0.42) / 0.2)) : 0, paw: (p) => (p[2] > 0.1 ? 1 - ease(0.085, 0.1, p[1]) : 0) },
  walk: { head: [0, 0.88, 0.36], neck: [0, 0.52, 0.26, 0.18], tail: curve([[0, 0.45, -0.38], [0, 0.55, -0.56], [0.02, 0.76, -0.62], [0.05, 0.95, -0.54], [0.05, 1.02, -0.44]], 0.06, 0.05),
    body: [[ball([0, 0.38, -0.2], [0.21, 0.2, 0.26]), ball([0, 0.4, 0.08], [0.2, 0.2, 0.26]), limb([0, 0.42, 0.18], [0, 0.56, 0.3], 0.16, 0.14), ...[[0.11, 0.2, 0.22], [-0.11, 0.2, 0.22], [0.11, -0.26, -0.26], [-0.11, -0.26, -0.26]].flatMap(([x, z, f]) => [limb([x, 0.32, z], [x, 0.07, f], 0.09, 0.065), ball([x, 0.05, f + 0.035], [0.075, 0.052, 0.095])])]],
    belly: (p) => (p[2] > 0.2 ? 1 - ease(0.9, 1.05, hypot(p[0] / 0.13, (p[1] - 0.42) / 0.15)) : 0), paw: (p) => 1 - ease(0.095, 0.11, p[1]) },
  sleep: { head: [-0.2, 0.41, 0.24], tilt: 0.16, asleep: true, neck: null, tail: curve([[0.4, 0.12, -0.12], [0.55, 0.09, 0.1], [0.46, 0.08, 0.32], [0.24, 0.075, 0.42], [0.04, 0.07, 0.46]], 0.07, 0.06),
    body: [[ball([0.06, 0.2, -0.06], [0.46, 0.24, 0.32]), ball([0.28, 0.17, 0.06], [0.2, 0.17, 0.2]), ball([-0.2, 0.14, 0], [0.25, 0.15, 0.24])]],
    belly: () => 0, paw: (p) => (p[2] > 0.27 && p[1] < 0.1 ? 1 : 0) },
};
// Hanging by the scruff: a long body and four loose paws.
POSES.held = { head: [0, 0.98, 0.08], neck: [0, 0.6, 0.03, 0.165], tail: curve([[0, 0.2, -0.12], [0.1, 0.02, -0.16], [0.28, -0.04, -0.08], [0.4, 0.06, 0], [0.42, 0.2, 0.02]], 0.06, 0.05),
  body: [[ball([0, 0.36, -0.02], [0.2, 0.25, 0.17]), ball([0, 0.55, 0.02], [0.15, 0.2, 0.14])], ...two((s) => [limb([s * 0.11, 0.5, 0.08], [s * 0.17, 0.36, 0.2], 0.055, 0.06), ball([s * 0.175, 0.335, 0.215], [0.07, 0.065, 0.06])]), ...two((s) => [limb([s * 0.11, 0.22, 0.02], [s * 0.13, 0.05, 0.1], 0.085, 0.06), ball([s * 0.13, 0.03, 0.125], [0.072, 0.055, 0.085])])],
  belly: (p) => (p[2] > 0 ? 1 - ease(0.9, 1.05, hypot(p[0] / 0.13, (p[1] - 0.42) / 0.24)) : 0), paw: (p) => max(p[2] > 0.13 && p[1] > 0.25 ? 1 - ease(0.35, 0.38, p[1]) : 0, 1 - ease(0.075, 0.09, p[1])) };
const cache = {}; const once = (k, f) => (cache[k] ??= f());

const steps = new THREE.DataTexture(new Uint8Array([...Array(32)].map((_, i) => 190 + 65 * ease(0.36, 0.56, i / 31))), 32, 1, THREE.RedFormat); steps.minFilter = steps.magFilter = THREE.LinearFilter; steps.needsUpdate = true;
// Legs swing and the tail sways in the shader. rig.x: how much a leg moves, its sign says which pair; rig.y: along the tail.
const rigged = (m, move, w = 0) => { m.onBeforeCompile = (s) => { Object.assign(s.uniforms, move);
  s.vertexShader = 'attribute vec2 rig; uniform vec2 uStep; uniform vec3 uTail;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};
    float lift = abs(rig.x) * max(0.0, cos(uStep.x) * sign(rig.x)); transformed.z += rig.x * sin(uStep.x) * uStep.y; transformed.y += lift * uStep.y * 0.55; transformed += uTail * rig.y * rig.y;`); }; m.customProgramCacheKey = () => 'rig' + w; return m; };
const toon = (o) => new THREE.MeshToonMaterial({ gradientMap: steps, ...o });
const edge = (colour, w) => { const m = new THREE.MeshBasicMaterial({ color: colour, side: THREE.BackSide }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${w.toFixed(4)};`); }; m.customProgramCacheKey = () => 'edge' + w; return m; };

function face(look, asleep, happy) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), X = (x) => 512 + x * 900, Y = (y) => 512 - y * 900; g.lineCap = g.lineJoin = 'round';
  for (const s of [-1, 1]) {
    const x = X(s * 0.215), y = Y(0.005);
    const b = g.createRadialGradient(X(s * 0.33), Y(-0.135), 4, X(s * 0.33), Y(-0.135), 62); b.addColorStop(0, 'rgba(255,120,130,.6)'); b.addColorStop(1, 'rgba(255,120,130,0)'); g.fillStyle = b; g.fillRect(0, 0, 1024, 1024);
    const ink = '#3a2a30';
    if (asleep) { g.strokeStyle = ink; g.lineWidth = 13; g.beginPath(); if (happy) g.arc(x, y + 34, 62, Math.PI + 0.35, -0.35); else g.arc(x, y - 22, 62, 0.35, Math.PI - 0.35); g.stroke(); continue; }
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y, 78, 92, 0, 0, 7); g.fill();
    const i = g.createLinearGradient(0, y - 80, 0, y + 84); i.addColorStop(0, look.line); i.addColorStop(0.45, look.eye); i.addColorStop(1, '#ffffff'); g.fillStyle = i; g.beginPath(); g.ellipse(x, y + 5, 66, 79, 0, 0, 7); g.fill();
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, y + 2, 34, 54, 0, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 24, y - 36, 21, 25, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x + 26, y + 36, 11, 0, 7); g.fill();
  }
  g.fillStyle = '#f0788c'; g.beginPath(); g.moveTo(X(-0.032), Y(-0.1)); g.quadraticCurveTo(X(0), Y(-0.088), X(0.032), Y(-0.1)); g.quadraticCurveTo(X(0.018), Y(-0.135), X(0), Y(-0.137)); g.quadraticCurveTo(X(-0.018), Y(-0.135), X(-0.032), Y(-0.1)); g.fill();
  g.strokeStyle = '#6b4548'; g.lineWidth = 9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(0), Y(-0.14)); g.quadraticCurveTo(X(s * 0.012), Y(-0.195), X(s * 0.05), Y(-0.19)); g.quadraticCurveTo(X(s * 0.078), Y(-0.187), X(s * 0.085), Y(-0.165)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function build(look, pose, move, faces, cell) {
  const P = POSES[pose], all = new THREE.Group(), headG = new THREE.Group();
  const paint = (geo, part, extra) => { const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), c = new THREE.Color(), rig = new Float32Array(p.count * 2), base = new THREE.Color(look.base), pink = new THREE.Color('#f7a9b4');
    for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; c.copy(base); for (const [h, a] of look.coat({ p: q, part, t: extra?.(q) })) if (a > 0) c.lerp(new THREE.Color(h), clamp(a));
      if (part === 'head' && q[1] > 0.24) { const u = (q[1] - 0.3) / 0.19, m = 0.3 + 0.065 * u; c.lerp(pink, ease(0.35, 0.6, n.getZ(i)) * ease(-0.05, 0.3, u) * (1 - ease(0.78, 0.9, u)) * (1 - ease(0.85, 1.1, abs(abs(q[0]) - m) / (0.085 * max(0.01, 1 - u))))); }
      c.toArray(col, i * 3);
      if (part === 'tail') rig[i * 2 + 1] = extra(q); else if (part !== 'head' && pose === 'walk') rig[i * 2] = (1 - ease(0.08, 0.36, q[1])) * (q[0] * q[2] > 0 ? 1 : -1); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('rig', new THREE.BufferAttribute(rig, 2)); const m = new THREE.Group(); m.add(new THREE.Mesh(g, rigged(toon({ vertexColors: true }), move)), new THREE.Mesh(g, rigged(new THREE.MeshBasicMaterial({ color: look.line, side: THREE.BackSide }), move, 0.0085))); return m; };
  const head = once('head', () => melt(HEAD, 0.09, cell));
  headG.add(paint(head, 'head'));
  const f = head.clone(), p = head.attributes.position, n = head.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = 0.5 + p.getX(i) * 900 / 1024; uv[i * 2 + 1] = 0.5 + p.getY(i) * 900 / 1024; }
  f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); f.setIndex([...head.index.array].reduce((o, v, i, a) => { if (i % 3 === 0 && [v, a[i + 1], a[i + 2]].every((k) => n.getZ(k) > 0.05 && p.getZ(k) > 0)) o.push(v, a[i + 1], a[i + 2]); return o; }, []));
  const skin = new THREE.Mesh(f, new THREE.MeshBasicMaterial({ map: P.asleep ? faces.shut : faces.open, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); headG.add(skin);
  headG.position.set(...P.head); if (P.tilt) headG.rotation.z = P.tilt; all.add(headG);
  P.body.forEach((b, i) => all.add(paint(once('b' + pose + i, () => melt(b, 0.08, cell)), { belly: P.belly, paw: P.paw })));
  all.add(paint(once('t' + pose, () => melt(P.tail.parts, 0.02, cell)), 'tail', (q) => { let s = 0, w = 0; P.tail.pts.forEach((r, i) => { const e = Math.exp(-((r[0] - q[0]) ** 2 + (r[1] - q[1]) ** 2 + (r[2] - q[2]) ** 2) * 500); s += e * i; w += e; }); return s / w / 22; }));
  if (P.neck) { const [x, y, z, r] = P.neck, add = (geo, colour, ...at) => { const o = new THREE.Group(); o.add(new THREE.Mesh(geo, toon({ color: colour })), new THREE.Mesh(geo, edge('#5a4038', 0.006))); o.position.set(...at); all.add(o); return o; };
    const ring = add(new THREE.TorusGeometry(r, 0.026, 12, 48), look.collar, x, y, z); ring.rotation.x = Math.PI / 2 - (pose === 'walk' ? -0.5 : 0.1); const fy = y - (pose === 'walk' ? 0.12 : 0.055), fz = z + r + (pose === 'walk' ? 0.0 : 0.04);
    add(new THREE.SphereGeometry(0.05, 24, 16), '#ffd04a', x, fy - 0.02, fz); const s = add(new THREE.SphereGeometry(0.012, 12, 8), '#7a4d1c', x, fy - 0.03, fz + 0.045); s.scale.y = 1.4; }
  return { all, head: headG, skin, at: headG.position.clone(), tilt: P.tilt || 0 };
}

// The living cat. `pose`: sit, walk, run or sleep; `v`: units a second he is moving at.
// `cell`: how fine his skin is; `poses`: the bodies he needs.
export function createCat({ cell = 0.0095, poses = ['sit', 'walk', 'sleep', 'held'] } = {}) {
  const move = { uStep: { value: new THREE.Vector2() }, uTail: { value: new THREE.Vector3() } };
  const faces = { open: face(KOMLA, false), shut: face(KOMLA, true), happy: face(KOMLA, true, true) };
  const bodies = Object.fromEntries(poses.map((p) => [p, build(KOMLA, p, move, faces, cell)]));
  const group = new THREE.Group(); for (const b of Object.values(bodies)) { b.all.visible = false; group.add(b.all); }
  let clock = 0, now = null, turn = 0, change = 1, step = 0, wag = 0, blink = 2, look = [0, 0], to = [0, 0], lookAt = 1, munch = 0, glad = 0, tilt = 0;
  return { group, get shown() { return now; }, update(dt, { pose, dir, v, swing = 0, joy = false, side = 0, lean = 0 }) {
    clock += dt; change = min(1, change + dt / 0.32);
    const next = { run: 'walk', eat: 'sit', fall: 'held' }[pose] || pose, eating = pose === 'eat'; munch += ((eating ? 1 : 0) - munch) * (1 - Math.exp(-dt * 7)); glad += ((joy ? 1 : 0) - glad) * (1 - Math.exp(-dt * 8));
    if (next !== now) { if (now) bodies[now].all.visible = false; bodies[next].all.visible = true; if (next === 'sleep' || !now) turn = 0; change = now ? 0 : 1; now = next; }
    const b = bodies[now], walking = now === 'walk', want = walking ? dir * 1.12 : now === 'sit' ? dir * (eating ? 0.95 : 0.28) * (1 - glad * 0.6) : 0;
    turn += (want - turn) * (1 - Math.exp(-dt * 9)); group.rotation.y = turn;
    const breath = sin(clock * (now === 'sleep' ? 1.7 : 2.6)) * (now === 'sleep' ? 0.022 : 0.009), squash = 0.16 * sin(change * Math.PI) * (1 - change * 0.4);
    // One full swing of a leg covers this much ground, so the feet do not slide.
    const run = pose === 'run', reach = run ? 0.17 : 0.12; step += walking ? dt * max(v, 0.35) / (reach * 4) * 6.283 : 0;
    move.uStep.value.set(step, walking ? reach * ease(0, 0.6, v) : 0);
    group.scale.set(1 + squash * 0.5 - breath * 0.4, 1 - squash + breath, 1 + squash * 0.5);
    group.position.y = walking ? abs(sin(step)) * (run ? 0.06 : 0.018) : 0;
    // Hanging, he swings from the scruff of his neck.
    const NECK = 0.24 / 0.34; tilt += ((now === 'sit' && lean ? -lean * (0.13 + (joy ? 0.045 * sin(clock * 4.2) : 0)) : 0) - tilt) * (1 - Math.exp(-dt * 5)); group.rotation.z = now === 'held' ? swing : tilt; // leaning on her if (now === 'held') { group.position.x = NECK * sin(swing); group.position.y = NECK * (1 - Math.cos(swing)); } else group.position.x = 0;
    // The tail: wags in bursts while he sits, sways as he walks, only its tip stirs in his sleep.
    wag += dt * (walking ? 5 : now === 'sleep' ? 0.9 : 2.2 + 2.4 * ease(0.2, 0.8, sin(clock * 0.37)));
    const w = sin(wag); if (walking) move.uTail.value.set(w * 0.16, 0, w * 0.1); else if (now === 'sit' || now === 'held') move.uTail.value.set(w * 0.13 + 0.03, abs(w) * -0.03, w * 0.05); else move.uTail.value.set(0, max(0, w) ** 6 * 0.09, 0);
    if (clock > lookAt) { lookAt = clock + 1.5 + Math.random() * 3.5; to = Math.random() < 0.45 ? [0, 0] : [(Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.3]; }
    const calm = now === 'sit' && !eating && !joy ? 1 : 0; look = look.map((q, i) => q + (to[i] * calm - q) * (1 - Math.exp(-dt * 5)));
    b.head.rotation.set(walking ? sin(step * 2) * 0.03 : 0, look[0], b.tilt + look[1] + glad * (0.13 * (side || 1) + sin(clock * 5) * 0.05)); b.head.rotation.x += munch * (0.42 + abs(sin(clock * 7)) * 0.12); b.head.position.copy(b.at); b.head.position.y += breath * 0.5 + (walking ? sin(step * 2 + 0.6) * 0.012 : 0) - munch * (0.2 + abs(sin(clock * 7)) * 0.03); b.head.position.z += munch * 0.14;
    if (clock > blink + 0.13) blink = clock + (Math.random() < 0.2 ? 0.12 : 2 + Math.random() * 3.5);
    b.skin.material.map = joy ? faces.happy : now === 'sleep' || eating || clock > blink ? faces.shut : faces.open;
  } };
}
