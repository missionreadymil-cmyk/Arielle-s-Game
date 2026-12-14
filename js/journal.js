/* First Tide - journal.js
   The Field Journal: every species you see or hear (through the hydrophone) is logged with where and when,
   plus a fact about it, your turtle's life record and the places you have discovered. */
import { $s } from './state.js';
import { $, FACTS, SPECIES, UPD, esc, wrapLon } from './config.js';
import { OCN } from './world-ocean.js';
import { blip } from './audio-vox.js';
import { ocTip } from './main.js';
import { MAX_RESCUES, STAGES, diveLimits, fmtAge, stageOf } from './turtle-biology.js';

const EXTRA = { snapshrimp: 'Snapping shrimp', toadfish: 'Oyster toadfish', mantis: 'Mantis shrimp', damsel: 'Damselfish' };
const SOUNDS = { whistle: 'whistles', clicks: 'echolocation clicks', squawk: 'squawks', orca: 'pulsed calls', humpSong: 'song', humpCall: 'social calls',
  bark: 'barks', dugong: 'chirps', grunt: 'grunts', boom: 'booms', crunch: 'coral crunching', whoop: 'whoops', pops: 'pops', knock: 'knocks', frt: 'fast ticks',
  peck: 'tiny pecks', shrimp: 'crackling snaps', dBlow: 'breaths', hBlow: 'blows' };
const nameOf = id => SPECIES[id] ? SPECIES[id].n : EXTRA[id] || id;

/* log a sighting or a sound; the first time is announced */
export function jLog(id, how, kind) {
  const p = $s.OP; if (!p || !id) return;
  const sp = SPECIES[id]; if (sp && (sp.t === 'plastic' || sp.bad)) return; if (!sp && !EXTRA[id]) return;
  const J = OCN.journal || (OCN.journal = {}), day = Math.floor(p.age) + 1;
  let e = J[id];
  if (!e) {
    e = J[id] = { n: nameOf(id), place: OCN.place || 'Open ocean', lat: +(-p.z / UPD).toFixed(2), lon: +wrapLon(p.x / UPD).toFixed(2), first: day };
    ocTip(null, `New in your Field Journal: ${e.n} (${how === 'heard' ? 'heard on the hydrophone' : 'seen'}).`, 3.2); blip(880);
    const b = $('oJournalB'); if (b) { b.classList.add('ping'); setTimeout(() => b.classList.remove('ping'), 1600); }
  }
  if (!e[how]) e[how] = day;
  if (how === 'heard' && kind && SOUNDS[kind]) { e.sounds = e.sounds || []; if (!e.sounds.includes(SOUNDS[kind])) e.sounds.push(SOUNDS[kind]); }
}

/* animals within clear view are logged as seen */
export function journalTick(dt) {
  if (!OCN.onHeard) OCN.onHeard = (src, kind) => jLog(src, 'heard', kind);
  OCN.jT = (OCN.jT || 0) - dt; if (OCN.jT > 0) return; OCN.jT = .5;
  const p = $s.OP, fx = Math.cos(p.yaw), fz = Math.sin(p.yaw);
  for (const e of OCN.ents.concat(OCN.res || [])) {
    const pts = e.mem && e.mem.length ? e.mem : [e];
    for (const m of pts) {
      const dx = m.x - p.x, dy = m.y - p.y, dz = m.z - p.z, d = Math.hypot(dx, dy, dz), reach = 700 + e.sp.L * 3;
      if (d < reach && (d < 300 || (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > .3)) { jLog(e.id, 'seen'); break; }
    }
  }
}

export function journalOpen() {
  if (!OCN.active) return; $s.phase = 'ojournal';
  const p = $s.OP, J = OCN.journal || {}, ids = Object.keys(J).sort((a, b) => J[a].first - J[b].first);
  const shell = 1 - Math.min(1, (p.alg + p.barn) / 1.2);
  const card = id => {
    const e = J[id], f = FACTS[id] || (SPECIES[id] ? `${SPECIES[id].n} (${SPECIES[id].t === 'fish' ? 'fish' : SPECIES[id].t}).` : '');
    const tags = [e.seen ? `<span class="jt seen">Seen at age ${e.seen < 365 ? e.seen + ' d' : (e.seen / 365.25).toFixed(1) + ' yr'}</span>` : '', e.heard ? `<span class="jt heard">Heard at age ${e.heard < 365 ? e.heard + ' d' : (e.heard / 365.25).toFixed(1) + ' yr'}${e.sounds ? ': ' + esc(e.sounds.join(', ')) : ''}</span>` : ''].join('');
    return `<li><h4>${esc(e.n)}</h4><div class="jm">${esc(e.place)}</div>${tags}<p>${esc(f)}</p></li>`;
  };
  $('jBody').innerHTML = `
    <section class="jlife"><h3>Your turtle</h3><dl>
      <dt>Species</dt><dd>${esc($s.B.species)}</dd><dt>Life stage</dt><dd>${STAGES[stageOf(p)]}</dd><dt>Size</dt><dd>${p.size.toFixed(1)} cm</dd>
      <dt>Age</dt><dd>${fmtAge(p)}</dd><dt>Rescues left</dt><dd>${MAX_RESCUES - (p.rescues || 0)} of ${MAX_RESCUES}</dd><dt>Body temperature</dt><dd>${p.Tb.toFixed(1)} °C (water ${(OCN.Tw ?? p.Tb).toFixed(1)} °C)</dd>
      <dt>Shell</dt><dd>${shell > .85 ? 'Clean' : shell > .55 ? 'A little algae' : shell > .3 ? 'Fouled: algae and barnacles' : 'Heavily fouled'}</dd>
      <dt>Deepest dive</dt><dd>${Math.round(p.maxD || 0)} m (you can reach about ${Math.round(diveLimits(p).m)} m; usual ${Math.round(diveLimits(p).r)} m)</dd><dt>Distance</dt><dd>${Math.round(p.dist).toLocaleString()} km</dd><dt>Meals</dt><dd>${OCN.eaten || 0}</dd></dl></section>
    <section><h3>Species <span class="jc">${ids.length} found · ${ids.filter(i => J[i].heard).length} heard</span></h3>
      ${ids.length ? `<ul class="jlist">${ids.map(card).join('')}</ul>` : '<p class="jm">Nothing yet. Animals you see, and animals you hear with Listen mode, will appear here.</p>'}</section>
    <section><h3>Places</h3>${(OCN.disc || []).length ? `<ul class="jplaces">${OCN.disc.map(d => `<li>${esc(d.n)}</li>`).join('')}</ul>` : '<p class="jm">Explore to discover wrecks, arches, vents and cleaning stations.</p>'}</section>`;
  $('journal').classList.remove('hidden'); $('jClose').focus();
}
export function journalClose() { $('journal').classList.add('hidden'); if ($s.phase === 'ojournal') { $s.phase = 'ocean'; $s.last = performance.now(); } }
