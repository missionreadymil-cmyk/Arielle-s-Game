/* First Tide - xr.js
   VR through WebXR (Meta Quest Browser, Apple Vision Pro Safari, PC VR in Chrome/Edge). No downloads, no libraries.
   You are turtle-sized: head movement and eye spacing are scaled to the turtle's own head, so as a hatchling the world
   looms several times larger than it does to you. Comfort first: the view only ever turns when YOU turn your head;
   the turtle swims toward wherever you look, and the thumbsticks snap-turn in 30 degree steps. */
import { $s } from './state.js';
import { $, angDiff, clamp } from './config.js';
import { G3, child, gl, glc, node } from './engine-webgl.js';
import { frameHud, frameRender, frameUpdate, keys, setView, view } from './main.js';
import { OCN } from './world-ocean.js';
import { audioInit } from './audio-vox.js';

let supported = false;
export async function xrInit() {
  try { supported = !!(navigator.xr && await navigator.xr.isSessionSupported('immersive-vr')); } catch (e) { supported = false; }
  for (const id of ['vrB', 'oVrB']) { const b = $(id); if (b) b.classList.toggle('hidden', !supported); }
  return supported;
}

/* ---------- projection and view helpers ---------- */
/* rebuild the headset's (possibly off-centre) projection with our own near/far planes */
export function xrProj(P, n, f) { const m = new Float32Array(16); m[0] = P[0]; m[5] = P[5]; m[8] = P[8]; m[9] = P[9]; m[10] = (f + n) / (n - f); m[11] = -1; m[14] = 2 * f * n / (n - f); return m; }
/* view matrix from camera axes (x right, y up, z backward) and eye position, same layout as lookAt */
export function axesView(x, y, z, E) {
  return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * E[0] + x[1] * E[1] + x[2] * E[2]), -(y[0] * E[0] + y[1] * E[1] + y[2] * E[2]), -(z[0] * E[0] + z[1] * E[1] + z[2] * E[2]), 1]), x, y, z };
}
/* sky/ray passes cast a ray per pixel; an off-centre frustum shifts the centre ray */
export function skyFrame(V, P) { const F = V.z.map(v => -v), ox = P[8] / P[0], oy = P[9] / P[5]; return { F: F.map((v, i) => v + ox * V.x[i] + oy * V.y[i]), tx: 1 / P[0], ty: 1 / P[5] }; }

/* the rig: where the headset's origin sits in the world (turtle's eye), which way it faces, and the scale (world units per real metre) */
const rotY = (th, v) => { const c = Math.cos(th), s = Math.sin(th); return [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]]; };
export function xrEye(origin, S) {
  const T = $s.XRT, M = T.T, th = -$s.XR.rigYaw - Math.PI / 2;
  const ax = [rotY(th, [M[0], M[1], M[2]]), rotY(th, [M[4], M[5], M[6]]), rotY(th, [M[8], M[9], M[10]])];
  const off = rotY(th, [M[12] * S, M[13] * S, M[14] * S]);
  return { E: [origin[0] + off[0], origin[1] + off[1], origin[2] + off[2]], x: ax[0], y: ax[1], z: ax[2] };
}
/* where the turtle's eyes are, and how big a real metre is for this turtle */
export function oceanRig() { const p = $s.OP, k = p.size / 18, C = child(node(p.x, p.y, p.z, -p.yaw, 0, p.pitch), 9.4 * k, 4.4 * k, 0); const o = C.t.slice(); if (p.y > -6) o[1] = Math.max(o[1], p.y + 3); return { o, S: 100 * (.6 + p.size * .12) / 6.3 }; }

/* ---------- session ---------- */
export async function xrStart() {
  if (!supported || $s.XR) return;
  try {
    audioInit();
    const session = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor'] });
    await gl.makeXRCompatible();
    const layer = new XRWebGLLayer(session, gl, { antialias: true, alpha: false });
    session.updateRenderState({ baseLayer: layer, depthNear: .1, depthFar: 1000 });
    const ref = await session.requestReferenceSpace('local');
    if ($s.S && $s.phase !== 'menu' && !/^o/.test($s.phase) && view !== 'eye') setView('eye');
    const yaw0 = /^o/.test($s.phase) ? $s.OP.yaw : ($s.S ? $s.S.p.a : 0);
    $s.XR = { session, layer, ref, rigYaw: yaw0, last: 0, prev: {}, snapArm: true };
    session.addEventListener('end', xrEnded);
    session.requestAnimationFrame(xrFrame);
  } catch (e) { console.warn('VR could not start', e); xrEnded(); }
}
export function xrStop() { if ($s.XR && $s.XR.session) $s.XR.session.end().catch(() => {}); }
function xrEnded() { $s.XR = null; $s.XRT = null; $s.XRIN = null; keys.Space = false; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.SCISSOR_TEST); gl.viewport(0, 0, glc.width, glc.height); $s.last = performance.now(); }

/* ---------- controllers (xr-standard gamepad: 0 trigger, 1 grip, 2 touchpad, 3 stick press, 4 A/X, 5 B/Y; axes 2,3 stick) ---------- */
const press = code => { window.dispatchEvent(new KeyboardEvent('keydown', { code })); window.dispatchEvent(new KeyboardEvent('keyup', { code })); };
function readInput(frame, pose) {
  const X = $s.XR, s = X.session; let trig = false, sx = 0, sy = 0;
  for (const src of s.inputSources) {
    const g = src.gamepad; if (!g) continue; const h = src.handedness, b = i => !!(g.buttons[i] && g.buttons[i].pressed), was = X.prev[h] || {};
    const ax = g.axes.length >= 4 ? [g.axes[2], g.axes[3]] : [g.axes[0] || 0, g.axes[1] || 0];
    if (h === 'right') { trig = trig || b(0); if (b(4) && !was[4]) press('KeyE'); if (b(5) && !was[5]) press('KeyF'); if (b(1) && !was[1]) press('KeyR'); }
    else { if (b(4) && !was[4]) press('KeyL'); if (b(5) && !was[5]) press('KeyT'); if (b(0) && !was[0]) press('KeyV'); }
    if (Math.abs(ax[0]) > Math.abs(sx)) sx = ax[0]; if (Math.abs(ax[1]) > Math.abs(sy)) sy = ax[1];
    X.prev[h] = { 0: b(0), 1: b(1), 4: b(4), 5: b(5) };
  }
  /* snap turn: the only way the view turns without your head moving */
  if (Math.abs(sx) > .7 && X.snapArm) { X.rigYaw += Math.sign(sx) * Math.PI / 6; X.snapArm = false; } else if (Math.abs(sx) < .3) X.snapArm = true;
  keys.Space = trig;
  /* head direction in the world */
  const M = pose.transform.matrix, th = -X.rigYaw - Math.PI / 2, f = rotY(th, [-M[8], -M[9], -M[10]]);
  const hy = Math.atan2(f[2], f[0]), hp = Math.asin(clamp(f[1], -1, 1));
  if (/^o/.test($s.phase)) { const p = $s.OP; $s.XRIN = { ix: clamp(angDiff(hy, p.yaw) * 1.6, -1, 1), iy: clamp(-(hp - p.pitch) * 2.2, -1, 1) }; }
  else if ($s.S) { const p = $s.S.p, go = Math.max(-sy, trig ? 1 : 0); $s.XRIN = go > .2 ? { ix: clamp(angDiff(hy, p.a) * 1.6, -1, 1), iy: -go } : { ix: 0, iy: 0 }; }
}

/* ---------- a floating status panel (the page HUD isn't visible in the headset) ---------- */
let pc = null, pctx = null, ptex = null, pbuf = null, pprog = null, pT = 0;
function panelInit() {
  pc = document.createElement('canvas'); pc.width = 768; pc.height = 300; pctx = pc.getContext('2d');
  ptex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, ptex);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  pbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0]), gl.STATIC_DRAW);
  pprog = G3.prog('attribute vec3 aP;uniform mat4 uVP;uniform vec3 uO,uX,uY;varying vec2 vU;void main(){vU=vec2(aP.x*.5+.5,.5-aP.y*.5);gl_Position=uVP*vec4(uO+uX*aP.x+uY*aP.y,1.);}',
    'precision mediump float;varying vec2 vU;uniform sampler2D uT;void main(){vec4 c=texture2D(uT,vU);if(c.a<.02)discard;gl_FragColor=c;}');
}
function panelDraw() {
  const g = pctx, W = pc.width, H = pc.height; g.clearRect(0, 0, W, H);
  g.fillStyle = 'rgba(6,21,43,.72)'; g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 26); g.fill();
  const ocean = /^o/.test($s.phase), bars = ocean ? [['Food', $s.OP.food, '#ffd27a'], ['Air', $s.OP.air, '#7fd8ff'], ['Health', $s.OP.hp, '#8fe0a6'], ['Energy', $s.OP.en, '#ffe08a']] : [['Energy', $s.S ? $s.S.p.en : 0, '#ffe08a'], ['Health', $s.S ? $s.S.p.hp / ($s.S.p.maxHp || 3) * 100 : 0, '#8fe0a6']];
  g.font = '600 26px Fredoka,sans-serif'; g.textBaseline = 'middle';
  bars.forEach(([n, v, c], i) => { const x = 28 + i * 182; g.fillStyle = '#fff'; g.fillText(n, x, 40); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, 60, 160, 14); g.fillStyle = v < 25 ? '#ff7a6a' : c; g.fillRect(x, 60, 160 * clamp(v, 0, 100) / 100, 14); });
  const info = ocean ? ($('oInfo').textContent || '').split(' · ').slice(2, 6).join(' · ') : ($('sibs') ? $('sibs').textContent : '');
  g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '500 24px Fredoka,sans-serif'; g.fillText(info, 28, 108);
  const tp = $('tip'), tip = tp && !tp.classList.contains('hidden') ? tp.textContent : '';
  g.fillStyle = '#fff'; g.font = '500 27px Fredoka,sans-serif'; let line = '', y = 152;
  for (const w of tip.split(' ')) { if (g.measureText(line + w).width > W - 60) { g.fillText(line, 28, y); line = ''; y += 34; if (y > H - 20) break; } line += w + ' '; }
  if (y <= H - 20) g.fillText(line, 28, y);
  gl.bindTexture(gl.TEXTURE_2D, ptex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, pc);
}
/* body-locked, low and ahead, like a dive computer on your wrist; drawn with the frame's own camera */
function panelRender(cam) {
  if (!pc) panelInit();
  /* follows the turtle's body heading (which follows your gaze), so it stays just below where you swim */
  const hd = /^o/.test($s.phase) ? $s.OP.yaw : $s.S.p.a, S = cam.S, fwd = [Math.cos(hd), 0, Math.sin(hd)], right = [-Math.sin(hd), 0, Math.cos(hd)];
  const base = cam.origin, c = [base[0] + fwd[0] * .85 * S, base[1] - .42 * S, base[2] + fwd[2] * .85 * S], tilt = .55;
  const O = cam.rel ? c.map((v, i) => v - cam.E[i]) : c, hw = .42 * S, hh = hw * pc.height / pc.width;
  const X = right.map(v => v * hw), Y = [-fwd[0] * Math.sin(tilt) * hh, Math.cos(tilt) * hh, -fwd[2] * Math.sin(tilt) * hh];
  gl.useProgram(pprog.p); $s.curProg = null; $s.curMesh = null; gl.uniformMatrix4fv(pprog.u.uVP, false, cam.VP); gl.uniform3fv(pprog.u.uO, O); gl.uniform3fv(pprog.u.uX, X); gl.uniform3fv(pprog.u.uY, Y);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ptex); gl.uniform1i(pprog.u.uT, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
}

/* ---------- each headset frame: update once, draw once per eye ---------- */
function xrFrame(t, frame) {
  const X = $s.XR; if (!X) return; X.session.requestAnimationFrame(xrFrame);
  const dt = X.last ? clamp((t - X.last) / 1000, 0, .033) : .016; X.last = t;
  const pose = frame.getViewerPose(X.ref); if (!pose) return;
  readInput(frame, pose); frameUpdate(dt); frameHud();
  if ((pT -= dt) <= 0 && pc) { pT = .2; panelDraw(); } else if (!pc) { panelInit(); panelDraw(); }
  const L = X.layer; gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.enable(gl.SCISSOR_TEST);
  pose.views.forEach((v, i) => {
    const vp = L.getViewport(v);
    $s.XRT = { fb: L.framebuffer, vp: [vp.x, vp.y, vp.width, vp.height], P: v.projectionMatrix, T: v.transform.matrix, first: i === 0 };
    gl.viewport(vp.x, vp.y, vp.width, vp.height); gl.scissor(vp.x, vp.y, vp.width, vp.height);
    frameRender();
    if (G3.cam) { gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.viewport(vp.x, vp.y, vp.width, vp.height); panelRender(G3.cam); }
  });
  $s.XRT = null; gl.disable(gl.SCISSOR_TEST);
}
