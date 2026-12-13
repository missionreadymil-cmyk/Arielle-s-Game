/* Makes models/test-head.glb: a simple textured stand-in head with alpha-cut hair cards, used to prove the
   model pipeline (loading, scale, facing, textures, cut-out hair). Not meant to look good: real heads come from an artist or generator.
   Run: node tools/make-test-head.mjs  */
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
const crcT = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return ~c >>> 0; };
function png(w, h, px) { /* px(x,y) -> [r,g,b,a] */
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; for (let x = 0; x < w; x++) { const c = px(x, y); raw.set(c, y * (w * 4 + 1) + 1 + x * 4); } }
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/* skin texture on an equirectangular sphere map: u = angle around (0.5 = front, +Z), v = top to bottom */
const skin = png(256, 128, (x, y) => {
  const u = x / 256, v = y / 128, a = (u - .5) * 2 * Math.PI, d = (dx, dy, r) => Math.hypot((a - dx) / r, (v - dy) / (r * .5));
  let c = [222, 176, 150, 255];
  for (const s of [-1, 1]) { if (d(s * .38, .47, .12) < 1) c = [245, 245, 240, 255]; if (d(s * .38, .47, .05) < 1) c = [90, 56, 32, 255]; if (d(s * .38, .47, .02) < 1) c = [10, 8, 6, 255]; }
  if (Math.abs(a) < .32 && Math.abs(v - .7) < .018) c = [170, 80, 72, 255];
  if (v < .3) c = [74, 45, 28, 255];
  return c;
});
const hairT = png(64, 64, (x, y) => { const strand = (Math.sin(x * 1.7) * .5 + .5) * (Math.sin(x * .37 + 1) * .5 + .5), tip = y / 64; const on = strand > .25 && tip < .9 - (x % 7) * .03; return [74 + strand * 40, 45 + strand * 25, 28 + strand * 14, on ? 255 : 0]; });
/* head sphere, radius 0.095 m, slightly taller than wide */
const P = [], N = [], UV = [], I = [], RU = 32, RV = 20;
for (let j = 0; j <= RV; j++) for (let i = 0; i <= RU; i++) {
  const v = j / RV, u = i / RU, th = v * Math.PI, ph = (u - .5) * 2 * Math.PI, x = Math.sin(th) * Math.sin(ph), y = Math.cos(th), z = Math.sin(th) * Math.cos(ph);
  P.push(x * .078, y * .1, z * .09); N.push(x, y, z); UV.push(u, v);
}
for (let j = 0; j < RV; j++) for (let i = 0; i < RU; i++) { const a = j * (RU + 1) + i, b = a + RU + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
/* hair cards hanging down the back */
const HP = [], HN = [], HUV = [], HI = [];
for (let k = 0; k < 7; k++) { const s = (k - 3) * .022, base = HP.length / 3;
  HP.push(s - .012, .06, -.085, s + .012, .06, -.085, s - .016, -.14, -.1, s + .016, -.14, -.1); for (let q = 0; q < 4; q++) HN.push(0, 0, -1); HUV.push(0, 0, 1, 0, 0, 1, 1, 1); HI.push(base, base + 2, base + 1, base + 1, base + 2, base + 3); }
const parts = []; let bin = [];
const add = (arr, T) => { const b = Buffer.from(new T(arr).buffer); const off = bin.reduce((s, x) => s + x.length, 0); bin.push(b); while (bin.reduce((s, x) => s + x.length, 0) % 4) bin.push(Buffer.alloc(1)); return { byteOffset: off, byteLength: b.length }; };
const views = [], accs = [];
const acc = (arr, T, type, ct, minmax) => { views.push(Object.assign({ buffer: 0 }, add(arr, T))); const n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[type]; const a = { bufferView: views.length - 1, componentType: ct, count: arr.length / n, type }; if (minmax) { a.min = [0, 1, 2].map(c => Math.min(...arr.filter((_, i) => i % 3 === c))); a.max = [0, 1, 2].map(c => Math.max(...arr.filter((_, i) => i % 3 === c))); } accs.push(a); return accs.length - 1; };
const img = b => { views.push(Object.assign({ buffer: 0 }, add(b, Uint8Array))); return { bufferView: views.length - 1, mimeType: 'image/png' }; };
const head = { attributes: { POSITION: acc(P, Float32Array, 'VEC3', 5126, 1), NORMAL: acc(N, Float32Array, 'VEC3', 5126), TEXCOORD_0: acc(UV, Float32Array, 'VEC2', 5126) }, indices: acc(I, Uint16Array, 'SCALAR', 5123), material: 0 };
const hair = { attributes: { POSITION: acc(HP, Float32Array, 'VEC3', 5126, 1), NORMAL: acc(HN, Float32Array, 'VEC3', 5126), TEXCOORD_0: acc(HUV, Float32Array, 'VEC2', 5126) }, indices: acc(HI, Uint16Array, 'SCALAR', 5123), material: 1 };
const images = [img(skin), img(hairT)];
const B = Buffer.concat(bin);
const J = { asset: { version: '2.0', generator: 'first-tide make-test-head' }, scene: 0, scenes: [{ nodes: [0] }],
  nodes: [{ name: 'Head', mesh: 0, children: [1] }, { name: 'Hair', mesh: 1 }],
  meshes: [{ name: 'head_skin', primitives: [head] }, { name: 'hair_cards', primitives: [hair] }],
  materials: [{ name: 'Skin', pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0, roughnessFactor: .6 } },
    { name: 'Hair', alphaMode: 'MASK', alphaCutoff: .5, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 1 }, metallicFactor: 0 } }],
  textures: [{ source: 0, sampler: 0 }, { source: 1, sampler: 0 }], samplers: [{}], images, accessors: accs, bufferViews: views, buffers: [{ byteLength: B.length }] };
let js = Buffer.from(JSON.stringify(J)); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
const hdr = Buffer.alloc(12); hdr.writeUInt32LE(0x46546C67, 0); hdr.writeUInt32LE(2, 4); hdr.writeUInt32LE(12 + 8 + js.length + 8 + B.length, 8);
const ch = (t, d) => { const h = Buffer.alloc(8); h.writeUInt32LE(d.length, 0); h.writeUInt32LE(t, 4); return Buffer.concat([h, d]); };
mkdirSync('models', { recursive: true });
writeFileSync('models/test-head.glb', Buffer.concat([hdr, ch(0x4E4F534A, js), ch(0x004E4942, B)]));
console.log('models/test-head.glb', 12 + 16 + js.length + B.length, 'bytes');
