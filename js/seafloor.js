/* First Tide - seafloor.js
   Reef builders and seafloor plants, modelled on the real things:
   - hard corals: table and branching Acropora, elkhorn, brain, boulder (Porites / Orbicella), pillar
   - soft life: sea fans built as a real branching network, sea rods, leather and tree soft corals, anemones, giant clams
   - sponges: barrel, sfTube, azure vase, rope and encrusting
   - algae: Halimeda, shaving-brush, Padina, Dictyota, sea lettuce, red Gracilaria, benthic Sargassum, turf
   - seagrass shoots: turtle grass, manatee grass, paddle grass, Posidonia
   - giant kelp with gas floats and ruffled blades
   Anything flexible sways with the water (see swayM). Anything turtles really eat is also registered as food. */
import { TAU, clamp, vnoise } from './config.js';
import { LEAF, SPHL, SPHQ, addTo, deform, lin, loft, mixc, normals, ring, rot3 } from './engine-webgl.js';

/* sway material: a base material plus how far its tip moves (cm). The vertex shader moves the vertex
   with a smooth swell surge and a faster flutter; the fraction carries the amplitude. */
export const swayM = (base, amp) => amp <= .3 ? base : base + .45 * Math.pow(Math.min(1, amp / 200), 1 / 1.5);
/* material function for something rooted at y0 and H tall: the tip moves amp, the base not at all */
const sfSwayH = (base, y0, H, amp) => (px, py) => swayM(base, amp * Math.pow(clamp((py - y0) / H, 0, 1), 1.6));
const SC = lin, sfPick = (R, a) => a[Math.floor(R() * a.length)];
const SFM = { stony: 44, brain: 45, cups: 46, fuzzy: 47, lattice: 48, sponge: 49, leaf: 50, grass: 51, kelp: 52, clam: 53 };
export const FOOD_NAMES = { grass: 'seagrass', algae: 'algae', kelp: 'kelp', sponge: 'sponge', pens: 'sea pens', shellfish: 'shellfish' };

/* ---------- small geometry helpers ---------- */
function sfTube(bt, pts, seg, col, mat, caps) { addTo(bt, loft(pts.map(p => ring(p[0], p[1], p[2], p[3], p[4] === undefined ? p[3] : p[4])), seg, caps), { col, mat }); }
/* a flat strip through points, each with a width and a side direction: blades, fronds, ribbons */
function sfStrip(bt, pts, col, mat) {
  const P = [], I = [];
  for (const p of pts) { const [x, y, z, w, sx, sy, sz] = p; P.push(x - sx * w, y - sy * w, z - sz * w, x + sx * w, y + sy * w, z + sz * w); }
  for (let i = 0; i < pts.length - 1; i++) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  addTo(bt, { P, I, N: normals(P, I) }, { col, mat });
}
/* a polar plate: top and bottom surfaces over r(a), joined at the rim (table corals, leather corals, clam mantles) */
function sfPlate(bt, cx, cy, cz, rad, top, thick, na, nr, col, mat) {
  const P = [], I = [], row = na + 1;
  for (const side of [0, 1]) for (let ir = 0; ir <= nr; ir++) for (let ia = 0; ia <= na; ia++) {
    const a = ia / na * TAU, rr = ir / nr, r = rad(a) * rr, y = top(rr, a) - (side ? thick(rr, a) : 0);
    P.push(cx + Math.cos(a) * r, cy + y, cz + Math.sin(a) * r);
  }
  const off = (nr + 1) * row;
  for (let ir = 0; ir < nr; ir++) for (let ia = 0; ia < na; ia++) {
    const a = ir * row + ia, b = a + row; I.push(a, b, a + 1, a + 1, b, b + 1); I.push(off + a, off + a + 1, off + b, off + a + 1, off + b + 1, off + b);
  }
  for (let ia = 0; ia < na; ia++) { const t = nr * row + ia, u = off + t; I.push(t, u, t + 1, t + 1, u, u + 1); }
  addTo(bt, { P, I, N: normals(P, I) }, { col, mat });
}
const sfLump = (R, k) => { const s = R() * 99; return (px, py, pz) => { const f = 1 + k * (vnoise(px * 1.7 + s, pz * 1.7 + py * 1.3) - .5) + k * .4 * (vnoise(px * 4.1 + s, py * 3.7 + pz * 2.9) - .5); return [px * f, py * f, pz * f]; }; };

/* ---------- hard corals ---------- */
export function tableCoral(c, x, y, z, s) {
  const { bt, R } = c, base = SC(sfPick(R, ['#a8865a', '#8e9a6a', '#b89a70', '#9a7a5a', '#a08aa0', '#c0a878'])), rim = mixc(base, SC('#f0e8d8'), .55);
  const hs = (12 + R() * 18) * s, Rr = (32 + R() * 55) * s, p1 = R() * TAU, p2 = R() * TAU, tx = (R() - .5) * .12, tz = (R() - .5) * .12;
  sfTube(bt, [[x, y - 4, z, 9 * s], [x, y + hs * .6, z, 6 * s], [x, y + hs, z, 9 * s]], 7, base, SFM.stony, false);
  const rad = a => Rr * (1 + .1 * Math.sin(3 * a + p1) + .07 * Math.sin(7 * a + p2) + .04 * Math.sin(13 * a + p1 * 2) + .025 * Math.abs(Math.sin(a * Rr / (2.2 * s))));
  const top = (rr, a) => 2 * s + rr * rr * 11 * s + Math.pow(rr, 6) * 5 * s + rr * Rr * (Math.cos(a) * tx + Math.sin(a) * tz);
  sfPlate(bt, x, y + hs, z, rad, top, rr => (7 - 5.5 * rr) * s, Math.min(120, Math.round(Rr / (1.6 * s))), 5, (px, py, pz) => { const dx = px - x, dz = pz - z, rr = Math.hypot(dx, dz) / Rr, a = Math.atan2(dz, dx), st = Math.pow(.5 + .5 * Math.sin(a * Rr / (2.4 * s) + Math.sin(rr * 9) * .6), 3); return mixc(mixc(base, SC('#3a2e22'), .35 * st * (1 - rr * .5)), rim, clamp((rr - .86) * 5, 0, .8)); }, SFM.stony);
  /* the rim is a fringe of short upturned branch tips */
  /* a sparse scatter of short upright branchlets; the rest of the bristle is in the material */
  const nb = Math.min(36, Math.round(Rr * Rr / (90 * s * s)));
  for (let i = 0; i < nb; i++) { const a = R() * TAU, rr = .3 + Math.sqrt(R()) * .62, r = rad(a) * rr, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, py = y + hs + top(rr, a), L = (2 + R() * 2.5) * s;
    sfTube(bt, [[px, py - 1, pz, 1.1 * s], [px, py + L, pz, .7 * s]], 3, mixc(base, rim, rr * rr), SFM.stony, false); }
  c.cols.push([x, y + hs, z, Rr * .75]);
}
/* branching corals: Atlantic staghorn (long antlers) or Indo-Pacific bushy Acropora / Pocillopora */
export function branchingCoral(c, x, y, z, s, bush) {
  const { bt, R } = c, base = SC(bush ? sfPick(R, ['#b88a6a', '#9a8aa8', '#8aa088', '#c8a0a0', '#a89070', '#7a9ab0']) : sfPick(R, ['#c4a070', '#b89060', '#caa882'])), tip = mixc(base, SC(bush && R() < .4 ? '#c8b8f0' : '#f4ecdc'), .7);
  let segs = 0;
  const grow = (px, py, pz, az, el, len, r, d) => {
    if (segs++ > (bush ? 42 : 40)) return;
    const ex = px + Math.cos(el) * Math.cos(az) * len, ey = py + Math.sin(el) * len, ez = pz + Math.cos(el) * Math.sin(az) * len;
    const mx = (px + ex) / 2 + (R() - .5) * len * .12, my = (py + ey) / 2, mz = (pz + ez) / 2 + (R() - .5) * len * .12;
    const leaf = d <= 0;
    sfTube(bt, [[px, py, pz, r], [mx, my, mz, r * .9], [ex, ey, ez, r * (leaf ? .62 : .8)]], 4, leaf ? (qx, qy, qz) => mixc(base, tip, clamp(Math.hypot(qx - px, qy - py, qz - pz) / len, 0, 1)) : base, SFM.stony, leaf);
    if (leaf) return;
    const nb = bush ? 2 + (R() < .35 ? 1 : 0) : 2;
    for (let i = 0; i < nb; i++) grow(ex, ey, ez, az + (R() - .5) * (bush ? 1.6 : 1.1), clamp(el + (R() - .5) * .7 + (bush ? .15 : 0), .25, 1.45), len * (bush ? .72 : .78), r * .78, d - 1);
  };
  const roots = bush ? 4 + Math.floor(R() * 3) : 3 + Math.floor(R() * 2);
  for (let i = 0; i < roots; i++) { const a = R() * TAU, o = R() * 10 * s;
    grow(x + Math.cos(a) * o, y - 2, z + Math.sin(a) * o, a, bush ? .7 + R() * .6 : .6 + R() * .6, (bush ? 11 + R() * 6 : 22 + R() * 16) * s, (bush ? 2.8 : 3.2) * s, 3); }
  c.cols.push([x, y + (bush ? 18 : 30) * s, z, (bush ? 30 : 45) * s]);
}
/* elkhorn: broad flattened antlers spreading into the surge (shallow Caribbean reef crests) */
export function elkhorn(c, x, y, z, s) {
  const { bt, R } = c, base = SC(sfPick(R, ['#b88a3c', '#c09048', '#a87e3a'])), tip = mixc(base, SC('#f0e4c8'), .6);
  const grow = (px, py, pz, az, el, len, w, d) => {
    const ex = px + Math.cos(el) * Math.cos(az) * len, ey = py + Math.sin(el) * len, ez = pz + Math.cos(el) * Math.sin(az) * len;
    const leaf = d <= 0;
    sfTube(bt, [[px, py, pz, w * .5, w], [(px + ex) / 2, (py + ey) / 2 + len * .05, (pz + ez) / 2, w * .45, w * 1.1], [ex, ey, ez, w * (leaf ? .32 : .42), w * (leaf ? .75 : 1.1)]], 8, leaf ? (qx, qy, qz) => mixc(base, tip, clamp(Math.hypot(qx - px, qz - pz) / len, 0, 1)) : base, SFM.stony, leaf);
    if (leaf) return;
    for (const sd of [-1, 1]) grow(ex, ey, ez, az + sd * (.35 + R() * .3), clamp(el + .12 + (R() - .5) * .3, .1, .9), len * (.72 + R() * .15), w * .78, d - 1);
  };
  sfTube(bt, [[x, y - 4, z, 13 * s], [x, y + 22 * s, z, 10 * s]], 8, base, SFM.stony, false);
  const n = 2 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) grow(x, y + 20 * s, z, R() * TAU, .25 + R() * .3, (32 + R() * 18) * s, 13 * s, 2 + (R() < .5 ? 1 : 0));
  c.cols.push([x, y + 30 * s, z, 70 * s]);
}
/* brain coral: a low dome whose meandering ridges and valleys are drawn by its material */
export function brainCoral(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#b8a060', '#a89a6a', '#8a9a5a', '#c0a878', '#9a8a70', '#b0b070'])), r = (20 + R() * 42) * s;
  const lp = sfLump(R, .16);
  addTo(bt, deform(SPHQ(), (px, py, pz) => { const q = lp(px, Math.max(py, -.3), pz); return [q[0], q[1] * .72, q[2]]; }), { t: [x, y + r * .18, z], R: rot3(R() * TAU, 0, 0), s: [r, r, r * (.85 + R() * .25)], col, mat: SFM.brain });
  c.cols.push([x, y + r * .35, z, r * .9]);
}
/* boulder corals: lumpy mounds of merged lobes covered in tiny cup-shaped corallites */
export function boulderCoral(c, x, y, z, s, atl) {
  const { bt, R } = c, col = SC(atl ? sfPick(R, ['#a88a5a', '#8a8a5a', '#b09a6a', '#7a8a6a']) : sfPick(R, ['#b09a7a', '#9a8a8a', '#a8a070', '#c0a8a0', '#8a7aa0']));
  const n = 2 + Math.floor(R() * 4), r0 = (22 + R() * 34) * s;
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = i ? r0 * (.4 + R() * .5) : 0, r = r0 * (i ? .55 + R() * .4 : 1), h = atl && R() < .4 ? 1.3 + R() * .6 : .7 + R() * .3;
    addTo(bt, deform(SPHQ(), (px, py, pz) => { const q = sfLump(R, .2)(px, Math.max(py, -.35), pz); return [q[0], q[1] * h, q[2]]; }), { t: [x + Math.cos(a) * d, y + r * .15, z + Math.sin(a) * d], s: [r, r, r], col: mixc(col, SC('#e8dcc0'), R() * .15), mat: SFM.cups }); }
  c.cols.push([x, y + r0 * .4, z, r0]);
}
/* pillar coral (Caribbean): upright columns, furry with polyps that stay out in daylight */
export function pillarCoral(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#b8a070', '#a89068', '#c4ac80']));
  const n = 4 + Math.floor(R() * 6);
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * 22 * s, h = (45 + R() * 110) * s, r = (7 + R() * 5) * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, lx = (R() - .5) * .1, lz = (R() - .5) * .1;
    sfTube(bt, [[px, y - 3, pz, r * 1.15], [px + lx * h * .5, y + h * .5, pz + lz * h * .5, r], [px + lx * h, y + h - r * .4, pz + lz * h, r * .9], [px + lx * h, y + h, pz + lz * h, r * .45]], 9, col, sfSwayH(SFM.fuzzy, y, h, 1.2), true); }
  c.cols.push([x, y + 50 * s, z, 35 * s]);
}

/* ---------- soft corals, fans, anemones, clams ---------- */
/* sea fan: a flat, slightly curved network of branches that grows across the current, with fine mesh between them */
export function seaFan(c, x, y, z, s, colHex) {
  const { bt, R } = c, col = SC(colHex || sfPick(R, ['#7a3a8a', '#8a4a9a', '#c8a640', '#b8442e', '#d8782e', '#6a2a6a'])), Hf = (45 + R() * 65) * s, yaw = R() * TAU;
  const U = [Math.cos(yaw), 0, Math.sin(yaw)], Nn = [-Math.sin(yaw), 0, Math.cos(yaw)], curv = (R() - .5) * .5;
  const W = (u, v) => [x + U[0] * u + Nn[0] * curv * u * u / Hf, y + v, z + U[2] * u + Nn[2] * curv * u * u / Hf];
  const tips = [], stemTop = 7 * s, amp = 9 * s, mt = sfSwayH(SFM.fuzzy, y, Hf, amp);
  sfTube(bt, [[...W(0, -3), 2.6 * s], [...W(0, stemTop), 2.2 * s]], 5, col, SFM.fuzzy, false);
  const grow = (u, v, ang, len, r, d) => {
    const eu = u + Math.sin(ang) * len, ev = v + Math.cos(ang) * len, mu = (u + eu) / 2 + (R() - .5) * len * .1, mv = (v + ev) / 2;
    sfTube(bt, [[...W(u, v), r], [...W(mu, mv), r * .85], [...W(eu, ev), r * .7]], 4, col, mt, false);
    if (d <= 0) { tips.push([eu, ev]); return; }
    const spread = .32 + R() * .15;
    grow(eu, ev, ang - spread, len * (.74 + R() * .1), r * .74, d - 1); grow(eu, ev, ang + spread, len * (.74 + R() * .1), r * .74, d - 1);
  };
  for (const a0 of [-.6, -.2, .2, .6]) grow(0, stemTop, a0 + (R() - .5) * .15, Hf * .36, 1.9 * s, 3);
  /* the mesh: a fan from the stem out to the branch tips, its edge smoothed and scalloped */
  tips.sort((p, q) => Math.atan2(p[0], p[1] - stemTop) - Math.atan2(q[0], q[1] - stemTop));
  const rr = tips.map(p => Math.hypot(p[0], p[1] - stemTop)), an = tips.map(p => Math.atan2(p[0], p[1] - stemTop));
  const P = [], I = [], o = W(0, stemTop); P.push(...o);
  for (let i = 0; i < tips.length; i++) { const r = (rr[Math.max(0, i - 1)] + 2 * rr[i] + rr[Math.min(tips.length - 1, i + 1)]) / 4 * .97;
    for (const f of [.5, 1]) P.push(...W(Math.sin(an[i]) * r * f, stemTop + Math.cos(an[i]) * r * f)); }
  for (let i = 0; i < tips.length - 1; i++) { const a = 1 + i * 2, b = a + 2; I.push(0, a, b, a, a + 1, b, b, a + 1, b + 1); }
  addTo(bt, { P, I, N: normals(P, I) }, { col: mixc(col, SC('#000000'), .1), mat: sfSwayH(SFM.lattice, y, Hf, amp) });
  for (const f of [-.3, 0, .3]) { const q = W(Hf * f, Hf * .55); c.cols.push([q[0], q[1], q[2], Hf * .22]); }
}
/* sea rods and plumes (Caribbean gorgonians): bushes of thin, furry, swaying stems */
export function seaRod(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a6a4a', '#6a3a5a', '#a88a5a', '#5a4a6a', '#9a7a50'])), H = (40 + R() * 60) * s, mt = sfSwayH(SFM.fuzzy, y, H, 28 * s);
  const grow = (px, py, pz, az, el, len, r, d) => {
    const ex = px + Math.cos(el) * Math.cos(az) * len, ey = py + Math.sin(el) * len, ez = pz + Math.cos(el) * Math.sin(az) * len;
    sfTube(bt, [[px, py, pz, r], [(px + ex) / 2, (py + ey) / 2, (pz + ez) / 2, r * .95], [ex, ey, ez, r * .85]], 5, col, mt, d <= 0);
    if (d <= 0) return;
    for (let i = 0; i < 2; i++) grow(ex, ey, ez, az + (R() - .5) * 1.4, clamp(el + (R() - .3) * .5, .9, 1.5), len * .85, r * .85, d - 1);
  };
  const n = 2 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) grow(x + (R() - .5) * 6, y - 2, z + (R() - .5) * 6, R() * TAU, 1.1 + R() * .3, H * .34, 1.7 * s, 2);
  c.cols.push([x, y + H * .45, z, H * .3]);
}
/* leather coral (Sarcophyton): a stalk under a thick folded cap of polyps */
export function leatherCoral(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#d8d0a0', '#c8c88a', '#b8c098', '#e0c8a0', '#a8c0b0'])), hs = (16 + R() * 16) * s, Rr = (16 + R() * 20) * s, ph = R() * TAU, nf = 5 + Math.floor(R() * 4);
  sfTube(bt, [[x, y - 3, z, Rr * .5], [x, y + hs * .6, z, Rr * .34], [x, y + hs, z, Rr * .45]], 9, mixc(col, SC('#f0ecd8'), .3), SFM.fuzzy, false);
  sfPlate(bt, x, y + hs, z, a => Rr * (1 + .08 * Math.sin(3 * a + ph)), (rr, a) => 4 * s * (1 - rr * rr) + Math.pow(rr, 2.5) * (Math.sin(nf * a + ph) * 7 * s - 3 * s), rr => (7 - 4 * rr) * s, 48, 6, col, sfSwayH(SFM.fuzzy, y, hs + 9 * s, 3 * s));
  c.cols.push([x, y + hs, z, Rr * .8]);
}
/* tree soft coral (Dendronephthya): see-through stalks carrying bright clusters of polyps */
export function treeSoftCoral(c, x, y, z, s) {
  const { bt, R } = c, polyp = SC(sfPick(R, ['#e04a6a', '#f07a3a', '#b84ad0', '#f0c040', '#e86aa0'])), stalk = mixc(polyp, SC('#f4f0f0'), .7), H = (30 + R() * 40) * s, mt = sfSwayH(SFM.fuzzy, y, H, 10 * s);
  const grow = (px, py, pz, az, el, len, r, d) => {
    const ex = px + Math.cos(el) * Math.cos(az) * len, ey = py + Math.sin(el) * len, ez = pz + Math.cos(el) * Math.sin(az) * len;
    sfTube(bt, [[px, py, pz, r], [ex, ey, ez, r * .75]], 5, stalk, mt, false);
    if (d <= 0) { addTo(bt, SPHL, { t: [ex, ey + 1.5 * s, ez], s: [4.2 * s, 3.4 * s, 4.2 * s], col: polyp, mat: mt(0, ey) }); return; }
    for (let i = 0; i < 2 + (R() < .4 ? 1 : 0); i++) grow(ex, ey, ez, az + (R() - .5) * 2, clamp(el + (R() - .5) * .8, .4, 1.3), len * .72, r * .7, d - 1);
  };
  grow(x, y - 2, z, R() * TAU, 1.35, H * .4, 3.2 * s, 2);
  c.cols.push([x, y + H * .5, z, H * .35]);
}
/* sea anemone with stinging tentacles that wave; clownfish use the tropical ones */
export function reefAnemone(c, x, y, z, s, host) {
  const { bt, R } = c, body = SC(sfPick(R, ['#a85a4a', '#8a6a5a', '#c08a70'])), tent = SC(sfPick(R, ['#c8e070', '#e0a0c0', '#a0d0e0', '#d8c890', '#f0b080']));
  sfTube(bt, [[x, y - 2, z, 12 * s], [x, y + 8 * s, z, 10 * s], [x, y + 10 * s, z, 12 * s]], 10, body, SFM.fuzzy, true);
  const n = 30;
  for (let i = 0; i < n; i++) { const a = R() * TAU, rr = R() * 11 * s, L = (12 + R() * 10) * s, el = .5 + R() * .9, bx = x + Math.cos(a) * rr, bz = z + Math.sin(a) * rr, by = y + 10 * s;
    const ex = bx + Math.cos(a) * Math.cos(el) * L, ey = by + Math.sin(el) * L, ez = bz + Math.sin(a) * Math.cos(el) * L;
    sfTube(bt, [[bx, by, bz, 1.2 * s], [(bx + ex) / 2, (by + ey) / 2 + 1.5 * s, (bz + ez) / 2, 1 * s], [ex, ey, ez, .55 * s]], 3, (px, py) => mixc(tent, SC('#f8f4e8'), clamp((py - by) / L - .6, 0, .5)), sfSwayH(SFM.fuzzy, by, L, 9 * s), false); }
  if (host) host.push([x, y + 25 * s, z]);
  c.cols.push([x, y + 10 * s, z, 15 * s]);
}
/* giant clam (Indo-Pacific): a fluted shell open to show its brilliant mantle */
export function giantClam(c, x, y, z, s) {
  const { bt, R } = c, mantle = SC(sfPick(R, ['#2a6ad0', '#1a9a8a', '#6a3ac0', '#3aa0c8', '#8a9a3a'])), shell = SC('#d8d0bc'), L = (18 + R() * 22) * s, yaw = R() * TAU;
  for (const sd of [-1, 1]) addTo(bt, deform(SPHQ(), (px, py, pz) => { const f = 1 + .12 * Math.cos(Math.atan2(pz, px) * 7); return [px * f, Math.max(py, -.2) * f * .9, pz * .55]; }), { t: [x, y, z], R: rot3(yaw, 0, sd * .5), s: [L, L * .7, L], col: shell, mat: SFM.clam });
  addTo(bt, SPHL, { t: [x, y + L * .62, z], R: rot3(yaw, 0, 0), s: [L * .95, L * .2, L * .33], col: mantle, mat: SFM.clam });
  c.cols.push([x, y + L * .4, z, L * .7]);
}

/* ---------- sponges (hawksbills' main food; others nibble them) ---------- */
export function barrelSponge(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a3a2a', '#9a5a3a', '#7a4a36', '#a0603e'])), H = (40 + R() * 70) * s, r = H * (.38 + R() * .15), rs = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; rs.push(ring(x, y - 3 + t * H, z, r * (.72 + .5 * t - .12 * t * t))); }
  addTo(bt, loft(rs, 24, false, (ri, u) => 1 + .1 * Math.max(0, Math.sin(u * 12)) ** 3 + .03 * Math.sin(u * 37)), { col, mat: SFM.sponge });
  addTo(bt, loft([ring(x, y + H, z, r * 1.08), ring(x, y + H - 4 * s, z, r * .95), ring(x, y + H * .3, z, r * .55)], 20, true), { col: (px, py) => mixc(SC('#2a140e'), col, clamp((py - y - H * .85) / (H * .15), 0, 1)), mat: SFM.sponge });
  c.cols.push([x, y + H * .5, z, r * 1.05]); c.food.push([x, y + H, z, 'sponge', 'barrel sponge', r]);
}
export function tubeSponges(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a4a9a', '#d8b03a', '#c86a3a', '#6a6ab8', '#c04a6a'])), n = 3 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) { const h = (22 + R() * 45) * s, ox = (R() - .5) * 18 * s, oz = (R() - .5) * 18 * s, r = (3 + R() * 3) * s, lx = ox * .4, lz = oz * .4;
    addTo(bt, loft([ring(x + ox, y - 2, z + oz, r * .8), ring(x + ox + lx * .5, y + h * .5, z + oz + lz * .5, r), ring(x + ox + lx, y + h, z + oz + lz, r * 1.18), ring(x + ox + lx, y + h - 1.5 * s, z + oz + lz, r * .85), ring(x + ox + lx, y + h - r * 3, z + oz + lz, r * .6)], 10, true), { col: (px, py) => py > y + h - r * 1.5 && Math.hypot(px - x - ox - lx, 0) < 1e9 ? mixc(col, SC('#1a0e10'), clamp((y + h - py) / r, 0, 1) * .0) : col, mat: SFM.sponge });
    addTo(bt, loft([ring(x + ox + lx, y + h - 1.6 * s, z + oz + lz, r * .82), ring(x + ox + lx, y + h - r * 2.6, z + oz + lz, r * .55)], 10, true), { col: SC('#1c1014'), mat: SFM.sponge }); }
  c.food.push([x, y + 30 * s, z, 'sponge', 'tube sponge', 15 * s]); c.cols.push([x, y + 22 * s, z, 20 * s]);
}
export function vaseSponge(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a8ad8', '#a070c8', '#d080b0', '#70a0d8'])), H = (25 + R() * 30) * s, rs = [];
  for (let i = 0; i <= 6; i++) { const t = i / 6; rs.push(ring(x, y - 2 + t * H, z, (3 + 15 * t * t) * s)); }
  rs.push(ring(x, y + H - 2 * s, z, 15.5 * s));
  addTo(bt, loft(rs, 18, true, (ri, u) => 1 + .14 * Math.sin(u * 6 + ri) * (ri / 7)), { col, mat: SFM.sponge });
  addTo(bt, loft([ring(x, y + H - 2.5 * s, z, 14 * s), ring(x, y + H * .45, z, 5 * s)], 16, true), { col: mixc(col, SC('#1a1020'), .7), mat: SFM.sponge });
  c.food.push([x, y + H, z, 'sponge', 'vase sponge', 14 * s]); c.cols.push([x, y + H * .6, z, 15 * s]);
}
export function ropeSponge(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a2a6a', '#b0403a', '#6a3a8a'])), n = 3 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) { const a = R() * TAU, L = (40 + R() * 50) * s, pts = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([x + Math.cos(a) * L * t * .8 + Math.sin(t * 5 + i) * 4 * s, y + Math.sin(t * Math.PI) * L * .45 + 2, z + Math.sin(a) * L * t * .8 + Math.cos(t * 4 + i) * 4 * s, (2.2 - t * .6) * s]); }
    sfTube(bt, pts, 6, col, sfSwayH(SFM.sponge, y, L * .45, 4 * s), true); }
  c.food.push([x, y + 10 * s, z, 'sponge', 'rope sponge', 30 * s]);
}
export function encrustingSponge(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#e0701e', '#d84a2a', '#e8b030', '#c04a8a'])), r = (12 + R() * 18) * s;
  addTo(bt, deform(SPHQ(), (px, py, pz) => { const q = sfLump(R, .35)(px, Math.max(py, -.2), pz); return [q[0], q[1] * .22, q[2]]; }), { t: [x, y + 1, z], R: rot3(R() * TAU, 0, 0), s: [r, r, r * (.6 + R() * .5)], col, mat: SFM.sponge });
  c.food.push([x, y + 4, z, 'sponge', 'encrusting sponge', r]);
}

/* ---------- algae (green turtles graze most of these) ---------- */
export function halimeda(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#5a9a3a', '#6aa84a', '#4e8a34'])), pale = mixc(col, SC('#e8f0d0'), .45);
  let n = 0;
  const chain = (px, py, pz, az, el, k) => { if (n++ > 34 || k <= 0) return; const d = 2.6 * s, ex = px + Math.cos(el) * Math.cos(az) * d, ey = py + Math.sin(el) * d, ez = pz + Math.cos(el) * Math.sin(az) * d;
    addTo(bt, LEAF, { t: [ex, ey, ez], R: rot3(az, 0, Math.PI / 2 - el), s: [1.7 * s, 1, 2 * s], col: k < 3 ? col : pale, mat: swayM(SFM.leaf, clamp((ey - y) / 4, 0, 4)) });
    chain(ex, ey, ez, az + (R() - .5) * .5, clamp(el + (R() - .5) * .4, .5, 1.5), k - 1); if (R() < .3) chain(ex, ey, ez, az + (R() - .5) * 2, clamp(el - .4, .4, 1.3), k - 2); };
  for (let i = 0; i < 4; i++) chain(x, y + 1, z, R() * TAU, 1 + R() * .4, 4 + Math.floor(R() * 4));
  c.food.push([x, y + 8 * s, z, 'algae', 'Halimeda algae', 8 * s]);
}
export function shavingBrush(c, x, y, z, s) {
  const { bt, R } = c, col = SC('#5a8a3a'), H = (6 + R() * 5) * s;
  sfTube(bt, [[x, y - 1, z, .8 * s], [x, y + H, z, .7 * s]], 5, mixc(col, SC('#d8e0c0'), .5), SFM.leaf, false);
  for (let i = 0; i < 22; i++) { const a = R() * TAU, el = .3 + R() * 1.2, L = (3 + R() * 2) * s; sfTube(bt, [[x, y + H, z, .25 * s], [x + Math.cos(a) * Math.cos(el) * L, y + H + Math.sin(el) * L, z + Math.sin(a) * Math.cos(el) * L, .15 * s]], 3, col, swayM(SFM.leaf, 2), false); }
  c.food.push([x, y + H, z, 'algae', 'shaving-brush algae', 6 * s]);
}
/* Padina: little brown funnel fans banded with white */
export function padina(c, x, y, z, s) {
  const { bt, R } = c, n = 3 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) { const yaw = R() * TAU, r = (5 + R() * 5) * s, ox = (R() - .5) * 8 * s, oz = (R() - .5) * 8 * s, P = [], I = [];
    for (let k = 0; k <= 3; k++) for (let j = 0; j <= 8; j++) { const rr = k / 3 * r, a = -1.3 + j / 8 * 2.6; P.push(Math.sin(a) * rr, rr * (.85 + .25 * Math.cos(a)), Math.cos(a) * rr * .45 * (k / 3)); }
    for (let k = 0; k < 3; k++) for (let j = 0; j < 8; j++) { const a = k * 9 + j; I.push(a, a + 9, a + 1, a + 1, a + 9, a + 10); }
    addTo(bt, { P, I, N: normals(P, I) }, { t: [x + ox, y, z + oz], R: rot3(yaw, 0, 0), col: (px, py) => { const rr = Math.hypot(px, py) / r; return mixc(SC('#8a6a3a'), SC('#ece4d0'), Math.pow(.5 + .5 * Math.sin(rr * 18), 6) * .8); }, mat: (px, py) => swayM(SFM.leaf, 3 * s * py / r) }); }
  c.food.push([x, y + 5 * s, z, 'algae', 'Padina algae', 10 * s]);
}
/* Dictyota: forked flat brown blades, often with a blue sheen */
export function dictyota(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#6a5a2a', '#7a6a32', '#5a5a3a'])), sheen = mixc(col, SC('#5aa0c8'), .35);
  const blade = (px, py, pz, az, el, L, w, d) => { const ex = px + Math.cos(el) * Math.cos(az) * L, ey = py + Math.sin(el) * L, ez = pz + Math.cos(el) * Math.sin(az) * L, sx = -Math.sin(az), sz = Math.cos(az);
    sfStrip(bt, [[px, py, pz, w, sx, 0, sz], [(px + ex) / 2, (py + ey) / 2, (pz + ez) / 2, w, sx, 0, sz], [ex, ey, ez, w * .9, sx, 0, sz]], d % 2 ? sheen : col, sfSwayH(SFM.leaf, y, 16 * s, 6 * s));
    if (d > 0) for (const sd of [-1, 1]) blade(ex, ey, ez, az + sd * .35, el - .05, L * .85, w * .9, d - 1); };
  for (let i = 0; i < 5; i++) blade(x, y, z, R() * TAU, 1 + R() * .3, (4 + R() * 2) * s, .6 * s, 2);
  c.food.push([x, y + 8 * s, z, 'algae', 'Dictyota algae', 10 * s]);
}
/* sea lettuce (Ulva): crinkled bright green sheets */
export function seaLettuce(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#5ab83a', '#6ac84a', '#4aa832'])), n = 4 + Math.floor(R() * 4);
  for (let i = 0; i < n; i++) { const yaw = R() * TAU, L = (8 + R() * 10) * s, w = (4 + R() * 4) * s, sx = -Math.sin(yaw), sz = Math.cos(yaw), el = .5 + R() * .7, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, px = x + Math.cos(yaw) * Math.cos(el) * L * t, pz = z + Math.sin(yaw) * Math.cos(el) * L * t, py = y + Math.sin(el) * L * t + Math.sin(t * 9 + i) * 1.5 * s; pts.push([px, py, pz, w * Math.sin(.3 + t * 2.4) * .8, sx, Math.sin(t * 11 + i) * .4, sz]); }
    sfStrip(bt, pts, col, sfSwayH(SFM.leaf, y, L, 7 * s)); }
  c.food.push([x, y + 6 * s, z, 'algae', 'sea lettuce', 12 * s]);
}
/* red algae (Gracilaria): bushy, thin, rubbery branches; a favourite of green turtles */
export function redAlgae(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a3a3a', '#a04a4a', '#7a2e3e', '#9a5a4a']));
  const grow = (px, py, pz, az, el, L, d) => { const ex = px + Math.cos(el) * Math.cos(az) * L, ey = py + Math.sin(el) * L, ez = pz + Math.cos(el) * Math.sin(az) * L;
    sfTube(bt, [[px, py, pz, .45 * s], [(px + ex) / 2 + (R() - .5) * 2, (py + ey) / 2, (pz + ez) / 2 + (R() - .5) * 2, .4 * s], [ex, ey, ez, .3 * s]], 3, col, sfSwayH(SFM.leaf, y, 20 * s, 7 * s), false);
    if (d > 0) for (let i = 0; i < 2; i++) grow(ex, ey, ez, az + (R() - .5) * 1.8, clamp(el + (R() - .5) * .8, .3, 1.4), L * .8, d - 1); };
  for (let i = 0; i < 4; i++) grow(x, y, z, R() * TAU, .9 + R() * .5, (7 + R() * 3) * s, 2);
  c.food.push([x, y + 8 * s, z, 'algae', 'red algae', 12 * s]);
}
/* benthic Sargassum: leafy brown bushes held up by little gas bladders */
export function sargassumBush(c, x, y, z, s) {
  const { bt, R } = c, col = SC(sfPick(R, ['#8a6a2a', '#9a7a30', '#7a5e26'])), H = (25 + R() * 35) * s, mt = sfSwayH(SFM.leaf, y, H, 22 * s);
  for (let i = 0; i < 3; i++) { const a = R() * TAU, lean = R() * .3, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([x + Math.cos(a) * lean * H * t, y - 1 + H * t, z + Math.sin(a) * lean * H * t, .5 * s]); }
    sfTube(bt, pts, 4, mixc(col, SC('#3a2a10'), .3), mt, false);
    for (let k = 1; k <= 6; k++) { const t = k / 6.5, p = [x + Math.cos(a) * lean * H * t, y + H * t, z + Math.sin(a) * lean * H * t], la = R() * TAU, L = (3 + R() * 2) * s, sx = -Math.sin(la), sz = Math.cos(la);
      sfStrip(bt, [[p[0], p[1], p[2], .5 * s, sx, 0, sz], [p[0] + Math.cos(la) * L * .5, p[1] + 1, p[2] + Math.sin(la) * L * .5, .9 * s, sx, 0, sz], [p[0] + Math.cos(la) * L, p[1] + 2, p[2] + Math.sin(la) * L, .2 * s, sx, 0, sz]], col, mt);
      if (k % 2) addTo(bt, SPHL, { t: [p[0] - Math.cos(la) * 1.5 * s, p[1], p[2] - Math.sin(la) * 1.5 * s], s: [.7 * s, .7 * s, .7 * s], col: SC('#b8902e'), mat: mt(0, p[1]) }); } }
  c.food.push([x, y + H * .5, z, 'algae', 'sargassum weed', 15 * s]); c.cols.push([x, y + H * .45, z, H * .3]);
}

/* ---------- seagrass ---------- */
const SF_GRASS = { thalassia: ['#5a8a32', '#4a7a2a', '#6a9a3a'], posidonia: ['#3a6a2a', '#2e5a26', '#4a7a32'] };
/* one shoot of strap-like blades (turtle grass, eelgrass, Posidonia): pale at the base, green, older tips browned and fuzzy with epiphytes */
export function grassShoot(c, x, y, z, s, kind) {
  const { bt, R } = c, posi = kind === 'posidonia', g = SC(sfPick(R, posi ? SF_GRASS.posidonia : SF_GRASS.thalassia)), basec = mixc(g, SC('#e8ecc8'), .55), tipc = mixc(g, SC(posi ? '#8a6a3a' : '#a89a5a'), .75);
  const n = posi ? 4 + Math.floor(R() * 3) : 2 + Math.floor(R() * 3), yaw = R() * TAU, sx = -Math.sin(yaw), sz = Math.cos(yaw), w = (posi ? .5 : .55) * s;
  for (let i = 0; i < n; i++) { const L = (posi ? 40 + R() * 50 : 14 + R() * 22) * s, lean = (i - (n - 1) / 2) * .22 + (R() - .5) * .2, bend = .25 + R() * .45, dir = R() < .5 ? -1 : 1, brown = R() < .35 ? .55 + R() * .3 : 1.1, pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5, h = L * t, off = (lean * h + dir * bend * h * t * .55);
      pts.push([x + Math.cos(yaw) * off + sx * i * .25, y - 1 + h * (1 - bend * t * t * .25), z + Math.sin(yaw) * off + sz * i * .25, k === 5 ? w * .45 : w, sx, 0, sz]); }
    sfStrip(bt, pts, (px, py) => { const t = clamp((py - y) / L, 0, 1); return t < .25 ? mixc(basec, g, t / .25) : t < brown ? g : mixc(g, tipc, clamp((t - brown) / .25, 0, 1)); }, sfSwayH(SFM.grass, y, L, (posi ? 16 : 9) * s * (L / (30 * s)))); }
}
/* manatee grass: round, needle-thin blades */
export function manateeGrass(c, x, y, z, s) {
  const { bt, R } = c, g = SC('#5a8a3a'), n = 2 + Math.floor(R() * 2);
  for (let i = 0; i < n; i++) { const L = (20 + R() * 25) * s, a = R() * TAU, b = R() * .4;
    sfTube(bt, [[x, y - 1, z, .18 * s], [x + Math.cos(a) * b * L * .4, y + L * .5, z + Math.sin(a) * b * L * .4, .16 * s], [x + Math.cos(a) * b * L, y + L * .95, z + Math.sin(a) * b * L, .1 * s]], 3, (px, py) => mixc(mixc(g, SC('#e0e8c0'), .4), g, clamp((py - y) / (L * .3), 0, 1)), sfSwayH(SFM.grass, y, L, 10 * s), false); }
}
/* paddle grass (Halophila): pairs of small oval leaves close to the sand; green turtles love it */
export function paddleGrass(c, x, y, z, s) {
  const { bt, R } = c, g = SC(sfPick(R, ['#6aa03a', '#5a9a3a'])), n = 3 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = R() * 4 * s, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, h = (2 + R() * 2) * s;
    sfTube(bt, [[px, y - .5, pz, .1 * s], [px, y + h, pz, .1 * s]], 3, g, SFM.grass, false);
    for (const sd of [-1, 1]) { const la = a + sd * .9; addTo(bt, LEAF, { t: [px + Math.cos(la) * 1.3 * s, y + h + .6 * s, pz + Math.sin(la) * 1.3 * s], R: rot3(-la, 0, .3), s: [1.5 * s, 1, .9 * s], col: g, mat: swayM(SFM.grass, 1.5 * s) }); } }
}

/* ---------- giant kelp ---------- */
/* holdfast, a few thin stipes with a gas float and a ruffled blade every half metre or so, and a canopy at the surface */
export function giantKelp(c, x, y, z, s, R0) {
  const { bt, R } = c, R2 = R0 || R, surf = -60, H = surf - y;
  if (H < 250) return;
  const stipeC = SC('#6a5222'), bladeC = SC(sfPick(R2, ['#9a7e2e', '#8a7228', '#a88a34'])), floatC = SC('#a88a38');
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + R() * .5; sfTube(bt, [[x, y + 6 * s, z, 2 * s], [x + Math.cos(a) * 9 * s, y + 2, z + Math.sin(a) * 9 * s, 1.2 * s], [x + Math.cos(a) * 14 * s, y - 2, z + Math.sin(a) * 14 * s, .8 * s]], 4, SC('#4a3a1a'), SFM.kelp, false); }
  const ns = 3 + Math.floor(R() * 4), cd = R() * TAU;
  for (let si = 0; si < ns; si++) {
    const ph = R() * 9, drift = 25 + R() * 35, top = Math.min(H, H + 30), mt = (px, py) => swayM(SFM.kelp, 160 * Math.pow(clamp((py - y) / H, 0, 1), 1.2) + 8);
    const path = t => { const h = top * t, lean = t * t * drift; return [x + Math.sin(t * 3 + ph) * 18 * t + Math.cos(cd) * lean, y + h, z + Math.cos(t * 2.3 + ph) * 18 * t + Math.sin(cd) * lean]; };
    const segs = Math.max(4, Math.ceil(top / 140)), pts = [];
    for (let k = 0; k <= segs; k++) { const p = path(k / segs); pts.push([p[0], p[1], p[2], (1 - k / segs * .3) * .9 * s]); }
    sfTube(bt, pts, 4, stipeC, mt, false);
    for (let h = 60; h < top; h += 150) { const q = path(h / top); c.cols.push([q[0], q[1], q[2], 16]); }
    /* surface canopy: the stipe's last few metres lie along the surface, downstream */
    const cpts = [], cl = 120 + R() * 160, e = path(1);
    for (let k = 0; k <= 4; k++) { const t = k / 4; cpts.push([e[0] + Math.cos(cd + si) * cl * t, surf + 15 - t * 8, e[2] + Math.sin(cd + si) * cl * t, .8 * s]); }
    sfTube(bt, cpts, 4, stipeC, mt, false);
    const step = (36 + R() * 12) * s, nb = Math.floor(top / step);
    const blade = (p, ang, L) => { const sx = -Math.sin(ang), sz = Math.cos(ang), up = .35 + R() * .4, bp = [];
      { const fx = p[0] + Math.cos(ang) * 2.5 * s, fz = p[2] + Math.sin(ang) * 2.5 * s; sfTube(bt, [[fx, p[1] - 1.5 * s, fz, .6 * s], [fx, p[1] + .5 * s, fz, 1.5 * s], [fx, p[1] + 2.5 * s, fz, .7 * s]], 4, floatC, mt(0, p[1]), false); }
      for (let k = 0; k <= 5; k++) { const t = k / 5, d = 3 * s + L * t; bp.push([p[0] + Math.cos(ang) * d * Math.cos(up), p[1] + 2 + Math.sin(up) * d - t * t * L * .3, p[2] + Math.sin(ang) * d * Math.cos(up), (k === 0 ? 1.2 : k === 5 ? 1.2 : 4.6) * s * (1 + .15 * Math.sin(k * 2.7)), sx, Math.sin(k * 2.1 + ang) * .5, sz]); }
      sfStrip(bt, bp, bladeC, mt); };
    for (let k = 1; k <= nb; k++) { const t = k * step / top, p = path(t); blade(p, (k % 2 ? 0 : Math.PI) + cd + (R() - .5) * 1.2, (55 + R() * 30) * s); }
    for (let k = 1; k <= 5; k++) { const t = k / 5, p = [e[0] + Math.cos(cd + si) * cl * t, surf + 14 - t * 8, e[2] + Math.sin(cd + si) * cl * t]; blade(p, cd + si + (k % 2 ? 1.6 : -1.6), (50 + R() * 25) * s); }
    for (let h = 150; h < top; h += 300) { const p = path(h / top); c.food.push([p[0], p[1], p[2], 'kelp', 'giant kelp', 45 * s]); }
    if (si === 0) addHome(c, 'kelp', x, y, z, 60, { h: top });
  }
}

/* ---------- rock with turf algae (grazed by green turtles and parrotfish) ---------- */
export function reefRock(c, x, y, z, r, flat) {
  const { bt, R } = c, s0 = R() * 99, c0 = SC(sfPick(R, ['#7a7062', '#8a7e6a', '#6e6a5c'])), turf = SC(sfPick(R, ['#6a7a3a', '#7a7a42', '#5a6a36'])), pinkc = SC('#c88a90');
  addTo(bt, deform(SPHQ(), (px, py, pz) => { const k = 1 + .45 * (vnoise(px * 1.6 + s0, pz * 1.6 + py * 1.3) - .5) + .22 * (vnoise(px * 4 + s0, py * 4 + pz * 3) - .5); return [px * k, Math.max(py, -.4) * k * (flat || .7), pz * k]; }),
    { t: [x, y + r * .1, z], R: rot3(R() * TAU, 0, 0), s: [r, r * (.6 + R() * .5), r * (.8 + R() * .4)], col: (px, py, pz) => { const n = vnoise(px * .05 + s0, pz * .05); return py > r * .08 ? mixc(c0, n > .62 ? pinkc : turf, .55 + .3 * n) : c0; }, mat: 20 });
  c.cols.push([x, y + r * .3, z, r * .8]); c.food.push([x, y + r * .5, z, 'algae', 'turf algae', r * .8]); addHome(c, 'ledge', x, y, z, r * .85);
  return r * (flat || .7) * .8;
}

/* weedy boulder: a lumpy rock furred with brown-olive turf and topped with clumps of fleshy brown seaweed,
   the way shallow rocks on tropical sand flats look */
export function weedyRock(c, x, y, z, r) {
  const { bt, R } = c, s0 = R() * 99, base = SC(sfPick(R, ['#4e4a3e', '#5a5444', '#48443a'])), turf = SC(sfPick(R, ['#4a4626', '#544a26', '#3e4426', '#5a4a28'])), sy = .55 + R() * .35;
  addTo(bt, deform(SPHQ(), (px, py, pz) => { const k = 1 + .5 * (vnoise(px * 1.8 + s0, pz * 1.8 + py * 1.4) - .5) + .25 * (vnoise(px * 4.5 + s0, py * 4.2 + pz * 3.6) - .5); return [px * k, Math.max(py, -.35) * k * sy, pz * k]; }),
    { t: [x, y + r * .05, z], R: rot3(R() * TAU, 0, 0), s: [r, r, r * (.75 + R() * .45)], col: (px, py, pz) => { const n = vnoise(px * .06 + s0, pz * .06 + py * .04); return py > -r * .1 ? mixc(base, turf, .55 + .4 * n) : base; }, mat: 47 });
  /* tufts of seaweed over the upper surface: short flattened blades in little bunches, swaying */
  const nt = Math.round(14 + r * .4), col = SC(sfPick(R, ['#5a4a1e', '#6a5624', '#4e4a1e', '#76602a']));
  for (let i = 0; i < nt; i++) { const a = R() * TAU, rr = Math.sqrt(R()) * r * .8, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr, py = y + r * sy * .85 * Math.sqrt(Math.max(0, 1 - (rr / r) ** 2)) + r * .05;
    for (let k = 0; k < 4; k++) { const b = R() * TAU, L = 8 + R() * 13, el = .6 + R() * .8, ex = px + Math.cos(b) * Math.cos(el) * L, ez = pz + Math.sin(b) * Math.cos(el) * L, ey = py + Math.sin(el) * L, sx = -Math.sin(b), sz = Math.cos(b), w = .7 + R() * .6;
      sfStrip(bt, [[px, py - 1, pz, w * .5, sx, 0, sz], [(px + ex) / 2, (py + ey) / 2 + 1, (pz + ez) / 2, w, sx, 0, sz], [ex, ey, ez, w * .6, sx, 0, sz]], mixc(col, SC('#c8b060'), R() * .25), sfSwayH(SFM.leaf, py, L, 4)); } }
  if (R() < .5) sargassumBush(c, x + (R() - .5) * r * .4, y + r * sy * .8, z + (R() - .5) * r * .4, .7 + R() * .4);
  c.cols.push([x, y + r * sy * .35, z, r * .8]); c.food.push([x, y + r * sy * .9, z, 'algae', 'seaweed', r * .9]); addHome(c, 'ledge', x, y, z, r * .85);
}

/* burrow: a small sand mound with a hole, where clams, worms and crabs hide (loggerheads and ridleys dig for them) */
export function burrow(c, x, y, z) {
  const { bt, R } = c, r = 5 + R() * 4;
  addTo(bt, deform(SPHQ(), (px, py, pz) => [px, Math.max(py, 0) * .22, pz]), { t: [x, y - .5, z], s: [r, r, r], col: SC('#c8b898'), mat: 16 });
  addTo(bt, LEAF, { t: [x, y + r * .2, z], s: [r * .28, 1, r * .32], col: SC('#2a241c'), mat: 16 });
  c.food.push([x, y + 3, z, 'shellfish', 'clams and crabs buried in the sand', r + 6]); addHome(c, 'burrow', x, y, z, r);
}

/* homes for the reef's residents (see residents.js): a kind of shelter at a point, with a size */
export function addHome(c, kind, x, y, z, r, extra) { if (c.homes) c.homes.push(Object.assign({ kind, x, y, z, r }, extra || {})); }

/* ---------- populating a chunk ---------- */
/* one reef colony, chosen by ocean (Caribbean/Atlantic or Indo-Pacific) and depth, the way real reefs zone */
const W_ATL = [['brain', 14], ['boulder', 16], ['stag', 8, 0, 20], ['elk', 10, 0, 7], ['pillar', 4, 2, 20], ['fan', 12, 2], ['rod', 12], ['barrel', 5, 6], ['tube', 6, 4], ['vase', 4, 5], ['rope', 3, 5], ['crust', 3], ['anem', 3], ['halimeda', 4], ['dictyota', 4], ['padina', 3]];
const W_IND = [['table', 14, 0, 25], ['bush', 15], ['stag', 6, 0, 20], ['boulder', 13], ['brain', 8], ['leather', 8], ['tree', 4, 8], ['fan', 6, 6], ['clam', 4, 0, 20], ['barrel', 3, 8], ['tube', 3, 5], ['crust', 3], ['anem', 5], ['halimeda', 4], ['dictyota', 2]];
const CHEAP = new Set(['brain', 'boulder', 'pillar', 'barrel', 'tube', 'vase', 'rope', 'crust', 'halimeda', 'dictyota', 'padina']);
const sfVerts = bt => { let n = 0; for (const g of bt.gs) n += g.P.length; return n / 3; };
export function reefColony(c, x, y, z, atl, dm, host) {
  const used = sfVerts(c.bt), B = c.budget || 42000, tight = used > B;
  if (used > B * 1.5) return;
  const R = c.R, W = (atl ? W_ATL : W_IND).filter(w => dm >= (w[2] || 0) && dm <= (w[3] || 999) && (!tight || CHEAP.has(w[0]))), tot = W.reduce((a, w) => a + w[1], 0);
  let k = R() * tot, t = W[0][0]; for (const w of W) { k -= w[1]; if (k <= 0) { t = w[0]; break; } }
  const s = .8 + R() * .7, n0 = c.cols.length;
  sfColonyBuild(c, t, x, y, z, s, atl, host);
  const col = c.cols.length > n0 ? c.cols[c.cols.length - 1] : null;
  if (col) { const kind = t === 'table' || t === 'bush' || t === 'stag' || t === 'elk' ? 'branch' : t === 'brain' || t === 'boulder' || t === 'pillar' || t === 'barrel' || t === 'leather' ? 'head' : null; if (kind) addHome(c, kind, col[0], col[1], col[2], col[3]); }
  if (t === 'anem') addHome(c, 'anem', x, y + 12 * s, z, 15 * s);
}
function sfColonyBuild(c, t, x, y, z, s, atl, host) {
  const R = c.R;
  switch (t) {
    case 'table': return tableCoral(c, x, y, z, s);
    case 'bush': return branchingCoral(c, x, y, z, s, true);
    case 'stag': return branchingCoral(c, x, y, z, s, false);
    case 'elk': return elkhorn(c, x, y, z, s);
    case 'brain': return brainCoral(c, x, y, z, s);
    case 'boulder': return boulderCoral(c, x, y, z, s, atl);
    case 'pillar': return pillarCoral(c, x, y, z, s);
    case 'fan': return seaFan(c, x, y, z, s, atl ? undefined : sfPick(R, ['#b8442e', '#d8782e', '#c83a5a', '#e0a040']));
    case 'rod': return seaRod(c, x, y, z, s);
    case 'leather': return leatherCoral(c, x, y, z, s);
    case 'tree': return treeSoftCoral(c, x, y, z, s);
    case 'clam': return giantClam(c, x, y, z, s);
    case 'barrel': return barrelSponge(c, x, y, z, s);
    case 'tube': return tubeSponges(c, x, y, z, s);
    case 'vase': return vaseSponge(c, x, y, z, s);
    case 'rope': return ropeSponge(c, x, y, z, s);
    case 'crust': return encrustingSponge(c, x, y, z, s);
    case 'anem': return reefAnemone(c, x, y, z, s, host);
    case 'halimeda': return halimeda(c, x, y, z, 1.2);
    case 'dictyota': return dictyota(c, x, y, z, 1.2);
    default: return padina(c, x, y, z, 1.2);
  }
}
const sandAlga = (c, x, y, z, atl) => { const R = c.R, k = R(); if (k < .3) halimeda(c, x, y, z, 1.2); else if (k < .5 && atl) shavingBrush(c, x, y, z, 1.2); else if (k < .7) redAlgae(c, x, y, z, 1); else if (k < .85) padina(c, x, y, z, 1.1); else dictyota(c, x, y, z, 1.1); };
/* a seagrass shoot of the right kind for the ocean */
const shootAt = (c, x, y, z, atl) => { const k = c.R(); if (atl) { if (k < .72) grassShoot(c, x, y, z, 1, 'thalassia'); else manateeGrass(c, x, y, z, 1); } else { if (k < .5) grassShoot(c, x, y, z, 1, 'thalassia'); else if (k < .8) paddleGrass(c, x, y, z, 1.3); else manateeGrass(c, x, y, z, 1); } };
const weedyClusters = (c, at, R, CS, n) => { for (let g = 0; g < n; g++) { const cx = 200 + R() * (CS - 400), cz = 200 + R() * (CS - 400), k = 2 + Math.floor(R() * 5);
  for (let i = 0; i < k; i++) { const a = R() * TAU, d = R() * 260, r = 25 + R() * 60; at(cx + Math.cos(a) * d, cz + Math.sin(a) * d, (x, y, z) => weedyRock(c, x, y, z, r)); } } };
/* lays out a chunk's seabed. at(lx, lz, fn) queues a build at a floor point (fn gets x, y, z); a returns false if too shallow */
export function seabedLife(c, at, fy, bio, atl, dm, trop, CS, host) {
  const R = c.R;
  /* rocky outcrops in shallow water are crowned with weedy boulders (found where the seabed stands proud of its surroundings) */
  if (dm < 40 && bio !== 'deep' && bio !== 'kelp') for (let i = 0; i < 70; i++) { const x = 150 + R() * (CS - 300), z = 150 + R() * (CS - 300), h = fy(x, z), m = (fy(x + 260, z) + fy(x - 260, z) + fy(x, z + 260) + fy(x, z - 260)) / 4;
    if (h - m > 55) { const r = 35 + R() * 60; at(x, z, (qx, qy, qz) => weedyRock(c, qx, qy - r * .15, qz, r)); } }
  if (bio !== 'deep') for (let i = 0; i < 6; i++) at(R() * CS, R() * CS, (x, y, z) => addHome(c, 'sand', x, y, z, 40));
  if (bio === 'reef') {
    /* patch reefs: a low rocky mound crusted with turf algae, colonies on and around it, sand channels between */
    const np = 5 + Math.floor(R() * 3), spots = [];
    for (let p = 0; p < np; p++) {
      const cx = 150 + R() * (CS - 300), cz = 150 + R() * (CS - 300), pr = 220 + R() * 240, rr = pr * (.25 + R() * .12), cy0 = fy(cx, cz);
      at(cx, cz, (x, y, z) => reefRock(c, x, y, z, rr, .32));
      const n = 16 + Math.floor(R() * 7);
      for (let i = 0; i < n; i++) { const a = R() * TAU, d = pr * Math.sqrt(R()), lift = d < rr ? rr * .28 * (1 - (d / rr) ** 2) : 0; spots.push([cx + Math.cos(a) * d, cz + Math.sin(a) * d, lift]); }
      void cy0;
    }
    /* colonies are built in shuffled order so the geometry budget thins every patch evenly */
    for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [spots[i], spots[j]] = [spots[j], spots[i]]; }
    for (const [x, z, lift] of spots) at(x, z, (qx, qy, qz) => reefColony(c, qx, qy + lift - 3, qz, atl, dm, host));
    for (let i = 0; i < 10; i++) at(R() * CS, R() * CS, (x, y, z) => sandAlga(c, x, y, z, atl));
    weedyClusters(c, at, R, CS, 1);
    if (trop && dm < 25) for (let g = 0; g < 2; g++) { const gx = 200 + R() * (CS - 400), gz = 200 + R() * (CS - 400);
      for (let i = 0; i < 40; i++) { const a = R() * TAU, d = Math.sqrt(R()) * 150; at(gx + Math.cos(a) * d, gz + Math.sin(a) * d, (x, y, z) => shootAt(c, x, y, z, atl)); }
      at(gx, gz, (x, y, z) => { c.food.push([x, y + 15, z, 'grass', 'seagrass', 150]); addHome(c, 'grass', x, y, z, 60); }); }
  } else if (bio === 'grass') {
    /* meadows are patchy: dense beds with sandy blowouts between them */
    const s0 = R() * 99, dens = (x, z) => vnoise(x * .0016 + s0, z * .0016) * .7 + vnoise(x * .006 + s0, z * .006) * .3;
    for (let i = 0; i < 850; i++) { const x = R() * CS, z = R() * CS; if (dens(x, z) < .42) continue; at(x, z, (qx, qy, qz) => shootAt(c, qx, qy, qz, atl)); }
    for (let gx = 100; gx < CS; gx += 200) for (let gz = 100; gz < CS; gz += 200) if (dens(gx, gz) > .46) at(gx, gz, (x, y, z) => { c.food.push([x, y + 15, z, 'grass', atl ? 'turtle grass' : 'seagrass', 110]); addHome(c, 'grass', x, y, z, 60); });
    for (let i = 0; i < 12; i++) at(R() * CS, R() * CS, (x, y, z) => sandAlga(c, x, y, z, atl));
    for (let i = 0; i < 3; i++) at(R() * CS, R() * CS, (x, y, z) => (R() < .5 ? brainCoral : boulderCoral)(c, x, y, z, .5 + R() * .4, atl));
    for (let i = 0; i < 3; i++) at(R() * CS, R() * CS, (x, y, z) => reefRock(c, x, y, z, 40 + R() * 50, .6));
    for (let i = 0; i < 8; i++) at(R() * CS, R() * CS, (x, y, z) => burrow(c, x, y, z));
    weedyClusters(c, at, R, CS, 2);
  } else if (bio === 'kelp') {
    for (let i = 0; i < 18; i++) at(R() * CS, R() * CS, (x, y, z) => giantKelp(c, x, y, z, 1));
    for (let i = 0; i < 6; i++) at(R() * CS, R() * CS, (x, y, z) => reefRock(c, x, y, z, 60 + R() * 100, .7));
  } else if (bio === 'sand') {
    if (trop && dm < 45) { const np = 1 + Math.floor(R() * 2);
      for (let p = 0; p < np; p++) { const cx = 200 + R() * (CS - 400), cz = 200 + R() * (CS - 400), rr = 60 + R() * 60;
        at(cx, cz, (x, y, z) => reefRock(c, x, y, z, rr, .5));
        for (let i = 0; i < 7; i++) { const a = R() * TAU, d = 30 + R() * 150; at(cx + Math.cos(a) * d, cz + Math.sin(a) * d, (x, y, z) => reefColony(c, x, y, z, atl, dm, host)); } } }
    for (let i = 0; i < 8; i++) at(R() * CS, R() * CS, (x, y, z) => trop ? sandAlga(c, x, y, z, atl) : (R() < .5 ? seaLettuce : redAlgae)(c, x, y, z, 1));
    for (let i = 0; i < 12; i++) at(R() * CS, R() * CS, (x, y, z) => burrow(c, x, y, z));
    if (dm < 30) weedyClusters(c, at, R, CS, 3 + Math.floor(R() * 3));
  } else if (bio === 'coldshelf') {
    for (let i = 0; i < 10; i++) at(R() * CS, R() * CS, (x, y, z) => burrow(c, x, y, z));
    for (let i = 0; i < 5; i++) at(R() * CS, R() * CS, (x, y, z) => (R() < .5 ? seaLettuce : redAlgae)(c, x, y, z, 1));
  }
}

/* test gallery: builds named pieces in a row (used by the visual tests) */
const SF_ALL = { tableCoral, branchingCoral, bush: (c, x, y, z, s) => branchingCoral(c, x, y, z, s, true), elkhorn, brainCoral, boulderCoral, pillarCoral, seaFan, seaRod, leatherCoral, treeSoftCoral, reefAnemone, giantClam,
  barrelSponge, tubeSponges, vaseSponge, ropeSponge, encrustingSponge, halimeda, shavingBrush, padina, dictyota, seaLettuce, redAlgae, sargassumBush, grassShoot, manateeGrass, paddleGrass, giantKelp,
  meadow: (c, x, y, z) => { for (let i = 0; i < 160; i++) { const a = c.R() * TAU, d = Math.sqrt(c.R()) * 90, qx = x + Math.cos(a) * d, qz = z + Math.sin(a) * d; grassShoot(c, qx, c.fy(qx, qz), qz, 1, 'thalassia'); } },
  posidonia: (c, x, y, z) => { for (let i = 0; i < 60; i++) { const a = c.R() * TAU, d = Math.sqrt(c.R()) * 70, qx = x + Math.cos(a) * d, qz = z + Math.sin(a) * d; grassShoot(c, qx, c.fy(qx, qz), qz, 1, 'posidonia'); } },
  rock: (c, x, y, z) => reefRock(c, x, y, z, 70, .5), weedyRock: (c, x, y, z) => weedyRock(c, x, y, z, 55) };
export function sfGallery(c, names, x0, z0, dx, dz, gap, fy) {
  c.fy = fy; names.forEach((nm, i) => { const x = x0 + dx * gap * i, z = z0 + dz * gap * i; SF_ALL[nm](c, x, fy(x, z), z, 1); });
  return Object.keys(SF_ALL);
}
