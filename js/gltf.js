/* ---------- character models: loads standard glTF binary (.glb) models with their textures ----------
   Lets a sculpted head (from a 3D artist or a character generator) replace a character's built-in head.
   models/manifest.json, for example:
     { "arielle": { "head": "dr-arielle-head.glb", "scale": 1, "offset": [0, 0, 0], "turn": 0, "ponytail": "simulate" } }
   - file units are metres, facing +Z, origin at the centre of the head between the ears (glTF defaults)
   - "scale" multiplies the model's own size; "offset" nudges it in cm (forward, up, right); "turn" rotates it (radians)
   - "ponytail": "simulate" keeps the game's swinging ponytail; "model" uses only what is in the file
   Missing folder or file = the built-in head, as before. See docs/character-models.md. */
import { G3, gl, normals } from './engine-webgl.js';

export const MODELS = {};
let modelsTried = false;
const SKIN_RX = /skin|face|head|body/i, HAIR_RX = /hair|brow|lash|scalp/i, EYE_RX = /eye|cornea|iris/i;

/* reads models/manifest.json and every file it names (skipped when the game runs from a single file or file://) */
export function loadModels(base = 'models/') {
  if (modelsTried) return; modelsTried = true;
  if (location.protocol === 'file:' || !document.querySelector('script[type=module][src]')) return;
  fetch(base + 'manifest.json').then(r => r.ok ? r.json() : null).then(m => {
    if (!m) return;
    for (const [id, slots] of Object.entries(m)) for (const [slot, opt] of Object.entries(slots)) {
      if (slot !== 'head' && slot !== 'body') continue;
      const o = Object.assign({}, slots, typeof opt === 'string' ? { file: opt } : opt); delete o.head; delete o.body; if (!o.file) continue;
      fetch(base + o.file).then(r => r.ok ? r.arrayBuffer() : null).then(ab => ab && registerModel(id, slot, ab, o)).catch(e => console.warn('model', o.file, e));
    }
  }).catch(() => {});
}

/* also callable by a host page (e.g. Base44 storage) with a .glb already downloaded */
export async function registerModel(id, slot, ab, opt = {}) {
  const meshes = await parseGLB(ab, opt);
  (MODELS[id] = MODELS[id] || {})[slot] = { meshes, opt };
  return meshes.length;
}
if (typeof window !== 'undefined') window.firstTideModel = registerModel;

export function modelFor(id, slot) { const m = MODELS[id]; return m && m[slot] || null; }

/* ---------- GLB parsing ---------- */
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const NORM = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };

export async function parseGLB(ab, opt = {}) {
  const dv = new DataView(ab);
  if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a .glb file');
  let off = 12, J = null, BIN = null;
  while (off < ab.byteLength) {
    const len = dv.getUint32(off, true), type = dv.getUint32(off + 4, true);
    if (type === 0x4E4F534A) J = JSON.parse(new TextDecoder().decode(new Uint8Array(ab, off + 8, len)));
    else if (type === 0x004E4942) BIN = new Uint8Array(ab, off + 8, len);
    off += 8 + len;
  }
  if (!J) throw new Error('glb has no JSON');
  const view = i => { const v = J.bufferViews[i]; return { bytes: BIN.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), stride: v.byteStride || 0 }; };
  const acc = i => {
    const a = J.accessors[i], n = NCOMP[a.type], T = COMP[a.componentType], out = new Float32Array(a.count * n);
    if (a.bufferView === undefined) return { d: out, n };
    const { bytes, stride } = view(a.bufferView), es = T.BYTES_PER_ELEMENT, st = stride || es * n, base = a.byteOffset || 0;
    const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), get = {
      5120: o => d.getInt8(o), 5121: o => d.getUint8(o), 5122: o => d.getInt16(o, true), 5123: o => d.getUint16(o, true),
      5125: o => d.getUint32(o, true), 5126: o => d.getFloat32(o, true) }[a.componentType];
    const nm = a.normalized && NORM[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const v = get(base + k * st + c * es); out[k * n + c] = nm ? Math.max(-1, v / nm) : v; }
    return { d: out, n };
  };
  /* textures: each image becomes a power-of-two WebGL texture with mipmaps (opaque materials get their alpha filled) */
  const texCache = {};
  const texture = async (ti, opaque) => {
    const key = ti + (opaque ? 'o' : 'a'); if (texCache[key]) return texCache[key];
    const t = J.textures[ti], img = J.images[t.source];
    let blob;
    if (img.bufferView !== undefined) blob = new Blob([view(img.bufferView).bytes], { type: img.mimeType || 'image/png' });
    else blob = await (await fetch(img.uri)).blob();
    const bmp = await createImageBitmap(blob);
    const p2 = v => Math.min(2048, 1 << Math.round(Math.log2(Math.max(1, v))));
    const cvs = document.createElement('canvas'); cvs.width = p2(bmp.width); cvs.height = p2(bmp.height);
    const x = cvs.getContext('2d'); if (opaque) { x.fillStyle = '#000'; x.fillRect(0, 0, cvs.width, cvs.height); }
    x.drawImage(bmp, 0, 0, cvs.width, cvs.height);
    const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cvs);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const af = gl.getExtension('EXT_texture_filter_anisotropic'); if (af) gl.texParameterf(gl.TEXTURE_2D, af.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(af.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    G3.owned && G3.owned.push(tx);
    return texCache[key] = tx;
  };
  /* node transforms (matrix or translation/rotation/scale), column-major like glTF */
  const mmul = (a, b) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; };
  const local = nd => {
    if (nd.matrix) return nd.matrix.slice();
    const [x, y, z, w] = nd.rotation || [0, 0, 0, 1], [sx, sy, sz] = nd.scale || [1, 1, 1], t = nd.translation || [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
      2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
      2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, t[0], t[1], t[2], 1];
  };
  /* glTF metres facing +Z -> game cm facing +x (right = +z); then the manifest's scale, turn and offset */
  const S = 100 * (opt.scale || 1), tr = opt.turn || 0, ct = Math.cos(tr), sn = Math.sin(tr), O = opt.offset || [0, 0, 0];
  const toGame = (x, y, z) => { const gx = z * S, gy = y * S, gz = -x * S; return [gx * ct - gz * sn + O[0], gy + O[1], gx * sn + gz * ct + O[2]]; };
  const toGameN = (x, y, z) => { const gx = z, gz = -x; return [gx * ct - gz * sn, y, gx * sn + gz * ct]; };
  const out = [];
  const visit = async (ni, parent) => {
    const nd = J.nodes[ni], W = mmul(parent, local(nd));
    if (nd.mesh !== undefined) for (const pr of J.meshes[nd.mesh].primitives) {
      if (pr.mode !== undefined && pr.mode !== 4) continue;
      const at = pr.attributes, pos = acc(at.POSITION).d, nv = pos.length / 3;
      const nrm = at.NORMAL !== undefined ? acc(at.NORMAL).d : null, uv = at.TEXCOORD_0 !== undefined ? acc(at.TEXCOORD_0).d : null;
      const vc = at.COLOR_0 !== undefined ? acc(at.COLOR_0) : null;
      const idx = pr.indices !== undefined ? acc(pr.indices).d : Float32Array.from({ length: nv }, (_, k) => k);
      const ma = pr.material !== undefined ? J.materials[pr.material] : {}, pbr = ma.pbrMetallicRoughness || {}, f = pbr.baseColorFactor || [1, 1, 1, 1];
      const nm = (ma.name || '') + ' ' + (J.meshes[nd.mesh].name || '') + ' ' + (nd.name || '');
      const opaque = (ma.alphaMode || 'OPAQUE') === 'OPAQUE';
      const tex = pbr.baseColorTexture && uv ? await texture(pbr.baseColorTexture.index, opaque) : null;
      const mat = HAIR_RX.test(nm) ? 42 : SKIN_RX.test(nm) ? 41 : EYE_RX.test(nm) ? 38 : 43;
      /* bake the node transform: positions by W, normals by W's upper 3x3 (fine for the uniform scales models use) */
      const P = new Array(nv * 3), N = new Array(nv * 3), Cc = new Array(nv * 3), Mm = new Array(nv), U = uv ? new Array(nv * 2) : null;
      for (let k = 0; k < nv; k++) {
        const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
        const wx = W[0] * x + W[4] * y + W[8] * z + W[12], wy = W[1] * x + W[5] * y + W[9] * z + W[13], wz = W[2] * x + W[6] * y + W[10] * z + W[14];
        const g = toGame(wx, wy, wz); P[k * 3] = g[0]; P[k * 3 + 1] = g[1]; P[k * 3 + 2] = g[2];
        if (nrm) { const a = nrm[k * 3], b = nrm[k * 3 + 1], c = nrm[k * 3 + 2], nx = W[0] * a + W[4] * b + W[8] * c, ny = W[1] * a + W[5] * b + W[9] * c, nz = W[2] * a + W[6] * b + W[10] * c, l = Math.hypot(nx, ny, nz) || 1, q = toGameN(nx / l, ny / l, nz / l); N[k * 3] = q[0]; N[k * 3 + 1] = q[1]; N[k * 3 + 2] = q[2]; }
        const cr = vc ? vc.d[k * vc.n] : 1, cg = vc ? vc.d[k * vc.n + 1] : 1, cb = vc ? vc.d[k * vc.n + 2] : 1;
        Cc[k * 3] = f[0] * cr; Cc[k * 3 + 1] = f[1] * cg; Cc[k * 3 + 2] = f[2] * cb; Mm[k] = mat;
        if (U) { U[k * 2] = uv[k * 2]; U[k * 2 + 1] = uv[k * 2 + 1]; }
      }
      const NN = nrm ? N : normals(P, Array.from(idx));
      /* WebGL1 draws with 16-bit indices: split big primitives into pieces of at most 65535 vertices */
      let map = new Map(), p = [], n = [], c = [], m = [], u = [], I = [];
      const flush = () => { if (!I.length) return; const mesh = G3.mk(p, n, I, c, m, U ? u : null); mesh.tex = tex; mesh.mat = mat; out.push(mesh); map = new Map(); p = []; n = []; c = []; m = []; u = []; I = []; };
      for (let t = 0; t + 2 < idx.length; t += 3) {
        if (map.size > 65532) flush();
        for (let e = 0; e < 3; e++) {
          const v = idx[t + e]; let j = map.get(v);
          if (j === undefined) { j = map.size; map.set(v, j); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); n.push(NN[v * 3], NN[v * 3 + 1], NN[v * 3 + 2]); c.push(Cc[v * 3], Cc[v * 3 + 1], Cc[v * 3 + 2]); m.push(Mm[v]); if (U) u.push(U[v * 2], U[v * 2 + 1]); }
          I.push(j);
        }
      }
      flush();
    }
    for (const ch of nd.children || []) await visit(ch, W);
  };
  const scene = J.scenes ? J.scenes[J.scene || 0] : { nodes: J.nodes.map((_, i) => i) };
  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const ni of scene.nodes) await visit(ni, I4);
  /* opaque pieces first, then alpha-cut hair cards */
  out.sort((a, b) => (a.mat === 42) - (b.mat === 42));
  return out;
}
