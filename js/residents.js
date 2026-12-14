/* First Tide - residents.js
   The animals that live in the reef rather than passing through it, each tied to a real home:
   - clouds of chromis and anthias over branching coral, humbug dascyllus and cardinalfish that drop into the branches
   - territorial damselfish that chase you off their algae gardens
   - fairy basslets and squirrelfish under overhangs, French grunts milling by the rocks
   - moray eels and spiny lobsters peering out of dens, octopuses tucked into holes
   - clownfish in anemones (Indo-Pacific only), cleaner shrimp on rocks
   - jawfish and shrimp gobies hovering over their burrows, flounders and stingrays on the sand
   - seahorses and pufferfish in seagrass, kelp rockfish and garibaldi in the kelp
   They react to the turtle as real ones do: small fish hide, dens empty, damselfish attack. */
import { $s } from './state.js';
import { FACTS, SPECIES, TAU, UPD, angDiff, clamp, ihash, wrapLon } from './config.js';
import { OCN, floorY, nearChunks, solidsNear } from './world-ocean.js';
import { ocTip } from './main.js';
import { SPHL, SPHQ, addTo, bake, batch, deform, lin, loft, ring, G3 } from './engine-webgl.js';
import { voiceTick } from './audio-vox.js';
import { ppEmit } from './world-ocean.js';

/* ---------- species that only live as residents ---------- */
Object.assign(SPECIES, {
  bicolor: { n: 'Bicolor damselfish', t: 'fish', L: 10, sh: 'disc', c: ['#26262e', '#f0eee6', '#f0eee6'], p: 'bicolor', h: 'res' },
  ytdamsel: { n: 'Yellowtail damselfish', t: 'fish', L: 14, sh: 'disc', c: ['#1a2858', '#22306a', '#f2c832'], tl: '#f2c832', p: 'dotty', h: 'res' },
  basslet: { n: 'Fairy basslet', t: 'fish', L: 7, sh: 'fusi', c: ['#9a3ad8', '#b04ae0', '#f2d030'], p: 'basslet', h: 'res' },
  squirrel: { n: 'Squirrelfish', t: 'fish', L: 24, sh: 'fusi', c: ['#c8302a', '#f0a090', '#f2e0d0'], p: 'squirrel', h: 'res', iris: '#2a1a1a' },
  humbug: { n: 'Humbug dascyllus', t: 'fish', L: 8, sh: 'disc', c: ['#18181c', '#f4f2ea', '#18181c'], p: 'humbug', h: 'res' },
  cardinal: { n: 'Pajama cardinalfish', t: 'fish', L: 8, sh: 'fusi', c: ['#e8d870', '#f0ecd8', '#c84a2a'], p: 'cardinal', h: 'res', iris: '#c8302a' },
  shrimpgoby: { n: 'Shrimp goby', t: 'fish', L: 9, sh: 'elong', c: ['#d8ccb0', '#f2ead6', '#a86a3a'], p: 'goby', h: 'res' },
  jawfish: { n: 'Yellowhead jawfish', t: 'fish', L: 9, sh: 'elong', c: ['#ecdcb8', '#f4ecdc', '#f2d23a'], p: 'jaw', h: 'res' },
  puffer: { n: 'Checkered puffer', t: 'fish', L: 20, sh: 'disc', c: ['#a89a70', '#f0ecd8', '#3a3020'], p: 'puffer', h: 'res' },
  kelprock: { n: 'Kelp rockfish', t: 'fish', L: 30, sh: 'fusi', c: ['#7a6a4a', '#c8b890', '#5a4a32'], p: 'mottle', h: 'res' },
  spinylob: { n: 'Caribbean spiny lobster', t: 'lobster', L: 34, c: ['#a8683a', '#e8c890'], h: 'res' },
  paintedlob: { n: 'Painted spiny lobster', t: 'lobster', L: 30, c: ['#2e6a62', '#c8d8f0'], h: 'res' },
  bandshrimp: { n: 'Banded coral shrimp', t: 'shrimp', L: 6, c: ['#f2ece4'], h: 'res' },
  flounder: { n: 'Peacock flounder', t: 'flat', L: 34, c: ['#c4b494', '#5a8ad0'], h: 'res' },
  seahorse: { n: 'Lined seahorse', t: 'seahorse', L: 12, c: ['#c8a040'], h: 'res' },
  titantrig: { n: 'Titan triggerfish', t: 'fish', L: 55, sh: 'disc', c: ['#4e5a42', '#c8c090', '#e0c860'], p: 'mottle', h: 'res' },
});
Object.assign(FACTS, {
  bicolor: 'Damselfish farm their own patch of algae on the reef and will chase away fish, divers and even turtles many times their size.',
  ytdamsel: 'Young yellowtail damselfish are dark blue with bright blue spots, like a starry sky. Adults fade to brown.',
  basslet: 'Fairy basslets hang upside down under ledges, keeping their belly toward the rock.',
  squirrel: 'Squirrelfish hide under ledges by day and hunt at night with their huge eyes. They grunt and click to each other.',
  humbug: 'Humbug dascyllus live in a single branching coral head all their lives, and dive into the branches at any sign of danger.',
  cardinal: 'Cardinalfish fathers carry the eggs in their mouths until they hatch.',
  shrimpgoby: 'Shrimp gobies share a burrow with a nearly blind pistol shrimp: the shrimp digs, and the goby keeps watch.',
  jawfish: 'Jawfish dig their own burrows and line them with pebbles. The father keeps the eggs in his mouth.',
  puffer: 'Pufferfish swallow water to blow up into a spiky ball too big for most predators to swallow.',
  kelprock: 'Kelp rockfish hang motionless among the kelp fronds, often upside down, waiting for passing prey.',
  spinylob: 'Spiny lobsters walk across the seafloor in long single-file lines when they migrate each autumn.',
  paintedlob: 'Spiny lobsters have no claws. They defend themselves with their spiny antennae, which make a rasping sound.',
  bandshrimp: 'Banded coral shrimp wave their long white antennae to invite fish to be cleaned.',
  flounder: 'Flounders are born with an eye on each side. As they grow, one eye moves across so both look up from the sand.',
  seahorse: 'Seahorses hold onto seagrass with their tails, and it is the fathers that carry the babies in a pouch.',
  titantrig: 'Titan triggerfish dig a crater nest in the sand and defend a cone-shaped zone above it. Swim away sideways, never straight up.',
});

/* ---------- who lives where ---------- */
/* kind of home -> list of [weight, species, count range, behaviour] for each ocean */
const TABLE = {
  atl: {
    branch: [[4, 'bchromis', [6, 12], 'hover'], [3, 'ytdamsel', [1, 1], 'terr'], [2, 'bicolor', [1, 1], 'terr'], [2, 'sgtmajor', [4, 8], 'hover'], [3, null]],
    head: [[3, 'bicolor', [1, 1], 'terr'], [2, 'basslet', [1, 3], 'under'], [1, 'queenangel', [1, 2], 'graze'], [1, 'butterfly', [2, 2], 'graze'], [1, 'stoplight', [1, 3], 'graze'], [4, null]],
    ledge: [[3, 'gmoray', [1, 1], 'den'], [3, 'spinylob', [1, 3], 'den'], [2, 'octopus', [1, 1], 'den'], [3, 'frgrunt', [6, 10], 'mill'], [3, 'squirrel', [2, 4], 'mill'], [2, 'bandshrimp', [1, 2], 'crawl'], [1, 'lionfish', [1, 1], 'mill'], [2, null]],
    anem: [[3, 'bandshrimp', [1, 2], 'crawl'], [2, null]],
    burrow: [[4, 'jawfish', [1, 1], 'burrow'], [3, null]],
    grass: [[.4, 'seahorse', [1, 1], 'cling'], [1, 'puffer', [1, 1], 'graze'], [1.2, 'frgrunt', [4, 8], 'mill'], [12, null]],
    sand: [[2, 'flounder', [1, 1], 'rest'], [2, 'stingray', [1, 1], 'rest'], [1, 'conch', [1, 2], 'crawl'], [3, 'goatfish', [3, 5], 'graze'], [3, null]],
  },
  ind: {
    branch: [[4, 'chromis', [8, 14], 'hover'], [3, 'humbug', [4, 8], 'hover'], [3, 'cardinal', [5, 9], 'under'], [3, 'anthias', [8, 16], 'hover'], [2, null]],
    head: [[2, 'butterfly', [2, 2], 'graze'], [1, 'idol', [1, 2], 'graze'], [1, 'regal', [1, 1], 'graze'], [1, 'ytang', [2, 4], 'graze'], [1, 'convict', [4, 8], 'graze'], [4, null]],
    ledge: [[3, 'gmoray', [1, 1], 'den'], [3, 'paintedlob', [1, 3], 'den'], [2, 'octopus', [1, 1], 'den'], [3, 'squirrel', [2, 4], 'mill'], [2, 'cardinal', [5, 9], 'mill'], [2, 'bandshrimp', [1, 2], 'crawl'], [2, null]],
    anem: [[6, 'clown', [2, 3], 'anem'], [1, null]],
    burrow: [[4, 'shrimpgoby', [1, 2], 'burrow'], [2, null]],
    grass: [[.4, 'seahorse', [1, 1], 'cling'], [1, 'puffer', [1, 1], 'graze'], [10, null]],
    sand: [[3, 'bluespot', [1, 1], 'rest'], [3, 'goatfish', [3, 5], 'graze'], [1.2, 'titantrig', [1, 1], 'guard'], [3, null]],
  },
  kelp: {
    kelp: [[4, 'kelprock', [1, 3], 'hang'], [3, 'senorita', [3, 6], 'hover'], [2, 'kelpbass', [1, 2], 'hang'], [3, null]],
    ledge: [[3, 'garibaldi', [1, 1], 'terr'], [2, 'octopus', [1, 1], 'den'], [2, 'sheephead', [1, 1], 'graze'], [2, 'kelprock', [1, 2], 'mill'], [2, null]],
    burrow: [[1, null]], sand: [[1, 'stingray', [1, 1], 'rest'], [3, null]], grass: [[1, null]], head: [[1, null]], branch: [[1, null]], anem: [[1, null]],
  },
  cold: {
    ledge: [[2, 'octopus', [1, 1], 'den'], [2, 'kelprock', [1, 3], 'mill'], [2, 'cod', [2, 4], 'mill'], [3, null]],
    burrow: [[1, null]], sand: [[1, 'flounder', [1, 1], 'rest'], [3, null]], grass: [[1, null]], kelp: [[1, 'kelprock', [1, 2], 'hang'], [2, null]], head: [[1, null]], branch: [[1, null]], anem: [[1, null]],
  },
};
const oceanOf = (lat, lon, bio) => bio === 'kelp' ? 'kelp' : Math.abs(lat) > 33 ? 'cold' : lon > -100 && lon < 30 ? 'atl' : 'ind';

/* parents that lay and guard eggs at home: the nest kind decides what the eggs look like */
const RES_NEST = { sgtmajor: 'patch', bicolor: 'patch', ytdamsel: 'patch', garibaldi: 'algae', clown: 'clown', octopus: 'octo', titantrig: 'crater' };
/* resident hunters: what they hunt, when */
const HUNT = { gmoray: { prey: 18, when: 'night', strike: .35 }, lionfish: { prey: 12, when: 'twilight', strike: .4 }, kelpbass: { prey: 22, when: 'day', strike: .3 }, kelprock: { prey: 20, when: 'any', strike: .25 }, squirrel: { prey: 0, when: 'night' } };
const HUNT_TIP = { gmoray: 'A moray eel strikes from the dark! Morays leave their dens at night to hunt small fish asleep in the reef.', lionfish: 'A lionfish is hunting: it corners small fish with its spread fins at dawn and dusk, then sucks them in. In the Caribbean they are invaders.', kelpbass: 'A kelp bass lunges at the señoritas from cover among the kelp.', kelprock: 'A kelp rockfish ambushes a passing fish from among the fronds.' };
/* the big hunters swimming by: reef fish hide when one comes near */
const BIG = new Set(['shark', 'dolphin', 'sealion']), BIGF = new Set(['barracuda', 'gtrevally', 'bftrev', 'barjack', 'grouper', 'gag', 'amberjack', 'ytuna', 'mahi', 'tarpon', 'napoleon']);

/* ---------- spawning: homes near the turtle get their residents; far ones are let go ---------- */
const R2 = (a, b) => a + Math.random() * (b - a);
function pickFor(home, ocean) {
  const T = (TABLE[ocean] || {})[home.kind]; if (!T) return null;
  const h = ihash(Math.round(home.x / 7), Math.round(home.z / 7)), tot = T.reduce((a, r) => a + r[0], 0);
  let k = h * tot; for (const r of T) { k -= r[0]; if (k <= 0) return r[1] && SPECIES[r[1]] ? r : null; }
  return null;
}
function spawnAt(home, row) {
  const [, id, [n0, n1], beh] = row, sp = SPECIES[id], n = Math.round(n0 + ihash(Math.round(home.x), 3) * (n1 - n0)), mem = [];
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = home.r * (.3 + Math.random() * .5);
    mem.push({ x: home.x + Math.cos(a) * r, y: home.y + 10, z: home.z + Math.sin(a) * r, vx: 0, vy: 0, vz: 0, yaw: Math.random() * TAU, pitch: 0, roll: 0, ph: Math.random() * 9, ox: 0, oy: 0, oz: 0, ot: 0, a, sc: .85 + Math.random() * .3 }); }
  const g = { id, sp, beh, home, mem, hide: 0, calm: 0, sc: 1, att: 0, n0: n };
  /* breeding season is long on a reef: many parents have eggs to guard */
  if (RES_NEST[id] && ihash(Math.round(home.z), 7) < (id === 'titantrig' || id === 'clown' ? .7 : .35)) { const a = ihash(Math.round(home.x), 11) * TAU, r = id === 'clown' ? 12 : id === 'titantrig' ? 0 : home.r * .6;
    g.eggs = { kind: RES_NEST[id], x: home.x + Math.cos(a) * r, z: home.z + Math.sin(a) * r, y: 0, a }; g.eggs.y = floorY(g.eggs.x, g.eggs.z) + (RES_NEST[id] === 'clown' || RES_NEST[id] === 'octo' ? 4 : 1); if (beh !== 'anem' && beh !== 'den') g.beh = 'guard'; }
  return g;
}
export function residentsTick(dt) {
  const p = $s.OP; if (!p) return;
  const G = OCN.res || (OCN.res = []);
  OCN.resT = (OCN.resT || 0) - dt;
  if (OCN.resT <= 0) { OCN.resT = .6;
    const lat = -p.z / UPD, lon = wrapLon(p.x / UPD);
    for (const g of G) if (Math.hypot(g.home.x - p.x, g.home.z - p.z) > 3400) { g.dead = 1; g.home.res = null; }
    let members = 0; for (const g of G) if (!g.dead) members += g.mem.length;
    const cand = [];
    for (const ch of nearChunks(p.x, p.z)) for (const h of ch.homes || []) { if (h.res || h.none) continue; const d = Math.hypot(h.x - p.x, h.z - p.z); if (d < 2600) cand.push([d, h, ch]); }
    cand.sort((a, b) => a[0] - b[0]);
    for (const [, h, ch] of cand) { if (members > 200 || G.length > 70) break;
      const row = pickFor(h, oceanOf(lat, lon, ch.bio)); if (!row) { h.none = 1; continue; }
      const g = spawnAt(h, row); h.res = g; G.push(g); members += g.mem.length; }
    OCN.res = G.filter(g => !g.dead);
  }
  for (const g of OCN.res) updateGroup(g, p, dt);
}

/* ---------- behaviour ---------- */
/* swim a member toward a target point with the turn and speed limits of a small fish; face along travel, or `face` when settled */
function swim(m, tx, ty, tz, dt, maxV, k, face, pitchTo, sol, L, inside) {
  let ax = (tx - m.x) * k - m.vx * 2.2 * Math.sqrt(k), ay = (ty - m.y) * k - m.vy * 2.2 * Math.sqrt(k), az = (tz - m.z) * k - m.vz * 2.2 * Math.sqrt(k);
  /* feel ahead: anything solid within a short look-ahead turns the fish along its surface before it touches */
  if (sol && !inside) { const v = Math.hypot(m.vx, m.vy, m.vz), look = L * 1.5 + v * .45;
    for (const c of sol) { const dx = m.x - c[0], dy = m.y - c[1], dz = m.z - c[2], d = Math.hypot(dx, dy, dz) || 1, rr = c[3] + L * .6 + 4; if (d > rr + look) continue;
      const nx = dx / d, ny = dy / d, nz = dz / d, push = (rr + look - d) / look, vn = m.vx * nx + m.vy * ny + m.vz * nz;
      ax += nx * push * maxV * 6; ay += ny * push * maxV * 3; az += nz * push * maxV * 6;
      if (vn < 0) { const sk = Math.min(1, push) * 4; ax -= vn * nx * sk; ay -= vn * ny * sk; az -= vn * nz * sk; } } }
  m.vx += ax * dt; m.vy += ay * dt; m.vz += az * dt;
  const v = Math.hypot(m.vx, m.vy, m.vz); if (v > maxV) { const s = maxV / v; m.vx *= s; m.vy *= s; m.vz *= s; }
  m.x += m.vx * dt; m.y += m.vy * dt; m.z += m.vz * dt;
  /* never through a solid or the seabed unless it means to be inside */
  if (sol && !inside) for (const c of sol) { const dx = m.x - c[0], dy = m.y - c[1], dz = m.z - c[2], d = Math.hypot(dx, dy, dz), rr = c[3] + L * .5; if (d < rr && d > .01) { const q = (rr - d) / d; m.x += dx * q; m.y += dy * q; m.z += dz * q; } }
  if (!inside && L) { const f = floorY(m.x, m.z) + L * .25 + 1; if (m.y < f) { m.y = f; if (m.vy < 0) m.vy = 0; } }
  const hv = Math.hypot(m.vx, m.vz), want = hv > 6 ? Math.atan2(m.vz, m.vx) : face ?? m.yaw, dy = angDiff(want, m.yaw) * Math.min(1, dt * (hv > 6 ? 7 : 2.5));
  m.yaw += dy; m.roll += (clamp(-dy / Math.max(dt, 1e-3) * .1, -.6, .6) - m.roll) * Math.min(1, dt * 5);
  const pw = pitchTo ?? (hv > 6 ? Math.atan2(m.vy, hv) * .6 : 0); m.pitch += (pw - m.pitch) * Math.min(1, dt * 4);
  m.ph += dt * (3 + Math.min(v, 120) * .09);
}
/* the swell surges the water back and forth; little fish hang in it facing into the flow */
const surgeYaw = () => Math.atan2(.6, .8) + Math.PI;
/* who comes out at night, and who tucks in to sleep */
const NOCT = new Set(['squirrel', 'cardinal', 'spinylob', 'paintedlob', 'gmoray', 'octopus', 'bandshrimp', 'goatfish', 'frgrunt', 'stingray', 'bluespot', 'flounder', 'conch', 'lionfish']);
function updateGroup(g, p, dt) {
  const H = g.home, sp = g.sp, L = sp.L, t = OCN.t || 0, d = Math.hypot(H.x - p.x, H.y - p.y, H.z - p.z);
  if ((g.solT = (g.solT || 0) - dt) <= 0) { g.solT = 1; g.sol = solidsNear(H.x, H.z, H.r * 3 + 300); }
  const sol = g.sol, night = OCN.night || 0, noct = NOCT.has(g.id);
  /* at night the day fish sleep inside the reef and the night shift comes out to hunt; at dawn they swap back */
  const beh = g.eggs && (g.id === 'octopus' || g.id === 'titantrig') ? g.beh : night > .5 ? (noct ? (g.beh === 'rest' || g.beh === 'crawl' ? g.beh : 'roam') : (g.beh === 'hang' || g.beh === 'cling' || g.beh === 'burrow' ? g.beh : 'sleep')) : g.beh;
  if (beh !== g.lastBeh) { g.lastBeh = beh; for (const m of g.mem) m.ot = 0; }
  if ((g.thT = (g.thT || 0) - dt) <= 0) { g.thT = .4; g.threat = null; let bd = 700 + H.r;
    for (const e of OCN.ents) { if (!(BIG.has(e.sp.t) || BIGF.has(e.id)) || e.sp.L < L * 3 || e.st === 'rest') continue; const q = Math.hypot(e.x - H.x, e.y - H.y, e.z - H.z); if (q < bd) { bd = q; g.threat = e; } } }
  const scare = 110 + p.size * 3 + H.r * .6, near = d < scare || !!g.threat || g.struck > 0;
  if (g.struck > 0) g.struck -= dt;
  if (near) { g.hide = Math.min(1, g.hide + dt * 3); g.calm = 0; } else { g.calm += dt; if (g.calm > 2.5) g.hide = Math.max(0, g.hide - dt * .5); }
  const fl = (x, z) => floorY(x, z), sw = Math.sin(t * .82 - (H.x * .0021 + H.z * .0013) * TAU), surge = sw * 6;
  const face = surgeYaw(), spd = Math.max(40, L * 4);
  { let cx = 0, cy = 0, cz = 0; for (const m of g.mem) { cx += m.x; cy += m.y; cz += m.z; } const n = g.mem.length || 1; g.cx = g.x = cx / n; g.cy = g.y = cy / n; g.cz = g.z = cz / n; g.dist = d; if (beh !== 'sleep') voiceTick(g, dt); }
  /* fish move back in over time after losses */
  if (g.mem.length < g.n0 && (g.regrow = (g.regrow || 0) + dt) > 45) { g.regrow = 0; const m0 = g.mem[0]; if (m0) g.mem.push(Object.assign({}, m0, { x: H.x + H.r * 2, z: H.z + H.r * 2, ot: 0, a: Math.random() * TAU })); }
  const hunt = HUNT[g.id], twilight = night > .2 && night < .8, huntNow = hunt && hunt.prey && (hunt.when === 'any' || (hunt.when === 'night' && night > .5) || (hunt.when === 'day' && night < .5) || (hunt.when === 'twilight' && (twilight || night > .5)));
  g.mem.forEach((m, i) => {
    m.ot -= dt;
    if (huntNow && huntStep(g, m, i, dt, sol, L, spd, p)) return;
    switch (beh) {
      case 'hover': { /* a loose cloud above the coral picking plankton; drops into the branches when the turtle comes close */
        if (m.ot <= 0) { m.ot = R2(1.2, 3.5); const a = Math.random() * TAU, r = H.r * R2(.2, .85); m.ox = Math.cos(a) * r; m.oz = Math.sin(a) * r; m.oy = H.r * R2(.25, .9) + L; }
        const hide = g.hide > .3, tx = hide ? H.x + Math.cos(m.a) * H.r * .25 : H.x + m.ox + surge, ty = hide ? H.y - H.r * .1 : H.y + m.oy, tz = hide ? H.z + Math.sin(m.a) * H.r * .25 : H.z + m.oz + surge * .75;
        swim(m, tx, ty, tz, dt, hide ? spd * 2.2 : spd * .6, hide ? 9 : 2.5, face + Math.sin(m.a * 5) * .3, undefined, sol, L, hide); break; }
      case 'under': { /* basslets and cardinalfish in the shade under the colony */
        if (m.ot <= 0) { m.ot = R2(2, 5); const a = Math.random() * TAU; m.ox = Math.cos(a) * H.r * .55; m.oz = Math.sin(a) * H.r * .55; }
        const k = g.hide > .3 ? .35 : 1;
        swim(m, H.x + m.ox * k, Math.max(fl(H.x + m.ox, H.z + m.oz) + L, H.y - H.r * .45), H.z + m.oz * k, dt, spd * .5, 2, Math.atan2(m.oz, m.ox), g.id === 'basslet' ? 0 : undefined, sol, L, true);
        if (g.id === 'basslet') m.roll = Math.PI * .9; break; }
      case 'terr': { /* damselfish: guards its patch and charges anything that comes too close, then returns */
        const pd = Math.hypot(p.x - m.x, p.y - m.y, p.z - m.z);
        if (pd < 240 && g.att <= 0 && !p.hidden) { g.att = 1.6; ocTip('damsel' + g.id, `A ${sp.n.toLowerCase()} is chasing you off its patch! Damselfish defend their algae gardens against anything, even turtles.`, 4); }
        if (g.att > 0) { g.att -= dt; if (g.att < -3) g.att = 0; const hx = p.x + Math.cos(p.yaw) * p.size * .5, hz = p.z + Math.sin(p.yaw) * p.size * .5;
          swim(m, hx, p.y, hz, dt, spd * 3, 14, undefined, undefined, sol, L, false); if (g.att <= 0) g.att = -4; }
        else { if (g.att < 0) g.att = Math.min(0, g.att + dt);
          if (m.ot <= 0) { m.ot = R2(.8, 2); const a = Math.random() * TAU; m.ox = Math.cos(a) * H.r * .7; m.oz = Math.sin(a) * H.r * .7; m.oy = H.r * R2(.1, .5) + L * .6; }
          swim(m, H.x + m.ox, H.y + m.oy, H.z + m.oz, dt, spd * .8, 3, undefined, undefined, sol, L, false); }
        break; }
      case 'den': { /* head out of a hole at the foot of the rock, facing out; slides back in when the turtle comes close */
        const a = m.a, out = g.hide > .3 ? .45 : .9, bx = H.x + Math.cos(a) * H.r * out, bz = H.z + Math.sin(a) * H.r * out, by = fl(bx, bz) + (sp.t === 'eel' ? 14 : 6);
        swim(m, bx, by, bz, dt, 60, 6, a, sp.t === 'eel' ? .15 : 0, sol, L, true); m.yaw = a + Math.sin(t * .4 + i) * .15;
        if (sp.t === 'eel') m.ph = t * 1.4 + i; break; }
      case 'mill': { /* grunts and squirrelfish milling slowly beside the rock, facing out */
        if (m.ot <= 0) { m.ot = R2(2, 5); m.a += R2(-.5, .5); }
        const r = H.r * (g.hide > .3 ? .95 : 1.25), mx = H.x + Math.cos(m.a) * r, mz = H.z + Math.sin(m.a) * r;
        swim(m, mx, fl(mx, mz) + L * (1 + (i % 3) * .5), mz, dt, spd * .35, 1.5, m.a + Math.PI * .5 * Math.sin(t * .2 + i), undefined, sol, L, false); break; }
      case 'graze': { /* angelfish, butterflyfish, parrotfish and goatfish nosing over the reef or sand */
        if (m.ot <= 0) { m.ot = R2(1.5, 4); const a = Math.random() * TAU, r = H.r * R2(.4, 1.8); m.ox = Math.cos(a) * r; m.oz = Math.sin(a) * r; m.peck = Math.random() < .5; }
        const tx = H.x + m.ox + (i ? Math.cos(i) * L * 1.2 : 0), tz = H.z + m.oz + (i ? Math.sin(i) * L * 1.2 : 0), ty = Math.max(fl(tx, tz), H.y - H.r) + L * (m.peck ? .6 : 1.5);
        swim(m, tx, ty, tz, dt, spd * (g.hide > .5 ? 1.2 : .45), 1.4, undefined, m.peck && Math.hypot(m.vx, m.vz) < 8 ? -.6 : undefined, sol, L, false);
        /* a bite at the reef or a dig in the sand leaves a little puff (parrotfish turn coral into sand; goatfish probe it with their barbels) */
        if (m.peck && Math.hypot(m.vx, m.vz) < 8 && d < 2500 && Math.random() < dt * (g.id === 'goatfish' || g.id === 'stoplight' ? 1.2 : .3)) ppEmit(g.id === 'goatfish' ? 2 : 1, m.x + Math.cos(m.yaw) * L * .5, m.y - L * .3, m.z + Math.sin(m.yaw) * L * .5, 4, { r: L * .2, sp: 8, s: L / 40 + .3 });
        break; }
      case 'burrow': { /* hovers upright just over its burrow and drops in tail first */
        const by = H.y + (g.hide > .2 ? -L * 1.2 : L * (.7 + .25 * Math.sin(t * 1.3 + i)));
        swim(m, H.x + i * 6, by, H.z, dt, g.hide > .2 ? 200 : 30, 8, m.yaw, g.id === 'jawfish' ? 1.2 : 0, sol, L, true); break; }
      case 'rest': { /* flatfish and rays settled on the sand; they burst away when the turtle is almost on top of them */
        if (d < 70 + p.size * 2 && !m.flee) { const a = Math.atan2(m.z - p.z, m.x - p.x) + R2(-.5, .5); m.flee = 1.4; m.fx = Math.cos(a); m.fz = Math.sin(a); }
        if (m.flee > 0) { m.flee -= dt; const tx = m.x + m.fx * 200, tz = m.z + m.fz * 200; swim(m, tx, fl(tx, tz) + 12, tz, dt, 260, 6, undefined, undefined, sol, L, false); if (m.flee <= 0) { H.x = m.x; H.z = m.z; H.y = fl(m.x, m.z); m.flee = 0; } }
        else { swim(m, H.x, fl(H.x, H.z) + (sp.t === 'flat' ? 1 : 4), H.z, dt, 40, 3, m.a, 0, sol, L, true); m.vx *= .9; m.vz *= .9; m.ph += dt * .5; }
        break; }
      case 'crawl': { /* shrimp and conchs creeping over the rock or sand */
        if (m.ot <= 0) { m.ot = R2(3, 7); m.a += R2(-1, 1); }
        const r = H.r * (sp.t === 'conch' ? 1.4 : .75), cx = H.x + Math.cos(m.a) * r, cz = H.z + Math.sin(m.a) * r;
        swim(m, cx, fl(cx, cz) + (sp.t === 'conch' ? 2 : H.r * .25), cz, dt, sp.t === 'conch' ? 2 : 6, .6, m.a + Math.PI / 2, 0, sol, L, true); break; }
      case 'anem': { /* clownfish dart in and out of the tentacles and never stray far */
        if (m.ot <= 0) { m.ot = R2(.4, 1.4); const a = Math.random() * TAU, r = R2(4, 20); m.ox = Math.cos(a) * r; m.oz = Math.sin(a) * r; m.oy = R2(-4, 14); }
        const k = g.hide > .3 ? .2 : 1; swim(m, H.x + m.ox * k, H.y + m.oy * k, H.z + m.oz * k, dt, spd * 1.5, 7, undefined, undefined, sol, L, true); break; }
      case 'guard': { const E = g.eggs || H;
        if (i > 0) { swim(m, H.x + Math.cos(m.a) * H.r, H.y + H.r * .5 + L, H.z + Math.sin(m.a) * H.r, dt, spd * .6, 2, undefined, undefined, sol, L, false); break; }
        const pd = Math.hypot(p.x - E.x, p.y - E.y, p.z - E.z), zone = g.id === 'titantrig' ? 420 : 200;
        if (pd < zone && !p.hidden && g.att <= 0) { g.att = g.id === 'titantrig' ? 2.4 : 1.6;
          ocTip('guard' + g.id, g.id === 'titantrig' ? 'A titan triggerfish is defending its nest and charging you! It guards a cone above the crater: swim away sideways, not straight up.' : g.id === 'clown' ? 'The clownfish father is guarding his eggs at the foot of the anemone, and he will chase off anything, even you.' : `This ${sp.n.toLowerCase()} is guarding its eggs on the rock and chasing you off! Damselfish fathers guard and fan their eggs until they hatch.`, 4.5); }
        if (g.att > 0) { g.att -= dt; const hx = p.x + Math.cos(p.yaw) * p.size * .5, hz = p.z + Math.sin(p.yaw) * p.size * .5; swim(m, hx, p.y, hz, dt, spd * 3, 14, undefined, undefined, sol, L, false); if (g.att <= 0) g.att = -3; }
        else { if (g.att < 0) g.att = Math.min(0, g.att + dt); const fan = Math.sin(t * 6 + i) * L * .08;
          swim(m, E.x + Math.cos(E.a) * L * .7 + fan, E.y + L * .6, E.z + Math.sin(E.a) * L * .7, dt, spd * .5, 4, E.a + Math.PI, -.3, sol, L, true); m.ph += dt * 4; }
        break; }
      case 'sleep': { /* day fish wedged into the coral or rock for the night (parrotfish even wrap themselves in a mucus bubble) */
        swim(m, H.x + Math.cos(m.a) * H.r * .3, H.y - H.r * .15, H.z + Math.sin(m.a) * H.r * .3, dt, 30, 3, m.a, 0, sol, L, true); m.ph -= dt * 2.5; break; }
      case 'roam': { /* the night shift: out of the dens and away from shelter, nosing along the bottom */
        if (m.ot <= 0) { m.ot = R2(2, 6); const a = Math.random() * TAU, r = H.r * R2(1.2, 3.2); m.ox = Math.cos(a) * r; m.oz = Math.sin(a) * r; }
        const tx = H.x + m.ox, tz = H.z + m.oz, scared = g.hide > .5;
        swim(m, scared ? H.x : tx, fl(tx, tz) + L * (sp.t === 'lobster' || sp.t === 'octopus' || sp.t === 'shrimp' ? .2 : .8), scared ? H.z : tz, dt, spd * (scared ? 1.4 : .35), 1.2, undefined, 0, sol, L, scared); break; }
      case 'cling': { /* seahorse holding a blade with its tail, rocking with the swell */
        m.x = H.x + sw * 4; m.z = H.z + sw * 3; m.y = H.y + 10 + Math.sin(t * .7) * .8; m.yaw = m.a + Math.sin(t * .3) * .3; m.pitch = 0; m.roll = sw * .1; m.ph += dt; break; }
      case 'hang': { /* rockfish and kelp bass hanging still in the kelp at their own level */
        if (m.oy === 0) m.oy = R2(.2, .8) * (H.h || 600);
        if (m.ot <= 0) { m.ot = R2(4, 9); m.ox = R2(-40, 40); m.oz = R2(-40, 40); }
        swim(m, H.x + m.ox + surge * 2, H.y + m.oy, H.z + m.oz + surge * 1.5, dt, spd * (g.hide > .5 ? 1 : .25), .8, face, 0, sol, L, false); break; }
    }
  });
}
/* test hook: run the spawner now */
if (typeof window !== "undefined") window.__res = { tick() { OCN.resT = 0; residentsTick(1 / 60); return (OCN.res || []).length; }, sim(n) { for (let i = 0; i < n; i++) { OCN.t = (OCN.t || 0) + 1 / 30; residentsTick(1 / 30); } } };

/* ---------- hunting among residents ---------- */
/* stalk the nearest small fish that is out in the open, then strike; prey that sees it coming scatters and hides */
function huntStep(g, m, i, dt, sol, L, spd, p) {
  const H = g.home, hp = HUNT[g.id];
  if (m.hT === undefined) m.hT = Math.random() * 4;
  if (!m.prey) { m.hT -= dt; if (m.hT > 0) return false; m.hT = 3 + Math.random() * 5;
    let best = null, bd = 260 + L * 3;
    for (const o of OCN.res) { if (o === g || o.sp.L > hp.prey || o.hide > .3 || (o.lastBeh || o.beh) === 'sleep' && g.id !== 'gmoray') continue;
      if (Math.hypot(o.home.x - H.x, o.home.z - H.z) > 900) continue;
      for (let k = 0; k < o.mem.length; k++) { const q = o.mem[k], dd = Math.hypot(q.x - m.x, q.y - m.y, q.z - m.z); if (dd < bd) { bd = dd; best = [o, k]; } } }
    if (!best) return false; m.prey = best; m.pT = 0; }
  const [o, k] = m.prey, q = o.mem[k];
  if (!q || o.dead || m.pT > 6 || Math.hypot(m.x - H.x, m.z - H.z) > H.r * 4 + 500) { m.prey = null; return false; }
  m.pT += dt;
  const dx = q.x - m.x, dy = q.y - m.y, dz = q.z - m.z, dd = Math.hypot(dx, dy, dz);
  /* morays squeeze through the reef after prey asleep in it; other hunters stay outside */
  const slip = g.id === 'gmoray';
  if (dd > L * 1.2) { swim(m, q.x - dx / dd * L * .8, q.y, q.z - dz / dd * L * .8, dt, Math.min(spd * .4, 120), 2, undefined, undefined, sol, L, slip); return true; }
  /* strike */
  swim(m, q.x, q.y, q.z, dt, Math.min(spd * 4, 600), 30, undefined, undefined, sol, L, true);
  if (dd < L * .45 + 10) { o.struck = 3; o.calm = 0; m.prey = null;
    if (Math.random() < hp.strike) { o.mem.splice(k, 1); ppEmit(0, q.x, q.y, q.z, 3, { r: 3, s: .5 });
      if (Math.hypot(p.x - m.x, p.z - m.z) < 1500 && HUNT_TIP[g.id]) ocTip('hunt' + g.id, HUNT_TIP[g.id], 4.5); } }
  return true;
}

/* ---------- eggs and nests: small meshes drawn beside their guardians ---------- */
const EGGM = {};
function eggMesh(kind) {
  if (EGGM[kind]) return EGGM[kind];
  const bt = batch(), R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (kind === 'patch' || kind === 'algae') { const c = lin(kind === 'algae' ? '#b8302a' : '#7a3a8a');
    for (let i = 0; i < 70; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 9; addTo(bt, SPHL, { t: [Math.cos(a) * r, .4, Math.sin(a) * r * .7], s: [.55, .45, .55], col: c, mat: 0 }); } }
  else if (kind === 'clown') { const c = lin('#f07a2a'); for (let i = 0; i < 40; i++) { const a = R() * 6.283, r = Math.sqrt(R()) * 4; addTo(bt, SPHL, { t: [Math.cos(a) * r, .5, Math.sin(a) * r], s: [.45, .6, .45], col: c, mat: 0 }); } }
  else if (kind === 'octo') { const c = lin('#f0ecd8'); for (let j = 0; j < 9; j++) { const x0 = (R() - .5) * 10, z0 = (R() - .5) * 6; for (let i = 0; i < 7; i++) addTo(bt, SPHL, { t: [x0 + (R() - .5), 8 - i * 1.2, z0], s: [.5, .7, .5], col: c, mat: 0 }); } }
  else if (kind === 'crater') { addTo(bt, deform(SPHQ(), (x, y, z) => { const r = Math.hypot(x, z); return [x, Math.max(0, y) * .25 * Math.max(0, 1 - Math.abs(r - .8) * 3), z]; }), { s: [90, 90, 90], col: lin('#d8c8a0'), mat: 16 });
    addTo(bt, deform(SPHQ(), (x, y, z) => [x, -Math.max(0, y) * .08, z]), { s: [60, 60, 60], col: lin('#b8a880'), mat: 16 }); }
  const m = bake(bt); for (const q of m) G3.owned.pop(); return EGGM[kind] = m;
}
/* for the renderer: [meshes, x, y, z, yaw] of every nest near the turtle */
export function nestsToDraw() { const o = []; for (const g of OCN.res || []) if (g.eggs && g.dist < 3000) o.push([eggMesh(g.eggs.kind), g.eggs.x, g.eggs.y, g.eggs.z, g.eggs.a]); return o; }
