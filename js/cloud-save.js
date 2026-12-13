/* First Tide - cloud-save.js
   Cloud saves through the host page (Mission Ready Arcade on Base44).
   The game runs in an iframe on the Arcade page. The page signs the player in with Base44 and stores the save;
   the game never holds Base44 keys. Messages:
     game -> page  {source:'first-tide', type:'hello', v:1}
     page -> game  {source:'mission-ready', type:'load', bundle:{savedAt, keys:{...}} | null}
     game -> page  {source:'first-tide', type:'save', v:1, bundle:{savedAt, keys:{...}}}
     page -> game  {source:'mission-ready', type:'saved', savedAt}   (optional acknowledgement)
   Played on its own (not in a frame), the game just keeps saving on the device as before. */

/* pages allowed to hold First Tide saves */
const CS_ORIGINS = [/^https:\/\/(www\.)?mission-ready\.io$/, /^https:\/\/[a-z0-9-]+\.base44\.app$/, /^https:\/\/([a-z0-9-]+\.)?base44\.com$/, /^http:\/\/localhost(:\d+)?$/];
const CS_KEYS = k => k.startsWith('firsttide') || k.startsWith('ft_');
const CS_STAMP = 'firsttide-savedAt', CS_RELOADED = 'firsttide-cloud-reloaded';
let csHost = null, csLast = '';

function csCollect() { const keys = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (CS_KEYS(k) && k !== CS_STAMP) keys[k] = localStorage.getItem(k); } } catch (e) { } return keys; }
function csSend(force) {
  if (!csHost) return; const keys = csCollect(), body = JSON.stringify(keys); if (!force && body === csLast) return; csLast = body;
  let savedAt = Date.now(); try { localStorage.setItem(CS_STAMP, String(savedAt)); } catch (e) { }
  window.parent.postMessage({ source: 'first-tide', type: 'save', v: 1, bundle: { savedAt, keys } }, csHost);
}
function csApply(bundle) {
  if (!bundle || !bundle.keys) { csLast = ''; csSend(true); return; } /* nothing in the cloud yet: upload this device's save */
  let localAt = 0; try { localAt = +localStorage.getItem(CS_STAMP) || 0; } catch (e) { }
  if (bundle.savedAt > localAt + 2000) {
    /* the cloud save is newer (played on another device): take it and restart once so every part of the game reads it */
    try { for (const k of Object.keys(csCollect())) localStorage.removeItem(k); for (const [k, v] of Object.entries(bundle.keys)) if (CS_KEYS(k) && typeof v === 'string') localStorage.setItem(k, v); localStorage.setItem(CS_STAMP, String(bundle.savedAt)); } catch (e) { return; }
    if (!sessionStorage.getItem(CS_RELOADED)) { sessionStorage.setItem(CS_RELOADED, '1'); location.reload(); return; }
  }
  csLast = JSON.stringify(csCollect()); if (localAt > (bundle.savedAt || 0) + 2000) csSend(true);
}
export function cloudSaveInit() {
  if (window.parent === window) return; /* not embedded */
  window.addEventListener('message', e => {
    const m = e.data; if (e.source !== window.parent || !m || m.source !== 'mission-ready') return;
    if (!CS_ORIGINS.some(r => r.test(e.origin))) return;
    if (m.type === 'load') { csHost = e.origin; csApply(m.bundle); }
  });
  window.parent.postMessage({ source: 'first-tide', type: 'hello', v: 1 }, '*'); /* carries no data */
  setInterval(() => csSend(false), 20000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') csSend(false); });
  window.addEventListener('pagehide', () => csSend(false));
}
