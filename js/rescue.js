/* First Tide - rescue.js
   The rescue cut scene, shown when the turtle runs out of health and still has rescues left:
     1. at sea: a rescue boat finds the weak turtle floating at the surface and two volunteers lift it aboard
     2. the sea turtle hospital: vets examine and clean it on the treatment table, then it recovers in a rehab tank
     3. back where it was found: a volunteer lowers it over the side and it swims away
   Real stranding networks work this way: injured, sick or cold-stunned turtles are collected, treated and released. */
import { $s } from './state.js';
import { TAU, UPD, clamp, esc, rnd, wrapLon } from './config.js';
import { BOXR, G3, SPHL, addTo, bake, batch, child, deform, gl, lin, loft, node, part, prims, ring, rot3, SPHQ, useProg } from './engine-webgl.js';
import { OCN, floorY, fxSplash, ppEmit } from './world-ocean.js';
import { snd } from './audio-vox.js';
import { shipMesh } from './human.js';

const RC = h => lin(h);
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const T1 = 7.6, T2 = 16.2, TEND = 25.2; /* shot boundaries in seconds */
const HOSP_Y = 4200; /* the hospital set is built high above the sea, so its closed room hides the ocean */
let CUT = null;

/* ---------- people: simple, posable figures (forward is +x, up is +y, 1 unit = 1 cm) ---------- */
const PEOPLE = {};
const bp = (m, n, lx, ly, lz, ry, rx, rz) => part(m, n, lx || 0, ly || 0, lz || 0, ry || 0, rx || 0, rz || 0, 1, 1, 1);
function personMeshes(look) {
  const key = look.join('|'); if (PEOPLE[key]) return PEOPLE[key];
  if (!BOXR) prims();
  const [shirt, pants, skin, hair, hat] = look.map(c => c && RC(c)), mk = f => { const b = batch(); f(b); const m = bake(b); G3.perm.push(...m); return m; };
  const M = {
    torso: mk(b => addTo(b, loft([ring(0, 0, 0, 17, 11), ring(0, 22, 0, 16, 10), ring(0, 46, 0, 20, 11), ring(0, 58, 0, 18, 10), ring(0, 62, 0, 8, 7)], 10, true), { col: shirt, mat: 0 })),
    head: mk(b => { addTo(b, SPHL, { t: [0, 0, 0], s: [10, 12, 9.5], col: skin, mat: 0 }); addTo(b, SPHL, { t: [-1.5, 3.5, 0], s: [10.5, 9.5, 10], col: hair, mat: 0 });
      if (hat) { addTo(b, loft([ring(-1, 6, 0, 11), ring(-1, 14, 0, 9.5)], 10, true), { col: hat, mat: 0 }); addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .08, z]), { t: [5, 6, 0], s: [12, 12, 10], col: hat, mat: 0 }); }
      addTo(b, SPHL, { t: [9, 1, 0], s: [2.2, 2.6, 2.2], col: skin, mat: 0 }); }),
    neck: mk(b => addTo(b, loft([ring(0, 0, 0, 5), ring(0, 9, 0, 4.6)], 8, false), { col: skin, mat: 0 })),
    upper: mk(b => addTo(b, loft([ring(0, 0, 0, 5.5), ring(0, -14, 0, 5.2), ring(0, -29, 0, 4.4)], 8, true), { col: shirt, mat: 0 })),
    fore: mk(b => { addTo(b, loft([ring(0, 0, 0, 4.2), ring(0, -26, 0, 3.4)], 8, true), { col: skin, mat: 0 }); addTo(b, SPHL, { t: [0, -30, 0], s: [4, 5.5, 2.6], col: skin, mat: 0 }); }),
    thigh: mk(b => addTo(b, loft([ring(0, 0, 0, 8.5, 8), ring(0, -44, 0, 6, 6)], 8, true), { col: pants, mat: 0 })),
    shin: mk(b => { addTo(b, loft([ring(0, 0, 0, 6), ring(0, -42, 0, 4.8)], 8, true), { col: pants, mat: 0 }); addTo(b, BOXR, { t: [5, -46, 0], s: [24, 7, 9], col: RC('#2a2a2c'), mat: 0 }); }),
  };
  return PEOPLE[key] = M;
}
/* pose: bend (forward lean), arms [shoulder swing, elbow bend, spread], legs 'stand' | 'kneel' | 'sit' */
function drawPerson(R, base, look, pose) {
  const M = personMeshes(look), P = pose || {}, legs = P.legs || 'stand';
  const hipY = legs === 'stand' ? 92 : legs === 'kneel' ? 52 : 46;
  const hip = child(base, 0, hipY, 0);
  for (const sd of [-1, 1]) {
    const z = sd * 9;
    if (legs === 'stand') { const sw = (P.step || 0) * sd; bp(M.thigh, hip, 0, 0, z, 0, 0, sw); const k = child(hip, 0, 0, z, 0, 0, sw); bp(M.shin, k, Math.sin(sw) * 44, -Math.cos(sw) * 44, 0, 0, 0, 0); }
    else if (legs === 'kneel') { const fw = sd > 0; bp(M.thigh, hip, 0, 0, z, 0, 0, fw ? 1.45 : 0); if (fw) bp(M.shin, hip, 44, 0, z, 0, 0, 0); else bp(M.shin, hip, 0, -44, z, 0, 0, -1.5); }
    else { bp(M.thigh, hip, 0, 0, z, 0, 0, 1.55); bp(M.shin, hip, 44, 0, z, 0, 0, 0); }
  }
  const tor = child(hip, 0, 0, 0, P.turn || 0, 0, -(P.bend || 0));
  bp(M.torso, tor, 0, 0, 0);
  const nk = child(tor, 0, 60, 0, P.look || 0, 0, (P.bend || 0) * .45 + (P.nod || 0));
  bp(M.neck, nk, 0, 0, 0); bp(M.head, nk, 1, 18, 0);
  for (const sd of [-1, 1]) {
    const A = (sd < 0 ? P.armL : P.armR) || [0, .15, 0], sh = child(tor, 0, 55, sd * 21, 0, sd * (A[2] || 0) * -1, A[0]);
    bp(M.upper, sh, 0, 0, 0);
    const el = child(sh, 0, -29, 0, 0, 0, A[1]); bp(M.fore, el, 0, 0, 0);
  }
}
const CREW = { /* hi-vis rescue volunteers and hospital vets */
  driver: ['#e8762a', '#2e3a4a', '#c8946a', '#3a2a1e', '#2e5a7a'],
  rescuer: ['#2f8f9a', '#3a3e46', '#8a5a3c', '#1e1a18', '#e8d8a8'],
  vetA: ['#2a8a8a', '#2a8a8a', '#e0b090', '#6a3a1e', null],
  vetB: ['#3a5aa8', '#3a5aa8', '#6a4430', '#151210', null],
};

/* ---------- the hospital: a treatment room with an exam table and a round rehab tank ---------- */
let BOATX = null;
function boatExtras() {
  if (BOATX) return BOATX; if (!BOXR) prims(); const b = batch(), box = (x, y, z, sx, sy, sz, c, mat = 0) => addTo(b, BOXR, { t: [x, y + sy / 2, z], s: [sx, sy, sz], col: RC(c), mat });
  box(-60, 12, 0, 90, 95, 70, '#eef0ec', 8); box(-28, 107, 0, 6, 34, 68, '#9ad0e0', 8);
  for (const [x, z] of [[-110, -40], [-110, 40], [-10, -40], [-10, 40]]) addTo(b, loft([ring(x, 100, z, 2.5), ring(x, 225, z, 2.5)], 6, false), { col: RC('#c8ccd0'), mat: 8 });
  box(-60, 225, 0, 130, 6, 110, '#e8762a'); box(-60, 231, 0, 50, 10, 18, '#2a5ad8', 8);
  addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 16, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 26 + Math.cos(a) * 7 * Math.cos(y * TAU), Math.sin(y * TAU) * 7, Math.sin(a) * 26 + Math.sin(a) * 7 * Math.cos(y * TAU)]; }), { t: [-60, 70, 38], R: rot3(0, Math.PI / 2, 0), col: RC('#f06a2a'), mat: 0 });
  box(120, 12, 0, 60, 40, 150, '#3a3e46');
  BOATX = bake(b); G3.perm.push(...BOATX); return BOATX;
}
let HOSP = null;
function hospitalMeshes() {
  if (HOSP) return HOSP; if (!BOXR) prims();
  const b = batch(), w = batch(), box = (bt, x, y, z, sx, sy, sz, c, mat = 0) => addTo(bt, BOXR, { t: [x, y + sy / 2, z], s: [sx, sy, sz], col: typeof c === 'string' ? RC(c) : c, mat });
  /* room 12 x 9 m, 3.6 m high: epoxy floor, tiled lower walls, white upper walls and ceiling */
  box(b, 0, -10, 0, 1240, 10, 940, '#c9d4d2');
  for (let i = -5; i <= 5; i++) box(b, i * 110, -.5, 0, 2, 1, 900, '#b4c0be');
  for (const [x, z, sx, sz] of [[0, -460, 1240, 20], [0, 460, 1240, 20], [-610, 0, 20, 940], [610, 0, 20, 940]]) { box(b, x, 0, z, sx, 140, sz, '#8cc4c0'); box(b, x, 140, z, sx, 220, sz, '#eef1ee'); }
  box(b, 0, 360, 0, 1240, 12, 940, '#f4f4f0');
  /* exam table: stainless top on legs, with a blue foam pad */
  box(b, -250, 0, 0, 10, 80, 10, '#9aa0a6'); for (const [x, z] of [[-320, -40], [-180, -40], [-320, 40], [-180, 40]]) box(b, x, 0, z, 8, 82, 8, '#a8aeb4');
  box(b, -250, 82, 0, 190, 5, 110, '#c8ced4', 8); box(b, -250, 87, 0, 170, 6, 96, '#4a8ab8');
  /* instrument trolley, cabinets, sink and a scale along the walls */
  box(b, -250, 0, -170, 70, 90, 45, '#d8dcdc', 8); box(b, -270, 90, -170, 20, 6, 14, '#6a8ab0'); box(b, -230, 90, -175, 14, 10, 10, '#e8e8e8');
  for (let i = 0; i < 4; i++) { box(b, -480 + i * 120, 0, -420, 110, 90, 55, '#dfe3e1'); box(b, -480 + i * 120, 90, -420, 112, 4, 58, '#9aa4a8', 8); }
  box(b, 20, 0, -420, 120, 95, 60, '#dfe3e1'); box(b, 20, 95, -420, 80, 6, 40, '#b8c0c4', 8);
  for (let i = 0; i < 3; i++) box(b, -470 + i * 140, 170, -445, 120, 70, 30, '#eef1ee');
  for (let i = 0; i < 5; i++) box(b, -520 + i * 34, 178, -432, 26, 22, 4, ['#4a8ab8', '#e0a040', '#5aa06a', '#d86a4a', '#4a8ab8'][i]);
  box(b, 470, 0, -380, 90, 12, 90, '#5a6a70'); box(b, 470, 12, -420, 60, 110, 8, '#c8ced4');
  /* rehab tank: fibreglass cylinder with a rim; its water is drawn separately so it can be see-through */
  const tank = [300, 0, 60], tr = 200, th = 120, tb = batch();
  addTo(b, loft([ring(tank[0], 0, tank[2], tr), ring(tank[0], th, tank[2], tr)], 28, false), { col: RC('#8ccbd8'), mat: 8 });
  addTo(b, loft([ring(tank[0], th, tank[2], tr + 6), ring(tank[0], th + 6, tank[2], tr + 6)], 28, false), { col: RC('#e8eef0'), mat: 8 });
  addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .02, z]), { t: [tank[0], 2, tank[2]], s: [tr - 4, 1, tr - 4], col: RC('#cfeef4'), mat: 0 });
  addTo(b, loft([ring(tank[0], th, tank[2], tr - 4), ring(tank[0], 4, tank[2], tr - 4)], 28, false), { col: RC('#c4ecf2'), mat: 0 });
  addTo(tb, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [tank[0], th - 14, tank[2]], s: [tr - 5, 1, tr - 5], col: RC('#3fb4cc'), mat: 8 });
  /* ceiling light panels */
  for (const [x, z] of [[-300, -150], [-300, 150], [250, -150], [250, 150], [0, 0]]) box(w, x, 345, z, 160, 8, 60, '#fffdf2');
  HOSP = { room: bake(b), lights: bake(w), water: bake(tb), tank, tr, th };
  G3.perm.push(...HOSP.room, ...HOSP.lights, ...HOSP.water);
  return HOSP;
}

/* ---------- overlay: letterbox, captions, fades, skip ---------- */
function overlay() {
  let o = document.getElementById('cut'); if (o) return o;
  o = document.createElement('div'); o.id = 'cut'; o.className = 'hidden';
  o.innerHTML = '<div class="cbar top"></div><div class="cbar bot"></div><div id="cutFade"></div><div id="cutCap" aria-live="polite"></div><button class="hb" id="cutSkip">Skip</button>';
  document.body.appendChild(o);
  o.querySelector('#cutSkip').onclick = () => { if (CUT && CUT.t < TEND - 1) { CUT.t = TEND - .9; CUT.skipped = 1; } };
  return o;
}
function caption(html) { const c = document.getElementById('cutCap'); if (c && c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; c.classList.remove('show'); void c.offsetWidth; if (html) c.classList.add('show'); } }

/* ---------- start / update / camera / draw ---------- */
export function rescueStart(info) {
  const P = $s.OP; overlay();
  const yaw0 = P.yaw, side = yaw0 + Math.PI / 2;
  CUT = { t: 0, info, x0: P.x, z0: P.z, yaw0, side, eyes: $s.eyes, cam: $s.OCAM, splash: 0, lift: 0, sndT: 0, boatY: 0,
    hosp: { x: P.x, y: HOSP_Y, z: P.z } };
  /* the boat stops broadside to the turtle, which floats beside its rescue side (boat-local +z) */
  const B = CUT.boat = { yaw: side, x: P.x, z: P.z, fx: Math.cos(side), fz: Math.sin(side) }, w = boatLocal(B, 0, 0, 150), ox = w[0] - P.x, oz = w[2] - P.z, ol = Math.hypot(ox, oz) || 1;
  B.x = P.x - ox; B.z = P.z - oz; CUT.toT = [ox / ol, oz / ol];
  $s.eyes = 'human'; $s.OCAM = 'chase'; $s.phase = 'orescue'; document.body.classList.add('cutting');
  const o = document.getElementById('cut'); o.classList.remove('hidden'); document.getElementById('cutFade').style.opacity = 1;
  OCN.cutCam = rescueCam; OCN.cutDraw = rescueDraw;
  Object.assign(P, { vx: 0, vy: 0, vz: 0, pitch: 0, roll: .35, y: -4, sleep: false });
}
function boatNode(B, yOff) { return node(B.x, B.y || 0, B.z, -B.yaw, Math.sin(OCN.t * 1.7) * .025, Math.sin(OCN.t * 1.1) * .02 + (B.pitch || 0)); }
function boatLocal(B, lx, ly, lz) { return child(boatNode(B), lx, ly, lz).t; }

export function rescueSeek(T) { if (!CUT) return; CUT.freeze = 0; while (CUT && CUT.t < T) rescueUpdate(.05); if (CUT) CUT.freeze = 1; }
export function rescueUpdate(dt) {
  if (!CUT || (CUT.freeze && dt > 0 && !CUT.skipped)) return; const C = CUT, P = $s.OP; C.t += dt; OCN.t += dt; const t = C.t, B = C.boat;
  const fade = document.getElementById('cutFade');
  /* fades between shots */
  const fo = Math.max(1 - sm(0, .9, t), sm(T1 - .6, T1, t) * (1 - sm(T1, T1 + .6, t)), sm(11.6, 12.0, t) * (1 - sm(12.0, 12.5, t)), sm(T2 - .6, T2, t) * (1 - sm(T2, T2 + .6, t)), sm(TEND - .8, TEND, t));
  fade.style.opacity = fo.toFixed(3);
  const left = C.info.left;
  if (t < T1) {
    /* shot 1: the boat motors in, slows, and the volunteer lifts the turtle aboard */
    const a = sm(0, 4.4, t), dist = (1 - a) * 2400;
    B.x = C.boatEnd ? B.x : B.x; if (!C.bx0) { C.bx0 = B.x; C.bz0 = B.z; } B.x = C.bx0 - B.fx * dist; B.z = C.bz0 - B.fz * dist; B.pitch = (1 - a) * .06;
    C.sndT -= dt; if (C.sndT <= 0 && t < 4.6) { C.sndT = 1.1; snd('outboard', [B.x, 20, B.z], { vol: -4 }); }
    if (t > 4.2 && t < 4.4 && !C.w1) { C.w1 = 1; fxSplash(B.x + B.fx * 300, B.z + B.fz * 300, 60, B.fx * 100, B.fz * 100); }
    const lift = sm(5.2, 6.6, t), w = boatLocal(B, 0, 0, 150), inb = boatLocal(B, 60, 0, 20);
    if (lift > 0 && !C.liftS) { C.liftS = 1; fxSplash(w[0], w[2], 50, 0, 0); ppEmit(0, w[0], -10, w[2], 18, { r: 30, s: 1 }); }
    P.x = lerp(w[0], inb[0], lift); P.z = lerp(w[2], inb[2], lift); P.y = lift > 0 ? lerp(-4, 62, lift) + Math.sin(lift * Math.PI) * 50 : -4 + Math.sin(t * 1.4) * 2;
    P.yaw = lift > 0 ? B.yaw : C.yaw0; P.roll = .35 * (1 - lift); P.pitch = 0; P.stroke = (P.stroke || 0) + dt * (lift > 0 ? 3 : .6);
    caption(t < 4.4 ? `A rescue team patrolling <b>${esc(/^the /i.test(C.info.place) ? C.info.place : 'the ' + C.info.place)}</b> spots your turtle floating weakly at the surface.` : 'Volunteers lift it gently aboard. Weak, sick and injured sea turtles are often found this way.');
  } else if (t < T2) {
    /* shot 2: the sea turtle hospital */
    const H = hospitalMeshes(), O = C.hosp, onTable = t < 12.0;
    if (onTable) { P.x = O.x - 250; P.y = O.y + 93 + P.size * .18; P.z = O.z; P.yaw = 0; P.pitch = 0; P.roll = 0; }
    else { const a = (t - 12) * .55, r = 95; P.x = O.x + H.tank[0] + Math.cos(a) * r; P.z = O.z + H.tank[2] + Math.sin(a) * r; P.y = O.y + H.th - 14 - P.size * .12; P.yaw = a + Math.PI / 2; P.pitch = 0; P.roll = -.15; P.stroke = (P.stroke || 0) + dt * 4; }
    const hp = Math.round(lerp(15, 100, sm(T1 + .5, T2 - .8, t)));
    caption(onTable ? `<b>Sea turtle hospital.</b> Vets check for injuries, treat wounds and clean the algae and barnacles off its shell.<span class="hbar"><i style="width:${hp}%"></i></span>`
      : `It recovers in a rehab tank, eating well until it is strong enough to go home.<span class="hbar"><i style="width:${hp}%"></i></span>`);
  } else {
    /* shot 3: release where it was found */
    if (!C.rel) { C.rel = 1; B.x = C.bx0; B.z = C.bz0; B.pitch = 0; Object.assign(P, { hp: 100 }); }
    const low = sm(T2 + .8, 18.6, t), hold = boatLocal(B, 0, 0, 125), water = boatLocal(B, 0, 0, 160);
    if (t < 18.8) { P.x = lerp(hold[0], water[0], low); P.z = lerp(hold[2], water[2], low); P.y = lerp(95, -6, low); P.yaw = B.yaw + Math.PI / 2; P.pitch = -.25 * low; P.roll = 0; P.stroke = (P.stroke || 0) + dt * 2.5; }
    else {
      if (!C.splash) { C.splash = 1; fxSplash(P.x, P.z, 70, Math.cos(P.yaw) * 80, Math.sin(P.yaw) * 80); ppEmit(0, P.x, -14, P.z, 40, { r: 35, s: 1.2, vy: -40 }); C.vs = 80; }
      C.vs = Math.min(260, C.vs + dt * 110); const ty = Math.max(floorY(P.x, P.z) + P.size * 2, -420);
      P.pitch += ((P.y > ty + 40 ? -.38 : 0) - P.pitch) * Math.min(1, dt * 2); P.x += Math.cos(P.yaw) * Math.cos(P.pitch) * C.vs * dt; P.z += Math.sin(P.yaw) * Math.cos(P.pitch) * C.vs * dt; P.y = Math.min(-6, P.y + Math.sin(P.pitch) * C.vs * dt);
      P.stroke = (P.stroke || 0) + dt * 5; if (Math.random() < dt * 6) ppEmit(0, P.x, P.y + P.size * .2, P.z, 1, { r: 6, s: .7 });
    }
    caption(left > 0 ? `Healthy again, it is released right where it was found. <b>${left} rescue${left === 1 ? '' : 's'} left</b>: each turtle can only be rescued a few times, so take care!`
      : 'Healthy again, it is released right where it was found. <b>That was the last rescue</b>: from now on, look after your turtle carefully.');
  }
  if (t >= TEND) rescueEnd();
}
function rescueEnd() {
  const C = CUT, P = $s.OP; if (!C) return;
  if (C.skipped || P.y > -6) { /* skipped: put the turtle in the water beside the release spot, swimming */ if (!C.rel) { C.boat.x = C.bx0 || C.boat.x; C.boat.z = C.bz0 || C.boat.z; } const w = boatLocal(C.boat, 0, 0, 100 + 260); P.x = w[0]; P.z = w[2]; P.y = Math.max(-90, Math.min(-30, floorY(P.x, P.z) + P.size * 2)); P.yaw = C.boat.yaw + Math.PI / 2; P.pitch = -.2; }
  Object.assign(P, { hp: 100, roll: 0, vx: Math.cos(P.yaw) * 150, vz: Math.sin(P.yaw) * 150, vy: -20, u: 150, inv: 4 });
  /* the boat heads home for a while after the cut */
  OCN.cutBoat = { x: C.boat.x, z: C.boat.z, yaw: C.boat.yaw, fx: C.boat.fx, fz: C.boat.fz, life: 18, v: 0 };
  $s.eyes = C.eyes; $s.OCAM = C.cam; OCN.cutCam = null; document.body.classList.remove('cutting');
  document.getElementById('cut').classList.add('hidden'); caption('');
  CUT = null; $s.phase = 'ocean'; $s.last = performance.now();
  if (C.info.onDone) C.info.onDone();
}
/* the boat leaving after the release, drawn and driven while normal play goes on */
export function rescueTick(dt) {
  const b = OCN.cutBoat; if (!b) return; b.life -= dt; if (b.life <= 0) { OCN.cutBoat = null; if (!CUT) OCN.cutDraw = null; return; }
  b.v = Math.min(650, b.v + dt * 180); b.yaw += dt * .08; b.fx = Math.cos(b.yaw); b.fz = Math.sin(b.yaw); b.x += b.fx * b.v * dt; b.z += b.fz * b.v * dt;
  b.sndT = (b.sndT || 0) - dt; if (b.sndT <= 0) { b.sndT = 1.2; snd('outboard', [b.x, 20, b.z], { vol: -6 }); }
  if (Math.random() < dt * 8) ppEmit(0, b.x - b.fx * 400, -30, b.z - b.fz * 400, 3, { r: 40, s: 1.1 });
}

function look(E, T) { const d = [T[0] - E[0], T[1] - E[1], T[2] - E[2]], l = Math.hypot(...d) || 1; return { E, f: d.map(v => v / l) }; }
function rescueCam() {
  const C = CUT; if (!C) return null; const t = C.t, P = $s.OP, B = C.boat;
  const sx = C.toT[0], sz = C.toT[1];
  if (t < T1) {
    if (t < 4.4) { const d = lerp(720, 600, sm(0, 4.4, t)); return look([C.x0 + sx * d - B.fx * 260, 80, C.z0 + sz * d - B.fz * 260], [lerp(B.x, C.x0, sm(.5, 3.8, t)), 40, lerp(B.z, C.z0, sm(.5, 3.8, t))]); }
    const k = sm(4.4, T1, t), h = boatLocal(B, 0, 70, 140);
    return look([C.x0 + sx * (340 - 40 * k) + B.fx * (220 - 30 * k), 150 + 30 * sm(5.4, 6.8, t), C.z0 + sz * (340 - 40 * k) + B.fz * (220 - 30 * k)], [lerp(C.x0, h[0], .5), 25 + 45 * sm(5.2, 6.6, t), lerp(C.z0, h[2], .5)]);
  }
  if (t < T2) {
    const O = C.hosp;
    if (t < 12.0) { const k = sm(T1, 12, t); return look([O.x - 560 + 80 * k, O.y + 230 - 20 * k, O.z + 360 - 60 * k], [O.x - 250, O.y + 95, O.z]); }
    const k = sm(12, T2, t); return look([O.x + 20 - 40 * k, O.y + 270 - 30 * k, O.z + 400 - 40 * k], [O.x + 300, O.y + 100, O.z + 60]);
  }
  const k = sm(18.6, 21.5, t);
  const E0 = [B.x + sx * 480 + B.fx * 260, 165, B.z + sz * 480 + B.fz * 260];
  const E1 = [P.x - Math.cos(P.yaw) * 320 + Math.cos(P.yaw + Math.PI / 2) * 160, P.y + 30, P.z - Math.sin(P.yaw) * 320 + Math.sin(P.yaw + Math.PI / 2) * 160];
  const E = [lerp(E0[0], E1[0], k), lerp(E0[1], E1[1], k), lerp(E0[2], E1[2], k)];
  return look(E, [lerp(B.x + sx * 150, P.x, Math.max(k, .3)), lerp(55, P.y, k), lerp(B.z + sz * 150, P.z, Math.max(k, .3))]);
}
function rescueDraw(R, E, under) {
  const C = CUT, t = C ? C.t : 0;
  if (!C) { const b = OCN.cutBoat; if (b) { const n = node(...R(b.x, 0, b.z), -b.yaw, Math.sin(OCN.t * 3) * .03, .06); part(shipMesh('panga', 1), n, 0, 0, 0, 0, 0, 0, 1, 1, 1); part(boatExtras(), n, 0, 0, 0, 0, 0, 0, 1, 1, 1); drawCrew(R, b, 1, 0); } return; }
  if (t >= T1 && t < T2) { /* hospital */
    const H = hospitalMeshes(), O = C.hosp, n = node(...R(O.x, O.y, O.z));
    part(H.room, n, 0, 0, 0, 0, 0, 0, 1, 1, 1); part(H.lights, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 1);
    const onTable = t < 12.0, scrub = Math.sin(t * 7) * .25;
    if (onTable) {
      drawPerson(R, child(n, -250, 0, -95, -Math.PI / 2), CREW.vetA, { bend: .55, armL: [1.0 + scrub, .9, 0], armR: [.8 - scrub, 1.1, 0], nod: .2 });
      drawPerson(R, child(n, -110, 0, 70, Math.PI * .95), CREW.vetB, { bend: .2, armL: [.9, 1.6, 0], armR: [.25, .3, 0], look: .3 });
    } else {
      drawPerson(R, child(n, 300 - 260, 0, 60 + 40, -.3), CREW.vetA, { bend: .35, armR: [1.3 + Math.max(0, Math.sin(t * 2.2)) * .5, .4, 0], armL: [.2, .3, 0] });
      drawPerson(R, child(n, 300, 0, 60 - 290, Math.PI / 2), CREW.vetB, { bend: .15, armL: [.9, 1.5, 0], armR: [.1, .2, 0], look: -.2 });
    }
    /* see-through tank water, drawn last */
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    part(H.water, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 0, .5); gl.depthMask(true); gl.disable(gl.BLEND);
    return;
  }
  const B = C.boat, bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  part(shipMesh('panga', 1), rn, 0, 0, 0, 0, 0, 0, 1, 1, 1); part(boatExtras(), rn, 0, 0, 0, 0, 0, 0, 1, 1, 1);
  drawCrew(R, B, 0, t);
}
function drawCrew(R, B, leaving, t) {
  const bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  /* driver sits at the stern with a hand on the outboard tiller */
  drawPerson(R, child(rn, -300, 12, -30), CREW.driver, { legs: 'sit', bend: -.1, armL: [.9, .3, .2], armR: [.2, .4, 0], look: leaving ? 0 : .5 });
  if (leaving) { drawPerson(R, child(rn, 40, 12, 20, .2), CREW.rescuer, { legs: 'sit', armL: [.3, .5, 0], armR: [1.9, .4, 0], look: -1.2 }); return; } /* waving goodbye */
  const C = CUT; let pose;
  if (t < T1) { const reach = sm(4.3, 5.3, t), lift = sm(5.3, 6.6, t);
    pose = { legs: reach > .2 ? 'kneel' : 'stand', bend: lerp(0, 1.05, reach) - lift * .7, armL: [lerp(.1, 1.2, reach) + lift * .3, lerp(.2, .1, reach) + lift * .9, 0], armR: [lerp(.1, 1.2, reach) + lift * .3, lerp(.2, .1, reach) + lift * .9, 0], nod: .3 * reach }; }
  else { const low = sm(T2 + .8, 18.6, t), after = sm(18.8, 20, t);
    pose = { legs: 'kneel', bend: lerp(.45, 1.0, low) - after * .6, armL: [lerp(1.3, 1.05, low) - after * .7, lerp(.6, .1, low), 0], armR: after > .5 ? [1.9, .4, .2] : [lerp(1.3, 1.05, low), lerp(.6, .1, low), 0], nod: .25 }; }
  drawPerson(R, child(rn, 0, 12, 46, -Math.PI / 2), CREW.rescuer, pose);
}
export const rescuing = () => !!CUT;
