// Makes the chibi Friday out of the tall one (a CC0 model): big head, short arms and legs, a softer
// face and full trousers. Her drawn face, hair and sweater are the model's own.
// Works on the bytes of the .vrm file, before it is loaded.
export const HEAD = 2.2; // how much larger her head is
const ALL = 1.08; // everything together
// How each part is stretched: across, up, deep.
const STRETCH = [
  [/^J_Bip_C_Hips$/, [0.95, 0.72, 0.95]], [/^J_Bip_C_(Spine|Chest|UpperChest)$/, [0.92, 0.72, 0.95]], [/^J_Bip_C_Neck$/, [0.95, 0.85, 0.95]], [/^J_Bip_C_Head$/, [HEAD, HEAD, HEAD]],
  [/_Shoulder$/, [0.8, 0.95, 0.95]], [/_(UpperArm|LowerArm)$/, [0.72, 1.05, 1.05]], [/_Hand$|_(Index|Middle|Ring|Little|Thumb)\d$/, [0.95, 1.05, 1.05]],
  [/_UpperLeg$/, [0.8, 0.5, 0.8]], [/_LowerLeg$/, [0.95, 0.5, 0.95]], [/_(Foot|ToeBase)$/, [1.12, 1.0, 1.05]],
];

const smooth = (k) => { const x = Math.min(1, Math.max(0, k)); return x * x * (3 - 2 * x); };
const TYPES = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array };
const WIDTH = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

const SMILE = 25; // the model's own smiling mouth
const EYE = [0.037, 1.478];
// Her face before it is enlarged: larger eyes, a shorter chin and fuller lower cheeks. Gentle, so
// that every expression keeps its drawing.
function faceShape([x0, y0, z]) {
  const side = Math.sign(x0) || 1, ax = Math.abs(x0);
  const x = ax + 0.005 * smooth((ax - 0.012) / 0.022) * Math.exp(-(((y0 - 1.402) / 0.022) ** 2));
  const y = y0 < 1.44 ? 1.44 - (1.44 - y0) * 0.86 : y0;
  const dx = x - EYE[0], dy = y - EYE[1], near = 1 - smooth((Math.hypot(dx / 0.03, dy / 0.026) - 0.8) / 0.9);
  return [(x + dx * 0.15 * near) * side, y + dy * 0.18 * near, z];
}
// Her hair is shorter, so it does not sweep the floor.
const hairShape = ([x, y, z]) => [x, y < 1.4 ? 1.4 - (1.4 - y) * 0.35 : y, z];

export function toChibi(buffer) {
  const file = new DataView(buffer), size = file.getUint32(12, true);
  const j = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, size)));
  const start = 28 + size;
  // A copy of an accessor's numbers, written back or added by `put`.
  const read = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = TYPES[a.componentType], at = start + (v.byteOffset || 0) + (a.byteOffset || 0), n = a.count * WIDTH[a.type]; return new T(buffer.slice(at, at + n * T.BYTES_PER_ELEMENT)); };
  const extra = [];
  let extraSize = 0;
  const oldSize = file.getUint32(20 + size, true);
  function put(data, type) {
    const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength), pad = (4 - bytes.length % 4) % 4, w = WIDTH[type];
    j.bufferViews.push({ buffer: 0, byteOffset: oldSize + extraSize, byteLength: bytes.length });
    extra.push(bytes, new Uint8Array(pad)); extraSize += bytes.length + pad;
    const a = { bufferView: j.bufferViews.length - 1, componentType: Number(Object.keys(TYPES).find((k) => TYPES[k] === data.constructor)), count: data.length / w, type };
    if (type === 'VEC3') { a.min = [Infinity, Infinity, Infinity]; a.max = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < data.length; i++) { a.min[i % 3] = Math.min(a.min[i % 3], data[i]); a.max[i % 3] = Math.max(a.max[i % 3], data[i]); } }
    j.accessors.push(a);
    return j.accessors.length - 1;
  }

  // ---- Bones: where they were, where they go, and how the flesh around them is stretched.
  const parent = {};
  j.nodes.forEach((n, i) => (n.children || []).forEach((c) => { parent[c] = i; }));
  const was = [], goes = [], stretch = [], isHair = [];
  const named = (name) => j.nodes.findIndex((n) => n.name === name);
  const head = named('J_Bip_C_Head');
  const underHead = (i) => i !== undefined && (i === head || underHead(parent[i]));
  function settle(i) {
    if (was[i]) return;
    const t = j.nodes[i].translation || [0, 0, 0], p = parent[i];
    if (p === undefined) { was[i] = [...t]; goes[i] = [...t]; stretch[i] = [1, 1, 1]; return; }
    settle(p);
    was[i] = t.map((v, a) => v + was[p][a]);
    const straight = /_(LowerLeg|Foot|ToeBase)$/.test(j.nodes[i].name); // her legs go straight down
    stretch[i] = (STRETCH.find(([re]) => re.test(j.nodes[i].name)) || [0, stretch[p]])[1];
    isHair[i] = i !== head && underHead(i) && /hair/i.test(j.nodes[i].name);
    const from = isHair[i] ? hairShape(was[i]) : was[i];
    goes[i] = isHair[i] ? from.map((v, a) => goes[head][a] + HEAD * (v - was[head][a])) : t.map((v, a) => goes[p][a] + (straight && a === 0 ? 0 : stretch[p][a] * v));
  }
  j.nodes.forEach((_n, i) => settle(i));
  // Stand her soles on the ground again and make all of her a little larger.
  const foot = named('J_Bip_L_Foot'), lift = was[foot][1] * stretch[foot][1] - goes[foot][1];
  const last = ([x, y, z]) => [x * ALL, (y + lift) * ALL, z * ALL];
  // The empty nodes above her hips stay where they are.
  const above = new Set();
  for (let i = parent[named('J_Bip_C_Hips')]; i !== undefined; i = parent[i]) above.add(i);
  const place = goes.map((g, i) => (above.has(i) ? g : last(g)));
  j.nodes.forEach((n, i) => { if (n.mesh === undefined && !above.has(i) && above.size && parent[i] !== undefined && n.name) n.translation = place[i].map((v, a) => v - place[parent[i]][a]); });

  const joints = j.skins[0].joints;
  const inverse = new Float32Array(joints.length * 16);
  joints.forEach((n, k) => { const p = place[n]; inverse.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -p[0], -p[1], -p[2], 1], k * 16); });
  const ibm = put(inverse, 'MAT4');
  j.skins.forEach((s) => { s.inverseBindMatrices = ibm; });
  const onHead = (p) => last(p.map((v, a) => goes[head][a] + HEAD * (v - was[head][a])));
  function follow(p, J, W, i) {
    const out = [0, 0, 0];
    let sum = 0;
    for (let k = 0; k < 4; k++) { const w = W[i * 4 + k]; if (!w) continue; sum += w; const n = joints[J[i * 4 + k]]; for (let a = 0; a < 3; a++) out[a] += w * (goes[n][a] + stretch[n][a] * (p[a] - was[n][a])); }
    return last(out.map((v) => v / (sum || 1)));
  }
  const at = (P, i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];

  // ---- Face, with every expression.
  const faceMesh = j.meshes[j.nodes.find((n) => n.name === 'Face').mesh];
  const face = faceMesh.primitives = faceMesh.primitives.filter((p) => !/Eyelash/.test(j.materials[p.material].name)); // enlarged, the single lashes look like thorns
  const F = read(face[0].attributes.POSITION), smile = read(face[0].targets[SMILE].POSITION);
  const plainFace = F.slice();
  for (let i = 0; i < F.length; i++) F[i] += smile[i] * 0.6; // a little smile is how she always looks
  const newFace = new Float32Array(F.length);
  for (let i = 0; i < F.length / 3; i++) newFace.set(onHead(faceShape(at(F, i))), i * 3);
  const facePos = put(newFace, 'VEC3');
  const targets = face[0].targets.map((t, n) => {
    const from = n < 5 || (n > 20 && n < 34) ? plainFace : F; // these bring their own mouth
    const D = read(t.POSITION), out = new Float32Array(D.length);
    for (let i = 0; i < D.length / 3; i++) {
      const d = at(D, i);
      const same = !d[0] && !d[1] && !d[2];
      if (same && (from === F || [0, 1, 2].every((a) => F[i * 3 + a] === plainFace[i * 3 + a]))) continue;
      const to = onHead(faceShape(at(from, i).map((v, a) => v + d[a])));
      for (let a = 0; a < 3; a++) out[i * 3 + a] = to[a] - newFace[i * 3 + a];
    }
    return { POSITION: put(out, 'VEC3') };
  });
  for (const p of face) { p.attributes.POSITION = facePos; p.targets = targets; }

  // ---- Hair.
  const hair = j.meshes[j.nodes.find((n) => /^Hair/.test(n.name) && n.mesh !== undefined).mesh].primitives;
  const H = read(hair[0].attributes.POSITION);
  for (let i = 0; i < H.length / 3; i++) H.set(onHead(hairShape(at(H, i))), i * 3);
  const hairPos = put(H, 'VEC3');
  for (const p of hair) p.attributes.POSITION = hairPos;

  // ---- Body.
  const mesh = j.meshes[j.nodes.find((n) => n.name === 'Body').mesh], prims = mesh.primitives, at0 = prims[0].attributes;
  const matName = (p) => j.materials[p.material].name;
  const P = read(at0.POSITION), J = read(at0.JOINTS_0), W = read(at0.WEIGHTS_0), index = prims.map((p) => read(p.indices));
  const N = P.length / 3, B = new Float32Array(P.length);
  for (let i = 0; i < N; i++) B.set(follow(at(P, i), J, W, i), i * 3);
  const back = prims.findIndex((p) => /HairBack/.test(matName(p)));
  for (const i of new Set(index[back])) B.set(onHead(hairShape(at(P, i))), i * 3);
  const bodyPos = put(B, 'VEC3');
  const triangles = (list, keep) => { const out = []; for (let i = 0; i < list.length; i += 3) if (keep(list[i]) && keep(list[i + 1]) && keep(list[i + 2])) out.push(list[i], list[i + 1], list[i + 2]); return out; };
  const skin = prims.flatMap((p, k) => (/_SKIN$/.test(matName(p)) ? [...index[k]] : []));
  const [X, Y] = [(i) => Math.abs(P[i * 3]), (i) => P[i * 3 + 1]];
  const parts = [];

  const jointOf = (name) => joints.indexOf(named(name));
  function add(name, color, ...pieces) {
    const pos = [], n = [], Jo = [], We = [], idx = [];
    for (const p of pieces) { const base = pos.length / 3; p.pos.forEach((v, i) => { pos.push(...v); n.push(...p.n[i]); Jo.push(...p.J[i]); We.push(...p.W[i]); }); p.tris.forEach((t) => idx.push(...t.map((i) => i + base))); }
    const hex = [1, 3, 5].map((i) => (parseInt(color.slice(i, i + 2), 16) / 255) ** 2.2);
    j.materials.push({ name: `Chibi_${name}`, doubleSided: true, pbrMetallicRoughness: { baseColorFactor: [...hex, 1], metallicFactor: 0, roughnessFactor: 0.9 } });
    j.extensions.VRM.materialProperties.push({ name: `Chibi_${name}`, shader: 'VRM_USE_GLTFSHADER', renderQueue: 2000, floatProperties: {}, vectorProperties: {}, textureProperties: {}, keywordMap: {}, tagMap: {} });
    parts.push({ mode: 4, material: j.materials.length - 1, indices: put(new Uint32Array(idx), 'SCALAR'), attributes: { POSITION: put(new Float32Array(pos), 'VEC3'), NORMAL: put(new Float32Array(n), 'VEC3'), ...(pieces.every((p) => p.uv) && { TEXCOORD_0: put(new Float32Array(pieces.flatMap((p) => p.uv)), 'VEC2') }), JOINTS_0: put(new Uint16Array(Jo), 'VEC4'), WEIGHTS_0: put(new Float32Array(We), 'VEC4') } });
  }
  // ---- Her trousers. She looks along -z.
  const at3 = (n) => place[named(n)];
  const HIPS = jointOf('J_Bip_C_Hips');
  // Finishes a piece: faces outwards (by its volume) and smooth normals.
  function solid(pos, tris, weigh) {
    let volume = 0;
    for (const [a, b, c] of tris) { const [p, q, r] = [pos[a], pos[b], pos[c]]; volume += p[0] * (q[1] * r[2] - q[2] * r[1]) - p[1] * (q[0] * r[2] - q[2] * r[0]) + p[2] * (q[0] * r[1] - q[1] * r[0]); }
    if (volume < 0) tris = tris.map(([a, b, c]) => [a, c, b]);
    const n = pos.map(() => [0, 0, 0]);
    for (const [a, b, c] of tris) { const u = pos[b].map((v, k) => v - pos[a][k]), w = pos[c].map((v, k) => v - pos[a][k]), x = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const i of [a, b, c]) for (let k = 0; k < 3; k++) n[i][k] += x[k]; }
    const W4 = pos.map((p) => (typeof weigh === 'number' ? [[weigh, 1]] : weigh(p)));
    return { pos, tris, n: n.map((v) => { const l = Math.hypot(...v) || 1; return v.map((k) => k / l); }), J: W4.map((w) => [0, 1, 2, 3].map((i) => w[i]?.[0] ?? 0)), W: W4.map((w) => [0, 1, 2, 3].map((i) => w[i]?.[1] ?? 0)) };
  }
  // A tube through `rows` rings; ring(u, a) gives a point. Closed at both ends.
  function tube(rows, around, ringAt, weigh) {
    const pos = [], tris = [];
    for (let i = 0; i <= rows; i++) for (let c = 0; c < around; c++) pos.push(ringAt(i / rows, c / around * 2 * Math.PI));
    const m = (i, c) => i * around + (c % around);
    for (let i = 0; i < rows; i++) for (let c = 0; c < around; c++) tris.push([m(i, c), m(i + 1, c), m(i + 1, c + 1)], [m(i, c), m(i + 1, c + 1), m(i, c + 1)]);
    for (const end of [0, rows]) { const mid = pos.length, sum = [0, 0, 0]; for (let c = 0; c < around; c++) pos[m(end, c)].forEach((v, k) => { sum[k] += v / around; }); pos.push(sum); for (let c = 0; c < around; c++) tris.push(end ? [mid, m(end, c + 1), m(end, c)] : [mid, m(end, c), m(end, c + 1)]); }
    return solid(pos, tris, weigh);
  }
  // Values between given points, without corners.
  const curve = (points) => (u) => { let i = 0; while (i < points.length - 2 && u > points[i + 1][0]) i++; const [p, q] = [points[i], points[i + 1]], k = smooth((u - p[0]) / (q[0] - p[0])); return p.slice(1).map((v, n) => v + (q[n + 1] - v) * k); };
  // Measured on her own legs. Under them her legs are left out, and the skirt is gone.
  const real = prims.map((p, k) => ({ p, k })).filter(({ p }) => !/Bottoms/.test(matName(p))).map(({ p, k }) => {
    const base = { ...p, attributes: { ...at0, POSITION: bodyPos } };
    return /_SKIN$/.test(matName(p)) ? { ...base, indices: put(new Uint32Array(triangles(index[k], (i) => Y(i) > 0.98 || Y(i) < 0.13 || X(i) > 0.24)), 'SCALAR') } : base;
  });
  const seen = [...new Set(skin)].filter((i) => Y(i) < 1.02 && X(i) < 0.22).map((i) => at(B, i));
  const uv = (piece, rows, around) => { const out = []; for (let i = 0; i <= rows; i++) for (let c = 0; c < around; c++) out.push(c / around < 0.5 ? c / around * 2 : 2 - c / around * 2, i / rows); while (out.length < piece.pos.length * 2) out.push(0.5, 0.5); return { ...piece, uv: out }; };
  const legs = ['L', 'R'].map((s) => {
    const h = at3(`J_Bip_${s}_UpperLeg`), k = at3(`J_Bip_${s}_LowerLeg`), f = at3(`J_Bip_${s}_Foot`), d = Math.sign(h[0]), [uj, lj] = [jointOf(`J_Bip_${s}_UpperLeg`), jointOf(`J_Bip_${s}_LowerLeg`)];
    const top = h[1] + 0.03, end = f[1] - 0.022, rows = 40, around = 36;
    const shape = curve([[0, 0.071], [0.25, 0.071], [0.55, 0.062], [0.85, 0.061], [1, 0.066]]);
    const mid = (y) => { const near = seen.filter((p) => p[0] * d > 0 && Math.abs(p[1] - y) < 0.02); if (!near.length) return [h[0], h[2]]; const xs = near.map((p) => p[0]), zs = near.map((p) => p[2]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2]; };
    const [hx, hz] = [h[0], h[2]], [kx, kz] = mid(k[1]), [fx, fz] = [f[0], f[2] + 0.004];
    const line = (y) => { const a = smooth((h[1] - y) / (h[1] - k[1])), b = smooth((k[1] - y) / (k[1] - f[1])); return [hx + (kx - hx) * a + (fx - kx) * b, hz + (kz - hz) * a + (fz - kz) * b]; };
    const weigh = (p) => { const low = smooth((k[1] + 0.035 - p[1]) / 0.07), up = smooth((p[1] - h[1] + 0.02) / 0.06); return [[HIPS, up * (1 - low)], [uj, (1 - up) * (1 - low)], [lj, low]]; };
    const leg = tube(rows, around, (u, a) => { const y = top + (end - top) * u, [cx, cz] = line(y); const r = shape(u)[0] * (1 + 0.012 * Math.sin(u * 60 + a) * smooth((u - 0.8) / 0.1)), crease = 0.004 * Math.exp(-((Math.sin(a) / 0.16) ** 2)); return [cx + Math.sin(a) * r, y - 0.008 * Math.cos(a) * smooth((u - 0.9) / 0.1) * -1, cz - Math.cos(a) * (r * 1.05 + crease)]; }, weigh);
    return uv(leg, rows, around);
  });
  const hy = at3('J_Bip_L_UpperLeg')[1], hx = Math.abs(at3('J_Bip_L_UpperLeg')[0]), hz = at3('J_Bip_L_UpperLeg')[2];
  const seat = curve([[0, 0.012, 0.02], [0.3, hx + 0.03, 0.064], [0.55, hx + 0.066, 0.086], [1, hx + 0.05, 0.078]]);
  const hipPart = uv(tube(20, 48, (u, a) => { const [rx, rz] = seat(u); return [Math.sin(a) * rx, hy - 0.052 + 0.152 * u, hz - Math.cos(a) * rz]; }, HIPS), 20, 48);
  hipPart.uv = hipPart.uv.map((_v, i) => (i % 2 ? 0.3 : 0.25)); // no folds here
  add('pants', '#ffffff', hipPart, ...legs);
  // Her throat: from her collar to the open lower edge of her face, which is much wider now than her neck.
  const key = (n) => at(F, n).map((v) => Math.round(v * 1e5)).join(), sides = new Map(), spot = new Map();
  for (const p of face) if (/_SKIN$/.test(matName(p))) {
    const t = read(p.indices);
    for (let n = 0; n < t.length; n += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const [k, l] = [key(t[n + a]), key(t[n + b])]; spot.set(k, t[n + a]); spot.set(l, t[n + b]); const e = [k, l].sort().join('|'); sides.set(e, (sides.get(e) || 0) + 1); }
  }
  const next = new Map(); // edges with a face on one side only
  for (const [e, n] of sides) if (n === 1) { const [k, l] = e.split('|'); for (const [a, b] of [[k, l], [l, k]]) next.set(a, [...(next.get(a) || []), b]); }
  const loops = [], done = new Set();
  for (const k of next.keys()) if (!done.has(k)) { const loop = [], todo = [k]; done.add(k); while (todo.length) { const q = todo.pop(); loop.push(q); for (const o of next.get(q)) if (!done.has(o)) { done.add(o); todo.push(o); } } loops.push(loop.map((q) => at(newFace, spot.get(q)))); }
  const deep = (l) => Math.max(...l.map((p) => p[2])) - Math.min(...l.map((p) => p[2]));
  const edge = loops.sort((a, b) => deep(b) - deep(a))[0], mid0 = [0, 1, 2].map((a) => (Math.min(...edge.map((p) => p[a])) + Math.max(...edge.map((p) => p[a]))) / 2);
  const turn = (p) => (Math.atan2(p[0] - mid0[0], -(p[2] - mid0[2])) + 2 * Math.PI) % (2 * Math.PI);
  const round = edge.map((p) => [turn(p), p]).sort((a, b) => a[0] - b[0]);
  const edgeAt = (a) => { let n = round.findIndex(([b]) => b >= a); if (n < 0) n = 0; const [b1, p1] = round[n], [b0, p0] = round[(n - 1 + round.length) % round.length], wide = (b1 - b0 + 2 * Math.PI) % (2 * Math.PI) || 1, k = ((a - b0 + 2 * Math.PI) % (2 * Math.PI)) / wide; return p0.map((v, c) => v + (p1[c] - v) * k); };
  const NECK = jointOf('J_Bip_C_Neck'), HEADJ = jointOf('J_Bip_C_Head'), nk = at3('J_Bip_C_Neck'), collar = nk[1] - 0.04;
  add('throat', '#ffffff', tube(16, 48, (u, a) => { const k = smooth((u - 0.3) / 0.7), e = edgeAt(a), start = [Math.sin(a) * 0.046, collar, nk[2] - 0.004 - Math.cos(a) * 0.046]; return [start[0] + (e[0] - start[0]) * k, collar + (e[1] - 0.001 - collar) * Math.min(1, u * 1.25), start[2] + (e[2] - start[2]) * k]; }, (p) => { const k = Math.max(smooth((p[1] - collar - 0.03) / 0.05), smooth((Math.hypot(p[0], p[2] - nk[2]) - 0.05) / 0.03)); return [[NECK, 1 - k], [HEADJ, k]]; }));
  // Her feet are a little slimmer than her shoes, so nothing shows through.
  const socks = new Set(skin.filter((n) => Y(n) < 0.13));
  for (const n of socks) { const f = at3(`J_Bip_${(B[n * 3] < 0) === (at3('J_Bip_L_Foot')[0] < 0) ? 'L' : 'R'}_Foot`), k = 1 - 0.14 * smooth((0.13 - Y(n)) / 0.05); B[n * 3] = f[0] + (B[n * 3] - f[0]) * k; B[n * 3 + 2] = f[2] + (B[n * 3 + 2] - f[2]) * k; B[n * 3 + 1] += (1 - k) * 0.03; }
  // Round shapes and cords.
  const blob = (rows, around, shape, weigh) => tube(rows, around, (u, a) => { const t = 0.02 + u * (Math.PI - 0.04); return shape(Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a)); }, weigh);
  const cord = (points, r, weigh) => tube(points.length * 4, 10, (u, a) => { const f = u * (points.length - 1), i = Math.min(points.length - 2, Math.floor(f)), k = f - i, p = points[i].map((v, n) => v + (points[i + 1][n] - v) * k), d = points[i + 1].map((v, n) => v - points[i][n]), l = Math.hypot(...d), x = Math.abs(d[1]) > Math.abs(d[0]) ? [1, 0, 0] : [0, 1, 0]; const y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]].map((v) => v / l), e = r * Math.min(1, 0.35 + 4 * Math.min(u, 1 - u) * points.length); return p.map((v, n) => v + (x[n] * Math.cos(a) + y[n] * Math.sin(a)) * e); }, weigh);
  // Chunky sneakers of her own: thick soles, a toe guard, a heel cup, a wave and a star on each side.
  const kicks = ['L', 'R'].map((side) => {
    const f = at3(`J_Bip_${side}_Foot`), fj = jointOf(`J_Bip_${side}_Foot`), d = Math.sign(f[0]);
    const cx = f[0] + d * 0.004, zc = f[2] - 0.036, LONG = 0.114, SOLE = 0.036;
    const widthAt = (z) => 0.05 + 0.011 * smooth((zc - z + 0.03) / 0.08), highAt = (z) => 0.05 + 0.046 * smooth((z - zc + 0.055) / 0.085);
    const square = (v, q) => Math.sign(v) * Math.abs(v) ** q;
    // A point of the upper: e is how high (0..1), a is where around her foot, 0 at the toes.
    const skinAt = (e, a, out = 0) => { const h = Math.sqrt(Math.max(0, 1 - e * e)), sx = h * Math.sin(a), sz = -h * Math.cos(a), pz = zc + square(sz, 0.84) * (LONG - 0.006); return [cx + square(sx, 0.84) * (widthAt(pz) + out), SOLE - 0.008 + Math.max(0, e) ** 0.8 * (highAt(pz) + out), pz + Math.sign(sz) * out * Math.abs(sz)]; };
    const topAt = (x, z, out = 0) => { const sx = Math.min(1, Math.abs(x) / widthAt(z)) ** (1 / 0.84), sz = Math.min(1, Math.abs(z - zc) / (LONG - 0.006)) ** (1 / 0.84), e = Math.sqrt(Math.max(0, 1 - sx * sx - sz * sz)); return [cx + x, SOLE - 0.008 + e ** 0.8 * highAt(z) + out, z]; };
    const patch = (U, V, where, lift, point = (q, out) => skinAt(q[0], q[1], out)) => { const pos = [], tris = [], m = (u, v) => u * (V + 1) + v; for (let u = 0; u <= U; u++) for (let v = 0; v <= V; v++) { const edge = Math.min(u, U - u) / U, side2 = Math.min(v, V - v) / V, k = Math.sqrt(Math.min(1, 9 * edge) * Math.min(1, 7 * side2)); pos.push(point(where(u / U, v / V), -0.001 + lift * k)); if (u < U && v < V) tris.push([m(u, v), m(u, v + 1), m(u + 1, v + 1)], [m(u, v), m(u + 1, v + 1), m(u + 1, v)]); } return solid(pos, tris, fj); };
    const upper = tube(26, 56, (u, a) => skinAt(u * 0.999, a), fj);
    const ring = (y0, y1, out, bulge) => tube(14, 64, (u, a) => { const sx = Math.sin(a), sz = -Math.cos(a), pz = zc + square(sz, 0.78) * (LONG + out), b = bulge * Math.sin(u * Math.PI) ** 0.6, up = 0.009 * smooth((-sz - 0.55) / 0.45) + 0.004 * smooth((sz - 0.6) / 0.4); return [cx + square(sx, 0.78) * (widthAt(pz) + 0.004 + out + b), y0 + (y1 - y0) * u + up, pz + Math.sign(sz) * b * Math.abs(sz)]; }, fj);
    const guard = patch(40, 14, (u, v) => { const a = (u - 0.5) * 2.7; return [v * (0.5 - 0.27 * Math.abs(u - 0.5) * 2 * Math.abs(u - 0.5) * 2), a]; }, 0.0045);
    const heel = patch(30, 14, (u, v) => { const k = (u - 0.5) * 2; return [v * (0.86 - 0.5 * k * k), Math.PI + k * 0.72]; }, 0.0045);
    const waves = [1, -1].map((t) => patch(40, 8, (u, v) => { const mid = 0.46 - 0.24 * Math.sin(u * Math.PI) ** 1.2 + 0.2 * u, w = 0.075 * (0.45 + 0.55 * Math.sin(u * Math.PI)); return [mid + (v - 0.5) * 2 * w, t * (0.8 + 0.85 * u)]; }, 0.0042));
    // On the side of her shoe, measured flat, so that the star keeps its shape.
    const sideAt = (t, z, y, out) => { const e = Math.min(0.97, Math.max(0, (y - SOLE + 0.008) / highAt(z)) ** 1.25), sz = Math.min(1, Math.abs(z - zc) / (LONG - 0.006)) ** (1 / 0.84); return [cx + t * (Math.sqrt(Math.max(0, 1 - e * e - sz * sz)) ** 0.84 * widthAt(z) + out), y, z]; };
    const starOf = (R, lift) => [1, -1].map((t) => { const z0 = zc + 0.031, y0 = SOLE + 0.0335, pos = [sideAt(t, z0, y0, lift + 0.0035)], tris = []; for (let n = 0; n < 40; n++) { const g = n / 40 * 10, k = Math.floor(g), q = g - k, [r0, r1] = k % 2 ? [0.52, 1] : [1, 0.52], r = R * (r0 + (r1 - r0) * q), w = n / 40 * 2 * Math.PI; pos.push(sideAt(t, z0 + Math.sin(w) * r, y0 + Math.cos(w) * r, lift)); tris.push([0, n + 1, (n + 1) % 40 + 1]); } return solid(pos, tris, fj); });
    const stars = starOf(0.0255, 0.0062), rims = starOf(0.0325, 0.004);
    const tongue = patch(20, 10, (u, v) => [(v - 0.5) * (0.044 + 0.01 * u), zc - 0.056 + 0.08 * u], 0.0062, (q, out) => topAt(q[0], q[1], out));
    const laces = [0, 1, 2, 3].map((n) => { const z = zc - 0.044 + n * 0.0165; return cord([-1, -0.5, 0, 0.5, 1].map((t) => topAt(t * (0.025 + n * 0.001), z + 0.005 * t * t, 0.0095 - 0.004 * t * t)), 0.0044, fj); });
    const collar = (() => { const pos = [], tris = [], A = 36, C = 12; for (let n = 0; n < A; n++) for (let k = 0; k < C; k++) { const a = n / A * 2 * Math.PI, c = k / C * 2 * Math.PI, m = (x, y) => (x % A) * C + (y % C); pos.push([cx + Math.sin(a) * (0.041 + Math.cos(c) * 0.0105), f[1] - 0.008 + Math.sin(c) * 0.012 - 0.004 * Math.cos(a), f[2] - 0.002 - Math.cos(a) * (0.045 + Math.cos(c) * 0.0105)]); tris.push([m(n, k), m(n + 1, k), m(n + 1, k + 1)], [m(n, k), m(n + 1, k + 1), m(n, k + 1)]); } return solid(pos, tris, fj); })();
    return { upper: [upper], panel: [guard, heel, ...waves], mid: [ring(0.011, SOLE + 0.004, 0.003, 0.004)], out: [ring(0, 0.013, 0.004, 0.002)], lace: laces, dark: [tongue, collar, ...rims], star: stars };
  });
  for (const k of Object.keys(kicks[0])) add(`kick_${k}`, '#ffffff', ...kicks.flatMap((o) => o[k]));
  mesh.primitives = [...real.filter((o) => !/Shoes/.test(matName(o))), ...parts];

  // ---- What makes the hair swing. Skirt and bust are gone.
  const sway = j.extensions.VRM.secondaryAnimation;
  sway.boneGroups = sway.boneGroups.filter((g) => g.bones.every((b) => isHair[b]));
  for (const g of sway.colliderGroups) { const s = stretch[g.node], wideness = (s[0] + s[2]) / 2 * ALL; for (const c of g.colliders) { c.radius *= wideness; ['x', 'y', 'z'].forEach((k, a) => { c.offset[k] *= s[a] * ALL; }); } }

  // ---- Back into one file.
  j.buffers[0].byteLength = oldSize + extraSize;
  let text = JSON.stringify(j);
  let head0 = new TextEncoder().encode(text);
  if (head0.length % 4) { text += ' '.repeat(4 - head0.length % 4); head0 = new TextEncoder().encode(text); }
  const total = 28 + head0.length + oldSize + extraSize, out = new Uint8Array(total), view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); view.setUint32(4, 2, true); view.setUint32(8, total, true);
  view.setUint32(12, head0.length, true); view.setUint32(16, 0x4e4f534a, true); out.set(head0, 20);
  let o = 20 + head0.length;
  view.setUint32(o, oldSize + extraSize, true); view.setUint32(o + 4, 0x004e4942, true);
  out.set(new Uint8Array(buffer, start, oldSize), o + 8);
  o += 8 + oldSize;
  for (const e of extra) { out.set(e, o); o += e.length; }
  return out.buffer;
}
