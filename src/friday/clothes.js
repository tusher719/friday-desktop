// Clothes with patterns, long sleeves and something on her head. Each is drawn on the pattern of her own clothes, so the cut stays hers.
import * as THREE from 'three';
const SIZE = 1080, K = SIZE / 900; // drawn in units of 900
const TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
const fill = (k, c) => { k.fillStyle = c; k.fillRect(-50, -50, 2000, 2000); };
const star = (k, x, y, r, c, turn = 0) => { k.fillStyle = c; k.beginPath(); for (let i = 0; i < 10; i++) { const a = turn - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; k.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } k.closePath(); k.lineJoin = 'round'; k.lineWidth = r * 0.25; k.strokeStyle = c; k.stroke(); k.fill(); };
const moon = (k, x, y, r, c) => { k.fillStyle = c; k.beginPath(); k.arc(x, y, r, 0.6, 5.1); k.quadraticCurveTo(x - r * 0.45, y - r * 0.05, x + Math.cos(0.6) * r, y + Math.sin(0.6) * r); k.fill(); };
const dot = (k, x, y, r, c) => { k.fillStyle = c; k.beginPath(); k.arc(x, y, r, 0, TAU); k.fill(); };
const flower = (k, x, y, r, c, mid) => { for (let i = 0; i < 6; i++) dot(k, x + Math.cos(i * TAU / 6) * r * 0.62, y + Math.sin(i * TAU / 6) * r * 0.62, r * 0.36, c); dot(k, x, y, r * 0.34, mid); };
const line = (k, pts, w, c, dash = []) => { k.strokeStyle = c; k.lineWidth = w; k.setLineDash(dash); k.lineCap = 'round'; k.lineJoin = 'round'; k.beginPath(); pts.forEach(([x, y]) => k.lineTo(x, y)); k.stroke(); k.setLineDash([]); };
const scatter = (w, h, step, put) => { let n = 0; for (let y = step / 2, row = 0; y < h; y += step * 0.86, row++) for (let x = (row % 2 ? 0 : step / 2); x < w + step; x += step) put(x, y, n++); };
const V = [[370, 330], [374, 400], [408, 452], [450, 486], [492, 452], [526, 400], [530, 330]]; // her neckline
const night = (k, w, h, step, r) => scatter(w, h, step, (x, y, n) => (n % 5 === 2 ? moon(k, x, y, r * 1.25, '#ffe9a3') : n % 5 === 4 ? dot(k, x, y, r * 0.35, '#ffffff') : star(k, x, y, r, n % 2 ? '#ffffff' : '#ffe9a3', n)));
const knit = (k, y, h, w, back, ink, kind) => { // a band of a Nordic sweater
  k.fillStyle = back; k.fillRect(0, y, w, h); const s = 6, rows = Math.round(h / s);
  for (let i = 0; i * s < w; i++) for (let j = 0; j < rows; j++) { const a = i % 12 - 6, b = j - (rows - 1) / 2, on = kind === 'snow' ? (a === 0 || Math.abs(b) < 0.6 || Math.abs(Math.abs(a) - Math.abs(b)) < 0.6) && Math.abs(a) < 5 && Math.abs(b) < 5 : (Math.abs(i % 6 - 3) + j) % 3 === 0; if (on) { k.fillStyle = ink; k.fillRect(i * s, y + j * s, s - 0.8, s - 0.8); } } };

// vest: the body; shirt: sleeves and collar; legs: 512 x 1024, x 0 front, 256 side; arm: 512 x 256, x from shoulder to wrist; head: see HEAD in props.js; scarf: [wool, stripes]
export const SEWN = {
  pajama: { head: 'nightcap',
    vest(k) { fill(k, '#8fa4ea'); night(k, 900, 900, 62, 10); line(k, V, 9, '#ffffff'); line(k, [[450, 486], [450, 815]], 5, '#ffffff'); for (const y of [540, 610, 680, 750]) dot(k, 463, y, 7.5, '#fff6d8'); k.fillStyle = '#ffffff'; k.fillRect(0, 812, 900, 9); k.strokeStyle = '#ffffff'; k.lineWidth = 4; k.strokeRect(515, 560, 70, 62); },
    shirt(k) { fill(k, '#8fa4ea'); night(k, 900, 330, 62, 10); }, collar: '#ffffff',
    legs(k) { fill(k, '#8fa4ea'); night(k, 512, 1024, 86, 14); k.fillStyle = '#ffffff'; k.fillRect(0, 968, 512, 14); },
    arm(k) { fill(k, '#8fa4ea'); night(k, 512, 256, 62, 11); k.fillStyle = '#ffffff'; k.fillRect(470, 0, 14, 256); } },
  winter: { head: 'beanie', scarf: ['#f4efe4', '#c8324a'],
    vest(k) { fill(k, '#c8324a'); knit(k, 520, 66, 900, '#f7f0e2', '#c8324a', 'snow'); knit(k, 598, 18, 900, '#c8324a', '#f7f0e2'); knit(k, 490, 18, 900, '#c8324a', '#f7f0e2'); scatter(900, 230, 40, (x, y) => dot(k, x, y + 640, 3.6, '#f7f0e2')); k.fillStyle = '#f7f0e2'; k.fillRect(0, 812, 900, 60); line(k, V, 26, '#f7f0e2'); },
    shirt(k) { fill(k, '#c8324a'); }, collar: '#f7f0e2',
    legs(k) { fill(k, '#39456b'); line(k, [[232, 0], [232, 1024]], 3, '#8d9ac6', [12, 9]); line(k, [[280, 0], [280, 1024]], 3, '#8d9ac6', [12, 9]); },
    arm(k) { fill(k, '#c8324a'); k.save(); k.translate(512, 0); k.rotate(Math.PI / 2); knit(k, 230, 54, 256, '#f7f0e2', '#c8324a', 'snow'); k.restore(); k.fillStyle = '#f7f0e2'; k.fillRect(425, 0, 90, 256); for (let y = 0; y < 256; y += 14) line(k, [[430, y], [512, y]], 2, '#d8cdb8'); } },
  eid: { head: 'eid',
    vest(k) { const g = '#ffd46b'; fill(k, '#0f8a6d'); scatter(900, 330, 74, (x, y) => flower(k, x, y + 500, 12, g, '#fff3cf')); k.fillStyle = '#0f8a6d'; k.fillRect(345, 440, 210, 290);
      line(k, V, 24, g); line(k, V, 4, '#0b6a55', [1, 12]); line(k, [[352, 330], [356, 412], [394, 474], [450, 516], [506, 474], [544, 412], [548, 330]], 5, g); line(k, [[352, 330], [356, 412], [394, 474], [450, 516], [506, 474], [544, 412], [548, 330]].map(([x, y]) => [450 + (x - 450) * 1.16, y + 14]), 7, g, [1, 14]);
      for (const x of [428, 472]) line(k, [[x, 512], [x, 712], [450, 738]], 5, g); for (const y of [540, 580, 620, 660, 700]) { flower(k, 450, y, 14, g, '#ffffff'); for (const s of [-1, 1]) { line(k, [[450 + s * 32, y], [450 + s * 50, y - 14], [450 + s * 62, y - 4]], 4, g); dot(k, 450 + s * 68, y + 2, 5.5, g); } }
      k.fillStyle = g; k.fillRect(0, 782, 900, 100); for (let x = 10; x < 900; x += 30) { flower(k, x, 802, 11, '#0f8a6d', '#fff3cf'); } line(k, [[0, 776], [900, 776]], 5, g, [1, 13]); },
    shirt(k) { fill(k, '#0f8a6d'); scatter(900, 330, 66, (x, y) => flower(k, x, y, 11, '#ffd46b', '#fff3cf')); }, collar: '#ffd46b',
    legs(k) { fill(k, '#fdf3dc'); k.fillStyle = '#ffd46b'; k.fillRect(0, 880, 512, 100); for (let x = 16; x < 512; x += 37) flower(k, x, 930, 17, '#0f8a6d', '#ffffff'); line(k, [[0, 862], [512, 862]], 8, '#e9b949', [1, 18]); },
    arm(k) { fill(k, '#0f8a6d'); scatter(400, 256, 74, (x, y) => flower(k, x, y, 12, '#ffd46b', '#fff3cf')); k.fillStyle = '#ffd46b'; k.fillRect(410, 0, 110, 256); for (let y = 14; y < 256; y += 32) flower(k, 455, y, 13, '#0f8a6d', '#fff3cf'); } },
  denim: { head: 'beret',
    vest(k) { const d = '#5b86c9', s = '#ffd9a0'; fill(k, '#fff7ee'); k.fillStyle = '#ff8fa8'; for (let y = 330; y < 640; y += 34) k.fillRect(0, y, 900, 15);
      k.fillStyle = d; k.fillRect(0, 640, 900, 260); for (const x of [345, 517]) k.fillRect(x, 325, 38, 200); for (const x of [120, 742]) k.fillRect(x, 325, 38, 330); k.beginPath(); k.roundRect(330, 505, 240, 160, 16); k.fill();
      const st = (p) => line(k, p, 3.2, s, [9, 7]); st([[340, 650], [340, 516], [560, 516], [560, 650]]); st([[0, 652], [900, 652]]); k.fillStyle = '#6b96d8'; k.fillRect(398, 560, 104, 84); st([[402, 640], [402, 564], [498, 564], [498, 640], [402, 640]]); st([[450, 564], [450, 640]]); for (const x of [364, 536]) { dot(k, x, 520, 13, '#ffcf4a'); dot(k, x, 520, 5, '#d79a1c'); } flower(k, 540, 610, 16, '#ffffff', '#ffcf4a'); },
    shirt(k) { fill(k, '#fff7ee'); k.fillStyle = '#ff8fa8'; for (let x = 60; x < 900; x += 40) k.fillRect(x, 0, 17, 330); }, collar: '#ffffff',
    legs(k) { fill(k, '#5b86c9'); line(k, [[238, 0], [238, 1024]], 4, '#ffd9a0', [14, 10]); line(k, [[274, 0], [274, 1024]], 4, '#ffd9a0', [14, 10]); k.fillStyle = '#a9c6ef'; k.fillRect(0, 900, 512, 130); line(k, [[0, 912], [512, 912]], 4, '#ffd9a0', [14, 10]); },
    arm(k) { fill(k, '#fff7ee'); k.fillStyle = '#ff8fa8'; for (let x = 6; x < 512; x += 52) k.fillRect(x, 0, 23, 256); } },
};

const texture = (c, like) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; if (like) { t.wrapS = like.wrapS; t.wrapT = like.wrapT; } return t; };
const plain = (m) => { for (const key of ['normalMap', 'matcapTexture', 'rimMultiplyTexture', 'emissiveMap', 'shadingShiftTexture', 'uvAnimationMaskTexture', 'outlineWidthMultiplyTexture']) m[key] = null; };
// `wear(name)` puts one on, or with any other name gives her own clothes back. Made when first worn.
export function createSewn(vrm) {
  let made = null;
  return { wear(name) { if (SEWN[name]) made ??= make(vrm); made?.wear(name); } };
}
function make(vrm) {
  const top = [], bow = [], shirts = []; const skins = []; let trousers;
  vrm.scene.traverse((o) => { if (!o.isMesh) return; const ms = [o.material].flat(), n = ms[0].name;
    if (/Tops/.test(n)) { top.push(...ms.filter((m) => m.map)); shirts.push(o); } if (/Accessory/.test(n)) bow.push(o); if (n === 'Trousers') trousers = ms[0];
    if (/Body.*SKIN/.test(n)) skins.push(o); });
  const old = { top: top.map((m) => [m.map, m.shadeMultiplyTexture]), legs: trousers.map };
  const [c0, k0] = canvas(SIZE, SIZE); k0.drawImage(old.top[0][0].image, 0, 0, SIZE, SIZE); const from = k0.getImageData(0, 0, SIZE, SIZE).data;

  // Long sleeves: her own arms once more, a little thicker, in cloth.
  const pieces = skins.map((mesh) => { const g = mesh.geometry, at = g.attributes.position, idx = g.index.array, names = mesh.skeleton.bones.map((b) => b.name), W = g.attributes.skinWeight, I = g.attributes.skinIndex;
    const arm = Array.from({ length: at.count }, (_x, v) => { let best = 0; for (let i = 1; i < 4; i++) if (W.getComponent(v, i) > W.getComponent(v, best)) best = i; return /(Upper|Lower)Arm/.test(names[I.getComponent(v, best)]); });
    const keep = [], count = g.groups.length ? g.groups[0].count : idx.length; for (let i = 0; i < count; i += 3) if (arm[idx[i]] && arm[idx[i + 1]] && arm[idx[i + 2]]) keep.push(idx[i], idx[i + 1], idx[i + 2]);
    return { mesh, g, at, keep }; }).filter((q) => q.keep.length);
  const xs = pieces.flatMap((q) => q.keep.map((v) => Math.abs(q.at.getX(v)))), near = xs.reduce((a, b) => Math.min(a, b)), far = xs.reduce((a, b) => Math.max(a, b));
  const ys = pieces.flatMap((q) => q.keep.map((v) => q.at.getY(v))), zs = pieces.flatMap((q) => q.keep.map((v) => q.at.getZ(v))), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length, my = mean(ys), mz = mean(zs);
  const cloth = trousers.clone(); cloth.name = 'Sleeves'; plain(cloth); cloth.color.set('#fff'); cloth.shadeColorFactor.set('#b9b2d6');
  const sleeves = pieces.map(({ mesh, g, at, keep }) => { const s = g.clone(); s.clearGroups(); s.setIndex(keep); s.morphAttributes = {}; const N = g.attributes.normal;
    const p = s.attributes.position = at.clone(), uv = s.attributes.uv = new THREE.BufferAttribute(new Float32Array(at.count * 2), 2);
    for (let v = 0; v < at.count; v++) { const along = Math.min(1, Math.max(0, (Math.abs(at.getX(v)) - near) / (far - near))), y = at.getY(v) - my, z = at.getZ(v) - mz, out = 0.004 + 0.007 * along; p.setXYZ(v, at.getX(v), at.getY(v) + N.getY(v) * out, at.getZ(v) + N.getZ(v) * out); uv.setXY(v, along, 0.5 + Math.atan2(y, z) / TAU); }
    const o = new THREE.SkinnedMesh(s, cloth); o.bind(mesh.skeleton, mesh.bindMatrix); o.frustumCulled = false; o.position.copy(mesh.position); o.quaternion.copy(mesh.quaternion); o.scale.copy(mesh.scale); mesh.parent.add(o); return o; });

  // Her own short sleeves end wide; under long ones they are drawn in, so that no edge shows.
  const smooth = (v) => { const q = Math.min(1, Math.max(0, v)); return q * q * (3 - 2 * q); }, geos = [...new Set(shirts.map((o) => o.geometry))];
  const cuffs = geos.map((g) => { const o = shirts.find((q) => q.geometry === g), at = g.attributes.position, names = o.skeleton.bones.map((b) => b.name), W = g.attributes.skinWeight, I = g.attributes.skinIndex, list = [];
    for (let v = 0; v < at.count; v++) { let best = 0; for (let i = 1; i < 4; i++) if (W.getComponent(v, i) > W.getComponent(v, best)) best = i; if (/(Upper|Lower)Arm/.test(names[I.getComponent(v, best)])) list.push(v); }
    if (!list.length) return null;
    const far2 = list.reduce((a, v) => Math.max(a, Math.abs(at.getX(v))), 0), near2 = list.reduce((a, v) => Math.min(a, Math.abs(at.getX(v))), 9), drawn = at.clone();
    const wide = pieces.flatMap((q) => q.keep.filter((v) => Math.abs(Math.abs(q.at.getX(v)) - far2) < 0.03).map((v) => Math.hypot(q.at.getY(v) - my, q.at.getZ(v) - mz))), arm = wide.length ? mean(wide) : 0.03;
    for (const v of list) { const y = at.getY(v) - my, z = at.getZ(v) - mz, r = Math.hypot(y, z), k = smooth((Math.abs(at.getX(v)) - near2) / (far2 - near2) * 1.25), f = 1 + (Math.min(1, (arm - 0.003) / r) - 1) * k; drawn.setXYZ(v, at.getX(v), my + y * f, mz + z * f); }
    return { g, own: at, drawn }; }).filter(Boolean);

  const made = {};
  function draw(name) {
    if (made[name]) return made[name];
    const j = SEWN[name], layer = (fn) => { const [c, k] = canvas(SIZE, SIZE); k.scale(K, K); fn(k); return k.getImageData(0, 0, SIZE, SIZE).data; };
    const vest = layer((k) => j.vest(k)), shirt = layer((k) => { j.shirt(k); k.fillStyle = j.collar; k.fillRect(290, 0, 320, 440); });
    const [c, k] = canvas(SIZE, SIZE), out = k.createImageData(SIZE, SIZE), d = out.data;
    // How the light falls on her own clothes, by brightness.
    const onShirt = Float32Array.from({ length: 256 }, (_x, l) => Math.min(1.04, 0.62 + l / 255 * 0.45)), onVest = Float32Array.from({ length: 256 }, (_x, l) => Math.min(1.1, Math.max(0.6, Math.pow(l / 51, 0.42)))), bluer = onVest.map((f) => Math.pow(f, 0.8));
    for (let i = 0; i < d.length; i += 4) {
      const n = i / 4, x = (n % SIZE) / K, y = Math.floor(n / SIZE) / K, r = from[i], gr = from[i + 1], b = from[i + 2], light = (r * 0.3 + gr * 0.6 + b * 0.1) | 0;
      const isShirt = y < 327 || (x > 384 && x < 516 && y < 434 && (light > 92 || b - r > 76)), src = isShirt ? shirt : vest;
      const f = isShirt ? onShirt[light] : onVest[light];
      d[i] = Math.min(255, src[i] * f); d[i + 1] = Math.min(255, src[i + 1] * f); d[i + 2] = Math.min(255, src[i + 2] * (isShirt ? f : bluer[light])); d[i + 3] = 255;
    }
    k.putImageData(out, 0, 0);
    const [l, kl] = canvas(1024, 2048); kl.scale(2, 2); j.legs(kl); kl.globalCompositeOperation = 'multiply'; kl.drawImage(old.legs.image, 0, 0, 512, 1024);
    const [a, ka] = canvas(1024, 512); ka.scale(2, 2); j.arm(ka); const sleeve = texture(a); sleeve.wrapT = THREE.RepeatWrapping;
    return made[name] = { top: texture(c, old.top[0][0]), legs: texture(l, old.legs), sleeve };
  }
  return { wear(name) {
    const j = SEWN[name]; for (const c of cuffs) c.g.attributes.position = j ? c.drawn : c.own;
    for (const o of sleeves) o.visible = Boolean(j); for (const o of bow) o.visible = !j;
    if (!j) { top.forEach((m, i) => { [m.map, m.shadeMultiplyTexture] = old.top[i]; m.needsUpdate = true; }); trousers.map = trousers.shadeMultiplyTexture = old.legs; return; }
    const t = draw(name); for (const m of top) { m.map = t.top; if (m.shadeMultiplyTexture) m.shadeMultiplyTexture = t.top; m.needsUpdate = true; }
    trousers.map = trousers.shadeMultiplyTexture = t.legs; trousers.color.set('#fff'); trousers.shadeColorFactor.set('#b9b2d6'); trousers.needsUpdate = true;
    cloth.map = cloth.shadeMultiplyTexture = t.sleeve; cloth.needsUpdate = true;
  } };
}
