/* First Tide - style.js
   Make your turtle your own: shell designs painted only in colours from your species' own palette,
   plus a lighter or darker shell. A look is a short code (e.g. "4.2.1") so other players can see it too. */
import { $s } from './state.js';
import { $, HATCH, JUV } from './config.js';
import { G3, gl, lin } from './engine-webgl.js';

export const PATTERNS = ['Natural', 'Sunburst', 'Speckles', 'Growth rings', 'Racing stripe', 'Marbled', 'Starry', 'Tiger bars', 'Hearts'];
export const SHADES = [{ n: 'Lighter', k: 1.22 }, { n: 'Natural', k: 1 }, { n: 'Darker', k: .74 }];

/* the colours your species actually has at its current life stage: pale skin, scale edges, golden streaks, rim and a dark shell tone */
export function palette(stage, species) {
  const sp = species || $s.B.species, H = (stage >= 1 && JUV[sp]) || HATCH[sp] || HATCH['Green turtle'];
  const dark = '#' + [1, 3, 5].map(i => Math.round(parseInt(H.shell.slice(i, i + 2), 16) * .45).toString(16).padStart(2, '0')).join('');
  return [H.pale, H.edge, H.sun || H.rim, H.rim, dark].map(c => c || '#cccccc');
}
export const defaultLook = () => ({ p: 0, c: 0, s: 1 });
export const lookCode = L => `${L.p}.${L.c}.${L.s}`;
export function parseLook(code) { const [p, c, s] = String(code || '').split('.').map(n => parseInt(n, 10)); return { p: p >= 0 && p < PATTERNS.length ? p : 0, c: c >= 0 && c < 5 ? c : 0, s: s >= 0 && s < 3 ? s : 1 }; }

/* set the shader for one turtle's look (call reset after drawing it) */
export function lookUniforms(U, L, stage, species) {
  const mo = stage === 0 && (HATCH[species || $s.B.species] || {}).mosaic ? 1 : 0;
  if (!L) { gl.uniform4f(U.uPat, 0, 0, 1, mo); return; }
  gl.uniform4f(U.uPat, L.p, L.p ? .92 : 0, SHADES[L.s].k, mo); gl.uniform3fv(U.uPatC, lin(palette(stage, species)[L.c]));
}
export function lookReset(U) { gl.uniform4f(U.uPat, 0, 0, 1, 0); }

/* ---------- the style screen (the game pauses and the camera circles your turtle) ---------- */
let draft = null, before = null;
export function styleOpen(stage) {
  const p = $s.OP; if (!p || $s.phase !== 'ocean') return;
  before = { ...(p.look || defaultLook()) }; draft = { ...before }; p.look = draft;
  $s.phase = 'ostyle'; $s.styleStage = stage; $s.styleA = 0;
  build(stage); $('style').classList.remove('hidden'); document.body.classList.add('styling'); $('stDone').focus();
}
function build(stage) {
  const pal = palette(stage);
  $('stPat').innerHTML = PATTERNS.map((n, i) => `<button class="chip${draft.p === i ? ' on' : ''}" data-p="${i}" aria-pressed="${draft.p === i}">${n}</button>`).join('');
  $('stCol').innerHTML = pal.map((c, i) => `<button class="sw${draft.c === i ? ' on' : ''}" data-c="${i}" style="background:${c}" aria-label="Colour ${i + 1}" aria-pressed="${draft.c === i}"></button>`).join('');
  $('stShade').innerHTML = SHADES.map((sh, i) => `<button class="chip${draft.s === i ? ' on' : ''}" data-s="${i}" aria-pressed="${draft.s === i}">${sh.n}</button>`).join('');
  $('stCode').textContent = `Look code ${lookCode(draft)}`;
  for (const b of $('style').querySelectorAll('[data-p]')) b.onclick = () => { draft.p = +b.dataset.p; build(stage); };
  for (const b of $('style').querySelectorAll('[data-c]')) b.onclick = () => { draft.c = +b.dataset.c; build(stage); };
  for (const b of $('style').querySelectorAll('[data-s]')) b.onclick = () => { draft.s = +b.dataset.s; build(stage); };
}
export function styleClose(keep) {
  if ($s.phase !== 'ostyle') return;
  $s.OP.look = keep ? { ...draft } : before; $('style').classList.add('hidden'); document.body.classList.remove('styling'); $s.phase = 'ocean'; $s.last = performance.now();
}
