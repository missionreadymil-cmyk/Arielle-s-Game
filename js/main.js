/* First Tide - main.js
   Entry point: screens and menus, input (keyboard, pointer, touch), view switching, chapter transitions, HUD tips and the requestAnimationFrame loop. */
import { cloudSaveInit } from './cloud-save.js';
import { loadModels } from './gltf.js';
import { rescueTick, rescueUpdate } from './rescue.js';
import { $s } from './state.js';
import { $, BEACHES, FIN, NEST, UPD, WW, clamp, esc, wrapLon } from './config.js';
import { G3, ctx, cv, glInit, glc } from './engine-webgl.js';
import { SND, audioInit, blip, master, surfG } from './audio-vox.js';
import { OCN, fxUpdate, ppUpdate } from './world-ocean.js';
import { start, update, withTime } from './beach.js';
import { draw2D, render3D } from './beach-render.js';
import { ocEat, ocLoad, ocRest, ocSave, ocStart, ocUpdate } from './turtle-biology.js';
import { journalClose, journalOpen } from './journal.js';
import { styleClose, styleOpen } from './style.js';
import { xrInit, xrStart } from './xr.js';
import { stageOf } from './turtle-biology.js';
import { WM, ocHud, ocRender, wmClose, wmDraw, wmOpen, wmPick } from './render-ocean.js';

export function art(b){
  const orb=b.night?'radial-gradient(circle at 80% 22%,#fff7dc 0 8px,rgba(255,247,220,.25) 9px 18px,transparent 19px)':'radial-gradient(circle at 80% 20%,#fffbe8 0 10px,rgba(255,250,220,.4) 11px 24px,transparent 25px)';
  const glow=b.lights?',radial-gradient(ellipse at 15% 100%,rgba(255,180,80,.55),transparent 45%)':'';
  return `background:${orb}${glow},linear-gradient(180deg,${b.sky[0]} 0%,${b.sky[1]} 40%,${b.sea} 40%,${b.sea} 54%,#f2f7f4 54%,#f2f7f4 57%,${b.sand} 57%,${b.sand2} 100%)`;
}
const dots=d=>'●'.repeat(d)+'○'.repeat(3-d);
$('grid').innerHTML=BEACHES.map((b,i)=>`<button class="card" data-i="${i}"><div class="art" style="${art(b)}"><span>${esc(b.when)}</span></div><div class="cb"><h3>${esc(b.name)}</h3><div class="meta">${esc(b.place)}</div><div class="row2"><span>${esc(b.species)}</span><span class="dots" aria-label="Difficulty ${b.diff} of 3">${dots(b.diff)}</span></div></div></button>`).join('');
export let view='eye';try{view=localStorage.getItem('firsttide-view')||'eye'}catch(e){}
export let dpr=1,cw=0,ch=0,scale=1,offX=0;
function resize(){
  dpr=Math.min(2,window.devicePixelRatio||1);cw=innerWidth;ch=innerHeight;
  cv.width=Math.round(cw*dpr);cv.height=Math.round(ch*dpr);
  const gd=Math.min(1.5,dpr);glc.width=Math.round(cw*gd);glc.height=Math.round(ch*gd);
  scale=cw<ch?cw/WW:Math.min(cw/WW,ch/540);offX=(cw-WW*scale)/2;
}
addEventListener('resize',resize);resize();

/* ---------- input ---------- */
export const keys={};export let joy=null,sprintBtn=false;
addEventListener('keydown',e=>{
  keys[e.code]=true;
  if($s.phase==='play'||$s.phase==='intro'){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape'||e.code==='KeyP')pause(true);if(e.code==='KeyV')setView(view==='eye'?'map':'eye');if(e.code==='KeyT')eyesToggle()}
  else if($s.phase==='pause'&&(e.code==='Escape'||e.code==='KeyP'))pause(false);
  else if($s.phase==='ocean'){if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='KeyM')wmOpen();if(e.code==='KeyV')ocCam();if(e.code==='KeyF')ocDrift();if(e.code==='KeyE')ocEat();if(e.code==='KeyR')ocRest();if(e.code==='KeyT')eyesToggle();if(e.code==='KeyC')styleOpen(stageOf($s.OP));if(e.code==='Equal'||e.code==='NumpadAdd')camZoom(1/1.35);if(e.code==='Minus'||e.code==='NumpadSubtract')camZoom(1.35);if(e.code==='KeyL')ocListen();if(e.code==='KeyJ')journalOpen();if(e.code==='Escape'||e.code==='KeyP')ocPause(true)}
  else if($s.phase==='omap'&&(e.code==='KeyM'||e.code==='Escape'))wmClose();
  else if($s.phase==='ojournal'&&(e.code==='KeyJ'||e.code==='Escape'))journalClose();
  else if($s.phase==='ostyle'&&e.code==='Escape')styleClose(false);
  else if($s.phase==='opause'&&(e.code==='Escape'||e.code==='KeyP'))ocPause(false);
});
addEventListener('keyup',e=>{keys[e.code]=false});
/* touch: one finger steers (or circles the orbit camera), two fingers pinch to zoom */
const PT=new Map();let pinch0=0;
cv.addEventListener('pointerdown',e=>{if($s.phase!=='play'&&$s.phase!=='intro'&&$s.phase!=='ocean')return;PT.set(e.pointerId,{x:e.clientX,y:e.clientY});try{cv.setPointerCapture(e.pointerId)}catch(_){}
  if(PT.size===2&&$s.phase==='ocean'){joy=null;const [a,b]=[...PT.values()];pinch0=Math.hypot(a.x-b.x,a.y-b.y);return}
  if($s.phase==='ocean'&&$s.OCAM==='orbit'){$s.orb={id:e.pointerId,x:e.clientX,y:e.clientY};return}
  joy={id:e.pointerId,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY}});
cv.addEventListener('pointermove',e=>{if(PT.has(e.pointerId))PT.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(PT.size===2&&pinch0>0){const [a,b]=[...PT.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(d>10){camZoom(pinch0/d);pinch0=d}return}
  if($s.orb&&e.pointerId===$s.orb.id){$s.OANG=($s.OANG||0)-(e.clientX-$s.orb.x)*.008;$s.OEL=Math.max(-1.2,Math.min(1.35,($s.OEL??.3)+(e.clientY-$s.orb.y)*.006));$s.orb.x=e.clientX;$s.orb.y=e.clientY;return}
  if(joy&&e.pointerId===joy.id){joy.x=e.clientX;joy.y=e.clientY}});
const endJoy=e=>{PT.delete(e.pointerId);if(PT.size<2)pinch0=0;if($s.orb&&e.pointerId===$s.orb.id)$s.orb=null;if(joy&&e.pointerId===joy.id)joy=null};
cv.addEventListener('pointerup',endJoy);cv.addEventListener('pointercancel',endJoy);
const sp=$('sprint');
sp.addEventListener('pointerdown',e=>{e.preventDefault();sprintBtn=true;sp.classList.add('on')});
for(const ev of ['pointerup','pointercancel','pointerleave'])sp.addEventListener(ev,()=>{sprintBtn=false;sp.classList.remove('on')});

/* ---------- UI ---------- */
export function setView(v){
  if(v==='eye'&&!G3.ok)v='map';
  view=v;try{localStorage.setItem('firsttide-view',v)}catch(e){}
  glc.classList.toggle('hidden',v!=='eye');
  $('viewB').textContent=v==='eye'?'Map view':'Eye view';
  $('viewB').classList.toggle('hidden',!G3.ok);
  $('eyesB').classList.toggle('hidden',!G3.ok||v!=='eye');
  $('hint').textContent=v==='eye'?'Drag up to crawl, sideways to turn':'Drag anywhere to steer';
}
$('viewB').onclick=()=>setView(view==='eye'?'map':'eye');$('eyesB').onclick=eyesToggle;$('oEyesB').onclick=eyesToggle;
function ocPause(on){if(on&&$s.phase==='ocean'){$s.phase='opause';ocSave();$('pause').classList.remove('hidden');$('resume').focus()}else if(!on&&$s.phase==='opause'){$s.phase='ocean';$('pause').classList.add('hidden');$s.last=performance.now()}}
/* switch between seeing like a sea turtle and seeing like a person (with a dive mask underwater) */
export function eyesToggle(){$s.eyes=$s.eyes==='human'?'turtle':'human';try{localStorage.setItem('ft_eyes',$s.eyes)}catch(e){}eyesLabel();
  const msg=$s.eyes==='human'?'Human eyes: colours as people see them, like a diver with a mask. Things look sharp in air.':'Turtle eyes: brighter yellow-greens and darker deep blues, better in dim light, and short-sighted out of the water.';
  if($s.phase==='ocean')ocTip(null,msg,3.5);else if($s.S)tip('eyes'+Date.now(),msg,3.5)}
function eyesLabel(){for(const id of ['eyesB','oEyesB']){const b=$(id);if(!b)continue;b.textContent=$s.eyes==='human'?'Human eyes':'Turtle eyes';b.classList.toggle('human',$s.eyes==='human');b.setAttribute('aria-pressed',$s.eyes==='human')}}
eyesLabel();
function ocListen(){if(!OCN.active)return;OCN.hydro=SND.hydro=!OCN.hydro;const b=$('oListenB');b.classList.toggle('on',OCN.hydro);b.setAttribute('aria-pressed',OCN.hydro);if(OCN.hydro)ocTip('listen','Listening with a hydrophone. Sounds show up as rings where they came from; arrows at the edge point to sounds behind you. Track them down to add the animal to your Field Journal.',6)}
/* cameras: through the turtle's eyes -> behind it -> orbit (drag to circle around, zoom to pan out and watch it swim) */
const CAMS=['eye','chase','orbit'],CAMN={eye:'Eyes',chase:'Behind',orbit:'Orbit'};
function ocCam(){$s.OCAM=CAMS[(CAMS.indexOf($s.OCAM)+1)%3];camUI();
  if($s.OCAM==='orbit')ocTip('orbit','Orbit camera: drag to circle around your turtle, and zoom out with + and − (or the mouse wheel or a pinch) to watch it swim. It keeps swimming ahead; use the arrow keys to steer.',6)}
function camUI(){$('oCamB').textContent=CAMN[CAMS[(CAMS.indexOf($s.OCAM)+1)%3]];$('zoomUI').classList.toggle('hidden',$s.OCAM==='eye'||$s.phase!=='ocean')}
export function camZoom(k){$s.OZ=Math.min(6,Math.max(.45,($s.OZ||1)*k))}
$('oZin').onclick=()=>camZoom(1/1.35);$('oZout').onclick=()=>camZoom(1.35);
$('oStyleB').onclick=()=>styleOpen(stageOf($s.OP));$('stDone').onclick=()=>styleClose(true);$('stCancel').onclick=()=>styleClose(false);
cv.addEventListener('wheel',e=>{if($s.phase==='ocean'&&$s.OCAM!=='eye'){e.preventDefault();camZoom(Math.exp(e.deltaY*.0015))}},{passive:false});
function ocDrift(){if(!$s.OP)return;if($s.OP.y<-14){ocTip(null,'Swim up to the surface to drift with the current.',2.5);return}$s.ODRIFT=!$s.ODRIFT;$('driftB').classList.toggle('on',$s.ODRIFT);if($s.ODRIFT)ocTip('drift','Drifting with the current. Days pass quickly; you still get hungry. Steer to stop.',4)}
$('oMapB').onclick=wmOpen;$('oCamB').onclick=ocCam;$('oPauseB').onclick=()=>ocPause(true);$('driftB').onclick=ocDrift;$('eatB').onclick=()=>ocEat();$('restB').onclick=ocRest;$('oListenB').onclick=ocListen;$('oJournalB').onclick=journalOpen;$('jClose').onclick=journalClose;$('wmClose').onclick=wmClose;
$('wmZin').onclick=()=>{WM.z=Math.min(60,WM.z*1.6);wmDraw()};$('wmZout').onclick=()=>{WM.z=Math.max(1,WM.z/1.6);wmDraw()};$('wmMe').onclick=()=>{WM.lat=-$s.OP.z/UPD;WM.lon=wrapLon($s.OP.x/UPD);WM.sel=null;wmDraw()};
{const c=$('wmc');let dr=null;c.addEventListener('pointerdown',e=>{dr={x:e.clientX,y:e.clientY,lat:WM.lat,lon:WM.lon,m:0};try{c.setPointerCapture(e.pointerId)}catch(_){}});
 c.addEventListener('pointermove',e=>{if(!dr)return;const ppd=WM.z*c.getBoundingClientRect().width/360,dx=e.clientX-dr.x,dy=e.clientY-dr.y;dr.m=Math.max(dr.m,Math.hypot(dx,dy));WM.lon=wrapLon(dr.lon-dx/ppd);WM.lat=clamp(dr.lat+dy/ppd,-85,85);wmDraw()});
 c.addEventListener('pointerup',e=>{if(dr&&dr.m<6)wmPick(e.clientX,e.clientY);dr=null});
 c.addEventListener('wheel',e=>{e.preventDefault();WM.z=clamp(WM.z*(e.deltaY<0?1.2:1/1.2),1,60);wmDraw()},{passive:false});}
function renderCh2(){const sv=ocLoad();$('ch2').innerHTML=(sv?`<button class="btn cont" id="contB">Continue your journey${sv.born?` · ${(()=>{const y=(Date.now()-sv.born)/(365.25*864e5)*1.5;return y<1?Math.floor(y*365.25)+' days old':Math.floor(y)+' years old'})()}`:''}</button>`:'')+`<div class="grid">${BEACHES.map((b,i)=>`<button class="card" data-o="${i}"><div class="art" style="${art(b)};height:70px"></div><div class="cb"><h3>From ${esc(b.name)}</h3><div class="meta">${esc(b.species)} · ${esc(b.place)}</div></div></button>`).join('')}</div>`;
  if(sv)$('contB').onclick=()=>{audioInit();ocStart(null,true)};for(const c of $('ch2').querySelectorAll('[data-o]'))c.onclick=()=>{audioInit();ocStart(BEACHES[+c.dataset.o].id,false)}}
$('jumpB').onclick=()=>$('ch2').previousElementSibling.previousElementSibling.scrollIntoView({behavior:'smooth'});
$('grid').addEventListener('click',e=>{const c=e.target.closest('.card');if(!c)return;brief(BEACHES[+c.dataset.i])});
function brief(b){
  const pred=[`Ghost crabs`,b.bird+'s',b.mammal?b.mammal+'s':null,b.fish+'s in the surf'].filter(Boolean).join(', ');
  $('briefP').innerHTML=`<div class="art" style="${art(b)}"></div><div class="pb"><h2>${esc(b.name)}</h2><div class="meta">${esc(b.place)}</div>
  <dl><dt>You are</dt><dd>${esc(b.species)} hatchling</dd><dt>Season</dt><dd>${esc(b.season)}</dd><dt>Usually hatch</dt><dd>${esc(b.when)}</dd><dt>Danger</dt><dd>${esc(pred)}</dd><dt>Difficulty</dt><dd class="dots">${dots(b.diff)}</dd></dl>
  <div class="fact">${esc(b.fact)}</div><div class="meta" style="margin:6px 0 2px">${esc(b.look)}</div>
  <div class="seg" role="group" aria-label="Time of day" id="todSeg"><button data-t="1" aria-pressed="${b.night}">Night</button><button data-t="0" aria-pressed="${!b.night}">Day</button></div>
  <div class="tipline" id="todTip"></div>
  <div class="seg" role="group" aria-label="View">${G3.ok?`<button data-v="eye" aria-pressed="${view==='eye'}">Turtle's eye</button>`:''}<button data-v="map" aria-pressed="${view!=='eye'}">Overhead</button></div>
  <div class="ctl" style="margin-top:10px">Turtle's eye: drag up to crawl and sideways to turn, or use the arrow keys. Overhead: drag toward where you want to go. Hold Dash (or Shift) to sprint. Red arrows at the screen edge warn of danger you cannot see. Seaweed hides you.</div>
  <div class="btns"><button class="btn alt" id="bBack">Back</button><button class="btn" id="bGo">Hatch</button></div></div>`;
  $('brief').classList.remove('hidden');
  for(const bt of $('briefP').querySelectorAll('.seg button[data-v]'))bt.onclick=()=>{view=bt.dataset.v;for(const o of $('briefP').querySelectorAll('.seg button[data-v]'))o.setAttribute('aria-pressed',o===bt)};
  let tn=b.night;const todSet=()=>{const v=withTime(b,tn);$('briefP').querySelector('.art').setAttribute('style',art(v));
    $('todTip').textContent=tn?'Most hatchlings emerge at night, when the sand is cool and the moonlit sea is the brightest horizon. More crabs are out, but fewer birds.':(b.night?'Daytime emergence is rarer: the sand is hot, birds spot you easily, but most crabs stay in their burrows.':v.tip);
    for(const o of $('todSeg').querySelectorAll('button'))o.setAttribute('aria-pressed',(o.dataset.t==='1')===tn)};
  for(const bt of $('todSeg').querySelectorAll('button'))bt.onclick=()=>{tn=bt.dataset.t==='1';todSet()};todSet();
  $('bBack').onclick=()=>$('brief').classList.add('hidden');
  $('bGo').onclick=()=>{audioInit();start(withTime(b,tn))};
  $('bGo').focus();
}
function pause(on){
  if(on&&$s.phase!=='play'&&$s.phase!=='intro')return;
  if(on){$s.S.prev=$s.phase;$s.phase='pause';$('pause').classList.remove('hidden');$('resume').focus()}
  else if($s.phase==='pause'){$s.phase=$s.S.prev;$('pause').classList.add('hidden');$s.last=performance.now()}
}
$('pauseB').onclick=()=>pause(true);
$('resume').onclick=()=>OCN.active?ocPause(false):pause(false);
$('quit').onclick=toMenu;
$('soundB').onclick=()=>{$s.muted=!$s.muted;$('soundB').textContent='Sound: '+($s.muted?'off':'on');if(master)master.gain.value=$s.muted?0:1};
document.addEventListener('visibilitychange',()=>{if(document.hidden){if($s.phase==='ocean')ocPause(true);else pause(true)}});
export function toMenu(){
  if(OCN.active&&$s.phase!=='odead')ocSave();OCN.active=false;$s.ODRIFT=false;
  $s.phase='menu';renderCh2();
  for(const id of ['hud','sprint','hint','pause','result','tip','ohud','driftB','eatB','restB','journal','wmap','style','zoomUI'])$(id).classList.add('hidden');
  glc.classList.add('hidden');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
  $('menu').classList.remove('hidden');if(surfG)surfG.gain.value=0;
}
/* tipT -> state.js ($s) */
export function tip(k,txt,dur){if($s.S.tips[k])return;$s.S.tips[k]=1;const t=$('tip');t.textContent=txt;t.classList.remove('hidden');$s.tipT=dur||3.4}

export function finish(win,src){
  if($s.S.end)return;$s.S.end=1;$s.phase=win?'won':'lost';
  const made=$s.S.sibs.filter(s=>s.alive).length;
  const time=$s.S.t.toFixed(1);let best=null,nb=false;
  try{const k='firsttide-best-'+$s.B.id,prev=parseFloat(localStorage.getItem(k));best=prev>0?prev:null;if(win&&(!best||$s.S.t<best)){localStorage.setItem(k,$s.S.t);nb=!!best;best=$s.S.t}}catch(e){if(win)best=$s.S.t}
  if(win)blip(660,.5,'triangle');
  setTimeout(()=>{
    $('resP').innerHTML=`<div class="art" style="${art($s.B)}"></div><div class="pb">
    <h2>${win?'You reached the open ocean':'Caught on the beach'}</h2>
    <p>${win?`You made the dash at ${esc($s.B.name)} in <b>${time}s</b>${nb?', a new best':''}. Ahead lie the lost years: drifting with the currents and hiding in floating seaweed.`:`${esc(src)} caught you this time. Scientists often estimate that only about 1 in 1,000 hatchlings lives to adulthood. Every try teaches you the beach.`}</p>
    <dl><dt>Siblings alive</dt><dd>${made} of ${$s.B.sib}</dd>${$s.S.lights?`<dt>Lost to lights</dt><dd>${$s.S.lights}</dd>`:''}<dt>Shells left</dt><dd>${Math.max(0,$s.S.p.hp)} of 3</dd>${best?`<dt>Best time</dt><dd>${best.toFixed(1)}s</dd>`:''}</dl>
    <div class="fact">${esc($s.B.fact)}</div>
    <div class="btns"><button class="btn alt" id="rMenu">Choose beach</button><button class="btn alt" id="rAgain">${win?'Hatch again':'Try again'}</button>${win&&G3.ok?'<button class="btn" id="rOcean">Swim into the open ocean</button>':''}</div></div>`;
    for(const id of ['sprint','hint','tip'])$(id).classList.add('hidden');
    $('result').classList.remove('hidden');
    $('rMenu').onclick=toMenu;$('rAgain').onclick=()=>start($s.B);if($('rOcean')){$('rOcean').onclick=()=>ocStart($s.B.id,false);$('rOcean').focus()}else $('rAgain').focus();
  },win?900:1300);
}
export function ocTip(k,txt,dur){if(k&&OCN.tips[k])return;if(k)OCN.tips[k]=1;const t=$('tip');t.textContent=txt;t.classList.remove('hidden');$s.tipT=dur||3.6}

let hudE=-1;
function hud(){
  const e=Math.round($s.S.p.en);if(e!==hudE){hudE=e;$('en').style.width=e+'%';$('enBar').classList.toggle('tired',$s.S.p.tired)}
  $('pr').style.left=(clamp(($s.S.p.y-NEST)/(FIN-NEST),0,1)*100)+'%';
  const alive=$s.S.sibs.filter(s=>s.alive).length;$('sibs').textContent=`Siblings ${alive}/${$s.B.sib}`;
}
/* last -> state.js ($s) */
/* one frame = update the world, then draw it (VR draws once per eye), then update the HUD */
export function frameUpdate(dt){
  rescueTick(dt);
  if($s.phase==='ocean')ocUpdate(dt);
  else if($s.phase==='orescue'){rescueUpdate(dt);ppUpdate(dt);fxUpdate(dt)}
  else if($s.phase==='ostyle'){$s.styleA=($s.styleA||0)+dt*.35;OCN.t+=dt}
  else if($s.S&&$s.phase!=='menu'&&($s.phase==='play'||$s.phase==='intro'||$s.phase==='won'||$s.phase==='lost'))update($s.phase==='won'||$s.phase==='lost'?dt*.5:dt);
}
export function frameRender(){
  if($s.phase==='ocean'||$s.phase==='opause'||$s.phase==='odead'||$s.phase==='ostyle'||$s.phase==='orescue')ocRender();
  else if($s.phase==='omap'||$s.phase==='ojournal'){}
  else if($s.S&&$s.phase!=='menu'){if((view==='eye'||$s.XRT)&&G3.ok)render3D();else draw2D()}
}
export function frameHud(){
  if($s.phase==='ocean')ocHud();
  else if($s.S&&$s.phase!=='menu'&&$s.phase!=='won'&&$s.phase!=='lost'&&!/^o/.test($s.phase))hud();
}
function loop(now){
  const raw=clamp((now-$s.last)/1000,0,.033);$s.last=now;
  /* browser frame timestamps jitter by a millisecond or two; a lightly smoothed step keeps motion even */
  $s.dts=$s.dts?$s.dts+(raw-$s.dts)*.25:raw;const dt=Math.abs(raw-$s.dts)>.012?raw:$s.dts;
  /* while a VR headset session runs, the headset drives frames (see xr.js) */
  if(!$s.XR){frameUpdate(dt);frameRender();frameHud()}
  requestAnimationFrame(loop);
}
cloudSaveInit();glInit();if(G3.ok)loadModels();renderCh2();xrInit();$('vrB').onclick=xrStart;$('oVrB').onclick=xrStart;
requestAnimationFrame(loop);
window.__ft=()=>({S:$s.S,phase:$s.phase,view,g3:G3.ok,st:$s});
