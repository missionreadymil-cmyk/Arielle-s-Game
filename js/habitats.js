/* First Tide - habitats.js
   Seabed life and habitats placed where they really occur: oyster reefs, mussel beds, Posidonia meadows,
   sponge and sea-fan gardens, cold-water coral and glass sponge reefs, mangroves, garden eels, sea pens,
   and the everyday crowd of sea stars, urchins, sea cucumbers, brittle stars, sand dollars and anemones. */
import { TAU, clamp, rngS } from './config.js';
import { SPHL, SPHQ, addTo, deform, lin, loft, ring, rot3 } from './engine-webgl.js';
import { COLDCORAL, GLASSSPONGE, HAB_FACTS, HARDBOTTOM, MANGROVE, MUSSEL, OYSTER, POSIDONIA } from './habitat-data.js';

const inB = (L, la, lo) => L.some(b => la >= b[0] && la <= b[1] && lo >= b[2] && lo <= b[3]);
const HC = h => lin(h);
const sway = (h, H, amt) => 19 + clamp(h / H, 0, 1) * amt; /* sway material: base fixed, tip moves */

/* ---------- small builders (all in chunk-local coordinates) ---------- */
function star(bt, R, x, y, z, col, arm, thick) {
  const a0 = R() * TAU, c = HC(col);
  addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .45, pz]), { t: [x, y + thick * .4, z], s: [thick * 1.3, thick, thick * 1.3], col: c, mat: 3 });
  for (let k = 0; k < 5; k++) { const a = a0 + k / 5 * TAU, cu = Math.sin(R() * 3) * .3; addTo(bt, loft([ring(x, y + thick * .4, z, thick * .9, thick * .45), ring(x + Math.cos(a + cu * .3) * arm * .6, y + thick * .3, z + Math.sin(a + cu * .3) * arm * .6, thick * .55, thick * .3), ring(x + Math.cos(a + cu) * arm, y + thick * .15, z + Math.sin(a + cu) * arm, thick * .18, thick * .12)], 5, true), { col: c, mat: 3 }); }
}
function urchin(bt, R, x, y, z, col, r, spine) {
  const c = HC(col); addTo(bt, SPHL, { t: [x, y + r * .7, z], s: [r, r * .8, r], col: c, mat: 3 });
  for (let k = 0; k < 18; k++) { const th = R() * TAU, ph = R() * 1.4; const dx = Math.cos(th) * Math.sin(ph + .2), dy = Math.cos(ph), dz = Math.sin(th) * Math.sin(ph + .2); addTo(bt, loft([ring(x + dx * r * .8, y + r * .7 + dy * r * .7, z + dz * r * .8, r * .09), ring(x + dx * (r + spine), y + r * .7 + dy * (r * .7 + spine * .8), z + dz * (r + spine), r * .02)], 4, false), { col: c, mat: 3 }); }
}
function anemone(bt, R, x, y, z, col, H, plumose) {
  const c = HC(col); addTo(bt, loft([ring(x, y, z, H * .28), ring(x, y + H * .7, z, H * .22), ring(x, y + H, z, H * (plumose ? .45 : .3))], 8, false), { col: c, mat: sway(0, 1, 0) });
  const n = plumose ? 14 : 10; for (let k = 0; k < n; k++) { const a = k / n * TAU + R() * .3, L2 = H * (plumose ? .5 : .6); addTo(bt, loft([ring(x + Math.cos(a) * H * .25, y + H, z + Math.sin(a) * H * .25, H * .05), ring(x + Math.cos(a) * (H * .25 + L2), y + H + L2 * .35, z + Math.sin(a) * (H * .25 + L2), H * .015)], 4, false), { col: c, mat: sway(1, 1, .12) }); }
}
function cucumber(bt, R, x, y, z, col, L) { const a = R() * TAU, b = loft([ring(-L / 2, 0, 0, L * .14, L * .11), ring(-L * .2, 0, 0, L * .19, L * .15), ring(L * .2, 0, 0, L * .18, L * .14), ring(L / 2, 0, 0, L * .1, L * .08)], 7, true); addTo(bt, b, { t: [x, y + L * .12, z], R: rot3(a, 0, 0), col: HC(col), mat: 3 }); }
function seaFan(bt, R, x, y, z, col, H) { const a = R() * TAU; addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py, pz * .04]), { t: [x, y + H * .55, z], R: rot3(a, 0, 0), s: [H * .55, H * .55, H * .55], col: HC(col), mat: 18 }); addTo(bt, loft([ring(x, y, z, H * .04), ring(x, y + H * .2, z, H * .025)], 5, false), { col: HC(col), mat: 3 }); }
function barrelSponge(bt, R, x, y, z, H) { const r = H * (.45 + R() * .2), rs = []; for (let i = 0; i <= 5; i++) { const t = i / 5; rs.push(ring(x, y + t * H, z, r * (.75 + .45 * t))); } addTo(bt, loft(rs, 14, false, (r2, u) => 1 + .09 * Math.sin(u * 14)), { col: HC(['#8a3a2a', '#9a5a3a', '#7a4a36'][Math.floor(R() * 3)]), mat: 2 }); addTo(bt, loft([ring(x, y + H * .98, z, r * 1.05), ring(x, y + H * .35, z, r * .6)], 14, false), { col: HC('#3a1e16'), mat: 2 }); }
function tubeSponges(bt, R, x, y, z, col) { for (let i = 0; i < 4 + Math.floor(R() * 4); i++) { const h = 20 + R() * 40, ox = (R() - .5) * 18, oz = (R() - .5) * 18, r = 3 + R() * 3; addTo(bt, loft([ring(x + ox, y, z + oz, r), ring(x + ox * 1.3, y + h, z + oz * 1.3, r * 1.1)], 8, false), { col: HC(col), mat: 2 }); } }
function branchCoral(bt, R, x, y, z, col, H, depth = 0) { /* white Lophelia-style bush */
  const go = (px, py, pz, a, el, len, r, d) => { const ex = px + Math.cos(a) * Math.cos(el) * len, ey = py + Math.sin(el) * len, ez = pz + Math.sin(a) * Math.cos(el) * len; addTo(bt, loft([ring(px, py, pz, r), ring(ex, ey, ez, r * .75)], 5, false), { col: HC(col), mat: 2 }); if (d < 4) for (let k = 0; k < 2; k++) go(ex, ey, ez, a + (R() - .5) * 1.6, clamp(el + (R() - .5) * .9, .2, 1.4), len * .75, r * .72, d + 1); };
  for (let k = 0; k < 3; k++) go(x, y, z, R() * TAU, .9 + R() * .4, H * .35, H * .05, depth);
}
function glassSponge(bt, R, x, y, z, H) { const rs = []; for (let i = 0; i <= 5; i++) { const t = i / 5; rs.push(ring(x + Math.sin(t * 2) * H * .05, y + t * H, z, H * (.12 + .3 * t * t))); } addTo(bt, loft(rs, 10, false, (r2, u) => 1 + .12 * Math.sin(u * 10 + r2)), { col: HC('#e8e2d0'), mat: 18 }); }
function seaPen(bt, R, x, y, z, H, col) { const a = R() * TAU, c = HC(col); addTo(bt, loft([ring(x, y, z, H * .03), ring(x, y + H, z, H * .02)], 5, false), { col: c, mat: sway(0, 1, .2) }); for (let k = 2; k < 10; k++) { const t = k / 10, yy = y + t * H; for (const sd of [-1, 1]) addTo(bt, loft([ring(x, yy, z, H * .012), ring(x + Math.cos(a) * sd * H * .14 * (1.1 - t), yy + H * .04, z + Math.sin(a) * sd * H * .14 * (1.1 - t), H * .006)], 3, false), { col: c, mat: sway(t, 1, .2) }); } }
function gardenEels(bt, R, x, y, z) { for (let i = 0; i < 18; i++) { const ox = (R() - .5) * 260, oz = (R() - .5) * 260, H = 25 + R() * 25, a = R() * TAU, b = Math.sin(R() * 6) * .5; const rs = []; for (let k = 0; k <= 4; k++) { const t = k / 4; rs.push(ring(x + ox + Math.cos(a) * b * H * t * t * .5, y - 2 + H * t, z + oz + Math.sin(a) * b * H * t * t * .5, 1.4)); } addTo(bt, loft(rs, 5, true), { col: (px, py) => py > H * .85 ? HC("#f0e8d0") : HC("#e8dcc0"), mat: 19.05 }); addTo(bt, SPHL, { t: [rs[4].c[0], rs[4].c[1], rs[4].c[2]], s: [1.6, 1.6, 1.6], col: HC('#1a1a1a'), mat: 19.08 }); } }
function shellClump(bt, R, x, y, z, col, n, sz, mat) { for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * sz * (n > 30 ? 7 : 2); addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .35, pz * .6]), { t: [x + Math.cos(a) * d, y + 1 + R() * sz * .6, z + Math.sin(a) * d], R: rot3(R() * TAU, (R() - .5) * 1.2, (R() - .5) * 1.2), s: [sz, sz, sz], col: HC(col[Math.floor(R() * col.length)]), mat }); } }
function mangrove(bt, R, x, y, z, cols) { /* trunk above the water, arching prop roots down into the mud, leafy crown */
  const H = 600 + R() * 500, tr = HC("#5a4a3a"); addTo(bt, loft([ring(x, 40, z, 22), ring(x, H, z, 14)], 7, true), { col: tr, mat: 21 });
  for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + R() * .4, sp = 120 + R() * 160, fy = y; addTo(bt, loft([ring(x, 120 + R() * 140, z, 7), ring(x + Math.cos(a) * sp * .55, 160, z + Math.sin(a) * sp * .55, 6), ring(x + Math.cos(a) * sp, fy + 8, z + Math.sin(a) * sp, 5)], 5, false), { col: tr, mat: 21 }); cols.push([x + Math.cos(a) * sp * .7, Math.max(fy, -60) + 30, z + Math.sin(a) * sp * .7, 18]); }
  for (let k = 0; k < 6; k++) addTo(bt, SPHL, { t: [x + (R() - .5) * 300, H + R() * 120, z + (R() - .5) * 300], s: [160 + R() * 80, 90, 160 + R() * 80], col: HC(['#3e6a2a', '#4e7a32', '#36602a'][k % 3]), mat: 0 });
}

/* ---------- placement, called per chunk ---------- */
export function habitatFeatures(ch, bt, place, fy, lat, lon, d, bio, cols) {
  const R = rngS(((ch.ci * 2654435761) ^ (ch.cj * 40503) ^ 0x9e37) >>> 0), al = Math.abs(lat), trop = al < 28;
  const poi = (n, t, x, y, z, f) => ch.pois.push({ n, t, x: ch.x0 + x, y, z: ch.z0 + z, f });
  const P = (n, fn, minD) => place(n, (x, y, z) => fn(x, y, z), minD);
  /* place n of something and pin the habitat's journal marker on the first one that landed */
  const H = (name, t, fact, prob, n, fn, minD) => { let first = null; place(n, (x, y, z) => { if (!first) first = [x, y, z]; fn(x, y, z); }, minD); if (first && R() < prob) poi(name, t, first[0], first[1], first[2], fact); };
  /* everyday seabed crowd, by habitat */
  if (bio === 'reef') { P(14, (x, y, z) => star(bt, R, x, y, z, trop ? ['#c84a2a', '#e07a2a', '#5a3a8a'][Math.floor(R() * 3)] : '#b85a3a', 12 + R() * 8, 3)); P(16, (x, y, z) => urchin(bt, R, x, y, z, lon > -100 && lon < -50 ? '#1a1a1e' : '#3a2a3e', 4 + R() * 2, lon > -100 && lon < -50 ? 22 : 9)); P(10, (x, y, z) => anemone(bt, R, x, y, z, ['#d8a070', '#a8c070', '#d8d0b0'][Math.floor(R() * 3)], 10 + R() * 8, false)); P(6, (x, y, z) => cucumber(bt, R, x, y, z, '#3a2a22', 25 + R() * 15)); }
  if (bio === 'sand') { P(8, (x, y, z) => star(bt, R, x, y, z, trop ? '#d86a2a' : '#a86a4a', trop ? 18 : 10, trop ? 6 : 3)); P(10, (x, y, z) => cucumber(bt, R, x, y, z, ['#3a2e26', '#5a4a3a'][Math.floor(R() * 2)], 22 + R() * 18)); P(8, (x, y, z) => addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .08, pz]), { t: [x, y + 1, z], s: [7, 7, 7], col: HC('#e8dcc8'), mat: 3 }));
    if (trop && d < 60 && R() < .45) P(1, (x, y, z) => { gardenEels(bt, R, x, y, z); poi('Garden eel colony', 'life', x, y, z, HAB_FACTS.eels); }); }
  if (bio === 'grass') { P(6, (x, y, z) => star(bt, R, x, y, z, '#d8782a', 20, 7)); P(4, (x, y, z) => cucumber(bt, R, x, y, z, '#4a3a2a', 28)); }
  if (bio === 'coldshelf') { P(18, (x, y, z) => anemone(bt, R, x, y, z, ['#f0ece4', '#e8a070', '#f0d8c8'][Math.floor(R() * 3)], 14 + R() * 14, true)); P(12, (x, y, z) => star(bt, R, x, y, z, ['#b8462a', '#8a4a8a', '#d8783a'][Math.floor(R() * 3)], 10 + R() * 8, 3)); P(12, (x, y, z) => urchin(bt, R, x, y, z, ['#6a8a4a', '#8a4a6a'][Math.floor(R() * 2)], 4, 4));
    if (d > 40) { H('Sea pen field', 'life', HAB_FACTS.pens, .4, 16, (x, y, z) => seaPen(bt, R, x, y, z, 25 + R() * 20, R() < .5 ? '#e8a080' : '#f0d8b0')); } }
  if (bio === 'deep') { P(14, (x, y, z) => star(bt, R, x, y, z, '#d8c0b0', 14, 1.2), 200); P(8, (x, y, z) => cucumber(bt, R, x, y, z, '#a86a6a', 30), 200); P(10, (x, y, z) => seaPen(bt, R, x, y, z, 40, '#e8c0a0'), 200); }
  /* regional habitats */
  if (inB(OYSTER, lat, lon) && d < 12) { H('Oyster reef', 'life', HAB_FACTS.oyster, .6, 9, (x, y, z) => { addTo(bt, deform(SPHQ(), (px, py, pz) => [px, py * .28, pz]), { t: [x, y - 4, z], s: [70 + R() * 40, 60, 55 + R() * 40], R: rot3(R() * TAU, 0, 0), col: HC('#8a8478'), mat: 2 }); cols.push([x, y - 30, z, 45]); shellClump(bt, R, x, y + 8, z, ['#9a958a', '#b0aa9a', '#7a756a', '#c8c2b0'], 34, 7, 2); }, 30); }
  if (inB(MUSSEL, lat, lon) && d < 25) { H('Mussel bed', 'life', HAB_FACTS.mussel, .6, 8, (x, y, z) => { shellClump(bt, R, x, y, z, ['#1e2230', '#2a2e3e', '#161820', '#3a3226'], 60, 4, 3); }, 30); }
  if (inB(POSIDONIA, lat, lon) && d >= 16 && d < 40) { const g1 = HC("#2e5a2a"), g2 = HC("#5a7a3a"); H('Posidonia meadow', 'life', HAB_FACTS.posidonia, .5, 45, (cx, cy, cz) => { for (let k = 0; k < 42; k++) { const a = R() * TAU, rr = Math.sqrt(R()) * 70, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr, y = fy(x, z), H2 = 35 + R() * 55, w = 1.6, P2 = [], I = [0, 1, 2, 1, 3, 2, 2, 3, 4]; for (const [t, s2] of [[0, -1], [0, 1], [.6, -1], [.6, 1], [1, 0]]) P2.push(s2 * w * (1 - t * .5), H2 * t, 0); addTo(bt, { P: P2, I, N: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1] }, { t: [x, y - 1, z], R: rot3(R() * TAU, 0, (R() - .5) * .35), col: (px, py) => [g1, g2][py > H2 * .6 ? 1 : 0], mat: (px, py) => 19 + clamp(py / H2, 0, 1) * .4 }); } }, 40); }
  if (inB(HARDBOTTOM, lat, lon) && d > 12 && d < 90 && (bio === 'sand' || bio === 'reef')) { H('Sponge and sea-fan garden', 'life', HAB_FACTS.hard, .5, 10, (x, y, z) => seaFan(bt, R, x, y, z, ['#8a3a8a', '#c8a040', '#d86a3a'][Math.floor(R() * 3)], 60 + R() * 60)); P(5, (x, y, z) => barrelSponge(bt, R, x, y, z, 50 + R() * 70)); P(7, (x, y, z) => tubeSponges(bt, R, x, y, z, ['#8a4a9a', '#d8b03a', '#c86a3a'][Math.floor(R() * 3)])); }
  if (inB(COLDCORAL, lat, lon) && d > 150 && d < 1100) { H('Cold-water coral reef', 'reef', HAB_FACTS.coldcoral, .6, 22, (x, y, z) => { branchCoral(bt, R, x, y, z, R() < .7 ? '#f0ece4' : '#e8a070', 90 + R() * 90); cols.push([x, y + 40, z, 50]); }, 200); P(10, (x, y, z) => anemone(bt, R, x, y, z, '#f0e8e0', 18, true), 200); }
  if (inB(GLASSSPONGE, lat, lon) && d > 90 && d < 260) { H('Glass sponge reef', 'reef', HAB_FACTS.glass, .6, 26, (x, y, z) => { glassSponge(bt, R, x, y, z, 60 + R() * 90); cols.push([x, y + 40, z, 40]); }, 150); }
  if (trop && inB(MANGROVE, lat, lon) && d < 6) { H('Mangrove forest', 'life', HAB_FACTS.mangrove, .6, 5, (x, y, z) => mangrove(bt, R, x, y, z, cols), 8); }
}
