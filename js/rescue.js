/* First Tide - rescue.js
   The rescue cut scene, shown when the turtle runs out of health and still has rescues left:
     1. at sea: a rescue boat finds the weak turtle floating at the surface and two volunteers lift it aboard
     2. the sea turtle hospital: vets examine and clean it on the treatment table, then it recovers in a rehab tank
     3. back where it was found: a volunteer lowers it over the side and it swims away
   Real stranding networks work this way: injured, sick or cold-stunned turtles are collected, treated and released. */
import { $s } from './state.js';
import { TAU, UPD, clamp, esc, rnd, rngS, wrapLon } from './config.js';
import { modelFor } from './gltf.js';
import { BOXR, G3, SPHL, addTo, bake, batch, child, deform, gl, lin, loft, node, part, prims, ring, rot3, SPHQ, useProg } from './engine-webgl.js';
import { OCN, floorY, fxSplash, ppEmit } from './world-ocean.js';
import { snd } from './audio-vox.js';

const RC = h => lin(h);
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const T1 = 7.6, T2 = 16.2, TEND = 25.2; /* shot boundaries in seconds */
const HOSP_Y = 4200; /* the hospital set is built high above the sea, so its closed room hides the ocean */
let CUT = null;

/* ---------- people: posable figures with real proportions (forward +x, up +y, 1 unit = 1 cm, about 170 cm tall) ---------- */
const PEOPLE = {};
let PEOPLE_TINT; /* indoor light on people (the hospital is lit by its ceiling panels, not the open sun) */
const bp = (m, n, lx, ly, lz, ry, rx, rz) => part(m, n, lx || 0, ly || 0, lz || 0, ry || 0, rx || 0, rz || 0, 1, 1, 1, PEOPLE_TINT);
const SKIN = 30, CLOTH = 31, STEEL = 32, RUBBER = 33, HAIR = 37, GLASS = 38;
function sphere(b, t, sc, c, mat, R) { addTo(b, SPHL, { t, s: sc, col: c, mat, R }); }
function tube(b, pts, c, mat, seg = 10, caps = true) { addTo(b, loft(pts.map(p => ring(p[0], p[1], p[2], p[4] ?? p[3], p[3])), seg, caps), { col: c, mat }); }
/* a 5 x 7 pixel font, enough for name badges */
const FONT = { D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'], ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'] };
/* badge text on a card facing +x, centred at (x, y, z): reads left to right for someone looking at the wearer */
function badgeText(b, text, x, y, z, px, col) {
  const cw = 6 * px, w0 = text.length * cw - px;
  for (let k = 0; k < text.length; k++) { const g = FONT[text[k]] || FONT[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') addTo(b, BOXR, { t: [x, y + (3 - r) * px, z + w0 / 2 - k * cw - c * px - px / 2], s: [.12, px * 1.02, px * 1.02], col, mat: CLOTH }); }
}
/* the head, facing +x, sculpted as one smooth surface: a head-shaped ellipsoid displaced by the forehead and brow, eye sockets,
   cheekbones, nose, lips, a jaw that narrows to the chin. Hair is a second shell that covers only the scalp. */
const gss = (v, c, s) => Math.exp(-((v[0] - c[0]) ** 2 / (s[0] * s[0]) + (v[1] - c[1]) ** 2 / (s[1] * s[1]) + (v[2] - c[2]) ** 2 / (s[2] * s[2])));
function unitSphere(nLat = 30, nLon = 32) { const rs = []; for (let i = 0; i <= nLat; i++) { const a = -Math.PI / 2 + i / nLat * Math.PI, r = Math.max(.001, Math.cos(a)); rs.push(ring(0, Math.sin(a), 0, r, r)); } return loft(rs, nLon, false); }
function headShape(f) {
  return (x, y, z) => {
    const l = Math.hypot(x, y, z) || 1, d = [x / l, y / l, z / l];
    let rx = 9.5, ry = 11.4, rz = 7.6;
    if (d[1] < 0) { const k = Math.min(1, -d[1] * 1.25); rz *= 1 - .2 * k * k; rx *= 1 - .05 * k; } /* jaw narrows toward the chin */
    if (d[1] > .55) ry *= 1.02;
    let P = [d[0] * rx, d[1] * ry, d[2] * rz];
    const fr = Math.max(0, d[0]);
    let push = 0;
    push += 1.0 * gss(d, [.78, .26, 0], [.22, .1, .5]) * fr;            /* brow ridge */
    push -= 1.0 * gss(d, [.86, .06, .36], [.12, .09, .14]);                /* eye sockets */
    push -= 1.0 * gss(d, [.86, .06, -.36], [.12, .09, .14]);
    push += .8 * gss(d, [.64, -.12, .6], [.2, .15, .2]);                 /* cheekbones */
    push += .8 * gss(d, [.64, -.12, -.6], [.2, .15, .2]);
    push += 1.35 * gss(d, [.97, -.18, 0], [.11, .15, .075]) * Math.max(0, 1 - Math.max(0, d[1] - .02) * 4); /* nose */
    push += .7 * gss(d, [.95, -.3, 0], [.1, .06, .16]);                  /* nose tip and nostrils */
    push += .2 * gss(d, [.94, -.585, 0], [.1, .045, .24]) - .2 * gss(d, [.96, -.47, 0], [.08, .06, .045]);  /* lip base, philtrum groove */
    push += .25 * gss(d, [.92, -.68, 0], [.1, .045, .2]) - .25 * gss(d, [.9, -.75, 0], [.1, .03, .2]);  /* lip base, groove under the lower lip */
    push -= .2 * gss(d, [.94, -.625, 0], [.08, .02, .25]);                /* mouth line */
    push += .9 * gss(d, [.82, -.86, 0], [.2, .11, .3]);                /* chin */
    push -= .8 * gss(d, [.55, -.35, .7], [.2, .2, .2]) + .8 * gss(d, [.55, -.35, -.7], [.2, .2, .2]); /* soft cheeks under the cheekbones */
    push -= 1.2 * gss(d, [-.1, -.85, 0], [.5, .2, .6]);                   /* under the jaw toward the neck */
    return [(P[0] + d[0] * push) * f, (P[1] + d[1] * push) * f, (P[2] + d[2] * push) * f];
  };
}
function buildHead(b, L, C, skin, hair) {
  const f = L.female ? .95 : 1, hs = headShape(f), lip = C(L.lips || (L.female ? '#b9786a' : '#a86a5a')), cheek = C(L.blush || L.skin), iris = C(L.eyes || '#4a3424');
  /* skin: a touch of colour on the cheeks and lips */
  addTo(b, deform(unitSphere(), hs), { col: (px, py, pz) => { const d = [px / 9.5, py / 11.4, pz / 7.6]; const lp = 0 * gss(d, [.94, -.625, 0], [.12, .08, .26]), ck = gss(d, [.7, -.18, .55], [.22, .2, .25]) + gss(d, [.7, -.18, -.55], [.22, .2, .25]);
    const s0 = skin, c1 = cheek, l1 = lip, ml = 1; return [ml * (s0[0] + (c1[0] - s0[0]) * Math.min(1, ck) * .6 + (l1[0] - s0[0]) * Math.min(1, lp * 1.3)), ml * (s0[1] + (c1[1] - s0[1]) * Math.min(1, ck) * .6 + (l1[1] - s0[1]) * Math.min(1, lp * 1.3)), ml * (s0[2] + (c1[2] - s0[2]) * Math.min(1, ck) * .6 + (l1[2] - s0[2]) * Math.min(1, lp * 1.3))]; }, mat: SKIN });
  for (const sd of [-1, 1]) {
    addTo(b, deform(unitSphere(10, 12), (x, y, z) => [x * 1.55 - Math.max(0, x) * .5, y * 2.9, z * .7 + (x < 0 ? Math.abs(x) * .3 : 0)]), { t: [-1.2 * f, -.4 * f, sd * 7.45 * f], col: skin, mat: SKIN }); /* ears */
    const ez = sd * 2.95 * f, ex = 7.3 * f, ey = .75 * f;
    sphere(b, [ex, ey, ez], [1.25, 1.22, 1.28], C('#f1eee8'), GLASS); /* eyeball */
    sphere(b, [ex + 1.08, ey - .08, ez], [.2, .6, .6], iris, GLASS); sphere(b, [ex + 1.2, ey - .08, ez], [.1, .27, .27], C('#0c0806'), GLASS); /* iris and pupil */
    sphere(b, [ex + 1.27, ey + .14, ez + .16], [.05, .09, .09], C('#ffffff'), 39); /* catchlight */
    sphere(b, [ex + .14, ey + .62, ez], [1.28, .5, 1.36], skin, SKIN); sphere(b, [ex + .08, ey - .84, ez], [1.12, .28, 1.22], skin, SKIN); /* upper and lower lids */
    addTo(b, loft([0, 1, 2, 3, 4].map(k => { const u = k / 4 * 2 - 1; return ring(ex + 1.05 - u * u * .45, ey + .58 + (1 - u * u) * .12 + (u * sd > .5 ? .1 : 0), ez + u * 1.25, .1, .14); }), 5, true), { col: C('#140e0a'), mat: HAIR }); /* upper lash line */
    addTo(b, deform(loft([0, 1, 2, 3, 4].map(k => ring((9.1 - k * .42) * f, (3 + Math.sin(k / 4 * Math.PI) * .42 - k * .05) * f, sd * (1.3 + k * 1.05) * f, .22, .5 - k * .05)), 6, true), (x, y, z) => [x, y, z]), { col: hair, mat: HAIR }); /* brows */
  }
  /* lips: a cupid's-bow upper lip and a fuller lower lip, built along the curve of the face, with a dark seam and soft corners */
  const surf = (dy, z) => { const l = Math.hypot(.94, dy, z / 7.6), dd = [.94 / l, dy / l, (z / 7.6) / l]; return hs(dd[0] * 9.5, dd[1] * 9.5, dd[2] * 9.5); };
  const W = (L.female ? 2.35 : 2.6) * f, up = [], lo = [], seam = [];
  for (let k = 0; k <= 12; k++) { const u = k / 12 * 2 - 1, z = u * W, e = 1 - u * u, bow = .16 * Math.exp(-Math.pow((Math.abs(u) - .28) / .16, 2)) - .1 * Math.exp(-u * u / .01);
    const pU = surf(-.585, z), pL = surf(-.68, z), pS = surf(-.625, z);
    up.push(ring(pU[0] + .02 + .2 * e, pU[1] + .02 + bow * .8, z, .08 + .27 * Math.pow(e, .7), .14 + .26 * Math.pow(e, .7)));
    lo.push(ring(pL[0] + .02 + .26 * e, pL[1] + .1, z, .09 + .36 * Math.pow(e, .6), .16 + .32 * Math.pow(e, .6)));
    seam.push(ring(pS[0] + .1 + .14 * e, pS[1], z, .055, .1)); }
  addTo(b, loft(up, 10, true), { col: [lip[0] * .92, lip[1] * .86, lip[2] * .86], mat: CLOTH }); addTo(b, loft(lo, 10, true), { col: lip, mat: CLOTH });
  addTo(b, loft(seam, 6, true), { col: [lip[0] * .32, lip[1] * .2, lip[2] * .2], mat: CLOTH });
  /* nostrils and the soft wings of the nose */
  for (const sd of [-1, 1]) { const pn = surf(-.33, sd * .95); sphere(b, [pn[0] - .05, pn[1] - .22, sd * .62], [.26, .12, .24], [skin[0] * .4, skin[1] * .32, skin[2] * .3], SKIN); }
  const st = L.hairStyle || 'short';
  if (st === 'long' || st === 'bun' || st === 'short' || st === 'pony') {
    /* the hair shell follows the head 0.7-1.2 cm out, only over the scalp: a hairline across the forehead, above the ears, down to the nape */
    const hairline = d => { const th = d[0] >= 0 ? .16 + (.66 - .16) * Math.pow(Math.min(1, d[0] / .92), 1.6) : .16 + (-.6 - .16) * Math.min(1, -d[0] / .55); return d[1] > th; };
    addTo(b, deform(unitSphere(), (x, y, z) => { const l = Math.hypot(x, y, z) || 1, d = [x / l, y / l, z / l], p = hs(x, y, z); const on = hairline(d), off = on ? (st === 'short' ? .7 : 1.05) + Math.max(0, d[1]) * (st === 'short' ? .3 : .6) : -3;
      return [p[0] + d[0] * off, p[1] + d[1] * off, p[2] + d[2] * off]; }), { col: (px, py, pz) => { const pt = Math.abs(pz) < .35 && px > -2 && py > 7 ? .78 : 1; return [hair[0] * pt, hair[1] * pt, hair[2] * pt]; }, mat: HAIR });
  }
  if (st === 'long') {
    addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 12, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 2.3 + Math.cos(a) * .7 * Math.cos(y * TAU), Math.sin(y * TAU) * .7, Math.sin(a) * 2.3 + Math.sin(a) * .7 * Math.cos(y * TAU)]; }), { t: [-9.6 * f, -4.6, 0], R: rot3(0, 0, Math.PI / 2 - .5), col: C('#1c1a1a'), mat: RUBBER }); /* hair tie */
    sphere(b, [-9.2 * f, -3.4, 0], [2.6, 3.6, 3.4], hair, HAIR);
  }
  if (st === 'bun') { sphere(b, [-10.4, 5.5, 0], [4.4, 4.6, 4.6], hair, HAIR); sphere(b, [-9, 5.2, 0], [2.2, 3.2, 3.6], hair, HAIR); }
  if (st === 'pony') tube(b, [[-10.2, 2, 0, 3.6], [-12.6, -6, 0, 3], [-13, -16, 0, 1.6]], hair, HAIR, 8);
  if (L.cap) { const c = C(L.cap); sphere(b, [-1, 6.2, 0], [10.7, 8.4, 8.9], c, CLOTH); addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .06, z]), { t: [9.8, 6, 0], s: [9, 9, 7.6], col: c, mat: CLOTH }); }
  if (L.surg) sphere(b, [-1, 5.5, 0], [10.9, 9, 9], C(L.surg), CLOTH);
  if (L.sunhat) { const c = C(L.sunhat); sphere(b, [-1, 6.6, 0], [10.6, 8.6, 8.9], c, CLOTH); addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .05, z]), { t: [-.5, 6.6, 0], s: [19, 19, 19], col: c, mat: CLOTH }); }
  if (L.glasses) { for (const sd of [-1, 1]) sphere(b, [9.3, 2.2, sd * 3], [.7, 2, 2.6], C('#0e1216'), GLASS); addTo(b, BOXR, { t: [10, 2.6, 0], s: [.6, .6, 2.2], col: C('#0e1216'), mat: STEEL }); for (const sd of [-1, 1]) addTo(b, BOXR, { t: [3.5, 2.9, sd * 7.4], s: [12, .7, .5], col: C('#0e1216'), mat: STEEL }); }
}
function personMeshes(L) {
  const key = JSON.stringify(L); if (PEOPLE[key]) return PEOPLE[key];
  if (!BOXR) prims();
  const C = c => RC(c), skin = C(L.skin), shirt = C(L.shirt), pants = C(L.pants), hair = C(L.hair), hand = L.gloves ? C(L.gloves) : skin, shoe = C(L.boots || L.shoes || '#2a2a2c'), F = !!L.female;
  const mk = f => { const b = batch(); f(b); const m = bake(b); G3.perm.push(...m); return m; };
  const M = {};
  /* torso from hips (y 0) to the base of the neck (y 63): [x, y, z, half-width, half-depth] */
  const TOR = F ? [[0, -2, 0, 16.2, 10.6], [0, 6, 0, 17.4, 11.4], [.5, 16, 0, 13.8, 9.6], [1, 25, 0, 13.6, 9.8], [1.6, 34, 0, 15.2, 11.2], [2.2, 42, 0, 16.2, 12.6], [1.5, 50, 0, 17, 11.2], [0, 56, 0, 16.4, 9.2], [0, 60.5, 0, 9, 7], [0, 62.5, 0, 5.4, 5]]
    : [[0, -2, 0, 16.5, 11], [0, 6, 0, 17.5, 11.8], [0, 16, 0, 15.5, 10.5], [.5, 24, 0, 14.8, 10.2], [1, 34, 0, 16.2, 11], [1.5, 44, 0, 18, 12], [1, 52, 0, 19.5, 11], [0, 58, 0, 18.5, 9.5], [0, 62, 0, 10, 7.5], [0, 64, 0, 6.5, 6]];
  M.sw = F ? 17.3 : 19.2; /* shoulder joint offset */
  M.torso = mk(b => {
    tube(b, TOR, shirt, CLOTH, 16);
    tube(b, [[0, -4, 0, TOR[0][3] + .3, TOR[0][4] + .2], [0, 4, 0, TOR[1][3] + .1, TOR[1][4] + .1]], pants, CLOTH, 16, false); /* waistband */
    if (L.vneck) tube(b, [[F ? 11.6 : 11.4, 50.5, 0, .25, .2], [F ? 10.9 : 10.8, 56, 0, 3.4, .2], [F ? 9.4 : 9.6, 60.6, 0, 5.6, .2]], skin, SKIN, 10);
    if (L.pocket) { addTo(b, BOXR, { t: [F ? 12.9 : 12.4, 39, -7], s: [.6, 9.5, 9], R: rot3(0, 0, -.14), col: C(L.shirt), mat: CLOTH }); addTo(b, BOXR, { t: [F ? 13.4 : 12.9, 43.6, -7], s: [.3, .4, 9], R: rot3(0, 0, -.14), col: C('#1f4f4c'), mat: CLOTH }); }
    if (L.pfd) { /* buoyancy vest: foam panels, buckles and reflective tape */
      const v = C(L.pfd); tube(b, [[0, 17, 0, 17.4, 12.4], [.8, 26, 0, 16.6, 12.4], [1.4, 36, 0, 18, 13.4], [1.8, 46, 0, 19.6, 14.2], [1.2, 54, 0, 20.4, 12.8], [0, 58, 0, 17, 10.8]], v, RUBBER, 16);
      for (const y of [24, 34, 44]) addTo(b, BOXR, { t: [13.6 + (y - 24) * .04, y, 0], s: [1.6, 2.2, 6.5], col: C('#1c1c1e'), mat: RUBBER });
      for (const y of [30, 40]) tube(b, [[0, y, 0, 17.8 + (y - 30) * .1, 13.2], [0, y + 2.5, 0, 17.9 + (y - 30) * .1, 13.3]], C('#d8dcd8'), STEEL, 16, false);
    }
    if (L.badge) { /* clip-on name badge: a white card with dark lettering on a steel clip */
      const bx = F ? 13.7 : 13.1, by = 47.5;
      addTo(b, BOXR, { t: [bx - .2, by, -7], s: [.5, 3.6, 11], col: C('#f8f8f4'), mat: CLOTH });
      addTo(b, BOXR, { t: [bx - .3, by + 2.6, -7], s: [.7, 1.8, 1.4], col: C('#c8ccd0'), mat: STEEL });
      if (typeof L.badge === 'string') badgeText(b, L.badge, bx + .12, by - .1, -7, .16, C('#1c2430'));
    }
    if (L.steth) { /* stethoscope around the neck */
      const pts = []; for (let k = 0; k <= 14; k++) { const a = -1.4 + k / 14 * 2.8; pts.push([Math.cos(a) * 9.5 + 2, 60 - Math.abs(Math.sin(a)) * 3, Math.sin(a) * 8.5, .55]); }
      tube(b, pts, C('#2a2a30'), RUBBER, 6, true);
      tube(b, [[10.5, 58, 6.5, .55], [12.6, 46, 5, .55], [13.2, 38, 2, .55]], C('#2a2a30'), RUBBER, 6, true); sphere(b, [13.4, 37, 1.6], [1.4, 2, 2], C('#c8ccd0'), STEEL);
    }
  });
  const thR = F ? .94 : 1;
  M.hip = mk(b => sphere(b, [0, 0, 0], [8.4 * thR, 8.4 * thR, 8.4 * thR], pants, CLOTH));
  M.thigh = mk(b => { tube(b, [[0, 0, 0, 8.2 * thR, 7.8 * thR], [.8, -20, 0, 7.1 * thR, 6.9 * thR], [0, -42, 0, 5.6 * thR, 5.6 * thR]], pants, CLOTH, 12); sphere(b, [0, -43, 0], [5.7 * thR, 5.7 * thR, 5.7 * thR], pants, CLOTH);
    if (L.cargo) addTo(b, BOXR, { t: [5.2, -22, 0], s: [1.2, 12, 9], col: C(L.pants), mat: CLOTH }); });
  M.shin = mk(b => {
    tube(b, [[0, 0, 0, 5.6 * thR], [-.8, -14, 0, 5.3 * thR, 5.5 * thR], [0, -38, 0, 4 * thR]], pants, CLOTH, 12);
    if (L.boots) tube(b, [[0, -16, 0, 6.2], [0, -40, 0, 5.6]], shoe, RUBBER, 12);
    sphere(b, [5, -44.5, 0], [12.2 * thR, 4.4, 5 * thR], shoe, RUBBER); addTo(b, BOXR, { t: [5, -48, 0], s: [24.5 * thR, 1.8, 9.2 * thR], col: C('#ecebe6'), mat: RUBBER });
  });
  const aR = F ? .85 : 1;
  M.shoulder = mk(b => sphere(b, [0, -1, 0], [5.6 * aR, 5.8 * aR, 5.5 * aR], shirt, CLOTH));
  M.upper = mk(b => { if (L.long) tube(b, [[0, 0, 0, 5.4 * aR], [0, -15, 0, 5.1 * aR], [0, -29, 0, 4.4 * aR]], shirt, CLOTH, 10); else { tube(b, [[0, 0, 0, 6 * aR], [0, -13, 0, 5.8 * aR]], shirt, CLOTH, 10); tube(b, [[0, -12, 0, 4.7 * aR], [0, -29, 0, 4.1 * aR]], skin, SKIN, 10); } sphere(b, [0, -29, 0], [4.3 * aR, 4.3 * aR, 4.3 * aR], L.long ? shirt : skin, L.long ? CLOTH : SKIN); });
  M.fore = mk(b => {
    tube(b, [[0, 0, 0, 4.2 * aR], [.6, -10, 0, 4.1 * aR, 3.8 * aR], [0, -24, 0, 2.9 * aR, 2.5 * aR]], L.long ? shirt : skin, L.long ? CLOTH : SKIN, 10);
    if (L.long) tube(b, [[0, -22, 0, 3.1, 2.6], [0, -25, 0, 2.8, 2.4]], skin, SKIN, 10);
    if (L.gloves) tube(b, [[0, -18, 0, 3.4 * aR, 2.9 * aR], [0, -25, 0, 3 * aR, 2.5 * aR]], hand, RUBBER, 10);
    if (L.watch) tube(b, [[0, -21, 0, 3.3, 2.8], [0, -23.2, 0, 3.3, 2.8]], C('#1c1e22'), RUBBER, 10);
    const hm = L.gloves ? RUBBER : SKIN, hs = F ? .84 : 1;
    sphere(b, [.6, -29.5, 0], [3.8 * hs, 5.2 * hs, 1.9 * hs], hand, hm);
    for (let f = 0; f < 4; f++) tube(b, [[(1.6 - f * 1.1 + .4) * hs, -33.5, -.2, .85 * hs], [(1.6 - f * 1.1 + .6) * hs, -38.5 + Math.abs(f - 1.5) * .8, -.6, .7 * hs]], hand, hm, 6);
    tube(b, [[2.6 * hs, -27.5, .8, 1.05 * hs], [4.8 * hs, -31.5, 1.8, .85 * hs]], hand, hm, 6);
  });
  if (L.hold) M.item = mk(b => {
    if (L.hold === 'clip') { addTo(b, BOXR, { t: [4.5, -33, 3.5], s: [23, 31, .8], R: rot3(0, .25, .35), col: C('#7a5a3a'), mat: CLOTH }); addTo(b, BOXR, { t: [4.6, -34, 4.1], s: [21, 27, .3], R: rot3(0, .25, .35), col: C('#f6f4ee'), mat: CLOTH });
      addTo(b, BOXR, { t: [4.3, -19.8, 3.4], s: [6, 2.4, 1.6], R: rot3(0, .25, .35), col: C('#b8bcc0'), mat: STEEL });
      for (let k = 0; k < 6; k++) addTo(b, BOXR, { t: [4.7, -24 - k * 3.6, 4.3], s: [14 - (k % 3) * 2.5, .5, .2], R: rot3(0, .25, .35), col: C('#3a4a6a'), mat: CLOTH }); }
    if (L.hold === 'fish') { sphere(b, [4, -38, 0], [9, 2.6, 1.4], C('#a8b4bc'), STEEL, rot3(0, 0, 1.2)); tube(b, [[2.5, -30, 0, .5], [5.5, -38, 0, .4]], C('#c8ccd0'), STEEL, 6); }
  });
  if (L.pen) M.pen = mk(b => tube(b, [[2.4, -31, .8, .45], [5.5, -41, 2.2, .4]], C('#1c2a4a'), RUBBER, 6));
  M.neck = mk(b => tube(b, [[0, 0, 0, 5.4 * (F ? .86 : 1), 5 * (F ? .88 : 1)], [.6, 9, 0, 4.9 * (F ? .86 : 1), 4.6 * (F ? .88 : 1)]], skin, SKIN, 10, false));
  M.head = mk(b => buildHead(b, L, C, skin, hair));
  if (L.hairStyle === 'long') { M.ponySeg = mk(b => addTo(b, loft([ring(-.5, 0, 0, .7), ring(-.3, 0, 0, .95), ring(0, 0, 0, 1), ring(.3, 0, 0, .95), ring(.5, 0, 0, .7)], 12, true), { col: hair, mat: 40 }));
    M.ponySegL = mk(b => addTo(b, loft([ring(-.5, 0, 0, .7), ring(-.3, 0, 0, .95), ring(0, 0, 0, 1), ring(.3, 0, 0, .95), ring(.5, 0, 0, .7)], 12, true), { col: [hair[0] * 1.35, hair[1] * 1.3, hair[2] * 1.22], mat: 40 })); }
  return PEOPLE[key] = M;
}
/* ---------- the ponytail: a chain of hair segments simulated with gravity and inertia, so it trails after head turns and steps ---------- */
const PONY_CLUMPS = (() => { const r = rngS(77), C = []; for (let k = 0; k < 13; k++) C.push({ a: r() * TAU, rho: k === 0 ? 0 : .3 + r() * .45, w: k === 0 ? .62 : .3 + r() * .2, ph: r() * 6, len: 11 - (k > 8 ? 2 + Math.floor(r() * 3) : k > 4 ? Math.floor(r() * 2) : 0), light: r() < .35 }); for (let k = 0; k < 5; k++) C.push({ a: r() * TAU, rho: .75 + r() * .3, w: .08, ph: r() * 6, len: 4 + Math.floor(r() * 7), light: r() < .5 }); return C; })();
const PONY_N = 11, PONY_SEG = 3.9, PONY_R = [2.9, 2.95, 2.85, 2.7, 2.5, 2.3, 2.05, 1.8, 1.5, 1.2, .85];
let CAM_E = [0, 0, 0];
function ponytail(M, look, head, tor) {
  const id = look.id || 'p', H = (CUT && (CUT.hair = CUT.hair || {}))[id] || (CUT && (CUT.hair[id] = { p: [], o: [], t: -1 }));
  if (!H) return;
  const E = CAM_E, w = v => [v[0] + E[0], v[1] + E[1], v[2] + E[2]];
  const a = w(child(head, -9.6, -5.2, 0).t), back = child(head, -1, 0, 0).t, hc = w(head.t), bk = [back[0] + E[0] - hc[0], back[1] + E[1] - hc[1], back[2] + E[2] - hc[2]];
  const dt = clamp(OCN.t - H.t, 0, .05), reset = !H.p.length || Math.hypot(a[0] - H.p[0][0], a[1] - H.p[0][1], a[2] - H.p[0][2]) > 60;
  H.t = OCN.t;
  if (reset) { H.p = []; H.o = []; for (let i = 0; i < PONY_N + 1; i++) { const q = [a[0] + bk[0] * i * 1.2, a[1] - i * PONY_SEG, a[2] + bk[2] * i * 1.2]; H.p.push(q); H.o.push(q.slice()); } }
  else if (dt > 0) {
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i], o = H.o[i], d = .985; for (let k = 0; k < 3; k++) { const v = (p[k] - o[k]) * d; o[k] = p[k]; p[k] += v; } p[1] -= 981 * dt * dt; }
  }
  /* constraints: fixed at the hair tie, fixed segment lengths, a little stiffness near the tie, and kept off the head and back */
  const tR = tor.R, tT = w(tor.t), toL = q => { const r = [q[0] - tT[0], q[1] - tT[1], q[2] - tT[2]]; return [tR[0] * r[0] + tR[3] * r[1] + tR[6] * r[2], tR[1] * r[0] + tR[4] * r[1] + tR[7] * r[2], tR[2] * r[0] + tR[5] * r[1] + tR[8] * r[2]]; };
  const toW = l => [tT[0] + tR[0] * l[0] + tR[1] * l[1] + tR[2] * l[2], tT[1] + tR[3] * l[0] + tR[4] * l[1] + tR[5] * l[2], tT[2] + tR[6] * l[0] + tR[7] * l[1] + tR[8] * l[2]];
  for (let it = 0; it < 6; it++) {
    H.p[0] = a.slice();
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i], q = H.p[i - 1]; let dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2]; const l = Math.hypot(dx, dy, dz) || 1, k = (l - PONY_SEG) / l;
      if (i > 1) { p[0] -= dx * k * .5; p[1] -= dy * k * .5; p[2] -= dz * k * .5; q[0] += dx * k * .5; q[1] += dy * k * .5; q[2] += dz * k * .5; } else { p[0] -= dx * k; p[1] -= dy * k; p[2] -= dz * k; }
      if (i <= 2) { const s = .05 / i; p[0] += bk[0] * s * 4; p[2] += bk[2] * s * 4; } }
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i];
      const dh = Math.hypot(p[0] - hc[0], p[1] - hc[1], p[2] - hc[2]), mh = 10.6; if (dh < mh) { const s = mh / dh; for (let k = 0; k < 3; k++) p[k] = hc[k] + (p[k] - hc[k]) * s; }
      const l = toL(p); if (l[1] < 60 && l[1] > -5) { const bx = -(l[1] > 40 ? 10.2 : 9.6) - PONY_R[Math.min(i, PONY_N - 1)] * .55; if (l[0] > bx) { l[0] = bx; const q = toW(l); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } }
  }
  /* drawn as strand clumps: a gathered bundle at the tie that fans out a little toward uneven, wispy ends */
  const root = node(0, 0, 0), CL = PONY_CLUMPS;
  for (let i = 0; i < PONY_N; i++) { const p = H.p[i], q = H.p[i + 1], tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2], tl = Math.hypot(tx, ty, tz) || 1, t = [tx / tl, ty / tl, tz / tl];
    let sx = t[2], sz = -t[0]; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl; const u = [t[1] * sz, t[2] * sx - t[0] * sz, -t[1] * sx];
    const r = PONY_R[i], sp0 = 1 + i / PONY_N * .45, sp1 = 1 + (i + 1) / PONY_N * .45;
    for (const c of CL) { if (i >= c.len) continue; const w0 = Math.sin(i * .8 + c.ph) * .22, w1 = Math.sin((i + 1) * .8 + c.ph) * .22;
      const o0 = [ (sx * Math.cos(c.a + w0) + u[0] * Math.sin(c.a + w0)) * c.rho * r * sp0, u[1] * Math.sin(c.a + w0) * c.rho * r * sp0, (sz * Math.cos(c.a + w0) + u[2] * Math.sin(c.a + w0)) * c.rho * r * sp0 ];
      const o1 = [ (sx * Math.cos(c.a + w1) + u[0] * Math.sin(c.a + w1)) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1, u[1] * Math.sin(c.a + w1) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1, (sz * Math.cos(c.a + w1) + u[2] * Math.sin(c.a + w1)) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1 ];
      const a0 = [p[0] + o0[0], p[1] + o0[1], p[2] + o0[2]], a1 = [q[0] + o1[0], q[1] + o1[1], q[2] + o1[2]], dx = a1[0] - a0[0], dy = a1[1] - a0[1], dz = a1[2] - a0[2], L = Math.hypot(dx, dy, dz) || 1;
      const tip = i >= c.len - 2 ? (c.len - i) / 2.6 : 1, rr = r * c.w * Math.max(.25, tip);
      part(c.light ? M.ponySegL : M.ponySeg, root, (a0[0] + a1[0]) / 2 - E[0], (a0[1] + a1[1]) / 2 - E[1], (a0[2] + a1[2]) / 2 - E[2], -Math.atan2(dz, dx), 0, Math.atan2(dy, Math.hypot(dx, dz)), L + rr * 1.6, rr, rr * .8, PEOPLE_TINT); } }
}

/* pose: bend (forward lean), turn, look, nod, arms [shoulder swing forward, elbow bend, spread], legs 'stand' | 'kneel' | 'sit', step, bob */
function drawPerson(R, base, look, pose, t) {
  const M = personMeshes(look), P = pose || {}, legs = P.legs || 'stand', br = Math.sin((t || OCN.t) * 1.7 + (look.ph || 0)) * .012;
  const hipY = (legs === 'stand' ? (look.female ? 90 : 93) : legs === 'kneel' ? 50 : 46) + (P.bob || 0);
  const hip = child(base, 0, hipY, 0);
  for (const sd of [-1, 1]) {
    const z = sd * (look.female ? 9 : 9.5); bp(M.hip, hip, 0, 0, z);
    if (legs === 'stand') { const sw = (P.step || 0) * sd; bp(M.thigh, hip, 0, 0, z, 0, 0, sw); const k = child(hip, 0, 0, z, 0, 0, sw); bp(M.shin, k, 0, -44, 0, 0, 0, Math.max(0, -sw) * .7); }
    else if (legs === 'kneel') { const fw = sd > 0; bp(M.thigh, hip, 0, 0, z, 0, 0, fw ? 1.45 : 0); if (fw) bp(M.shin, hip, 44, 0, z, 0, 0, 0); else bp(M.shin, hip, 0, -44, z, 0, 0, -1.5); }
    else { bp(M.thigh, hip, 0, 0, z, 0, 0, 1.52); bp(M.shin, hip, 44, 0, z, 0, 0, .05); }
  }
  const tor = child(hip, 0, 0, 0, P.turn || 0, 0, -(P.bend || 0) + br);
  bp(M.torso, tor, 0, 0, 0);
  const nk = child(tor, .5, look.female ? 60.5 : 62, 0, P.look || 0, 0, (P.bend || 0) * .45 + (P.nod || 0) - br);
  bp(M.neck, nk, 0, 0, 0); const head = child(nk, 1.6, look.female ? 16.5 : 17.5, 0);
  /* a sculpted head from models/ (see docs/character-models.md) replaces the built-in one when it has loaded */
  const HM = look.id && modelFor(look.id, 'head');
  if (HM) bp(HM.meshes, head, 0, 0, 0); else bp(M.head, head, 0, 0, 0);
  for (const sd of [-1, 1]) {
    const A = (sd < 0 ? P.armL : P.armR) || [.04, .18, 0], sh = child(tor, 0, look.female ? 53 : 54.5, sd * M.sw, 0, -sd * ((A[2] || 0) + .06), A[0]);
    bp(M.shoulder, sh, 0, 0, 0); bp(M.upper, sh, 0, -1, 0);
    const el = child(sh, 0, -29, 0, 0, 0, A[1]); bp(M.fore, el, 0, 0, 0);
    if (sd < 0 && M.item && look.itemLeft) bp(M.item, el, 0, 0, 0); else if (sd > 0 && M.item && !look.itemLeft) bp(M.item, el, 0, 0, 0);
    if (sd > 0 && M.pen) bp(M.pen, el, 0, 0, 0);
  }
  if (M.ponySeg && !(HM && HM.opt.ponytail === 'model')) ponytail(M, look, head, tor);
}
const CREW = { /* volunteer rescue crew and hospital staff */
  driver: { skin: '#c8946a', shirt: '#eceae2', pants: '#2e3a4a', hair: '#3a2a1e', cap: '#24507a', pfd: '#e2521c', glasses: 1, long: 1, ph: 1.1 },
  rescuer: { skin: '#8a5a3c', shirt: '#2a8792', pants: '#3a3e46', hair: '#1e1a18', hairStyle: 'pony', sunhat: '#d8cfb4', pfd: '#d8441a', long: 1, ph: 2.3, lips: '#7a4a3a', female: 1 },
  /* Dr. Arielle, the hospital vet: fair skin, brown eyes, long brown hair in a low ponytail, teal scrubs and a name badge */
  arielle: { id: 'arielle', female: 1, skin: '#bf8d70', blush: '#bb7663', eyes: '#5a3820', hair: '#4a2d1c', hairStyle: 'long', shirt: '#2c7a76', pants: '#2c7a76', vneck: 1, pocket: 1, cargo: 1,
    badge: 'DR. ARIELLE', gloves: '#5b8fe2', shoes: '#5a5e64', lips: '#a0443e', ph: .4 },
  /* her colleague: navy scrubs, dark hair in a bun, clipboard and pen, a watch */
  get techClip() { return { ...CREW.tech, hold: 'clip', itemLeft: 1, pen: 1 }; }, get techFish() { return { ...CREW.tech, hold: 'fish' }; },
  tech: { id: 'tech', female: 1, skin: '#b48262', blush: '#ac7058', eyes: '#3a2818', hair: '#2a1c14', hairStyle: 'bun', shirt: '#242e52', pants: '#242e52', vneck: 1, pocket: 1, cargo: 1, watch: 1, gloves: null, shoes: '#3a3c40', ph: 3.1 },
};
/* ---------- the rescue boat: a 6.8 m rigid-hull inflatable (RIB), the workhorse of coastal rescue teams ---------- */
let RIB = null;
const DECK = 12, HW = 110; /* deck height above the waterline, hull half-beam */
function rib() {
  if (RIB) return RIB; if (!BOXR) prims();
  const b = batch(), C = c => RC(c), box = (x, y, z, sx, sy, sz, c, mat, R) => addTo(b, BOXR, { t: [x, y, z], s: [sx, sy, sz], col: C(c), mat, R });
  const hw = x => x < 170 ? HW : HW * Math.sqrt(Math.max(0, 1 - Math.pow((x - 170) / 200, 2))) + 2, dep = x => 52 - Math.max(0, x - 120) * .12;
  /* deep-V hull: white gelcoat topsides, a red boot stripe and antifouling below the waterline, keel rising toward the bow */
  const rs = []; for (let x = -320; x <= 368; x += 16) rs.push(ring(x, DECK, 0, dep(x), hw(x)));
  addTo(b, deform(loft(rs, 20, true), (x, y, z) => { if (y >= DECK) return [x, DECK, z]; const w = hw(x), d = dep(x), q = 1 - Math.min(1, Math.abs(z) / w), rise = Math.pow(Math.max(0, (x - 120) / 250), 2) * 46; return [x, DECK - d * Math.pow(q, 1.1) + rise * (1 - (1 - q) * .4), z]; }),
    { col: (px, py) => py < -3 ? RC('#27384a') : py < 1 ? RC('#d8402a') : RC('#f2f2ec'), mat: 8 });
  box(-322, -12, 0, 6, 46, 2 * HW - 8, '#f0f0ea', 8);
  /* inflatable collar: tubes along the sides and around the bow, cones at the stern, a grey rub strake and a grab line */
  const tp = [], R0 = HW - 24; for (let x = -338; x <= 170; x += 24) tp.push([x, 38 + Math.max(0, x - 100) * .05, R0]);
  for (let k = 1; k < 14; k++) { const a = k / 14 * Math.PI; tp.push([170 + Math.sin(a) * 175, 38 + 3.5 + Math.sin(a) * 12, Math.cos(a) * R0]); }
  for (let x = 170; x >= -338; x -= 24) tp.push([x, 38 + Math.max(0, x - 100) * .05, -R0]);
  addTo(b, loft(tp.map(p => ring(p[0], p[1], p[2], 27)), 16, true), { col: RC('#e4561c'), mat: RUBBER });
  for (const sd of [-1, 1]) addTo(b, loft([ring(-338, 38, sd * R0, 27), ring(-356, 38, sd * R0, 13), ring(-362, 38, sd * R0, 4)], 16, true), { col: RC('#e4561c'), mat: RUBBER });
  addTo(b, loft(tp.map(p => ring(p[0], p[1] - 10, p[2] * (1 + 24 / R0), 5.5)), 8, true), { col: RC('#4a4e54'), mat: RUBBER });
  addTo(b, loft(tp.map((p, k) => ring(p[0], p[1] + 25 - (k % 3 === 1 ? 4 : 0), p[2] * (1 + 9 / R0), .9)), 5, true), { col: RC('#2a2e34'), mat: CLOTH });
  /* non-skid deck */
  const dk = []; for (let x = -318; x <= 300; x += 20) dk.push(ring(x, DECK - 1, 0, 1, Math.max(4, Math.min(hw(x), R0) - 8))); addTo(b, deform(loft(dk, 14, true), (x, y, z) => [x, Math.max(y, DECK - 1), z]), { col: RC('#b4b8b4'), mat: 34 });
  /* centre console: rounded gelcoat body, tinted windshield, dash screen, wheel and throttle */
  box(-28, DECK + 46, 0, 66, 92, 72, '#f2f2ec', 8); box(10, DECK + 64, 0, 30, 56, 72, '#f2f2ec', 8, rot3(0, 0, .35)); box(-20, DECK + 94, 0, 76, 6, 74, '#e6e6e0', 8);
  box(-20, DECK + 4, 0, 82, 8, 74, '#e8e8e2', 8);
  box(10, DECK + 118, 0, 3, 34, 70, '#6e8ea0', GLASS, rot3(0, 0, .45));
  box(-50, DECK + 96, 0, 12, 18, 46, '#22262c', RUBBER, rot3(0, 0, -.5)); box(-55, DECK + 100, 8, 3, 10, 16, '#3aa6d0', 39, rot3(0, 0, -.5));
  addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 16, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 17 + Math.cos(a) * 1.6 * Math.cos(y * TAU), Math.sin(y * TAU) * 1.6, Math.sin(a) * 17 + Math.sin(a) * 1.6 * Math.cos(y * TAU)]; }), { t: [-64, DECK + 92, -6], R: rot3(0, 0, Math.PI / 2 - .45), col: RC('#1e2024'), mat: RUBBER });
  tube(b, [[-52, DECK + 96, 24, 1.2], [-62, DECK + 112, 24, 1.1]], RC('#c8ccd0'), STEEL, 6); sphere(b, [-63, DECK + 114, 24], [3, 3, 3], RC('#1e2024'), RUBBER);
  /* leaning post with a cushion, and the T-top: stainless frame, navy canvas, light bar, antenna and radar dome */
  for (const z of [-26, 26]) tube(b, [[-110, DECK, z, 2.2], [-110, DECK + 70, z, 2.2], [-98, DECK + 96, z, 2.2]], RC('#c8ccd0'), STEEL, 8, false);
  box(-104, DECK + 72, 0, 26, 12, 64, '#1e2c44', CLOTH); box(-112, DECK + 98, 0, 8, 30, 60, '#1e2c44', CLOTH);
  for (const [x, z] of [[-110, -46], [-110, 46], [22, -46], [22, 46]]) tube(b, [[x, DECK + 2, z, 2.6], [x, DECK + 228, z * .94, 2.6]], RC('#ccd0d4'), STEEL, 8);
  box(-44, DECK + 232, 0, 172, 7, 108, '#1e2c44', CLOTH);
  box(-10, DECK + 238, 0, 18, 8, 60, '#d8dce0', STEEL); for (const [z, c] of [[-18, '#2a5ae8'], [18, '#e83a2a'], [0, '#2a5ae8']]) box(-10, DECK + 239, z, 19, 6, 12, c, 39);
  tube(b, [[-100, DECK + 236, 30, 1.4], [-112, DECK + 380, 34, .8]], RC('#f4f4f0'), RUBBER, 6);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, Math.max(-.2, y) * .45, z]), { t: [-70, DECK + 240, -20], s: [24, 24, 24], col: RC('#f4f4f0'), mat: 8 });
  /* life ring on the console, a turtle stretcher on deck */
  addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 18, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 24 + Math.cos(a) * 6 * Math.cos(y * TAU), Math.sin(y * TAU) * 6, Math.sin(a) * 24 + Math.sin(a) * 6 * Math.cos(y * TAU)]; }), { t: [-20, DECK + 58, 40], R: rot3(0, Math.PI / 2, 0), col: RC('#f0601e'), mat: RUBBER });
  for (const z of [-30, 30]) tube(b, [[40, DECK + 4, z, 1.6], [190, DECK + 4, z, 1.6]], RC('#c8ccd0'), STEEL, 6); box(115, DECK + 4, 0, 140, 1.2, 56, '#3a6a8a', CLOTH);
  /* outboard: bracket, cowling, midsection, lower unit with cavitation plate and a three-blade propeller */
  box(-330, DECK + 18, 0, 22, 26, 34, '#2a2c30', RUBBER);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, y < 0 ? y * .6 : y, z]), { t: [-352, DECK + 58, 0], s: [36, 34, 25], col: RC('#1c1d20'), mat: 8 });
  box(-350, DECK + 30, 0, 26, 26, 22, '#202226', 8); box(-348, DECK - 12, 0, 18, 60, 14, '#25272b', 8); box(-344, -32, 0, 40, 2.5, 26, '#25272b', 8);
  sphere(b, [-340, -48, 0], [26, 9, 7], RC('#25272b'), 8); box(-344, -60, 0, 10, 16, 4, '#25272b', 8);
  for (let k = 0; k < 3; k++) box(-368, -48, 0, 2, 18, 7, '#9aa0a6', STEEL, rot3(0, k / 3 * TAU, 0));
  /* bow: navigation light post */
  tube(b, [[330, 70, 0, 1.6], [330, 108, 0, 1.4]], RC('#ccd0d4'), STEEL, 6); box(330, 110, 0, 6, 5, 8, '#e83a2a', 39);
  RIB = bake(b); G3.perm.push(...RIB); return RIB;
}
let HOSP = null;
function hospitalMeshes() {
  if (HOSP) return HOSP; if (!BOXR) prims();
  const b = batch(), w = batch(), tb = batch(), C = c => RC(c);
  const box = (bt, x, y, z, sx, sy, sz, c, mat = 28, R) => addTo(bt, BOXR, { t: [x, y + sy / 2, z], s: [sx, sy, sz], col: typeof c === 'string' ? C(c) : c, mat, R });
  const cylr = (bt, x, y0, z, y1, r, c, mat, seg = 14) => addTo(bt, loft([ring(x, y0, z, r), ring(x, y1, z, r)], seg, true), { col: C(c), mat });
  /* the room: 12 x 9 m, 3.6 m ceiling. Glossy epoxy floor with drains, glazed tile to 1.4 m, painted walls above, a window and a door */
  box(b, 0, -10, 0, 1240, 10, 940, '#9fb4b8', 36);
  for (const [x, z] of [[-80, 160], [300, 60], [-420, -200]]) addTo(b, deform(SPHQ(), (x2, y2, z2) => [x2, y2 * .02, z2]), { t: [x, .3, z], s: [10, 1, 10], col: C('#3a4448'), mat: STEEL });
  const wall = (x, z, sx, sz) => { box(b, x, 0, z, sx, 10, sz, '#3e5a5c', 33); box(b, x, 10, z, sx, 130, sz, '#cfe4e0', 35); box(b, x, 140, z, sx, 220, sz, '#eef0ea', 28); };
  wall(0, 460, 1240, 20); wall(-610, 0, 20, 940); wall(610, -260, 20, 420); wall(610, 340, 20, 260);
  /* back wall with a window: sky and sea beyond the glass */
  box(b, -350, 0, -460, 540, 10, 20, '#3e5a5c', 33); box(b, -350, 10, -460, 540, 130, 20, '#cfe4e0', 35); box(b, -350, 140, -460, 540, 220, 20, '#eef0ea', 28);
  box(b, 400, 0, -460, 440, 10, 20, '#3e5a5c', 33); box(b, 400, 10, -460, 440, 130, 20, '#cfe4e0', 35); box(b, 400, 290, -460, 440, 70, 20, '#eef0ea', 28);
  box(b, 230, 140, -460, 100, 150, 20, '#eef0ea', 28); box(b, 570, 140, -460, 100, 150, 20, '#eef0ea', 28);
  for (const x of [280, 400, 520]) box(b, x, 140, -455, 5, 150, 8, '#b8bec4', 32); box(b, 400, 137, -455, 245, 5, 12, '#b8bec4', 32); box(b, 400, 288, -455, 245, 5, 8, '#b8bec4', 32);
  /* door with a vision panel */
  box(b, 610, 0, 70, 24, 225, 110, '#d8dcd6', 28); box(b, 605, 0, 70, 10, 212, 96, '#6a8a9a', 28); box(b, 600, 120, 70, 4, 60, 30, '#a4c4d4', GLASS); box(b, 598, 100, 40, 6, 4, 16, '#c8ccd0', STEEL);
  box(b, 0, 360, 0, 1240, 12, 940, '#f4f4f0', 28);
  /* ceiling light panels */
  for (const [x, z] of [[-330, -180], [-330, 180], [20, -180], [20, 180], [330, -180], [330, 180]]) { box(b, x, 352, z, 128, 6, 66, '#d8dcd8', 32); box(w, x, 350, z, 118, 4, 56, '#fffdf2', 39); }
  /* treatment table: stainless top with a raised lip, central pedestal and base, blue vinyl pad */
  box(b, -250, 0, 0, 90, 4, 60, '#b8bec4', 32); cylr(b, -250, 4, 0, 80, 9, '#c4c8cc', STEEL);
  box(b, -250, 80, 0, 190, 4, 110, '#d0d4d8', 32); for (const [x, z, sx, sz] of [[-250, -55, 190, 3], [-250, 55, 190, 3], [-345, 0, 3, 110], [-155, 0, 3, 110]]) box(b, x, 84, z, sx, 5, sz, '#d0d4d8', 32);
  box(b, -250, 84, 0, 170, 6, 94, '#2f6e9e', 33);
  /* a folded towel under the turtle, one edge hanging over the table */
  addTo(b, deform(BOXR, (x, y, z) => [x, y + Math.sin(x * 9) * Math.cos(z * 7) * .06, z]), { t: [-250, 92, 4], s: [118, 2.6, 86], col: C('#97adba'), mat: CLOTH });
  addTo(b, deform(BOXR, (x, y, z) => [x + Math.sin(y * 6) * .02, y, z]), { t: [-250, 80, 48], s: [96, 24, 1.6], col: C('#90a6b4'), mat: CLOTH });
  /* articulated exam light over the table */
  cylr(b, -250, 350, 0, 360, 12, '#e8eaec', 32); tube(b, [[-250, 350, 0, 2.4], [-250, 300, 0, 2.4], [-200, 270, -30, 2.2], [-235, 230, -10, 2]], C('#e8eaec'), STEEL, 8, false);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, Math.max(y, 0) * .5, z]), { t: [-240, 215, -5], s: [34, 34, 34], R: rot3(0, 0, Math.PI), col: C('#eef0f2'), mat: 32 });
  addTo(w, deform(SPHQ(), (x, y, z) => [x, y * .02, z]), { t: [-240, 214, -5], s: [26, 1, 26], col: C('#fff8e8'), mat: 39 });
  /* instrument stand, IV pole, scale */
  cylr(b, -390, 0, -120, 92, 2, '#c8ccd0', STEEL, 8); box(b, -390, 92, -120, 60, 3, 40, '#d0d4d8', 32); for (let k = 0; k < 5; k++) tube(b, [[-405 + k * 7, 96, -130, .7], [-402 + k * 7, 96, -112, .5]], C('#9aa0a6'), STEEL, 6);
  cylr(b, -120, 0, -110, 190, 1.6, '#c8ccd0', STEEL, 8); for (let k = 0; k < 4; k++) addTo(b, BOXR, { t: [-120 + Math.cos(k * TAU / 4) * 14, 1, -110 + Math.sin(k * TAU / 4) * 14], s: [30, 2, 3], R: rot3(k * TAU / 4, 0, 0), col: C('#c8ccd0'), mat: STEEL });
  addTo(b, deform(SPHQ(), (x, y, z) => [x * .45, y, z * .2]), { t: [-120, 172, -100], s: [14, 16, 14], col: C('#e6eef0'), mat: GLASS }); tube(b, [[-120, 156, -100, .4], [-160, 100, -40, .4], [-230, 96, -20, .4]], C('#e8eef0'), GLASS, 5, false);
  box(b, -470, 0, 150, 90, 10, 70, '#4a5a62', 33); box(b, -470, 10, 115, 30, 70, 6, '#c8ccd0', 32); box(b, -470, 80, 112, 26, 12, 4, '#2a3a40', 39);
  /* back counter: base cabinets, stainless worktop, sink and gooseneck tap, wall cabinets and supplies */
  for (let k = 0; k < 4; k++) { box(b, -520 + k * 92, 0, -420, 88, 86, 56, '#e8ebe6', 28); box(b, -520 + k * 92, 44, -391, 50, 3, 2, '#9aa0a6', 32); }
  box(b, -382, 86, -420, 380, 4, 62, '#c8ccd0', 32); box(b, -300, 72, -420, 60, 16, 40, '#59646a', 32);
  tube(b, [[-300, 90, -440, 1.4], [-300, 125, -440, 1.3], [-300, 133, -428, 1.2], [-300, 118, -418, 1]], C('#d8dcdf'), STEEL, 8, false);
  for (let k = 0; k < 3; k++) { box(b, -510 + k * 120, 170, -440, 112, 80, 36, '#e8ebe6', 28); box(b, -510 + k * 120, 172, -421, 2, 76, 1, '#c8ccd0', 32); }
  for (let k = 0; k < 5; k++) box(b, -540 + k * 26, 90, -430, 20, 14, 12, ['#7a5ac8', '#4a8ad0', '#7a5ac8', '#e8e8e4', '#4a8ad0'][k], 31);
  for (let k = 0; k < 3; k++) cylr(b, -420 + k * 14, 90, -400, 112, 3.4, ['#e8e8e4', '#3aa0d8', '#e86a3a'][k], 33, 8);
  cylr(b, -370, 90, -440, 117, 6, '#f6f6f2', CLOTH, 10);
  /* whiteboard with a patient chart */
  box(b, -598, 120, -60, 4, 110, 200, '#f8f8f6', GLASS); box(b, -598, 117, -60, 6, 4, 204, '#b8bec4', 32);
  for (let k = 0; k < 7; k++) box(b, -595, 210 - k * 12, -130 + (k % 2) * 6, 1, 2.2, 60 + ((k * 37) % 70), ['#2a4aa8', '#2a4aa8', '#c83a2a', '#2a4aa8', '#2a8a4a', '#2a4aa8', '#c83a2a'][k], CLOTH);
  /* hose reel, buckets and a fish cooler by the tanks */
  for (let k = 0; k < 6; k++) addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 16, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 26 + Math.cos(a) * 2 * Math.cos(y * TAU), Math.sin(y * TAU) * 2, Math.sin(a) * 26 + Math.sin(a) * 2 * Math.cos(y * TAU)]; }), { t: [596, 150 + (k - 2.5) * 4.2, -160], R: rot3(0, 0, Math.PI / 2), col: C('#2e8a3e'), mat: RUBBER });
  cylr(b, 140, 0, 330, 38, 15, '#e8762a', RUBBER, 12); cylr(b, 180, 0, 345, 38, 15, '#f2f2ee', RUBBER, 12);
  box(b, 60, 0, 360, 80, 46, 50, '#2a6ab8', 33); box(b, 60, 46, 360, 84, 6, 54, '#f2f2ee', 33);
  /* rehab tanks: fibreglass with a white rim, plumbing for the filtered sea-water supply, and a filter skid */
  const tank = [300, 0, 60], tr = 200, th = 120;
  const tankAt = (cx, cz, r, h) => { addTo(b, loft([ring(cx, 0, cz, r), ring(cx, h, cz, r)], 32, false), { col: C('#5fa8bc'), mat: 33 });
    addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 40, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * (r + 1) + Math.cos(a) * 5.5 * Math.cos(y * TAU), Math.sin(y * TAU) * 4, Math.sin(a) * (r + 1) + Math.sin(a) * 5.5 * Math.cos(y * TAU)]; }), { t: [cx, h + 1, cz], col: C('#eef2f2'), mat: 33 });
    addTo(b, loft([ring(cx, h, cz, r - 4), ring(cx, 3, cz, r - 4)], 32, false), { col: C('#b4e2ea'), mat: 33 });
    addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [cx, 3, cz], s: [r - 4, 1, r - 4], col: C('#c8eef4'), mat: 33 }); };
  tankAt(tank[0], tank[2], tr, th); tankAt(450, -330, 110, 100);
  tube(b, [[tank[0] + 150, 0, tank[2] - 150, 3.6], [tank[0] + 150, th + 30, tank[2] - 150, 3.6], [tank[0] + 125, th + 34, tank[2] - 125, 3.4], [tank[0] + 112, th - 6, tank[2] - 112, 3.2]], C('#eeeeea'), RUBBER, 10, false);
  cylr(b, tank[0], 3, tank[2], th - 18, 5, '#eeeeea', RUBBER, 10);
  box(b, 545, 0, 180, 90, 70, 70, '#8a9498', 33); cylr(b, 545, 70, 160, 110, 14, '#2a5ab8', 33, 12); tube(b, [[545, 40, 145, 3], [520, 40, 120, 3], [470, 20, 120, 3], [420, 20, 100, 3]], C('#eeeeea'), RUBBER, 8, false);
  box(b, 520, 0, -60, 46, 34, 40, '#e8ebe6', 28); box(b, 520, 34, -60, 50, 4, 44, '#4a5a62', 34);
  addTo(tb, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [tank[0], th - 14, tank[2]], s: [tr - 5, 1, tr - 5], col: C('#1f8eaa'), mat: RUBBER });
  addTo(tb, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [450, 86, -330], s: [105, 1, 105], col: C('#1f8eaa'), mat: RUBBER });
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
  const B = CUT.boat = { yaw: side, x: P.x, z: P.z, fx: Math.cos(side), fz: Math.sin(side) }, w = boatLocal(B, 0, 0, 158), ox = w[0] - P.x, oz = w[2] - P.z, ol = Math.hypot(ox, oz) || 1;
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
    const lift = sm(5.2, 6.6, t), w = boatLocal(B, 10, 0, 158), inb = boatLocal(B, 115, 0, 0);
    if (lift > 0 && !C.liftS) { C.liftS = 1; fxSplash(w[0], w[2], 50, 0, 0); ppEmit(0, w[0], -10, w[2], 18, { r: 30, s: 1 }); }
    P.x = lerp(w[0], inb[0], lift); P.z = lerp(w[2], inb[2], lift); P.y = lift > 0 ? lerp(-4, DECK + 6 + P.size * .2, lift) + Math.sin(lift * Math.PI) * 78 : -4 + Math.sin(t * 1.4) * 2;
    P.yaw = lift > 0 ? B.yaw : C.yaw0; P.roll = .35 * (1 - lift); P.pitch = 0; P.stroke = (P.stroke || 0) + dt * (lift > 0 ? 3 : .6);
    caption(t < 4.4 ? `A rescue team patrolling <b>${esc(/^the /i.test(C.info.place) ? C.info.place : 'the ' + C.info.place)}</b> spots your turtle floating weakly at the surface.` : 'Volunteers lift it gently aboard. Weak, sick and injured sea turtles are often found this way.');
  } else if (t < T2) {
    /* shot 2: the sea turtle hospital */
    const H = hospitalMeshes(), O = C.hosp, onTable = t < 12.0;
    if (onTable) { P.x = O.x - 250; P.y = O.y + 94 + P.size * .08; P.z = O.z; P.yaw = 0; P.pitch = 0; P.roll = 0; }
    else { const a = (t - 12) * .55, r = 95; P.x = O.x + H.tank[0] + Math.cos(a) * r; P.z = O.z + H.tank[2] + Math.sin(a) * r; P.y = O.y + H.th - 14 - P.size * .12; P.yaw = a + Math.PI / 2; P.pitch = 0; P.roll = -.15; P.stroke = (P.stroke || 0) + dt * 4; }
    const hp = Math.round(lerp(15, 100, sm(T1 + .5, T2 - .8, t)));
    caption(t < 9.3 ? `<b>Dr. Arielle</b>, the sea turtle hospital's veterinarian, takes your turtle's case.<span class="hbar"><i style="width:${hp}%"></i></span>` : onTable ? `She checks for injuries, treats wounds and cleans the algae and barnacles off its shell.<span class="hbar"><i style="width:${hp}%"></i></span>`
      : `It recovers in a rehab tank, eating well until it is strong enough to go home.<span class="hbar"><i style="width:${hp}%"></i></span>`);
  } else {
    /* shot 3: release where it was found */
    if (!C.rel) { C.rel = 1; B.x = C.bx0; B.z = C.bz0; B.pitch = 0; Object.assign(P, { hp: 100 }); }
    const low = sm(T2 + .8, 18.6, t), hold = boatLocal(B, 10, 0, 122), water = boatLocal(B, 10, 0, 162);
    if (t < 18.8) { P.x = lerp(hold[0], water[0], low); P.z = lerp(hold[2], water[2], low); P.y = lerp(100, -6, low); P.yaw = B.yaw + Math.PI / 2; P.pitch = -.25 * low; P.roll = 0; P.stroke = (P.stroke || 0) + dt * 2.5; }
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
export function rescueDebugCam(fn) { if (CUT) CUT.dbg = fn; }
function rescueCam() {
  const C = CUT; if (!C) return null; const t = C.t, P = $s.OP, B = C.boat;
  if (C.dbg) { const r = C.dbg({ P, B, O: C.hosp, s: C.toT }); if (r) return look(r[0], r[1]); }
  const sx = C.toT[0], sz = C.toT[1];
  if (t < T1) {
    if (t < 4.4) { const d = lerp(720, 600, sm(0, 4.4, t)); return look([C.x0 + sx * d - B.fx * 260, 80, C.z0 + sz * d - B.fz * 260], [lerp(B.x, C.x0, sm(.5, 3.8, t)), 40, lerp(B.z, C.z0, sm(.5, 3.8, t))]); }
    const k = sm(4.4, T1, t), h = boatLocal(B, 0, 70, 140);
    return look([C.x0 + sx * (340 - 40 * k) + B.fx * (220 - 30 * k), 150 + 30 * sm(5.4, 6.8, t), C.z0 + sz * (340 - 40 * k) + B.fz * (220 - 30 * k)], [lerp(C.x0, h[0], .5), 25 + 45 * sm(5.2, 6.6, t), lerp(C.z0, h[2], .5)]);
  }
  if (t < T2) {
    const O = C.hosp;
    if (t < 9.3) { const k = sm(T1, 9.3, t); return look([O.x - 236 - 6 * k, O.y + 152 - 4 * k, O.z - 96 + lerp(96, 78, k)], [O.x - 250, O.y + 141 - 3 * k, O.z - 96]); }
    if (t < 12.0) { const k = sm(9.3, 12, t); return look([O.x - 470 + 60 * k, O.y + 215 - 15 * k, O.z + 300 - 40 * k], [O.x - 255, O.y + 100, O.z - 20]); }
    const k = sm(12, T2, t); return look([O.x - 180 + 40 * k, O.y + 230 - 10 * k, O.z + 420 - 20 * k], [O.x + lerp(60, 230, k), O.y + lerp(120, 100, k), O.z + lerp(240, 110, k)]);
  }
  const k = sm(18.6, 21.5, t);
  const E0 = [B.x + sx * 480 + B.fx * 260, 165, B.z + sz * 480 + B.fz * 260];
  const E1 = [P.x - Math.cos(P.yaw) * 320 + Math.cos(P.yaw + Math.PI / 2) * 160, P.y + 30, P.z - Math.sin(P.yaw) * 320 + Math.sin(P.yaw + Math.PI / 2) * 160];
  const E = [lerp(E0[0], E1[0], k), lerp(E0[1], E1[1], k), lerp(E0[2], E1[2], k)];
  return look(E, [lerp(B.x + sx * 150, P.x, Math.max(k, .3)), lerp(55, P.y, k), lerp(B.z + sz * 150, P.z, Math.max(k, .3))]);
}
function rescueDraw(R, E, under) {
  CAM_E = E;
  const C = CUT, t = C ? C.t : 0;
  if (!C) { const b = OCN.cutBoat; if (b) { const n = node(...R(b.x, 0, b.z), -b.yaw, Math.sin(OCN.t * 3) * .03, .06); part(rib(), n, 0, 0, 0, 0, 0, 0, 1, 1, 1); drawCrew(R, b, 1, 0); } return; }
  if (t >= T1 && t < T2) { /* hospital */
    const H = hospitalMeshes(), O = C.hosp, n = node(...R(O.x, O.y, O.z));
    part(H.room, n, 0, 0, 0, 0, 0, 0, 1, 1, 1); part(H.lights, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 1);
    PEOPLE_TINT = [.72, .7, .69];
    const onTable = t < 12.0, scrub = Math.sin(t * 6) * .12, intro = 1 - sm(8.9, 9.7, t);
    if (onTable) {
      /* Dr. Arielle: introduced face-on, then bends over the turtle with gloved hands on the shell */
      drawPerson(R, child(n, -250, 0, -96, -Math.PI / 2), CREW.arielle, { bend: lerp(.62, .04, intro), armL: [lerp(1.15 + scrub, .3, intro), lerp(.55, 1.15, intro), lerp(.1, -.32, intro)], armR: [lerp(1.05 - scrub, .3, intro), lerp(.65, 1.15, intro), lerp(.1, -.32, intro)], nod: lerp(.3, -.02, intro), look: lerp(0, .08, intro) }, t);
      const wr = Math.sin(t * 9) * .06;
      drawPerson(R, child(n, -420, 0, -40, -.55), CREW.techClip, { bend: .12, armL: [.95, 1.5, .1], armR: [.75 + wr, 1.65, -.05], nod: .38, look: -.1 }, t);
    } else {
      /* Dr. Arielle walks over to the rehab tank and turns to watch the turtle: her ponytail swings after each step and turn */
      const wk = sm(12.2, 14.4, t), px = lerp(-40, 120, wk), pz = lerp(300, 175, wk), walking = wk > 0 && wk < 1, ph = t * 7.2, stp = walking ? Math.sin(ph) * .42 * Math.min(1, Math.sin(wk * Math.PI) * 3) : 0;
      const face = lerp(-.66, -Math.atan2(60 - 175, 300 - 120) , sm(14.2, 14.9, t));
      drawPerson(R, child(n, px, 0, pz, face), CREW.arielle, { step: stp, bob: -Math.abs(stp) * 2.2, armL: [-stp * .55 + .04, .25, .05], armR: [stp * .55 + .04, .25, .05], look: lerp(0, .35, sm(14.6, 15.2, t)), nod: lerp(.05, .32, sm(14.6, 15.2, t)), bend: lerp(0, .1, sm(14.6, 15.2, t)) }, t);
      drawPerson(R, child(n, 300 + 60, 0, 60 - 240, 1.85), CREW.techFish, { bend: .3, armR: [1.25 + Math.max(0, Math.sin(t * 2.2)) * .45, .45, .05], armL: [.2, .3, 0], look: -.1 }, t);
    }
    PEOPLE_TINT = undefined;
    /* see-through tank water, drawn last */
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    part(H.water, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 0, .38); gl.depthMask(true); gl.disable(gl.BLEND);
    return;
  }
  const B = C.boat, bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  part(rib(), rn, 0, 0, 0, 0, 0, 0, 1, 1, 1);
  drawCrew(R, B, 0, t);
}
function drawCrew(R, B, leaving, t) {
  const bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  /* the driver stands at the console with both hands on the wheel */
  drawPerson(R, child(rn, -92, DECK, -4), CREW.driver, { bend: .12, armL: [.95, .75, .05], armR: [.85, .9, .05], look: leaving ? 0 : .45, nod: .05 }, t);
  if (leaving) { drawPerson(R, child(rn, 70, DECK, 10, -Math.PI / 2), CREW.rescuer, { armR: [2.7 + Math.sin(OCN.t * 6) * .25, .3, .3], armL: [.1, .2, 0], look: -.4 }, t); return; } /* waving goodbye */
  let pose;
  if (t < T1) { const reach = sm(4.3, 5.3, t), lift = sm(5.3, 6.6, t);
    pose = { legs: reach > .15 ? 'kneel' : 'stand', bend: lerp(.05, 1.15, reach) - lift * .75, armL: [lerp(.1, 1.35, reach) + lift * .25, lerp(.2, .15, reach) + lift * .95, .1], armR: [lerp(.1, 1.35, reach) + lift * .25, lerp(.2, .15, reach) + lift * .95, .1], nod: .35 * reach }; }
  else { const low = sm(T2 + .8, 18.6, t), after = sm(18.8, 20, t);
    pose = { legs: 'kneel', bend: lerp(.55, 1.1, low) - after * .7, armL: [lerp(1.35, 1.2, low) - after * .8, lerp(.75, .15, low), .1], armR: after > .5 ? [2.7, .3, .3] : [lerp(1.35, 1.2, low), lerp(.75, .15, low), .1], nod: .3 }; }
  drawPerson(R, child(rn, 10, DECK, 38, -Math.PI / 2), CREW.rescuer, pose, t);
}
export const rescuing = () => !!CUT;
