// Things Friday wears or holds, built from simple shapes. Sizes in metres; +Z is where she looks.
import * as THREE from 'three';

const paint = (color, more) => new THREE.MeshLambertMaterial({ color, ...more });
const mesh = (geometry, color, x = 0, y = 0, z = 0, more) => { const m = new THREE.Mesh(geometry, paint(color, more)); m.position.set(x, y, z); return m; };
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };
function picture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Little stars that circle her head while everything spins.
export function createStars() {
  const shape = new THREE.Shape(), corner = (i, r) => [Math.sin(i * Math.PI / 5) * r, Math.cos(i * Math.PI / 5) * r];
  for (let i = 0; i < 10; i++) shape[i ? 'lineTo' : 'moveTo'](...corner(i, i % 2 ? 0.5 : 1));
  shape.closePath();
  const flat = new THREE.ShapeGeometry(shape), look = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  const ring = new THREE.Group(), gold = look(0xffd23f), edge = look(0xb8741a);
  for (let i = 0; i < 5; i++) {
    const star = new THREE.Group(), front = new THREE.Mesh(flat, gold), back = new THREE.Mesh(flat, edge);
    back.scale.setScalar(1.34); back.position.z = -0.1; star.add(front, back); ring.add(star);
  }
  ring.visible = false; ring.userData.k = 0;
  // k 0..1: how much of them shows. They pass in front of her and behind her.
  ring.userData.turn = (t, k, wide) => ring.children.forEach((star, i) => {
    const a = t * 3.6 + i * Math.PI * 2 / 5;
    star.position.set(Math.cos(a) * wide, Math.sin(a + 0.6) * wide * 0.13 + Math.sin(t * 5 + i * 2) * 0.008, Math.sin(a) * wide);
    star.rotation.z = Math.sin(t * 4 + i) * 0.4;
    star.scale.setScalar(Math.max(0.0001, 0.05 * k * (i % 2 ? 0.8 : 1)));
  });
  return ring;
}
function book() {
  const side = (s) => {
    const half = group(mesh(new THREE.BoxGeometry(0.15, 0.2, 0.008), 0x8c5bdc, 0.075 * s), mesh(new THREE.BoxGeometry(0.138, 0.186, 0.012), 0xfffaf0, 0.071 * s, 0, -0.008));
    half.rotation.y = 0.32 * s;
    return half;
  };
  return group(side(1), side(-1));
}
function pad() {
  const g = group(mesh(new THREE.CapsuleGeometry(0.034, 0.09, 6, 12).rotateZ(Math.PI / 2), 0xeef0fa), mesh(new THREE.SphereGeometry(0.034, 12, 10), 0xeef0fa, 0.062, -0.026, -0.012), mesh(new THREE.SphereGeometry(0.034, 12, 10), 0xeef0fa, -0.062, -0.026, -0.012));
  [[0.045, 0.012, 0xff5f7f], [0.062, -0.002, 0x5fd39a], [-0.05, 0.005, 0x6a48ad]].forEach(([x, y, c]) => g.add(mesh(new THREE.SphereGeometry(0.009, 8, 6), c, x, y, 0.032)));
  return g;
}
// The screen faces her; the lid's back faces the user.
function laptop() {
  const back = picture(128, 80, (c) => { c.fillStyle = '#d9dcec'; c.fillRect(0, 0, 128, 80); });
  const lid = group(mesh(new THREE.BoxGeometry(0.27, 0.17, 0.008), 0xd9dcec, 0, 0.085, 0), new THREE.Mesh(new THREE.PlaneGeometry(0.262, 0.162), paint(0xffffff, { map: back })), mesh(new THREE.PlaneGeometry(0.25, 0.15).rotateY(Math.PI), 0x9fd0ff, 0, 0.087, -0.005, { emissive: 0x4a7dc0 }));
  lid.children[1].position.set(0, 0.085, 0.0046);
  lid.position.z = 0.085; lid.rotation.x = 0.3;
  return group(mesh(new THREE.BoxGeometry(0.27, 0.012, 0.17), 0xc9cde0), mesh(new THREE.BoxGeometry(0.23, 0.004, 0.09), 0x3b3f58, 0, 0.007, 0.02), lid);
}
// A drawing board seen from behind, with a brush in her right hand.
function sketch() {
  const back = picture(260, 200, (c) => { c.fillStyle = '#c99763'; c.fillRect(0, 0, 260, 200); });
  const g = group(mesh(new THREE.BoxGeometry(0.26, 0.2, 0.008), 0xffffff, 0, 0, 0, { map: back }), mesh(new THREE.BoxGeometry(0.235, 0.176, 0.004), 0xffffff, 0, 0, -0.006), mesh(new THREE.BoxGeometry(0.05, 0.02, 0.014), 0xd9dcec, 0, 0.097, 0));
  g.brush = group(mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.16, 8), 0xe8b04a), mesh(new THREE.ConeGeometry(0.014, 0.045, 10), 0xff3f7f, 0, 0.098, 0));
  return g;
}
// Her phone, seen from behind.
function phone() {
  return group(mesh(new THREE.BoxGeometry(0.075, 0.135, 0.01), 0xff9fbd), mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 14).rotateX(Math.PI / 2), 0x3b2355, 0.02, 0.048, 0.006), mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.006, 14).rotateX(Math.PI / 2), 0x3b2355, 0.02, 0.024, 0.006),
    mesh(new THREE.PlaneGeometry(0.066, 0.124).rotateY(Math.PI), 0xbfe3ff, 0, 0, -0.0055, { emissive: 0x5a8dcc }));
}
// What she rests on: a bean bag for playing, a pillow and a blanket for sleeping.
function lump(radius, [w, h, d], color, wobble, more, flat = 0.35) {
  const g = new THREE.SphereGeometry(radius, 36, 24), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let [x, y, z] = [p.getX(i) / radius, p.getY(i) / radius, p.getZ(i) / radius];
    const k = 1 + wobble * Math.sin(x * 5 + y * 3) * Math.cos(z * 4 - y * 2);
    y = Math.sign(y) * Math.abs(y) ** 0.8 * (y < 0 ? flat : 1); // lies on something
    p.setXYZ(i, x * w * k, y * h * k, z * d * k);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, paint(color, more));
}
export function createFurniture() {
  const plaid = picture(256, 256, (c) => { c.fillStyle = '#ffd3e2'; c.fillRect(0, 0, 256, 256); c.fillStyle = 'rgba(150,120,235,.38)'; for (let i = 0; i < 4; i++) { c.fillRect(i * 64, 0, 26, 256); c.fillRect(0, i * 64, 256, 26); } c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 4; i++) { c.fillRect(i * 64 + 42, 0, 5, 256); c.fillRect(0, i * 64 + 42, 256, 5); } });
  plaid.wrapS = plaid.wrapT = THREE.RepeatWrapping; plaid.repeat.set(3, 1.5);
  const bag = lump(1, [0.31, 0.27, 0.24], 0xff9fbd, 0.05); bag.position.y = 0.09;
  const pillow = lump(1, [0.27, 0.1, 0.22], 0xfff6e6, 0.03);
  const blanket = lump(1, [0.47, 0.25, 0.27], 0xffffff, 0.035, { map: plaid });
  return { bag, pillow, blanket };
}
function popcorn() {
  const stripes = picture(128, 16, (c) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff' : '#e5304a'; c.fillRect(i * 16, 0, 16, 16); } });
  const g = group(new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.045, 0.13, 20), paint(0xffffff, { map: stripes })));
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.011 * Math.sqrt(i) * 1.15; g.add(mesh(new THREE.IcosahedronGeometry(0.019, 1), i % 3 ? 0xfff4cf : 0xffe08a, Math.cos(a) * r, 0.072 + (i % 4) * 0.005, Math.sin(a) * r)); }
  return g;
}
function board() {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 380;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const front = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.368), new THREE.MeshBasicMaterial({ map }));
  front.position.z = 0.009;
  const g = group(mesh(new THREE.BoxGeometry(0.65, 0.398, 0.014), 0x6a48ad), front);
  // The biggest letters that fit, so the whole reminder can be read.
  g.write = (text) => {
    const ink = c.getContext('2d');
    ink.fillStyle = '#fffdf6'; ink.fillRect(0, 0, 640, 380);
    ink.fillStyle = '#2d2142'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
    for (let size = 84; size >= 18; size -= 6) {
      ink.font = `600 ${size}px "Segoe UI", "Nirmala UI", sans-serif`;
      const lines = [];
      let line = '';
      for (const word of text.split(/\s+/)) {
        const pieces = ink.measureText(word).width > 590 ? word.match(new RegExp(`.{1,${Math.floor(590 / size)}}`, 'gu')) : [word];
        for (const piece of pieces) { const next = line ? `${line} ${piece}` : piece; if (ink.measureText(next).width > 590 && line) { lines.push(line); line = piece; } else line = next; }
      }
      lines.push(line);
      if (lines.length * size * 1.25 > 350 && size > 18) continue;
      lines.forEach((l, i) => ink.fillText(l, 320, 190 + (i - (lines.length - 1) / 2) * size * 1.25));
      break;
    }
    map.needsUpdate = true;
  };
  return g;
}
function hold() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true }));
  s.scale.set(0.2, 0.2, 1);
  const g = group(s);
  g.write = (emoji) => {
    const ink = c.getContext('2d');
    ink.clearRect(0, 0, 128, 128);
    ink.font = '96px "Segoe UI Emoji"'; ink.textAlign = 'center'; ink.textBaseline = 'middle';
    ink.fillText(emoji, 64, 70);
    map.needsUpdate = true;
  };
  return g;
}

// Worn on her head; the middle of her head is at (0, 0, 0).
const HEAD = {
  glasses: () => group(...[1, -1].map((s) => mesh(new THREE.TorusGeometry(0.031, 0.0035, 8, 28), 0xc2405e, 0.036 * s, -0.03, 0.098)), mesh(new THREE.BoxGeometry(0.014, 0.004, 0.004), 0xc2405e, 0, -0.026, 0.1),
    ...[1, -1].map((s) => mesh(new THREE.BoxGeometry(0.003, 0.004, 0.09), 0xc2405e, 0.07 * s, -0.026, 0.055))),
  headphones: () => group(mesh(new THREE.TorusGeometry(0.112, 0.01, 10, 30, Math.PI), 0x3b2355, 0, 0.005, 0), ...[1, -1].map((s) => mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 20).rotateZ(Math.PI / 2), 0xff5f8f, 0.112 * s, -0.015, 0))),
  cat: () => group(...[1, -1].map((s) => {
    const ear = group(mesh(new THREE.ConeGeometry(0.056, 0.09, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4), 0x3a3f66), mesh(new THREE.ConeGeometry(0.036, 0.062, 4).rotateY(Math.PI / 4).scale(1, 1, 0.4), 0xff9fbd, 0, -0.01, 0.009));
    ear.position.set(0.062 * s, 0.128, 0.01); ear.rotation.z = -0.35 * s;
    return ear;
  })),
  boishakh: () => { const g = new THREE.Group(); for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); const f = group(...[0, 1, 2, 3, 4].map((n) => mesh(new THREE.SphereGeometry(0.011, 8, 6), i % 2 ? 0xffffff : 0xe5304a, Math.cos(n * 1.257) * 0.012, Math.sin(n * 1.257) * 0.012, 0)), mesh(new THREE.SphereGeometry(0.009, 8, 6), 0xffd15c, 0, 0, 0.008)); f.position.set(Math.cos(a) * 0.108, Math.sin(a) * 0.112 - 0.002, 0.035); g.add(f); } return g; },
  princess: () => { const g = group(new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.046, 0.026, 28, 1, true), paint(0xffc93c, { side: THREE.DoubleSide }))); for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + Math.PI / 2; g.add(mesh(new THREE.ConeGeometry(0.014, 0.036, 4), 0xffc93c, Math.cos(a) * 0.05, 0.028, Math.sin(a) * 0.05), mesh(new THREE.SphereGeometry(0.007, 8, 6), i % 2 ? 0x8c5bdc : 0xff5f8f, Math.cos(a) * 0.051, 0.048, Math.sin(a) * 0.051)); } g.position.set(0, 0.138, 0.0); return group(g); },
};
const ball = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const m = mesh(new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz), c, x, y, z); return m; };
const dome = (r, c, from, sy = 1) => mesh(new THREE.SphereGeometry(r, 36, 20, 0, Math.PI * 2, 0, from).scale(1, sy, 1), c);
const ring = (r, tube, c, y, sy = 1, sz = 1) => mesh(new THREE.TorusGeometry(r, tube, 14, 44).rotateX(Math.PI / 2).scale(1, sy, sz), c, 0, y, 0);
Object.assign(HEAD, {
  nightcap: () => { const g = group(ring(0.108, 0.016, 0xffffff, 0.062, 1.15)); // a soft cap that falls to one side
    const pts = [[0, 0.055, 0.108], [0.004, 0.095, 0.1], [0.016, 0.128, 0.079], [0.042, 0.15, 0.055], [0.078, 0.148, 0.038], [0.11, 0.122, 0.027], [0.13, 0.088, 0.018], [0.138, 0.058, 0.01]], curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0))), tube = new THREE.TubeGeometry(curve, 48, 1, 28), P = tube.attributes.position, N = tube.attributes.normal;
    for (let i = 0; i <= 48; i++) { const c = curve.getPointAt(i / 48), k = curve.getUtoTmapping(i / 48) * (pts.length - 1), a = Math.min(pts.length - 2, Math.floor(k)), r = pts[a][2] + (pts[a + 1][2] - pts[a][2]) * (k - a); for (let j = 0; j <= 28; j++) { const n = i * 29 + j; P.setXYZ(n, c.x + N.getX(n) * r, c.y + N.getY(n) * r, c.z + N.getZ(n) * r); } }
    tube.computeVertexNormals(); const under = dome(0.108, 0x8fa4ea, Math.PI / 2, 0.85); under.position.y = 0.058; g.add(under, mesh(tube, 0x8fa4ea), ball(0.021, 0xfff0b8, 0.14, 0.045, 0)); g.rotation.x = -0.12; return group(g); },
  beanie: () => { const g = group(dome(0.119, 0xc8324a, Math.PI / 2, 1.0), ring(0.114, 0.017, 0xf7f0e2, 0.012, 1.5), ball(0.032, 0xf7f0e2, 0, 0.138, 0)); g.position.y = 0.045; g.rotation.x = -0.16; return group(g); },
  beret: () => { const g = group(ball(0.112, 0xff8fa8, 0.012, 0.026, 0, 1.12, 0.42, 1.08), ring(0.094, 0.009, 0xe9718d, 0.002), mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.024, 10), 0xe9718d, 0.012, 0.08, 0)); g.position.set(0.018, 0.088, 0); g.rotation.set(-0.12, 0, -0.22); return group(g); },
  eid: () => { const gold = 0xffc93c, g = new THREE.Group(); // a gold moon and star clip, and jhumka earrings
    const moon = new THREE.Shape(); moon.absarc(0, 0, 0.026, 0.6, Math.PI * 2 - 0.6, false); moon.absarc(0.011, 0, 0.01803, Math.PI * 2 - 0.952, 0.952, true); const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.005 : 0.011; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    const o = { depth: 0.005, bevelEnabled: true, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 2 }, clip = group(mesh(new THREE.ExtrudeGeometry(moon, o), gold), mesh(new THREE.ExtrudeGeometry(st, o), gold, 0.017, 0, 0)); clip.position.set(-0.066, 0.06, 0.088); clip.rotation.set(-0.45, -0.55, 0.2); g.add(clip);
    for (const s of [1, -1]) { const e = group(ball(0.006, gold, 0, 0, 0), mesh(new THREE.ConeGeometry(0.0125, 0.016, 18), gold, 0, -0.016, 0), ...[0, 1, 2, 3, 4].map((i) => ball(0.0026, 0x0f8a6d, Math.cos(i * 1.257) * 0.01, -0.027, Math.sin(i * 1.257) * 0.01))); e.position.set(0.092 * s, -0.064, 0.03); g.add(e); } return g; },
});
export function scarfOf([wool, stripe]) { // around her neck, the ends in front
  const g = new THREE.Group(), end = (x, len, turn, z) => { const e = group(mesh(new THREE.CapsuleGeometry(0.026, len, 6, 18).scale(1.05, 1, 0.42), wool), ...[0.3, 0.14].map((k) => mesh(new THREE.CylinderGeometry(0.0268, 0.0268, 0.013, 22).scale(1.05, 1, 0.46), stripe, 0, -len * k - 0.006, 0)), ...[-2, -1, 0, 1, 2].map((i) => mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.022, 6), stripe, i * 0.0085, -len / 2 - 0.028, 0))); e.position.set(x, -0.03 - len / 2, z); e.rotation.set(-0.1, 0, turn); return e; };
  const loop = (r, tube, y, tilt) => { const m = ring(r, tube, wool, y, 0.95, 0.95); m.rotation.x = tilt; return m; };
  g.add(loop(0.08, 0.025, 0.012, 0.2), loop(0.094, 0.024, -0.014, 0.26), ball(0.03, wool, 0.022, -0.032, 0.122, 1, 0.9, 0.9), end(0.036, 0.13, 0.12, 0.158), end(0.004, 0.09, -0.2, 0.15)); return g;
}
export const createProps = () => ({
  hands: { book: book(), pad: pad(), popcorn: popcorn(), phone: phone(), laptop: laptop(), sketch: sketch(), board: board(), hold: hold() },
  head: Object.fromEntries(Object.entries(HEAD).map(([name, make]) => [name, make()])),
});

// New colours for her clothes: [dark cloth, blue trim, ribbon].
const CLOTHES = { pink: ['#f58ab4', '#fff0c2', '#fff0a8'], cat: ['#3a9c88', '#ffd98a', '#ffd15c'], boishakh: ['#cf2a3e', '#ffd15c', '#ffd15c'], princess: ['#8f63d6', '#ffd98a', '#ffd15c'] };
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export function createWardrobe(root) {
  const cloth = [];
  root.traverse((o) => { for (const m of o.isMesh ? [o.material].flat() : []) { const kind = (m.name || '').match(/Tops|Accessory|Bottoms/); if (kind && m.map && !cloth.some((c) => c.m === m)) cloth.push({ m, kind: kind[0], map: m.map, shade: m.shadeMultiplyTexture }); } });
  const made = {};
  function dye(texture, kind, name) {
    const key = `${kind}:${name}`;
    if (made[key]) return made[key];
    const { width, height } = texture.image, size = Math.min(1, 1024 / width);
    const c = document.createElement('canvas');
    c.width = width * size; c.height = height * size;
    const ink = c.getContext('2d', { willReadFrequently: true });
    ink.drawImage(texture.image, 0, 0, c.width, c.height);
    const d = ink.getImageData(0, 0, c.width, c.height), p = d.data;
    const [dark, trim, ribbon] = CLOTHES[name].map(rgb);
    for (let i = 0; i < p.length; i += 4) {
      const [r, g, b] = [p[i], p[i + 1], p[i + 2]], light = (r * 0.3 + g * 0.6 + b * 0.1) / 255, blue = (b - r) / 255;
      const to = kind === 'Accessory' ? ribbon : blue > 0.3 ? trim : light < 0.45 ? dark : null;
      if (!to) continue;
      const k = Math.min(1.12, kind === 'Accessory' || to === trim ? 0.55 + light * 0.9 : Math.pow(light / 0.21, 0.55));
      for (let n = 0; n < 3; n++) p[i + n] = Math.min(255, to[n] * k);
    }
    ink.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c);
    Object.assign(t, { flipY: texture.flipY, colorSpace: texture.colorSpace, wrapS: texture.wrapS, wrapT: texture.wrapT });
    return made[key] = t;
  }
  return (name) => cloth.forEach(({ m, kind, map, shade }) => {
    const t = CLOTHES[name] ? dye(map, kind, name) : null;
    m.map = t || map;
    if (shade) m.shadeMultiplyTexture = t || shade;
    m.needsUpdate = true;
  });
}
