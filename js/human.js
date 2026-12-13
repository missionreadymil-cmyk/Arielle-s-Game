/* First Tide - human.js
   The human ocean: ships on real shipping lanes, fishing boats and their gear, oil platforms, wind turbines,
   bridges, undersea tunnels and cables. Hulls, legs, piers and towers are true size; like the rest of the world,
   the distances between them are squeezed to fit the compressed map (1 degree is about 111 m here).
   Hazards follow what really hurts turtles: propeller and hull strikes, trawl nets (with or without turtle excluder
   devices), longline hooks (circle or J hooks), gillnets and ghost nets. */
import { $s } from './state.js';
import { TAU, UPD, clamp, rngS, wrapLon } from './config.js';
import { BOXR, G3, SPHL, addTo, bake, batch, deform, lin, loft, node, part, prims, ring, rot3, SPHQ } from './engine-webgl.js';
import { keys, ocTip, sprintBtn } from './main.js';
import { snd } from './audio-vox.js';
import { OCN, depthAt, floorY, localToReal, ppEmit } from './world-ocean.js';
import { BRIDGES, CABLES, CABLE_FACT, FISHERIES, FISH_FACTS, LANES, OILFIELDS, OIL_FACTS, PIPE_FACT, SHIP_FACTS, TUNNELS, WINDFARMS, WIND_FACT } from './human-data.js';

/* real metres below the surface -> local depth (inverse of localToReal) */
export const toLocalY = m => -100 * (m < 3.2 ? m : 3.2 + 6.6 * Math.log(1 + (m - 3.2) / 12));
const G = (la, lo) => [lo * UPD, -la * UPD];
const C = h => lin(h);
const rgnBox = (b, la, lo) => la >= b[0] && la <= b[1] && lo >= b[2] && lo <= b[3];
/* distance from point to a polyline given in [lat,lon], in game units; returns {d, x, z, dir} of nearest point */
function nearLine(pts, x, z) {
  let best = { d: 1e18 };
  for (let i = 0; i < pts.length - 1; i++) {
    let [ax, az] = G(...pts[i]), [bx, bz] = G(...pts[i + 1]);
    if (Math.abs(bx - ax) > 180 * UPD) { if (bx > ax) bx -= 360 * UPD; else bx += 360 * UPD; }
    for (const sh of [-360 * UPD, 0, 360 * UPD]) {
      const px = x - sh, dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (z - az) * dz) / l2, 0, 1);
      const qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(px - qx, z - qz);
      if (d < best.d) best = { d, x: qx + sh, z: qz, dir: Math.atan2(dz, dx), i, t, len: Math.sqrt(l2) };
    }
  }
  return best;
}

/* ================= MESHES ================= */
/* a ship hull: bow toward +x, waterline at y=0, keel at -D (local units), deck at +F. Below the waterline: red antifouling paint */
function hull(bt, L, B, D, F, top, opt = {}) {
  const ns = 22, P = [], I = [], red = C(opt.bottom || '#7c2a22'), boot = C('#1c1c1e'), topc = C(top);
  const sec = s => { /* half-width and bottom at station s (0 stern .. 1 bow) */
    const bow = s > .78 ? 1 - Math.pow((s - .78) / .22, 1.6) : 1, stern = s < .1 ? .82 + 1.8 * s : 1;
    return { w: B / 2 * Math.max(.02, bow) * stern, d: D * (s < .06 ? .55 + 7.5 * s : 1) * (s > .95 ? .7 : 1) };
  };
  const prof = [[-1, 1], [-1, .15], [-.97, -.55], [-.85, -.92], [-.55, -1], [0, -1], [.55, -1], [.85, -.92], [.97, -.55], [1, .15], [1, 1]];
  for (let i = 0; i <= ns; i++) {
    const s = i / ns, { w, d } = sec(s), x = s * L - L / 2, rake = s > .9 ? (s - .9) * L * .25 : 0;
    for (const [zz, yy] of prof) P.push(x + (yy > 0 ? rake * yy : 0), yy > 0 ? yy * F : yy * d, zz * w);
  }
  const np = prof.length;
  for (let i = 0; i < ns; i++) for (let j = 0; j < np - 1; j++) { const a = i * np + j, b = a + np; I.push(a, b, a + 1, b, b + 1, a + 1); }
  /* transom and deck caps */
  const sb = P.length / 3; for (const [zz, yy] of prof) P.push(-L / 2, yy > 0 ? yy * F : yy * sec(0).d, zz * sec(0).w);
  for (let j = 1; j < np - 1; j++) I.push(sb, sb + j + 1, sb + j);
  const db = P.length / 3; for (let i = 0; i <= ns; i++) { const s = i / ns, { w } = sec(s), x = s * L - L / 2; P.push(x, F, -w, x, F, w); }
  for (let i = 0; i < ns; i++) { const a = db + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  addTo(bt, { P, I, N: normalsOf(P, I) }, { col: (x, y) => y < -D * .06 ? red : y < D * .04 ? boot : (y > F * .995 ? C(opt.deck || '#5a5a52') : topc), mat: 26 });
  /* bulbous bow, rudder and propeller */
  if (!opt.small) {
    addTo(bt, SPHQ(), { t: [L / 2 - L * .02, -D * .62, 0], s: [L * .045, D * .28, B * .09], col: red, mat: 26 });
    addTo(bt, BOXR, { t: [-L / 2 + L * .012, -D * .55, 0], s: [L * .025, D * .75, B * .02], col: red, mat: 26 });
  }
  const pr = opt.small ? D * .35 : D * .32, px = -L / 2 + L * (opt.small ? .03 : .045), py = -D * (opt.small ? .7 : .6);
  addTo(bt, loft([ring(px - pr * .4, py, 0, pr * .18), ring(px + pr * .4, py, 0, pr * .12)], 8, true), { col: C('#b08a3a'), mat: 26 });
  for (let k = 0; k < (opt.small ? 3 : 5); k++) { const a = k / (opt.small ? 3 : 5) * TAU; addTo(bt, deform(SPHQ(), (x, y, z) => [x * .08, y, z * .45]), { t: [px, py + Math.cos(a) * pr * .55, Math.sin(a) * pr * .55], R: rot3(0, a, .35), s: [pr, pr * .5, pr * .5], col: C('#c09a48'), mat: 8 }); }
}
function normalsOf(P, I) { const N = new Array(P.length).fill(0); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3]; const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; }
const box = (bt, x, y, z, sx, sy, sz, col, mat = 28) => addTo(bt, BOXR, { t: [x, y + sy / 2, z], s: [sx, sy, sz], col: typeof col === 'string' ? C(col) : col, mat });
const cyl = (bt, a, b, r, col, mat = 29, seg = 8) => addTo(bt, loft([ring(a[0], a[1], a[2], r), ring(b[0], b[1], b[2], r)], seg, true), { col: typeof col === 'string' ? C(col) : col, mat });

/* real ship dimensions (m): length, beam, draft, freeboard, colours */
const SHIPS = {
  c: { n: 'Container ship', L: 366, B: 51, D: 15, F: 12, top: ['#1d3b5c', '#7a2a2a', '#2a4a3a', '#3a3a40'], kn: 18 },
  t: { n: 'Oil tanker', L: 330, B: 60, D: 21, F: 9, top: ['#1c1c1e', '#5a1e1a', '#2a3a2a'], kn: 13 },
  b: { n: 'Bulk carrier', L: 290, B: 45, D: 18, F: 9, top: ['#1c2a48', '#2a2a2c', '#6a1e1a'], kn: 13 },
  r: { n: 'Car carrier', L: 200, B: 32, D: 10, F: 32, top: ['#e8e6e0', '#3a4a6a'], kn: 19 },
  v: { n: 'Cruise ship', L: 330, B: 40, D: 9, F: 16, top: ['#f4f4f2'], kn: 19 },
  trawl: { n: 'Fishing trawler', L: 32, B: 9, D: 4.5, F: 3.5, top: ['#2a5a8a', '#8a2a24', '#2a6a4a', '#e8e4da'], kn: 3.5, small: 1 },
  longline: { n: 'Longline fishing boat', L: 38, B: 9, D: 4, F: 3.5, top: ['#e8e4da', '#3a6a9a'], kn: 1.5, small: 1 },
  seine: { n: 'Tuna purse seiner', L: 75, B: 14, D: 7, F: 5, top: ['#e8e4da', '#3a5a8a', '#2a2a2c'], kn: 2, small: 1 },
  panga: { n: 'Small fishing boat', L: 7.5, B: 2, D: .45, F: .9, top: ['#e8e4da', '#3a8aa8', '#d8c040', '#c84a3a'], kn: 25, small: 1 },
};
const meshCache = {};
export function shipMesh(k, v) {
  const key = k + v; if (meshCache[key]) return meshCache[key];
  if (!BOXR) prims();
  const S = SHIPS[k], R = rngS(7 + v * 101 + k.charCodeAt(0)), L = S.L * 100, B = S.B * 100, D = -toLocalY(S.D), F = S.F * 100, top = S.top[v % S.top.length], bt = batch();
  hull(bt, L, B, D, F, top, { small: S.small, bottom: k === 'panga' ? '#d8d4c8' : undefined, deck: k === 'v' ? '#e0d8c8' : undefined });
  const deckY = F;
  if (k === 'c') { /* container bays and a deckhouse */
    const hx = L * .18; box(bt, -L / 2 + hx, deckY, 0, L * .035, 2600, B * .8, '#f0f0ea'); box(bt, -L / 2 + hx - L * .02, deckY + 2600, 0, L * .02, 500, B * .9, '#e8e8e2'); cyl(bt, [-L / 2 + L * .1, deckY, 0], [-L / 2 + L * .1, deckY + 2400, 0], 500, '#c8302a', 28);
    const cols = ['#c8302a', '#2a5aa8', '#3a8a4a', '#d8a020', '#8a8a8a', '#e8e8e0', '#5a3a8a', '#d06030', '#205a6a', '#9a2a3a'];
    for (let x = -L / 2 + L * .24; x < L / 2 - L * .12; x += 1400) { const tiers = 3 + Math.floor(R() * 6), wb = B * (x > L / 2 - L * .2 ? .7 : .92); for (let r = -3; r <= 3; r++) for (let tt = 0; tt < tiers - (Math.abs(r) === 3 ? 2 : 0); tt++) box(bt, x, deckY + tt * 260, r * wb / 7, 1240, 255, wb / 7.2, cols[Math.floor(R() * cols.length)], 28); }
  } else if (k === 't') { /* tanker: pipes on deck, deckhouse aft, funnel */
    box(bt, -L / 2 + L * .08, deckY, 0, L * .07, 2400, B * .75, '#f0f0ea'); cyl(bt, [-L / 2 + L * .05, deckY, 0], [-L / 2 + L * .05, deckY + 3400, 0], 450, '#2a2a2c', 28);
    for (const z of [-.15, 0, .15]) cyl(bt, [-L / 2 + L * .16, deckY + 120, z * B], [L / 2 - L * .12, deckY + 120, z * B], 60, '#8a8a7a', 28);
    box(bt, L * .02, deckY, 0, 400, 500, B * .9, '#8a8a7a');
  } else if (k === 'b') { /* bulk carrier: hatch covers and cranes */
    box(bt, -L / 2 + L * .07, deckY, 0, L * .065, 2200, B * .78, '#f0f0ea'); cyl(bt, [-L / 2 + L * .05, deckY, 0], [-L / 2 + L * .05, deckY + 3000, 0], 400, '#1c1c1e', 28);
    for (let i = 0; i < 7; i++) { const x = -L / 2 + L * (.2 + i * .1); box(bt, x, deckY, 0, L * .07, 250, B * .72, '#6a2a22'); if (i % 2 === 0 && i < 6) { cyl(bt, [x + L * .05, deckY, B * .3], [x + L * .05, deckY + 2200, B * .3], 160, '#d8c040', 28); cyl(bt, [x + L * .05, deckY + 2200, B * .3], [x + L * .1, deckY + 1200, -B * .1], 70, '#d8c040', 28); } }
  } else if (k === 'r') { box(bt, -L * .02, deckY - F * .02, 0, L * .97, 200, B * .99, '#d8d6d0'); box(bt, L * .36, deckY, 0, L * .1, 300, B * .8, '#f0f0ea'); }
  else if (k === 'v') { /* cruise ship: decks, lifeboats, funnel */
    for (let i = 0; i < 9; i++) { const w = B * (.98 - i * .03), l = L * (.82 - i * .045); box(bt, -L * .05 + i * L * .006, deckY + i * 300, 0, l, 300, w, i % 2 ? '#2a3a4a' : '#f4f4f2'); }
    for (let x = -L * .35; x < L * .3; x += 1600) for (const s of [-1, 1]) box(bt, x, deckY + 380, s * B * .52, 1000, 300, 280, '#e8782a');
    cyl(bt, [-L * .28, deckY + 2700, 0], [-L * .3, deckY + 4200, 0], 700, '#1e3a6a', 28);
  } else if (k === 'trawl') { /* wheelhouse forward, A-frame gantry aft */
    box(bt, L * .12, deckY, 0, L * .18, 300, B * .6, '#f0f0ea'); box(bt, L * .12, deckY + 300, 0, L * .14, 250, B * .5, '#e8e8e0');
    for (const s of [-1, 1]) cyl(bt, [-L * .42, deckY, s * B * .4], [-L * .38, deckY + 700, s * B * .2], 30, '#d86a2a', 28);
    cyl(bt, [-L * .38, deckY + 700, -B * .2], [-L * .38, deckY + 700, B * .2], 30, '#d86a2a', 28); cyl(bt, [L * .05, deckY, 0], [L * .05, deckY + 1500, 0], 25, '#c8c8c0', 28);
  } else if (k === 'longline') { box(bt, L * .15, deckY, 0, L * .2, 320, B * .6, '#f0f0ea'); cyl(bt, [-L * .25, deckY + 150, -B * .3], [-L * .25, deckY + 150, B * .3], 120, '#3a5a8a', 28); }
  else if (k === 'seine') { box(bt, L * .2, deckY, 0, L * .2, 500, B * .6, '#f0f0ea'); cyl(bt, [L * .15, deckY, 0], [L * .15, deckY + 2200, 0], 50, '#c8c8c0', 28); box(bt, -L * .3, deckY, 0, L * .25, 200, B * .7, '#2a2a2c'); }
  else if (k === 'panga') { box(bt, -L / 2 - 20, -40, 0, 50, 110, 40, '#1c1c1e'); cyl(bt, [-L / 2 - 20, -40, 0], [-L / 2 - 20, -D * 1.1, 0], 12, '#2a2a2c', 28); }
  const m = bake(bt); G3.perm.push(...m); return meshCache[key] = m;
}
/* trawl net: a mesh cone from the mouth (+x) to the cod end (-x); optional turtle excluder grid near the cod end */
let NETM = null, NETTED = null;
function netMesh(ted) {
  if (ted ? NETTED : NETM) return ted ? NETTED : NETM;
  const bt = batch(), rs = []; for (let i = 0; i <= 8; i++) { const t = i / 8, r = 900 * (1 - t) + 110 * t; rs.push(ring(-t * 4200, 0, 0, r * .55, r)); }
  addTo(bt, loft(rs, 14, false), { col: C('#2e5a3a'), mat: 27 });
  addTo(bt, loft([ring(0, 0, 0, 900 * .55, 900), ring(30, 0, 0, 900 * .55, 900)], 14, false), { col: C('#d8c040'), mat: 28 });
  if (ted) { const x = -3400, r = 280; for (let k = -3; k <= 3; k++) cyl(bt, [x, -r * .55, k * r / 3.5], [x - 120, r * .55, k * r / 3.5], 8, '#c8c8c0', 28); addTo(bt, loft([ring(x - 60, 0, 0, r * .6, r), ring(x - 40, 0, 0, r * .6, r)], 12, false), { col: C('#a8a8a0'), mat: 28 }); }
  const m = bake(bt); G3.perm.push(...m); return ted ? (NETTED = m) : (NETM = m);
}
/* ghost net or gillnet tangle, and a longline float */
let GHOSTM = null;
function ghostMesh() { if (GHOSTM) return GHOSTM; const bt = batch(), R = rngS(42); for (let i = 0; i < 6; i++) addTo(bt, deform(SPHQ(), (x, y, z) => [x * (1 + R()), y * (.4 + R() * .6), z * (1 + R())]), { t: [(R() - .5) * 300, (R() - .5) * 100, (R() - .5) * 300], s: [260, 160, 220], col: C(['#3a6a5a', '#2a4a6a', '#5a6a3a'][i % 3]), mat: 27 }); for (let i = 0; i < 5; i++) addTo(bt, SPHL, { t: [(R() - .5) * 500, 60, (R() - .5) * 500], s: [30, 30, 30], col: C('#e87a2a'), mat: 28 }); const m = bake(bt); G3.perm.push(...m); return GHOSTM = m; }

/* ================= STATIC STRUCTURES (built into world chunks) ================= */
/* growth-covered steel jacket platform standing on the seabed */
function jacket(bt, x, fy, z, R, cols, small) {
  const W = small ? 1400 : 2000 + R() * 600, topY = 2200 + R() * 800, yaw = R() * TAU, legs = [];
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const lx = a * W / 2, lz = b * W / 2, ca = Math.cos(yaw), sa = Math.sin(yaw); legs.push([x + lx * ca - lz * sa, z + lx * sa + lz * ca]); }
  const batter = 1.25; /* legs splay out toward the seabed */
  for (const [lx, lz] of legs) { const bx = x + (lx - x) * batter, bz = z + (lz - z) * batter; cyl(bt, [bx, fy, bz], [lx, topY, lz], 70, '#d8c040', 29); for (let y = fy; y < -200; y += 300) cols.push([bx + (lx - bx) * (y - fy) / (topY - fy), y, bz + (lz - bz) * (y - fy) / (topY - fy), 90]); }
  const lv = [fy + (0 - fy) * .2, fy + (0 - fy) * .5, fy + (0 - fy) * .8, -60];
  for (const y of lv) for (let i = 0; i < 4; i++) { const f = (y - fy) / (topY - fy), p = legs[i], q = legs[(i + 1) % 4], P1 = [x + (p[0] - x) * (batter - (batter - 1) * f), y, z + (p[1] - z) * (batter - (batter - 1) * f)], Q1 = [x + (q[0] - x) * (batter - (batter - 1) * f), y, z + (q[1] - z) * (batter - (batter - 1) * f)]; cyl(bt, P1, Q1, 30, '#d8c040', 29); }
  for (let i = 0; i < lv.length - 1; i++) for (let k = 0; k < 4; k++) { const f0 = (lv[i] - fy) / (topY - fy), f1 = (lv[i + 1] - fy) / (topY - fy), p = legs[k], q = legs[(k + 1) % 4], s0 = batter - (batter - 1) * f0, s1 = batter - (batter - 1) * f1; cyl(bt, [x + (p[0] - x) * s0, lv[i], z + (p[1] - z) * s0], [x + (q[0] - x) * s1, lv[i + 1], z + (q[1] - z) * s1], 22, '#d8c040', 29); }
  /* topsides: deck, modules, crane, flare boom, helideck */
  box(bt, x, topY, z, W * 1.3, 120, W * 1.3, '#5a5a56'); box(bt, x - W * .2, topY + 120, z, W * .6, 900, W * .7, '#d8d4c8'); box(bt, x + W * .3, topY + 120, z + W * .2, W * .4, 600, W * .4, '#c84a2a');
  box(bt, x + W * .35, topY + 1020, z - W * .3, W * .5, 60, W * .5, '#3a6a3a'); cyl(bt, [x - W * .6, topY + 120, z - W * .6], [x - W * 1.4, topY + 1800, z - W * 1.2], 40, '#c8c8c0', 28);
  cyl(bt, [x + W * .1, topY + 1020, z + W * .1], [x + W * .1, topY + 2200, z + W * .1], 40, '#d8c040', 28);
  /* a ring of fallen shell and rubble below, like real platform bases */
  for (let i = 0; i < 18; i++) addTo(bt, SPHL, { t: [x + (R() - .5) * W * 1.8, fy + 4, z + (R() - .5) * W * 1.8], s: [30 + R() * 50, 12, 30 + R() * 50], col: C('#b8a888'), mat: 0 });
  return topY;
}
function spar(bt, x, fy, z, R, cols) { /* floating deepwater platform with mooring lines */
  const r = 1800, bot = toLocalY(150); cyl(bt, [x, bot, z], [x, 1800, z], r, '#d8c040', 29, 16); for (let y = bot; y < -100; y += 800) cols.push([x, y, z, r + 60]);
  box(bt, x, 1800, z, 6000, 2000, 6000, '#d8d4c8'); cyl(bt, [x + 2500, 3800, z], [x + 2500, 6500, z], 60, '#c8c8c0', 28);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + R() * .2, ex = x + Math.cos(a) * 30000, ez = z + Math.sin(a) * 30000; cyl(bt, [x + Math.cos(a) * r, bot + 600, z + Math.sin(a) * r], [ex, Math.max(fy, floorY(ex, ez)), ez], 18, '#3a3a3a', 28, 5); }
}
function fpso(bt, x, fy, z, R, cols) { /* a moored production ship with risers to the seabed */
  const L = 30000, B = 5400, D = -toLocalY(20), yaw = R() * TAU, b2 = batch();
  hull(b2, L, B, D, 2600, '#3a3a40', {}); for (let i = 0; i < 8; i++) box(b2, -L * .3 + i * 2600, 2600, 0, 2000, 900, 3600, i % 2 ? '#c8c8c0' : '#a8a8a0');
  for (const g of b2.gs) { const P = g.P, ca = Math.cos(yaw), sa = Math.sin(yaw); for (let i = 0; i < P.length; i += 3) { const px = P[i], pz = P[i + 2]; P[i] = x + px * ca - pz * sa; P[i + 2] = z + px * sa + pz * ca; } const N = g.N; for (let i = 0; i < N.length; i += 3) { const nx = N[i], nz = N[i + 2]; N[i] = nx * ca - nz * sa; N[i + 2] = nx * sa + nz * ca; } bt.gs.push(g); }
  bt.gs.push({ P: [], N: [], C: [], M: [], I: [] });
  const tx = x + Math.cos(yaw) * L * .4, tz = z + Math.sin(yaw) * L * .4; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, ex = tx + Math.cos(a) * 26000, ez = tz + Math.sin(a) * 26000; cyl(bt, [tx, -D, tz], [ex, Math.max(fy, floorY(ex, ez)), ez], 20, '#3a3a3a', 28, 5); }
  for (let i = 0; i < 4; i++) cyl(bt, [tx + i * 150, -D, tz], [tx + i * 900, fy, tz + i * 500], 40, '#e8a030', 28, 6);
  for (let s = -L / 2; s < L / 2; s += 1500) cols.push([x + Math.cos(yaw) * s, -D * .5, z + Math.sin(yaw) * s, B * .5]);
}
function turbine(bt, x, fy, z, R, cols, floating) {
  const r = 380, hub = 11000, blade = 8000;
  if (floating) { const bot = toLocalY(80); cyl(bt, [x, bot, z], [x, 1000, z], 720, '#d8c040', 29, 14); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU, ex = x + Math.cos(a) * 22000, ez = z + Math.sin(a) * 22000; cyl(bt, [x, bot * .5, z], [ex, floorY(ex, ez), ez], 22, '#3a3a3a', 28, 5); } for (let y = bot; y < 0; y += 700) cols.push([x, y, z, 780]); }
  else {
    cyl(bt, [x, fy - 50, z], [x, 1800, z], r * 1.9 / 2 * 2, '#d8c040', 29, 14); for (let y = fy; y < 0; y += 600) cols.push([x, y, z, r * 1.9 + 60]);
    for (let i = 0; i < 26; i++) { const a = R() * TAU, d = 700 + R() * 900; addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .55, pz]), { t: [x + Math.cos(a) * d, fy + 20, z + Math.sin(a) * d], s: [90 + R() * 90, 70 + R() * 60, 90 + R() * 90], col: C('#6a645a'), mat: 0 }); }
  }
  box(bt, x, 1800, z, 1400, 120, 1400, '#d8c040'); cyl(bt, [x, 1900, z], [x, hub, z], 300, '#e8e8e4', 28, 12);
  box(bt, x + 400, hub - 200, z, 1600, 600, 600, '#e8e8e4'); const ph = R() * TAU;
  for (let i = 0; i < 3; i++) { const a = ph + i / 3 * TAU, ex = x + 1300, ey = hub + Math.cos(a) * blade, ez = z + Math.sin(a) * blade; addTo(bt, loft([ring(x + 1300, hub, z, 180), ring(ex, ey, ez, 35)], 6, true), { col: C('#f0f0ec'), mat: 28 }); }
}
function pierPair(bt, x, fy, z, deckY, dir, wide, cols, col = '#b8b4a8') {
  const px = -Math.sin(dir), pz = Math.cos(dir), w = wide * .32;
  for (const s of [-1, 1]) { cyl(bt, [x + px * s * w, fy - 40, z + pz * s * w], [x + px * s * w, deckY - 150, z + pz * s * w], 160, col, 28, 10); for (let y = fy; y < -100; y += 300) cols.push([x + px * s * w, y, z + pz * s * w, 200]); }
  addTo(bt, BOXR, { t: [x, deckY - 180, z], R: rot3(-dir, 0, 0), s: [260, 160, wide * .9], col: C(col), mat: 28 });
}
function deckSpan(bt, a, b, deckY, wide, col = '#9a968c') {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), yaw = Math.atan2(dz, dx);
  addTo(bt, BOXR, { t: [(a[0] + b[0]) / 2, deckY - 100, (a[1] + b[1]) / 2], R: rot3(-yaw, 0, 0), s: [L, 200, wide], col: C(col), mat: 28 });
  for (const s of [-1, 1]) addTo(bt, BOXR, { t: [(a[0] + b[0]) / 2 - Math.sin(yaw) * s * wide * .48, deckY + 60, (a[1] + b[1]) / 2 + Math.cos(yaw) * s * wide * .48], R: rot3(-yaw, 0, 0), s: [L, 120, 40], col: C('#c8c4b8'), mat: 28 });
}
/* immersed-tube tunnel: a rock-armoured mound along the seabed */
function berm(bt, a, b, R, cols) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(2, Math.ceil(L / 300));
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + dx * t, z = a[1] + dz * t, fy = floorY(x, z); if (fy > -60) continue; for (let k = 0; k < 3; k++) addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .45, pz]), { t: [x + (R() - .5) * 260, fy + 30, z + (R() - .5) * 900], s: [120 + R() * 120, 90 + R() * 60, 120 + R() * 120], col: C(['#6a645a', '#7a7468', '#5a554c'][k]), mat: 0 }); }
}
function seabedLine(bt, a, b, rad, col) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), n = Math.max(2, Math.ceil(L / 220)), rs = [];
  for (let i = 0; i <= n; i++) { const x = a[0] + dx * i / n, z = a[1] + dz * i / n, fy = floorY(x, z); if (fy > -40) { if (rs.length > 1) addTo(bt, loft(rs.splice(0), 6, false), { col: C(col), mat: 28 }); rs.length = 0; continue; } rs.push(ring(x, fy + rad * .7, z, rad)); }
  if (rs.length > 1) addTo(bt, loft(rs, 6, false), { col: C(col), mat: 28 });
}
/* clip a [lat,lon] polyline to a chunk and call fn(a,b) for each piece (game coords) */
function clipLine(pts, ch, CS, fn) {
  for (let i = 0; i < pts.length - 1; i++) {
    let [ax, az] = G(...pts[i]), [bx, bz] = G(...pts[i + 1]); if (Math.abs(bx - ax) > 180 * UPD) continue;
    const x0 = ch.x0, z0 = ch.z0, x1 = x0 + CS, z1 = z0 + CS; let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) { if (p === 0) { if (q < 0) { t0 = 2; break; } } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
    if (t0 < t1) fn([ax + dx * t0, az + dz * t0], [ax + dx * t1, az + dz * t1], i);
  }
}

/* called while a chunk's features are built */
export function humanFeatures(ch, bt, CS, cols) {
  const R = rngS(((ch.ci * 73856093) ^ (ch.cj * 19349663)) >>> 0), cx = ch.x0 + CS / 2, cz = ch.z0 + CS / 2, lat = -cz / UPD, lon = wrapLon(cx / UPD), d = depthAt(lat, lon);
  ch.rigs = ch.rigs || []; ch.nets = ch.nets || []; ch.hooks = ch.hooks || [];
  const spot = (minM) => { for (let k = 0; k < 8; k++) { const x = ch.x0 + R() * CS, z = ch.z0 + R() * CS, fy = floorY(x, z); if (fy < toLocalY(minM)) return [x, fy, z]; } return null; };
  /* oil and gas */
  for (const f of OILFIELDS) if (rgnBox(f.box, lat, lon) && R() < f.dens) {
    const s = spot(f.k === 'jacket' ? 8 : 200); if (!s) break; const [x, fy, z] = s;
    if (f.k === 'jacket') { jacket(bt, x, fy, z, R, cols, d < 30); const a = R() * TAU; seabedLine(bt, [x, z], [x + Math.cos(a) * CS, z + Math.sin(a) * CS], 45, '#5a5a52'); }
    else if (f.k === 'spar') spar(bt, x, fy, z, R, cols); else fpso(bt, x, fy, z, R, cols);
    ch.rigs.push([x, z, f.k]); ch.pois.push({ n: f.n, t: 'rig', x, y: fy, z, f: OIL_FACTS[f.k] }); break;
  }
  /* offshore wind: turbines on a grid in world coordinates so neighbouring chunks line up */
  for (const w of WINDFARMS) if (rgnBox(w.box, lat, lon)) {
    const sp = 3200; for (let gx = Math.ceil(ch.x0 / sp) * sp; gx < ch.x0 + CS; gx += sp) for (let gz = Math.ceil(ch.z0 / sp) * sp; gz < ch.z0 + CS; gz += sp) {
      const la = -gz / UPD, lo = wrapLon(gx / UPD); if (!rgnBox(w.box, la, lo)) continue; const fy = floorY(gx, gz); if (fy > -150) continue;
      turbine(bt, gx, fy, gz, R, cols, w.float); ch.rigs.push([gx, gz, 'wind']); ch.pois.push({ n: w.n, t: 'wind', x: gx, y: fy, z: gz, f: w.f || WIND_FACT });
    }
  }
  /* bridges: piers at fixed spacing along the crossing, only where the game's sea is */
  for (const br of BRIDGES) {
    const [ax, az] = G(...br.a), [bx, bz] = G(...br.b), L = Math.hypot(bx - ax, bz - az), dir = Math.atan2(bz - az, bx - ax);
    if (Math.max(ax, bx) < ch.x0 - 3000 || Math.min(ax, bx) > ch.x0 + CS + 3000 || Math.max(az, bz) < ch.z0 - 3000 || Math.min(az, bz) > ch.z0 + CS + 3000) continue;
    const spc = br.k === 'trestle' ? 700 : 1100, n = Math.max(4, Math.round(L / spc)), wide = br.k === 'trestle' ? 1100 : 2600, at = t => [ax + (bx - ax) * t, az + (bz - az) * t];
    const inTun = t => (br.tunnels || []).some(([u, v]) => t > u && t < v), deckAt = t => { let y = (br.deck || 10) * 100; if (br.main !== undefined) { const m = Math.abs(t - br.main); y = Math.max(y * .45, y * (1 - Math.max(0, m - .12) * 2.2)); } for (const h of br.hi || []) if (t > h[0] - .03 && t < h[1] + .03) y = Math.max(y, h[2] * 100 + 300); return y; };
    let placed = false;
    for (let i = 0; i <= n; i++) {
      const t = i / n, [x, z] = at(t); if (x < ch.x0 || x >= ch.x0 + CS || z < ch.z0 || z >= ch.z0 + CS) continue; const fy = floorY(x, z);
      if ((br.islands || []).some(u => Math.abs(u - t) < .5 / n) && fy < -30) { /* artificial island of rock with a road */ for (let k = 0; k < 40; k++) { const a = R() * TAU, r = R() * 2400; const qx = x + Math.cos(a) * r, qz = z + Math.sin(a) * r * .5, qf = floorY(qx, qz); addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .7, pz]), { t: [qx, Math.min(0, qf) + (300 - qf) * .5 * (1 - r / 2400), qz], s: [400 + R() * 300, Math.max(200, (300 - qf) * .5), 400 + R() * 300], col: C('#7a7468'), mat: 0 }); } box(bt, x, 300, z, 3600, 80, 1400, '#8a8a84'); placed = true; continue; }
      if (inTun(t) || fy > -60) continue;
      const dy = deckAt(t); pierPair(bt, x, fy, z, dy, dir, wide, cols); placed = true;
      if (br.ice) for (const s2 of [-1, 1]) addTo(bt, loft([ring(x - Math.sin(dir) * s2 * wide * .32, -350, z + Math.cos(dir) * s2 * wide * .32, 480), ring(x - Math.sin(dir) * s2 * wide * .32, 250, z + Math.cos(dir) * s2 * wide * .32, 170)], 12, true), { col: C('#b8b4a8'), mat: 28 });
      if (i < n && !inTun(t + 1 / n)) { const [x2, z2] = at((i + 1) / n); deckSpan(bt, [x, z], [x2, z2], (dy + deckAt((i + 1) / n)) / 2, wide, br.dcol); }
    }
    /* towers and cables: cable-stayed fans, or suspension main cables with vertical hangers; multi-span cable-stayed bridges get a row of towers */
    if (br.tower && br.main !== undefined) {
      const susp = br.k === 'susp', tw = susp ? [br.main - .12, br.main + .12] : br.multi ? Array.from({ length: br.multi }, (_, i) => .2 + .6 * i / (br.multi - 1)) : [br.main - .1, br.main + .1];
      const H = br.tower * 100, px = -Math.sin(dir), pz = Math.cos(dir), tcol = br.tcol || '#c8c4b8', inCh = (x, z) => x >= ch.x0 && x < ch.x0 + CS && z >= ch.z0 && z < ch.z0 + CS;
      for (const tt of tw) {
        const [x, z] = at(tt); if (!inCh(x, z)) continue; const fy = floorY(x, z); if (fy > -60) continue; const dy = deckAt(tt);
        for (const s2 of [-1, 1]) { cyl(bt, [x + px * s2 * wide * .45, Math.min(fy, -80) - 40, z + pz * s2 * wide * .45], [x + px * s2 * wide * .38, H, z + pz * s2 * wide * .38], 320, tcol, 28, 10); for (let y = fy; y < -100; y += 300) cols.push([x + px * s2 * wide * .45, y, z + pz * s2 * wide * .45, 360]); }
        for (const f of [.62, .97]) addTo(bt, BOXR, { t: [x, H * f, z], R: rot3(-dir, 0, 0), s: [420, 360, wide * .9], col: C(br.tcol2 || tcol), mat: 28 });
        if (br.tcol2) addTo(bt, BOXR, { t: [x, H * .8, z], R: rot3(-dir, 0, 0), s: [380, 300, wide * .82], col: C(br.tcol2), mat: 28 });
        if (!susp) for (let k = 1; k <= 9; k++) for (const sd of [-1, 1]) for (const w of [-1, 1]) { const ex = x + Math.cos(dir) * sd * k * 850, ez = z + Math.sin(dir) * sd * k * 850; cyl(bt, [x + px * w * wide * .38, H * (.95 - k * .035), z + pz * w * wide * .38], [ex + px * w * wide * .45, deckAt(tt + sd * k * 850 / L), ez + pz * w * wide * .45], 14, '#e0ddd4', 28, 4); }
        placed = true;
      }
      if (susp) { /* main cables sag between the towers and run down to anchorages; hangers drop to the deck */
        const [t0, t1] = tw, A0 = at(t0), A1 = at(t1), span = t1 - t0;
        for (const w of [-1, 1]) {
          let prev = null;
          for (let k = -6; k <= 26; k++) {
            const u = k / 20, t = t0 + span * u, [x, z] = at(t); let y;
            if (u < 0) y = H * .98 + (deckAt(t0) - H * .98) * (-u / .3); else if (u > 1) y = H * .98 + (deckAt(t1) - H * .98) * ((u - 1) / .3); else y = deckAt(t) + 600 + (H * .98 - deckAt(t) - 600) * Math.pow(2 * u - 1, 2);
            const pnt = [x + px * w * wide * .4, y, z + pz * w * wide * .4];
            if (prev && (inCh(x, z) || inCh(prev[0], prev[2]))) { cyl(bt, prev, pnt, 60, br.dcol || tcol, 28, 6); if (u > 0 && u < 1) cyl(bt, pnt, [pnt[0], deckAt(t), pnt[2]], 10, '#d8d4cc', 28, 4); placed = true; }
            prev = pnt;
          }
        }
      }
    }
    if (br.tunnels) for (const [u, v] of br.tunnels) { const A = at(u), B = at(v); clipLine([[-A[1] / UPD, A[0] / UPD], [-B[1] / UPD, B[0] / UPD]], ch, CS, (p, q) => { berm(bt, p, q, R, cols); placed = true; }); }
    if (placed) { const [x, z] = at(.5); ch.pois.push({ n: br.n, t: 'bridge', x: Math.min(Math.max(x, ch.x0), ch.x0 + CS), y: 0, z: Math.min(Math.max(z, ch.z0), ch.z0 + CS), f: br.f }); }
  }
  /* tunnels */
  for (const tu of TUNNELS) clipLine([tu.a, tu.b], ch, CS, (p, q) => { if (floorY((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) > -60) return; if (tu.k === 'immersed') berm(bt, p, q, R, cols); ch.pois.push({ n: tu.n, t: 'tunnel', x: (p[0] + q[0]) / 2, y: floorY((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), z: (p[1] + q[1]) / 2, f: tu.f }); });
  /* cables and pipelines */
  for (const cb of CABLES) clipLine(cb.pts, ch, CS, (p, q) => { seabedLine(bt, p, q, cb.k === 'pipe' ? 55 : 4, cb.k === 'pipe' ? '#6a6a62' : '#2a2a2a'); ch.pois.push({ n: cb.n, t: 'cable', x: (p[0] + q[0]) / 2, y: floorY((p[0] + q[0]) / 2, (p[1] + q[1]) / 2), z: (p[1] + q[1]) / 2, f: cb.k === 'pipe' ? PIPE_FACT : CABLE_FACT }); });
  /* static fishing gear: gillnets, longlines and ghost nets */
  for (const f of FISHERIES) if (rgnBox(f.box, lat, lon)) {
    if (f.g === 'gillnet' && d < 90 && R() < .35) { const s = spot(4); if (!s) continue; const [x, fy, z] = s, a = R() * TAU, len = 2600, h = Math.min(500, -fy - 60); const P = [], I = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, px = x + Math.cos(a) * (t - .5) * len, pz = z + Math.sin(a) * (t - .5) * len, py = floorY(px, pz); P.push(px, py, pz, px, py + h, pz); if (i < 12) { const b = i * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } addTo(bt, SPHL, { t: [px, py + h, pz], s: [18, 14, 18], col: C('#e8782a'), mat: 28 }); }
      addTo(bt, { P, I, N: normalsOf(P, I) }, { col: C('#5a7a6a'), mat: 27 }); ch.nets.push({ k: 'gillnet', x, z, a, len, y0: fy, y1: fy + h, n: f.n }); ch.pois.push({ n: 'Gillnet', t: 'net', x, y: fy, z, f: FISH_FACTS.gillnet }); }
    if (f.g === 'ghost' && R() < .3) { const x = ch.x0 + R() * CS, z = ch.z0 + R() * CS, y = -80 - R() * 300; if (floorY(x, z) < y - 200) { ch.nets.push({ k: 'ghost', x, z, y, r: 420, n: f.n }); ch.pois.push({ n: 'Ghost net', t: 'net', x, y, z, f: FISH_FACTS.ghost }); } }
    if (f.g === 'longline' && d > 200 && R() < .45) { /* mainline at the surface with floats; branch lines with baited hooks */
      const a = R() * TAU, x0 = ch.x0 + R() * CS, z0 = ch.z0 + R() * CS, len = CS * 1.6, deep = f.circle ? toLocalY(40) : toLocalY(120);
      cyl(bt, [x0 - Math.cos(a) * len / 2, -30, z0 - Math.sin(a) * len / 2], [x0 + Math.cos(a) * len / 2, -30, z0 + Math.sin(a) * len / 2], 2.5, '#e8e8d8', 28, 4);
      for (let i = 0; i < 9; i++) { const t = (i + .5) / 9 - .5, hx = x0 + Math.cos(a) * t * len, hz = z0 + Math.sin(a) * t * len, hy = deep * (.7 + R() * .3);
        if (i % 3 === 0) addTo(bt, SPHL, { t: [hx, -10, hz], s: [40, 40, 40], col: C('#e8782a'), mat: 28 }); else { cyl(bt, [hx, -30, hz], [hx, hy, hz], 1.5, '#d8d8c8', 28, 4); addTo(bt, SPHL, { t: [hx, hy - 8, hz], s: [7, 14, 7], col: C('#c8b090'), mat: 28 }); ch.hooks.push({ x: hx, y: hy - 8, z: hz, circle: !!f.circle, n: f.n }); } }
      ch.pois.push({ n: 'Longline', t: 'net', x: x0, y: -30, z: z0, f: FISH_FACTS.longline + (f.circle ? ' ' + FISH_FACTS.circle : '') });
    }
  }
}

/* ================= VESSELS ================= */
const fishAt = (la, lo) => FISHERIES.filter(f => rgnBox(f.box, la, lo));
export function shipsTick(dt) {
  OCN.ships = OCN.ships || [];
  const p = $s.OP, lat = -p.z / UPD, lon = wrapLon(p.x / UPD), d = depthAt(lat, lon);
  OCN.shT = (OCN.shT || 0) - dt;
  if (OCN.shT <= 0) {
    OCN.shT = 1.5;
    /* cargo ships on nearby lanes */
    if (OCN.ships.filter(s => s.big).length < 2) for (const ln of LANES) {
      const nl = nearLine(ln.pts, p.x, p.z); if (nl.d > 5000) continue;
      if (Math.random() > ln.traffic * .025) continue;
      const k = ln.mix[Math.floor(Math.random() * ln.mix.length)], S = SHIPS[k], fwd = Math.random() < .5 ? 1 : -1, dir = nl.dir + (fwd < 0 ? Math.PI : 0), off = (fwd > 0 ? 1 : -1) * (300 + Math.random() * 1800);
      const back = 26000, x = nl.x - Math.cos(dir) * back - Math.sin(dir) * off, z = nl.z - Math.sin(dir) * back + Math.cos(dir) * off;
      OCN.ships.push({ k, v: Math.floor(Math.random() * 4), x, z, yaw: dir, spd: S.kn * 51.4, L: S.L * 100, B: S.B * 100, D: -toLocalY(S.D), big: 1, lane: ln.n, life: 0, sndT: 0 }); break;
    }
    /* fishing boats in their grounds */
    const fs = fishAt(lat, lon);
    if (OCN.ships.filter(s => !s.big).length < 3) for (const f of fs) {
      if (f.g === 'trawl' && d < 600 && Math.random() < .12) { const a = Math.random() * TAU, r = 9000; OCN.ships.push({ k: 'trawl', v: Math.floor(Math.random() * 4), x: p.x - Math.cos(a) * r, z: p.z - Math.sin(a) * r, yaw: a + (Math.random() - .5) * .6, spd: SHIPS.trawl.kn * 51.4, L: 3200, B: 900, D: -toLocalY(4.5), ted: !!f.ted, fish: f.n, life: 0, sndT: 0 }); break; }
      if (f.g === 'seine' && Math.random() < .05) { const a = Math.random() * TAU, r = 7000; OCN.ships.push({ k: 'seine', v: Math.floor(Math.random() * 3), x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r, yaw: a + 1.6, spd: SHIPS.seine.kn * 51.4, L: 7500, B: 1400, D: -toLocalY(7), fish: f.n, life: 0, sndT: 0 }); break; }
    }
    /* small boats along tropical and subtropical coasts */
    if (d < 60 && Math.abs(lat) < 35 && OCN.ships.filter(s => s.k === 'panga').length < 1 && Math.random() < .08) { const a = Math.random() * TAU; OCN.ships.push({ k: 'panga', v: Math.floor(Math.random() * 4), x: p.x - Math.cos(a) * 12000, z: p.z - Math.sin(a) * 12000 + (Math.random() - .5) * 3000, yaw: a, spd: SHIPS.panga.kn * 51.4, L: 750, B: 200, D: 45, life: 0, sndT: 0 }); }
  }
  for (const s of OCN.ships) {
    s.life += dt; const fx = Math.cos(s.yaw), fz = Math.sin(s.yaw);
    if (s.k === 'panga') s.yaw += Math.sin(s.life * .4) * .08 * dt; if (s.k === 'trawl') s.yaw += Math.sin(s.life * .05) * .03 * dt;
    if (s.k === 'seine') s.yaw += .04 * dt; /* purse seiners circle the school */
    s.x += fx * s.spd * dt; s.z += fz * s.spd * dt;
    /* noise: big ships rumble with blade-rate beats; small boats whine */
    if ((s.sndT -= dt) <= 0) { s.sndT = s.k === 'panga' ? 1.2 : 2.2; snd(s.k === 'panga' ? 'outboard' : s.big ? 'shipNoise' : 'fishBoat', [s.x - fx * s.L * .45, -s.D * .6, s.z - fz * s.L * .45], { src: 'vessel' }); }
    /* foam at the bow and stern, and propeller wash bubbles */
    if (Math.random() < dt * (s.big ? 6 : 3)) { (OCN.fx = OCN.fx || []).push({ k: 'foam', x: s.x + fx * s.L * .5, y: 0, z: s.z + fz * s.L * .5, s0: s.B * .3, s1: s.B * 1.2, t: 0, T: 4 }); OCN.fx.push({ k: 'foam', x: s.x - fx * s.L * .5, y: 0, z: s.z - fz * s.L * .5, s0: s.B * .4, s1: s.B * 1.6, t: 0, T: 7 }); }
    const dp = Math.hypot(s.x - p.x, s.z - p.z);
    if (dp < 6000 && Math.random() < dt * 8) ppEmit(0, s.x - fx * s.L * .5, -s.D * .6, s.z - fz * s.L * .5, 4, { r: s.B * .3, s: 1.5 });
    /* first sighting: add to the places discovered */
    if (dp < s.L * .5 + 3500 && !s.seen) { s.seen = 1; const S = SHIPS[s.k], key = S.n + (s.lane ? ' · ' + s.lane : s.fish ? ' · ' + s.fish : ''); if (!OCN.disc.find(q => q.n === key)) { OCN.disc.push({ n: key, t: 'ship', lat: -s.z / UPD, lon: wrapLon(s.x / UPD) }); } ocTip(null, s.lane ? `A ${S.n.toLowerCase()} passes overhead on the ${s.lane} shipping route. ${SHIP_FACTS[s.k] || ''}` : s.k === 'trawl' ? `A trawler is dragging its net nearby. ${s.ted ? FISH_FACTS.ted : FISH_FACTS.trawl}` : s.k === 'seine' ? FISH_FACTS.seine : FISH_FACTS.panga); }
  }
  OCN.ships = OCN.ships.filter(s => Math.hypot(s.x - p.x, s.z - p.z) < 60000 && s.life < 240);
  hazards(dt);
}

/* where a trawl net is: towed behind and below the boat, near the bottom on the shelf */
function netPose(s) { const fx = Math.cos(s.yaw), fz = Math.sin(s.yaw), tow = 9000, x = s.x - fx * tow, z = s.z - fz * tow, fl = floorY(x, z); return { x, z, y: Math.max(fl + 600, toLocalY(120)), fx, fz }; }

/* ================= HAZARDS ================= */
function hazards(dt) {
  const p = $s.OP, c = OCN.caught;
  if (c) { holdCaught(dt); return; }
  if ((OCN.freeT || 0) > 0) return;
  for (const s of OCN.ships) {
    const fx = Math.cos(s.yaw), fz = Math.sin(s.yaw), dx = p.x - s.x, dz = p.z - s.z, lx = dx * fx + dz * fz, lz = -dx * fz + dz * fx;
    /* hull and propeller strikes */
    if (Math.abs(lx) < s.L / 2 + p.size && Math.abs(lz) < s.B / 2 + p.size && p.y > -s.D - p.size) {
      const prop = lx < -s.L * .38 && p.y > -s.D * .95;
      if (OCN.hitT === undefined || OCN.hitT <= 0) { OCN.hitT = 2; $s.OP.hp -= prop ? (s.k === 'panga' ? 35 : 45) : 15; OCN.flash = .7; snd('pHurt', 'self');
        ocTip(null, prop ? 'Propeller strike! Boat propellers are one of the biggest dangers to sea turtles near the surface. Dive when you hear an engine coming.' : 'Bumped by a hull! Stay deeper when ships pass overhead.'); }
      p.vx += -fz * Math.sign(lz || 1) * 260; p.vz += fx * Math.sign(lz || 1) * 260; p.vy -= 120;
    }
    /* trawl nets: swimming into the mouth means being caught */
    if (s.k === 'trawl') { const n = netPose(s), qx = p.x - n.x, qz = p.z - n.z, along = -(qx * n.fx + qz * n.fz), side = Math.abs(-qx * n.fz + qz * n.fx), up = Math.abs(p.y - n.y);
      if (along > 0 && along < 4200 && side < 900 * (1 - along / 4200 * .8) && up < 500) catchTurtle({ k: 'trawl', s, ted: s.ted, deep: localToReal(n.y) }); }
    /* purse seine: the circling net */
  }
  if (OCN.hitT > 0) OCN.hitT -= dt;
  for (const ch of nearChunksOf(p.x, p.z)) {
    for (const n of ch.nets || []) {
      if (n.k === 'gillnet') { const qx = p.x - n.x, qz = p.z - n.z, along = qx * Math.cos(n.a) + qz * Math.sin(n.a), side = -qx * Math.sin(n.a) + qz * Math.cos(n.a); if (Math.abs(along) < n.len / 2 && Math.abs(side) < p.size + 25 && p.y > n.y0 && p.y < n.y1) catchTurtle({ k: 'gillnet', n }); }
      else if (n.k === 'ghost' && Math.hypot(p.x - n.x, p.y - n.y, p.z - n.z) < n.r + p.size) catchTurtle({ k: 'ghost', n });
    }
  }
}
const nearChunksOf = (x, z) => { const o = []; for (const ch of OCN.chunks.values()) if (Math.abs(ch.x0 + 1200 - x) < 3600 && Math.abs(ch.z0 + 1200 - z) < 3600) o.push(ch); return o; };
/* longline bait: biting it means being hooked (called from Eat) */
export function nearestHook(p, reach) { let best = null, bd = reach; for (const ch of nearChunksOf(p.x, p.z)) for (const h of ch.hooks || []) { const d = Math.hypot(h.x - p.x, h.y - p.y, h.z - p.z); if (d < bd) { bd = d; best = h; } } return best; }
export function biteHook(h) { $s.OP.hp -= h.circle ? 8 : 22; OCN.flash = .6; snd('pHurt', 'self'); catchTurtle({ k: 'hook', h }); }

function catchTurtle(c) {
  if (OCN.caught || (OCN.freeT || 0) > 0) return; const p = $s.OP;
  OCN.caught = { ...c, t: 0, prog: 0, x: p.x, y: p.y, z: p.z }; $s.ODRIFT = false; snd('pHurt', 'self');
  const msg = c.k === 'trawl' ? (c.ted ? 'Caught in a shrimp trawl! Swim toward the grid: a turtle excluder device will guide you out.' : 'Caught in a trawl net! Tap Dash (Space) again and again to struggle free before your air runs out.')
    : c.k === 'hook' ? (c.h.circle ? 'Hooked on a longline! It is a circle hook, caught in your jaw. Struggle (tap Dash) or wait for the crew to cut you free.' : 'Hooked on a longline! Tap Dash again and again to pull free.')
      : c.k === 'ghost' ? 'Tangled in a ghost net! Tap Dash again and again to wriggle free.' : 'Tangled in a gillnet! Tap Dash again and again to wriggle free before your air runs out.';
  ocTip(null, msg, 5);
}
function holdCaught(dt) {
  const c = OCN.caught, p = $s.OP; c.t += dt;
  /* held in place (or dragged along with the trawl) */
  if (c.k === 'trawl' && OCN.ships.includes(c.s)) { const n = netPose(c.s); c.x = n.x - n.fx * 3400; c.y = n.y; c.z = n.z - n.fz * 3400; }
  p.x += (c.x - p.x) * Math.min(1, dt * 4); p.y += (c.y - p.y) * Math.min(1, dt * 4); p.z += (c.z - p.z) * Math.min(1, dt * 4); p.vx *= .5; p.vy *= .5; p.vz *= .5;
  const struggle = keyPress(); if (struggle) { c.prog += c.k === 'ghost' ? .07 : .1; p.en = Math.max(0, p.en - 4); }
  let free = c.prog >= 1, why = 'You struggled free!';
  if (c.k === 'trawl' && c.ted && c.t > 3) { free = true; why = 'You slipped out through the turtle excluder device (TED) escape hatch. That is exactly what it is for.'; }
  if (c.k === 'hook' && c.h.circle && c.t > 9) { free = true; why = 'The crew hauled in the line and cut you free with a dehooker, as the rules for this fishery require.'; }
  if (c.k === 'trawl' && !c.ted && c.t > 25) { free = true; const bends = c.deep > 20; if (bends) { p.hp -= 25; why = `The net was hauled up and the crew released you, but coming up fast from ${Math.round(c.deep)} m gave you decompression sickness (the bends). Scientists only discovered turtles get the bends in 2014, from turtles caught in nets.`; } else why = 'The crew hauled the net up, untangled you and put you back in the sea.'; }
  if (free) { OCN.caught = null; OCN.freeT = 6; p.vx += (Math.random() - .5) * 300; p.vz += (Math.random() - .5) * 300; ocTip(null, why, 5); }
}
let lastDash = false;
function keyPress() { const now = !!(keys.Space || keys.ShiftLeft || keys.ShiftRight || sprintBtn); const edge = now && !lastDash; lastDash = now; return edge; }
export function humanTimers(dt) { if (OCN.freeT > 0) OCN.freeT -= dt; }

/* ================= DRAWING ================= */
export function drawShips(R, E, under) {
  if (!OCN.ships) return;
  for (const s of OCN.ships) {
    const dx = s.x - E[0], dz = s.z - E[2]; if (Math.hypot(dx, dz) > (under ? 7000 : 14000) + s.L / 2) continue;
    const n = node(...R(s.x, 0, s.z), -s.yaw, s.k === 'panga' ? Math.sin(s.life * 3) * .03 : 0, s.k === 'panga' ? .06 : 0);
    part(shipMesh(s.k, s.v), n, 0, 0, 0, 0, 0, 0, 1, 1, 1);
    if (s.k === 'trawl') { const q = netPose(s); const nn = node(...R(q.x, q.y, q.z), -s.yaw, 0, 0); part(netMesh(s.ted), nn, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      for (const sd of [-1, 1]) { const a = R(s.x - Math.cos(s.yaw) * s.L * .45, -50, s.z - Math.sin(s.yaw) * s.L * .45), b = R(q.x - Math.sin(s.yaw) * sd * 700, q.y, q.z + Math.cos(s.yaw) * sd * 700); warp(a, b); } }
  }
  for (const ch of OCN.chunks.values()) for (const n of ch.nets || []) if (n.k === 'ghost') part(ghostMesh(), node(...R(n.x, n.y, n.z), n.x * .001, 0, 0), 0, 0, 0, 0, 0, 0, 1, 1, 1);
}
let WARPM = null;
function warp(a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if (!WARPM) { if (!BOXR) prims(); const bt = batch(); addTo(bt, BOXR, { col: [1, 1, 1], mat: 28 }); WARPM = bake(bt); G3.perm.push(...WARPM); } const yaw = Math.atan2(dz, dx), pitch = Math.atan2(dy, Math.hypot(dx, dz)); part(WARPM, node((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, -yaw, 0, pitch), 0, 0, 0, 0, 0, 0, L, 3, 3, [.15, .15, .15]); }

/* ================= MAP ================= */
export function mapHuman(g, X, Y, ppd) {
  g.save(); g.lineWidth = Math.max(1, Math.min(3, ppd * .08));
  g.strokeStyle = 'rgba(255,210,122,.45)'; g.setLineDash([6, 5]);
  for (const ln of LANES) { g.beginPath(); ln.pts.forEach(([la, lo], i) => { const x = X(lo), y = Y(la); if (i && Math.abs(lo - ln.pts[i - 1][1]) > 180) g.moveTo(x, y); else if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
  g.setLineDash([]);
  if (ppd > 6) {
    g.fillStyle = 'rgba(255,140,80,.55)'; for (const f of OILFIELDS) { const [a, b, c, d] = f.box; g.fillRect(X(c), Y(b), (d - c) * ppd, (b - a) * ppd); }
    g.fillStyle = 'rgba(160,230,255,.6)'; for (const w of WINDFARMS) { const [a, b, c, d] = w.box; g.fillRect(X(c), Y(b), Math.max(3, (d - c) * ppd), Math.max(3, (b - a) * ppd)); }
    g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 3; for (const br of BRIDGES) { g.beginPath(); g.moveTo(X(br.a[1]), Y(br.a[0])); g.lineTo(X(br.b[1]), Y(br.b[0])); g.stroke(); }
    g.setLineDash([3, 3]); for (const tu of TUNNELS) { g.beginPath(); g.moveTo(X(tu.a[1]), Y(tu.a[0])); g.lineTo(X(tu.b[1]), Y(tu.b[0])); g.stroke(); } g.setLineDash([]);
  }
  g.restore();
}

/* test hook: place a vessel near the turtle, or list nearby structures */
window.__hum = {
  ship(k, ahead = 9000, side = 0, opts = {}) { OCN.ships = OCN.ships || []; const p = $s.OP, S = SHIPS[k], a = p.yaw; const s = { k, v: 0, x: p.x + Math.cos(a) * ahead - Math.sin(a) * side, z: p.z + Math.sin(a) * ahead + Math.cos(a) * side, yaw: a + Math.PI, spd: S.kn * 51.4, L: S.L * 100, B: S.B * 100, D: -toLocalY(S.D), big: 'ctbrv'.includes(k) ? 1 : 0, life: 0, sndT: 0, ...opts }; OCN.ships.push(s); return s; },
  ships: () => (OCN.ships || []).map(s => ({ k: s.k, d: Math.round(Math.hypot(s.x - $s.OP.x, s.z - $s.OP.z)), lane: s.lane })),
  near: () => { const o = []; for (const ch of OCN.chunks.values()) { for (const r of ch.rigs || []) o.push(r[2]); for (const q of ch.pois) if (['bridge', 'tunnel', 'cable', 'net', 'rig', 'wind'].includes(q.t)) o.push(q.t + ':' + q.n); } return [...new Set(o)]; },
  rig: () => { for (const ch of OCN.chunks.values()) for (const r of ch.rigs || []) return r; return null; },
  caught: () => OCN.caught && { k: OCN.caught.k, prog: OCN.caught.prog, t: OCN.caught.t },
  fy: (x, z) => floorY(x, z),
};
