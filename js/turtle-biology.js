/* First Tide - turtle-biology.js
   The player turtle in the ocean: save/load, start, swimming physics, breath, hunger, energy, growth and colour stages, eating and injury. */
import { $s } from './state.js';
import { residentsTick } from './residents.js';
import { $, BEACHES, BEACH_GEO, DIVE, DIVE_HATCH, JUV, REGIONS, SPECIES, TAU, UPD, clamp, esc, rnd, wrapLon } from './config.js';
import { G3, TUBE, glc, ocInitGL, prims } from './engine-webgl.js';
import { mFlipper, mTurtle } from './meshes.js';
import { rescueStart } from './rescue.js';
import { blip, snd } from './audio-vox.js';
import { OCN, biomeAt, chunksUpdate, currentAt, delMesh, depthAt, floorY, fxUpdate, localToReal, nearChunks, nearestStation, pingsTick, placeName, ppEmit, ppUpdate, regionAt, seaSurfaceTemp, spawnLife, stationsTick, updateLife, waterTemp, worldBuild } from './world-ocean.js';
import { journalTick } from './journal.js';
import { biteHook, humanTimers, nearestHook, shipsTick } from './human.js';
import { art, joy, keys, ocTip, sprintBtn, toMenu } from './main.js';

/* ---------- life stages (straight carapace length, field guides) and diet ---------- */
export const ADULT_CM={'Green turtle':100,'Loggerhead':92,'Olive ridley':68,"Kemp's ridley":65,'Leatherback':155};
export const STAGES=['Hatchling','Juvenile','Sub-adult','Adult'];
/* how deep this turtle can go: routine depth (r) and its species' record (m), growing from hatchling values with size */
export function diveLimits(p){const D=DIVE[$s.B.species]||{r:60,m:290},A=ADULT_CM[$s.B.species]||90,f=Math.pow(clamp(((p?p.size:5)-5)/(A*.9-5),0,1),1.5);
  return {r:DIVE_HATCH.r+(D.r-DIVE_HATCH.r)*f,m:DIVE_HATCH.m+(D.m-DIVE_HATCH.m)*f}}
export function stageOf(p){const A=ADULT_CM[$s.B.species]||90;return p.size<15?0:p.size<A*.6?1:p.size<A*.88?2:3}
/* ---------- a lifetime on the real calendar: turtle time runs at 1.5x real time, even between visits ----------
   size-at-age (years -> straight carapace cm) from skeletochronology and growth studies: green turtles reach ~30 cm at 2-3 yr and ~50 cm by ~7 yr,
   mature at ~26-40 yr; loggerheads mature ~25-35 yr; ridleys ~11-16 yr; leatherbacks as early as 7-13 yr at 145-160 cm */
export const TIME_SPEED=1.5,YEAR_MS=365.25*864e5;
const GROWTH={'Green turtle':[[0,5],[1,18],[2.5,30],[7,50],[15,72],[30,95],[50,102],[90,104]],
  'Loggerhead':[[0,4.5],[1,15],[3,30],[8,50],[15,65],[30,88],[50,94],[90,96]],
  'Olive ridley':[[0,4.2],[1,15],[3,30],[7,48],[13,62],[25,68],[70,69]],
  "Kemp's ridley":[[0,4.2],[1,15],[2,25],[5,45],[12,62],[25,66],[70,67]],
  'Leatherback':[[0,6],[1,30],[3,70],[7,120],[13,150],[25,158],[70,160]]};
/* natural lifespans (sea turtles can live 50-100 years; figures here are typical long lives) */
export const LIFESPAN={'Green turtle':80,'Loggerhead':67,'Olive ridley':50,"Kemp's ridley":50,'Leatherback':50};
export const turtleYears=p=>Math.max(0,(Date.now()-(p.born||Date.now()))/YEAR_MS*TIME_SPEED);
export function sizeAt(yrs){const G=GROWTH[$s.B.species]||GROWTH['Green turtle'];for(let i=1;i<G.length;i++)if(yrs<=G[i][0]){const [a,b]=[G[i-1],G[i]],t=(yrs-a[0])/(b[0]-a[0]);return a[1]+(b[1]-a[1])*t}return G[G.length-1][1]}
export function fmtAge(p){const y=turtleYears(p);if(y<1){const d=Math.floor(y*365.25);return d<1?'newly hatched':`${d} day${d===1?'':'s'} old`}const Y=Math.floor(y),m=Math.floor((y-Y)*12);return `${Y} yr${m?` ${m} mo`:''} old`}
export const MAX_RESCUES=3;
/* what each species eats once it leaves the floating hatchling stage */
/* how much each species gets from each food (0 = it won't eat it). Based on stomach-content studies:
   green turtles graze seagrass and algae; loggerheads, ridleys and Kemp's crunch shellfish, crabs, urchins and sea pens;
   leatherbacks eat jellies and almost nothing else */
const DIET={'Green turtle':{animal:.5,grass:2,algae:1.8,kelp:1.4,sponge:.35,pens:.2,shellfish:.2,sarg:1,txt:'Green turtles become herbivores as they grow: seagrass and algae are now your best food.'},
 'Loggerhead':{animal:1.4,grass:.25,algae:.3,kelp:.3,sponge:.7,pens:1.2,shellfish:1.6,sarg:1,txt:'Juvenile loggerheads move to the seafloor to crunch crabs, conchs, clams, urchins and sea pens. Plants are poor food for you.'},
 'Olive ridley':{animal:1.3,grass:.3,algae:.6,kelp:.3,sponge:.3,pens:.6,shellfish:1.3,sarg:1,txt:'Olive ridleys eat crabs, shrimp, snails and jellies, on the bottom and in open water.'},
 "Kemp's ridley":{animal:1.2,grass:.4,algae:.3,kelp:.2,sponge:.2,pens:.4,shellfish:1.4,sarg:1,txt:"Kemp's ridleys hunt crabs and shellfish on shallow sandy and muddy bottoms."},
 'Leatherback':{animal:1.6,grass:0,algae:0,kelp:0,sponge:0,pens:0,shellfish:0,sarg:.6,txt:'Leatherbacks eat almost nothing but jellyfish, their whole lives. Plants, sponges and shellfish are no use to you.'}};
export const dietMul=kind=>{const p=$s.OP;if(!p||stageOf(p)===0)return 1;const d=DIET[$s.B.species];return d?(d[kind]??.5):1};
/* grazing spots (seagrass beds, algae, sponges, kelp, shellfish, sea pens) are listed per chunk; each bite crops one down, and it grows back */
const GRAZE={grass:5,algae:5,kelp:5,sponge:6,pens:6,shellfish:8};
const grazeLeft=f=>{const g=(OCN.grazed=OCN.grazed||{})[f.key];if(!g)return 1;return Math.min(1,g[0]+(performance.now()/1000-g[1])/90)};
function grazeSpot(p,reach){const hx=p.x+Math.cos(p.yaw)*p.size*.6,hz=p.z+Math.sin(p.yaw)*p.size*.6,fx=Math.cos(p.yaw),fz=Math.sin(p.yaw);let best=null,bd=1e9;
  for(const c of nearChunks(p.x,p.z))for(const f of c.food||[]){const dx=f.x-hx,dy=f.y-p.y,dz=f.z-hz,d=Math.max(0,Math.hypot(dx,dy,dz)-f.r);if(d>bd||d>reach*4)continue;if((dx*fx+dz*fz)<-f.r-p.size)continue;if(grazeLeft(f)<.25)continue;bd=d;best=f}
  return best?{f:best,d:bd}:null}
export function ocHurt(amt,why,from){if($s.OP.inv>0)return;$s.OP.hp-=amt;{const p=$s.OP;ppEmit(0,p.x+Math.cos(p.yaw)*p.size*.6,p.y+p.size*.15,p.z+Math.sin(p.yaw)*p.size*.6,7,{r:p.size*.06,s:p.size/30+.4,sp:30})}$s.OP.inv=1.4;OCN.flash=.5;snd('pHurt','self');if(from){const dx=$s.OP.x-from.x,dy=$s.OP.y-from.y,dz=$s.OP.z-from.z,l=Math.hypot(dx,dy,dz)||1;$s.OP.vx+=dx/l*160;$s.OP.vy+=dy/l*80;$s.OP.vz+=dz/l*160}
  OCN.tips['h'+Math.round($s.OP.hp)]=0;if($s.OP.hp>0)ocTip(null,why,2.6)}
function ocFood(){const p=$s.OP,fx=Math.cos(p.pitch)*Math.cos(p.yaw),fy=Math.sin(p.pitch),fz=Math.cos(p.pitch)*Math.sin(p.yaw);let best=null,bd=1e9;
  for(const e of OCN.ents){const sp=e.sp;if(!sp.e)continue;const pts=e.mem||[e];for(const m of pts){const dx=m.x-p.x,dy=m.y-p.y,dz=m.z-p.z,d=Math.hypot(dx,dy,dz);if(d<bd&&(dx*fx+dy*fy+dz*fz)/(d||1)>-.2){bd=d;best={m,sp,d}}}}return best}
export function ocEat(){const p=$s.OP;if(!p||$s.phase!=='ocean'||p.hp<=0)return 'off';if((OCN.eatCd||0)>0)return 'cd';OCN.eatCd=.6;
  const f=ocFood(),reach=p.size*6+260,g=grazeSpot(p,p.size*1.6+45);
  /* baited longline hooks look exactly like food: biting one means being hooked */
  {const h=nearestHook(p,reach);if(h&&(!f||Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z)<f.d)){p.yaw=Math.atan2(h.z-p.z,h.x-p.x);snd('pLunge','self');biteHook(h);return 'hook'}}
  {const gr=p.size*1.6+45;
    if(g&&g.d<=gr&&!(f&&f.d<reach+f.sp.L&&f.d<g.d)){const F=g.f,dm=dietMul(F.kind);if(dm<=0){ocTip('nodiet'+F.kind,DIET[$s.B.species].txt,4);return}
      const dx=F.x-p.x,dz=F.z-p.z;p.yaw=Math.atan2(dz,dx);p.pitch=clamp(Math.atan2(F.y-p.y,Math.hypot(dx,dz)),-1.2,.6);const l=Math.hypot(dx,F.y-p.y,dz)||1;p.vx+=dx/l*60;p.vy+=(F.y-p.y)/l*60;p.vz+=dz/l*60;
      const v=Math.round(GRAZE[F.kind]*dm*10)/10;$s.OP.food=Math.min(100,$s.OP.food+v);const G=(OCN.grazed=OCN.grazed||{});G[F.key]=[grazeLeft(F)-.25,performance.now()/1000];
      ppEmit(F.kind==='grass'||F.kind==='algae'||F.kind==='kelp'?3:1,F.x,F.y,F.z,8,{r:p.size*.2,sp:12,s:p.size/18+.4});snd(F.kind==='shellfish'||F.kind==='sponge'?'pCrunch':'pTear','self');
      ocTip('graze'+F.n,`You ${F.kind==='shellfish'?'crunch':F.kind==='sponge'||F.kind==='pens'?'bite':'crop'} the ${F.n}. +${v} food.${dm<.5?' Not much nourishment for your species.':''}`,3);return}
}
  if(f&&f.d<reach+f.sp.L){const dx=f.m.x-p.x,dy=f.m.y-p.y,dz=f.m.z-p.z,d=f.d||1;p.yaw=Math.atan2(dz,dx);p.pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-1.3,1.3);
    const v=Math.max(320,d*3.2);p.vx=dx/d*v;p.vy=dy/d*v;p.vz=dz/d*v;OCN.lunge=.55;snd('pLunge','self');return 'lunge'}
  const lat=-p.z/UPD,lon=wrapLon(p.x/UPD),fl=floorY(p.x,p.z),bio=biomeAt(lat,lon,depthAt(lat,lon));
  if(p.y>-40&&nearChunks(p.x,p.z).some(c=>c.sarg.some(q=>Math.hypot(p.x-q[0],p.z-q[1])<q[2]+p.size*2))){$s.OP.food=Math.min(100,$s.OP.food+4*dietMul('sarg'));snd('pCrunch','self',{vol:-4});ocTip('grazesarg','You nibble the sargassum and the tiny crabs and shrimp hiding in it. +4 food each bite.',3);return}
  if(g&&(!f||g.d<f.d)){ocTip(null,`Nothing within reach. The nearest food, ${g.f.n}, is ${Math.max(1,Math.round(g.d/100))} m away.`,3.2);return}
  ocTip(null,f?`Nothing within reach. The nearest food, a ${f.sp.n.toLowerCase()}, is ${Math.round(f.d/100)} m away.`:'Nothing to eat here. Look for pale jellyfish in open water, floating golden sargassum at the surface, or seagrass and reef on shallow bottoms.',3.2)}
export function eatReward(sp){snd(sp.bad?'pCrinkle':sp.t==='jelly'?'pSquelch':'pCrunch','self');if(sp.bad){$s.OP.hp-=18;$s.OP.food=Math.min(100,$s.OP.food+5);OCN.flash=.4;ocTip('plastic','That was a plastic bag, not a jellyfish! Plastic in the ocean harms turtles. -18 health.',4.2)}
  else{const v=Math.round((sp.t==='shrimp'?6:sp.L>40?28:18)*dietMul('animal'));$s.OP.food=Math.min(100,$s.OP.food+v);OCN.eaten=(OCN.eaten||0)+1;blip(520,.15,'sine');ocTip('ate'+sp.n,`Yum, a ${sp.n.toLowerCase()}! +${v} food.`,2)}}
/* ---------- player ---------- */
const OCSAVE='firsttide-ocean';
export function ocSave(){if(!$s.OP)return;try{localStorage.setItem(OCSAVE,JSON.stringify({x:$s.OP.x,y:$s.OP.y,z:$s.OP.z,yaw:$s.OP.yaw,hp:$s.OP.hp,food:$s.OP.food,air:$s.OP.air,en:$s.OP.en,age:$s.OP.age,dist:$s.OP.dist,beach:$s.OP.beach,sp:$s.OP.species,big:$s.OP.big,shell:$s.OP.shell,size:$s.OP.size,born:$s.OP.born,rescues:$s.OP.rescues||0,look:$s.OP.look||null,maxD:$s.OP.maxD||0,alg:$s.OP.alg,barn:$s.OP.barn,Tb:$s.OP.Tb,trail:OCN.trail.slice(-600),disc:OCN.disc,eaten:OCN.eaten||0,journal:OCN.journal||{}}))}catch(e){}}
export function ocLoad(){let v;try{v=JSON.parse(localStorage.getItem(OCSAVE))}catch(e){return null}return saveClean(v)}
/* check and repair a save: anything missing or broken gets a safe value; a save with no usable position is not offered */
function saveClean(v){
  if(!v||typeof v!=='object'||Array.isArray(v))return null;
  const num=(x,d,lo,hi)=>Number.isFinite(x)?Math.min(hi,Math.max(lo,x)):d;
  if(!Number.isFinite(v.x)||!Number.isFinite(v.z)||Math.abs(v.x)>181*UPD||Math.abs(v.z)>91*UPD)return null;
  const o={...v};
  o.y=num(v.y,-40,-200000,0);o.yaw=num(v.yaw,0,-1e6,1e6);
  o.hp=num(v.hp,100,5,100);o.food=num(v.food,80,0,100);o.air=num(v.air,100,0,100);o.en=num(v.en,100,0,100);
  o.age=num(v.age,0,0,1e6);o.dist=num(v.dist,0,0,1e12);o.eaten=num(v.eaten,0,0,1e9);
  o.beach=BEACHES.some(b=>b.id===v.beach)?v.beach:BEACHES[0].id;
  if(!(Number.isFinite(v.born)&&v.born>Date.UTC(2020,0,1)&&v.born<=Date.now()+864e5))delete o.born;
  o.rescues=Math.round(num(v.rescues,0,0,3));o.maxD=num(v.maxD,0,0,12000);o.alg=num(v.alg,0,0,10);o.barn=num(v.barn,0,0,10);
  if(!Number.isFinite(v.Tb)||v.Tb<-5||v.Tb>45)delete o.Tb;
  if(v.size!==undefined&&!Number.isFinite(v.size))delete o.size;
  if(v.shell!==undefined&&!Number.isFinite(v.shell))delete o.shell;
  if(typeof v.sp!=='string')delete o.sp;
  if(v.look!==null&&v.look!==undefined&&typeof v.look!=='string'&&typeof v.look!=='object')o.look=null;
  o.trail=Array.isArray(v.trail)?v.trail.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).slice(-600):[];
  o.disc=Array.isArray(v.disc)?v.disc.filter(d=>d&&typeof d==='object'):[];
  o.journal=v.journal&&typeof v.journal==='object'&&!Array.isArray(v.journal)?v.journal:{};
  return o}
export function ocStart(beachId,cont){
  if(!G3.ok){alertMsg('Your device does not support the 3D view needed for the open ocean.');return}
  worldBuild();ocInitGL();
  for(const [k,ch] of OCN.chunks){delMesh(ch.terr);if(ch.feat)ch.feat.forEach(delMesh)}OCN.chunks.clear();OCN.ents=[];OCN.vents=[];OCN.tips={};
  if(OCN.meshes)for(const id in OCN.meshes){const m=OCN.meshes[id];for(const key of ['body','tail','wing','ff','fr'])if(m[key])m[key].forEach(delMesh)}OCN.meshes={};
  const sv=cont?ocLoad():null;
  const b=BEACHES.find(x=>x.id===(sv?sv.beach:beachId))||BEACHES[0];$s.B=b;
  if(!TUBE)prims();if(!G3.turtle||G3.turtleFor!==b.id||(sv&&sv.size>=15)){G3.turtle=mTurtle();G3.flipF=mFlipper(8.5,2.5);G3.flipR=mFlipper(4.6,1.8);G3.turtleFor=b.id;G3.turtleStage='hatch';G3.perm.push(...G3.turtle,...G3.flipF,...G3.flipR)}
  let [lat,lon]=BEACH_GEO[b.id];
  if(!sv){for(let r=0;r<40&&depthAt(lat,lon)<8;r++){let best=null,bd=0;for(let a=0;a<16;a++){const la=lat+Math.sin(a/16*TAU)*.1,lo=lon+Math.cos(a/16*TAU)*.1,dd=depthAt(la,lo);if(dd>bd){bd=dd;best=[la,lo]}}[lat,lon]=best}}
  $s.OP=sv?{...sv}:{x:lon*UPD,y:-40,z:-lat*UPD,yaw:0,hp:100,food:80,air:100,en:100,age:0,dist:0,beach:b.id};
  Object.assign($s.OP,{vx:0,vy:0,vz:0,pitch:0,roll:0,u:0,inv:0,hidden:false,sleep:false,beach:b.id});
  $s.OP.born=sv&&sv.born||(Date.now()-(sv&&sv.age||0)/365.25/TIME_SPEED*YEAR_MS);$s.OP.rescues=sv&&sv.rescues||0;$s.OP.look=sv&&sv.look||null;$s.OP.size=sizeAt(turtleYears($s.OP));$s.OP.age=turtleYears($s.OP)*365.25;$s.OP.alg=sv&&sv.alg||0;$s.OP.maxD=sv&&sv.maxD||0;$s.OP.barn=sv&&sv.barn||0;$s.OP.Tb=sv&&sv.Tb||seaSurfaceTemp(lat,lon);
  OCN.journal=sv&&sv.journal?sv.journal:(()=>{try{const j=JSON.parse(localStorage.getItem('firsttide-journal'));return j&&typeof j==='object'&&!Array.isArray(j)?j:{}}catch(e){return {}}})();OCN.elder=0;OCN.pp=[];OCN.pings=[];OCN.cleaning=null;OCN.hydro=false;
  G3.turtleStage=null;
  OCN.trail=sv&&sv.trail?sv.trail:[[lat,lon]];OCN.disc=sv&&sv.disc?sv.disc:[];OCN.eaten=sv?sv.eaten||0:0;OCN.region=null;OCN.place=null;OCN.saveT=10;OCN.spawnT=0;OCN.trT=0;OCN.flash=0;
  {const dir=[0,0];for(let a=0;a<16;a++){const t=a/16*TAU;const dd=depthAt(lat+Math.sin(t)*.3,lon+Math.cos(t)*.3);if(dd>dir[1]){dir[0]=t;dir[1]=dd}}if(!sv)$s.OP.yaw=Math.atan2(-Math.sin(dir[0]),Math.cos(dir[0]))}
  for(let i=0;i<9;i++)chunksUpdate(1e9);
  OCN.active=true;$s.phase='ocean';$s.S=$s.S||{tips:{}};
  for(const id of ['menu','brief','result','pause','hud','sprint','hint','wmap'])$(id).classList.add('hidden');
  for(const id of ['ohud','sprint','driftB','eatB','hint'])$(id).classList.remove('hidden');
  glc.classList.remove('hidden');$('hint').textContent='Drag to steer: up to rise, down to dive';
  ocTip('start',sv?`Welcome back! Your turtle is ${fmtAge($s.OP)} and ${$s.OP.size.toFixed(1)} cm long.`:`You made it to the open ocean off ${b.name}. Find food, surface to breathe, and ride the currents.`,4.5);
  $s.last=performance.now();
}
window.__oc={age(y){$s.OP.born=Date.now()-y/TIME_SPEED*YEAR_MS},tp(lat,lon,y){$s.OP.x=lon*UPD;$s.OP.z=-lat*UPD;$s.OP.y=y||-300;for(const [k,ch] of OCN.chunks){delMesh(ch.terr);if(ch.feat)ch.feat.forEach(delMesh)}OCN.chunks.clear();OCN.ents=[];for(let i=0;i<40;i++)chunksUpdate(1e9);for(let i=0;i<60;i++)spawnLife()},op:()=>$s.OP,ents:()=>OCN.ents,ocn:()=>OCN,pose(id,ang,dist,dy){const sp=SPECIES[id],L=sp.L,p=$s.OP,d=dist||L*1.6,fx=Math.cos(p.yaw),fz=Math.sin(p.yaw);OCN.ents=OCN.ents.filter(e=>!e.frozen);const e={id,sp,frozen:1,x:p.x+fx*d,y:p.y+(dy||0),z:p.z+fz*d,yaw:p.yaw+Math.PI/2+(ang||0),pitch:0,roll:0,ph:0,sc:1,vx:0,vy:0,vz:0,dist:d};OCN.ents.push(e);return e},eat:()=>ocEat(),bio:()=>{const la=-$s.OP.z/UPD,lo=wrapLon($s.OP.x/UPD),d=depthAt(la,lo);return [biomeAt(la,lo,d),d,floorY($s.OP.x,$s.OP.z),$s.OP.y]}};
const mixc2=(hex,k)=>{const n=parseInt(hex.slice(1),16),f=v=>Math.round(clamp(v*(1+k),0,255));return '#'+[n>>16,(n>>8)&255,n&255].map(v=>f(v).toString(16).padStart(2,'0')).join('')};
function alertMsg(t){ocTip(null,t,4)}
export function ocRest(){const p=$s.OP;if(!p||$s.phase!=='ocean')return;if(p.sleep){p.sleep=false;return}if(OCN.canRest){p.sleep=true;$s.ODRIFT=false;ocTip('sleeping','Zzz. Sleeping under the ledge. Your breath lasts much longer while you rest. Steer to wake up.',4)}}
export function ocUpdate(dt){
  const p=$s.OP,ts=$s.ODRIFT?14:1;OCN.t+=dt;
  {const st=stageOf(p);if(p.stage!==undefined&&st>p.stage){ocTip('stage'+st,`You are now a ${STAGES[st].toLowerCase()}, ${p.size.toFixed(0)} cm long. ${st===1?(DIET[$s.B.species]||{txt:''}).txt:st===2?'Sub-adults roam between feeding grounds; fewer predators can catch you now.':'You are an adult! Only big sharks and orcas are a threat now. Adults migrate back to the beach where they hatched to nest.'}`,6);blip(880)}p.stage=st;
    const want=st>=1&&JUV[$s.B.species]?'juv'+(st>=2?'2':''):'hatch';
    if(G3.turtleStage!==want){const H0=want==='hatch'?null:JUV[$s.B.species],H=H0&&st>=2?{...H0,shell:mixc2(H0.shell,-.18),sun:H0.sun&&mixc2(H0.sun,-.08)}:H0;
      G3.turtle=mTurtle(H||undefined);G3.flipF=mFlipper(8.5,2.5,H||undefined);G3.flipR=mFlipper(4.6,1.8,H||undefined);G3.perm.push(...G3.turtle,...G3.flipF,...G3.flipR);
      if(G3.turtleStage&&want!=='hatch'&&!OCN.tips.juvcol)ocTip('juvcol',$s.B.species==='Green turtle'?'Your shell is turning brown with golden streaks, and your belly is cream now. Juvenile green turtles look like this.':'Your colours are changing as you grow.',4);G3.turtleStage=want}}
  if($s.tipT>0){$s.tipT-=dt;if($s.tipT<=0)$('tip').classList.add('hidden')}
  OCN.flash=Math.max(0,OCN.flash-dt);p.inv=Math.max(0,p.inv-dt);OCN.eatCd=Math.max(0,(OCN.eatCd||0)-dt);OCN.lunge=Math.max(0,(OCN.lunge||0)-dt);
  OCN.fT=(OCN.fT||0)-dt;if(OCN.fT<=0){OCN.fT=.4;const f=ocFood(),near=f&&f.d<p.size*6+260+f.sp.L;$('eatB').classList.toggle('go',!!near);if(f&&f.d<1600&&p.food<75&&$('tip').classList.contains('hidden'))ocTip('near'+f.sp.n,`Food! A ${f.sp.n.toLowerCase()} ahead. Swim close and tap Eat (or press E) to snap it up.`,3.5)}
  let lat=-p.z/UPD,lon=wrapLon(p.x/UPD);
  let ix=0,iy=0;if(keys.ArrowLeft||keys.KeyA)ix-=1;if(keys.ArrowRight||keys.KeyD)ix+=1;if(keys.ArrowUp||keys.KeyW)iy-=1;if(keys.ArrowDown||keys.KeyS)iy+=1;
  if(joy){const dx=joy.x-joy.ox,dy=joy.y-joy.oy,d=Math.hypot(dx,dy);if(d>8){ix=dx/Math.max(d,75);iy=dy/Math.max(d,75)}}
  if($s.XRIN){ix=$s.XRIN.ix;iy=$s.XRIN.iy}
  {const k=Math.min(1,dt*5);p.six=(p.six||0)+(ix-(p.six||0))*k;p.siy=(p.siy||0)+(iy-(p.siy||0))*k;ix=Math.abs(p.six)<.02?0:p.six;iy=Math.abs(p.siy)<.02?0:p.siy}
  const atSurf=p.y>-14,[cu,cv]=currentAt(lat,lon),curK=40*Math.exp(p.y/700);
  const fl0=floorY(p.x,p.z),nearFloor=p.y-fl0<p.size*3+60,dRealP=localToReal(p.y);
  /* ectotherm: body temperature follows the water (leatherbacks keep warmer thanks to their size), basking in the sun warms you */
  const Tw=waterTemp(lat,lon,p.y),bask=atSurf&&($s.ODRIFT||(p.rest&&!p.sleep)),lb=$s.B.species==='Leatherback'?Math.min(14,p.size*.09):0;
  p.Tb+=((Tw+(bask?3:0)+lb)-p.Tb)*Math.min(1,dt/(25+p.size*1.2));OCN.Tw=Tw;
  const M=clamp(Math.pow(2,(p.Tb-26)/10),.22,1.12);p.met=M;
  if(p.Tb<10){p.hp-=1.2*dt;ocTip('cold','Cold-stunned! Below about 10 °C sea turtles become sluggish and helpless. Swim up to warmer surface water, or head towards the tropics.',5)}
  else if(p.Tb<17)ocTip('chilly','Brr. The water is cold, so your body cools and your flipper strokes slow down. Turtles are ectotherms: their body is as warm as the water around them.',5);
  if(bask&&Tw<27)ocTip('bask','Basking: floating still at the sunny surface warms your body.',4);
  /* living shell: algae grows fastest in warm, sunlit water; barnacles settle on slow-moving turtles */
  {const warm=clamp((Tw-14)/14,0,1),light=dRealP<15?1.2:.6,k=1;
    p.alg=Math.min(1,p.alg+dt*k*.00055*warm*light);p.barn=Math.min(1,p.barn+dt*k*.00026*(.4+warm)*(p.rest||$s.ODRIFT||p.sleep?1.8:1));
    if(p.alg>.35)ocTip('alg','Algae is growing on your shell. It slows you down. Find a cleaning station on a reef, or rub your shell against a rock.',5);
    if(p.barn>.35)ocTip('barn','Barnacles have settled on your shell, adding weight and drag. Rubbing against rocks scrapes them off; cleaner fish help too.',5)}
  const drag=1+.7*p.barn+.4*p.alg;
  /* cleaning stations: hold still close by and the cleaners come to you */
  {const ns=nearestStation(p.x,p.y,p.z),still=Math.hypot(p.vx,p.vy,p.vz)<70&&!(keys.ShiftLeft||keys.Space||sprintBtn);
    if(ns&&ns.d<420&&still&&!atSurf){OCN.cleaning={st:ns.st};p.alg=Math.max(0,p.alg-.05*dt);p.barn=Math.max(0,p.barn-.01*dt);
      ocTip('cleaning',$s.B.species&&p.alg+p.barn>.05?'Cleaner fish are picking algae and parasites off your shell. Stay still to let them work.':'You are at a cleaning station. Cleaner fish will tidy your shell when it gets dirty.',4)}
    else{OCN.cleaning=null;if(ns&&ns.d<1800&&p.alg+p.barn>.4)ocTip('stationnear','A cleaning station is nearby on the reef: look for the coral head with small striped fish, and hold still beside it.',5)}}
  /* sleeping: tucked under a ledge or beside a boulder near the bottom */
  const ledge=nearFloor&&!atSurf?nearChunks(p.x,p.z).flatMap(c=>c.cols).find(c=>c[3]>=40&&Math.hypot(p.x-c[0],p.z-c[2])<c[3]+p.size*3+40&&p.y<c[1]+c[3]):null;
  OCN.canRest=!!ledge&&p.air>30;$('restB').classList.toggle('hidden',!(OCN.canRest||p.sleep));$('restB').textContent=p.sleep?'Wake':'Sleep';
  if(ledge&&!p.sleep)ocTip('ledge','A sheltered ledge. Tap Sleep (or R) to tuck in and rest: sea turtles sleep wedged under ledges, holding their breath for hours.',5);
  if(p.sleep){if(Math.abs(ix)>.3||Math.abs(iy)>.3||keys.ShiftLeft||keys.Space||sprintBtn||p.air<22){p.sleep=false;if(p.air<22)ocTip('wake','You wake up needing air. Swim to the surface to breathe!',4)}
    else{p.vx*=.8;p.vz*=.8;p.vy=Math.min(p.vy,-8);p.u=0;p.en=Math.min(100,p.en+40*dt);OCN.zT=(OCN.zT||0)-dt;if(OCN.zT<=0){OCN.zT=rnd(4,8);ppEmit(0,p.x+Math.cos(p.yaw)*p.size*.55,p.y+p.size*.2,p.z+Math.sin(p.yaw)*p.size*.55,3,{r:1,s:p.size/18+.3})}}}
  if($s.ODRIFT&&!atSurf)$s.ODRIFT=false;
  if($s.ODRIFT){p.vx*=.9;p.vy=0;p.vz*=.9;p.y=-4;if(Math.abs(ix)>.3||Math.abs(iy)>.3){$s.ODRIFT=false;$('driftB').classList.remove('on')}}
  else if(p.sleep){}
  else{
    if(OCN.lunge<=0){p.yaw+=ix*1.55*dt;p.pitch=clamp(p.pitch+(-iy)*1.2*dt,-1.3,1.3)}if(Math.abs(iy)<.1)p.pitch*=1-dt*(p.y>-40&&p.pitch>0?2.2:.5);
    /* bank into turns like a real swimmer */
    p.roll+=((-ix*.5*(.6+Math.min(1,Math.abs(p.u||0)/250)))-p.roll)*Math.min(1,dt*3);
    const want=keys.ShiftLeft||keys.ShiftRight||keys.Space||sprintBtn;if(p.en<=1)p.tired=true;if(p.en>30)p.tired=false;
    const steering=Math.abs(ix)+Math.abs(iy)>.1,dash=want&&!p.tired,grow=.8+p.size/25;
    /* real turtles swim in powerful flipper strokes: cruise, then bursts when dashing */
    const base=(steering?150:90)*grow,spd=base*(dash?2.4:1)*(.45+.55*Math.min(1,M));
    const prevPh=OCN.stroke||0;OCN.stroke=prevPh+dt*(dash?9:steering?5.5:3.5)*(.6+.4*Math.min(1,M))*(1.25-Math.min(p.size,120)/200);p.stroke=OCN.stroke;
    /* flippers stir up the bottom on each downstroke */
    if(nearFloor&&p.y-fl0<p.size*2.4+8&&Math.floor((prevPh-Math.PI/2)/TAU)!==Math.floor((OCN.stroke-Math.PI/2)/TAU)){const bio2=biomeAt(lat,lon,depthAt(lat,lon)),kk=bio2==='reef'||bio2==='sand'?1:bio2==='kelp'||bio2==='grass'?3:2,sx=-Math.sin(p.yaw),sz=Math.cos(p.yaw);
      for(const sd of [-1,1])ppEmit(kk,p.x+Math.cos(p.yaw)*p.size*.15+sx*sd*p.size*.7,fl0+3,p.z+Math.sin(p.yaw)*p.size*.15+sz*sd*p.size*.7,Math.round(5+p.size*.25),{r:p.size*.25,sp:15+p.size,s:p.size/18*1.4+.5});
      ocTip('silt','Your flippers kick up sand from the bottom. Divers try hard not to do this: the cloud can smother coral.',4)}{const k=Math.floor(OCN.stroke/Math.PI);if(k!==OCN.stK){OCN.stK=k;if(k%2===0){snd('pStroke','self',{vol:(dash?4:0)+(p.y>-8?-6:0)});
      if(p.y>-p.size*2.5-30&&(dash||Math.abs(p.u||0)>200)){const sx=-Math.sin(p.yaw),sz=Math.cos(p.yaw);for(const sd of [-1,1])ppEmit(0,p.x+sx*sd*p.size*.6-Math.cos(p.yaw)*p.size*.2,Math.min(-8,p.y-p.size*.15),p.z+sz*sd*p.size*.6-Math.sin(p.yaw)*p.size*.2,dash?12:4,{r:p.size*.12,s:p.size/40+.35,vx:-p.vx*.2,vz:-p.vz*.2,vy:-60-Math.abs(p.u||0)*.05})}}}}const surge=1+.38*Math.max(0,Math.sin(OCN.stroke));
    if(dash)p.en=Math.max(0,p.en-20*dt*drag);else p.en=Math.min(100,p.en+14*dt*M);
    const fx=Math.cos(p.pitch)*Math.cos(p.yaw),fy=Math.sin(p.pitch),fz=Math.cos(p.pitch)*Math.sin(p.yaw);
    const vf=p.vx*fx+p.vy*fy+p.vz*fz;
    if(OCN.lunge>0){const k=Math.min(1,dt*.5);p.vx+=(fx*spd-p.vx)*k;p.vy+=(fy*spd-p.vy)*k;p.vz+=(fz*spd-p.vz)*k;p.u=vf}
    else{
      /* figure-eight power stroke: most thrust on the downstroke, a little on the recovery, then a glide; quadratic water drag (worse with a fouled shell) */
      const sn=Math.sin(OCN.stroke),raw=Math.max(0,sn)**2+.18*Math.max(0,-sn)**2,thrust=.295+(raw-.295)*.4,D=1.2/Math.max(150*grow*(.45+.55*Math.min(1,M)),1),A=D*spd*spd/.295;
      p.u=(p.u||vf)+(A*thrust-D*drag*p.u*Math.abs(p.u))*dt;
      let px=p.vx-fx*vf,py=p.vy-fy*vf,pz=p.vz-fz*vf;const pd=Math.exp(-dt*3.5);
      p.vx=fx*p.u+px*pd;p.vy=fy*p.u+py*pd;p.vz=fz*p.u+pz*pd}
    /* lungs set buoyancy: full lungs float you up, and water pressure squeezes the air as you dive (neutral near 14 m with full lungs) */
    if(!atSurf&&Math.abs(iy)<.15){const b=(p.air/100/(1+dRealP/10)-.42)*55;p.vy+=b*dt;OCN.buoy=b}
    p.rest=!steering&&!dash;
  }
  /* a turtle watches where it is going: if it is about to swim into coral, rock, a sea fan or a kelp stalk, it eases its heading around it
     (you can still push into things on purpose, slowly) */
  if(!$s.ODRIFT&&!p.sleep&&OCN.lunge<=0){const v=Math.hypot(p.vx,p.vy,p.vz);if(v>30){const ux=p.vx/v,uy=p.vy/v,uz=p.vz/v,look=p.size*2+v*.55;let best=null,bt=1e9;
    for(const ch of nearChunks(p.x,p.z))for(const c of ch.cols){const cx=c[0]-p.x,cy=c[1]-p.y,cz=c[2]-p.z,t=cx*ux+cy*uy+cz*uz,rr=c[3]+p.size*.7;if(t<-rr*.3||t>look+rr)continue;const qx=cx-ux*t,qy=cy-uy*t,qz=cz-uz*t,dd=Math.hypot(qx,qy,qz);if(dd<rr&&t<bt){bt=t;best=[qx,qy,qz,dd,rr]}}
    if(best){const [qx,qy,qz,dd,rr]=best,k=clamp(1-bt/(look+rr),0,1)*Math.min(1,v/150)*dt*2.4,side=(-Math.sin(p.yaw))*qx+Math.cos(p.yaw)*qz;
      p.yaw-=(side>=0?1:-1)*k;if(qy<-dd*.4)p.pitch=Math.min(1.2,p.pitch+k*.7);else if(qy>dd*.6)p.pitch=Math.max(-1.2,p.pitch-k*.5)}}}
  const ox=p.x,oz=p.z,mx=(p.vx+cu*curK)*dt*ts,mz=(p.vz-cv*curK)*dt*ts;
  p.x+=mx;p.z+=mz;p.y+=p.vy*dt;p.dist+=Math.hypot(mx,mz)/100;
  if(p.y>-45&&p.vy>0){const room=Math.max(0,-3-p.y);p.vy=Math.min(p.vy,room*5+8)}
  if(p.y>-3){p.y=-3;p.vy=Math.min(0,p.vy)}
  if(OCN.wasSurf&&!atSurf){const sp2=Math.hypot(p.vx,p.vy,p.vz);ppEmit(0,p.x+Math.cos(p.yaw)*p.size*.3,Math.min(-10,p.y),p.z+Math.sin(p.yaw)*p.size*.3,Math.round(16+Math.min(60,sp2/14)),{r:p.size*(.08+Math.min(.3,sp2/2500)),s:p.size/18+.4,vx:p.vx*.15,vz:p.vz*.15,vy:Math.min(0,p.vy)*.5-40,sp:20+sp2*.05})}OCN.wasSurf=atSurf;
  const f=floorY(p.x,p.z);
  if(f>-25){if(floorY(p.x,oz)<=-25){p.z=oz;p.vz*=.2}else if(floorY(ox,p.z)<=-25){p.x=ox;p.vx*=.2}else{p.x=ox;p.z=oz;p.vx*=.2;p.vz*=.2}ocTip('land','Land ahead! Turtles only come ashore to nest. Turn back to open water.',3)}
  else if(p.y<f+p.size+4){const tgt=f+p.size+4,gap=tgt-p.y;p.y=gap>p.size*.6?tgt-p.size*.6:p.y+gap*Math.min(1,dt*14);p.vy=Math.max(p.vy,gap*4);if(p.pitch<0&&p.u>0)p.u*=1+Math.sin(p.pitch)*Math.min(1,dt*6)}
  let rub=false;{let qx=0,qy=0,qz=0,hit=0;for(const ch of nearChunks(p.x,p.z))for(const c of ch.cols){const dx=p.x-c[0],dy=p.y-c[1],dz=p.z-c[2],d=Math.hypot(dx,dy,dz),m=c[3]+p.size;if(d<m&&d>.01){hit=1;const k=d<m-p.size*.6?1:Math.min(1,dt*14),q=(m-d)*k;qx+=dx/d*q;qy+=dy/d*q;qz+=dz/d*q;const vn=(p.vx*dx+p.vy*dy+p.vz*dz)/d;if(vn<0){p.vx-=vn*dx/d;p.vy-=vn*dy/d;p.vz-=vn*dz/d}{const cp=Math.cos(p.pitch),hn=(cp*Math.cos(p.yaw)*dx+Math.sin(p.pitch)*dy+cp*Math.sin(p.yaw)*dz)/d;if(hn<0&&p.u>0)p.u*=1+hn*Math.min(1,dt*8)}if(Math.hypot(p.vx,p.vz)>25)rub=true}}
    if(hit){const ql=Math.hypot(qx,qy,qz),cap=Math.max(6,p.size*.5);if(ql>cap){qx*=cap/ql;qy*=cap/ql;qz*=cap/ql}p.x+=qx;p.y+=qy;p.z+=qz}}
  if(rub&&(p.alg>.02||p.barn>.02)){p.alg=Math.max(0,p.alg-.035*dt);p.barn=Math.max(0,p.barn-.03*dt);OCN.rubT=(OCN.rubT||0)-dt;if(OCN.rubT<=0){OCN.rubT=.7;snd('pRub','self')}
    ocTip('rub','Scrape, scrape. Turtles rub their shells on rocks and coral to scrape off barnacles and algae.',4)}
  /* needs */
  if(atSurf){p.air=Math.min(100,p.air+45*dt);OCN.brT=(OCN.brT||0)-dt;if(p.air<99&&OCN.brT<=0){OCN.brT=rnd(2.2,3.2);snd('pBreath','self',{vol:Math.min(12,p.size*.3)});ppEmit(0,p.x+Math.cos(p.yaw)*p.size*.6,-9,p.z+Math.sin(p.yaw)*p.size*.6,8,{r:p.size*.06,s:p.size/18*.8+.3,vy:-30})}if(p.air<60&&!OCN.breath)OCN.breath=1}else{OCN.breath=0;OCN.brT=.35;const cap=180+p.size*28,use=(OCN.depthZ>=1&&OCN.dive?1+Math.min(1.5,(dRealP-OCN.dive.r)/Math.max(1,OCN.dive.m-OCN.dive.r)):1)*(p.sleep?.06:$s.ODRIFT?.3:p.rest?.35:1)*(.5+.5*Math.min(1,M))*(keys.ShiftLeft||keys.ShiftRight||keys.Space||sprintBtn?1.8:1);p.air=Math.max(0,p.air-dt*use*100/cap);if(!OCN.tips.breathfact&&p.air<85)ocTip('breathfact','Sea turtles can hold their breath for a long time. Resting uses much less air than dashing. Bigger turtles can stay down longer.',5)}
  if(p.air<20&&!atSurf)ocTip('air','You are running out of air! Swim up to the surface to breathe.',3);
  if(p.air<=0){p.hp-=6*dt;OCN.flash=Math.max(OCN.flash||0,.2)}
  /* hunger: a full belly lasts about 20 minutes of swimming; starving drains health slowly, so there is always time to find food */
  p.food=Math.max(0,p.food-.083*dt*(.5+.5*Math.min(1,M))*(p.sleep?.5:1));
  if(p.food<30)ocTip('hungry'+(p.food<12?'2':''),p.food<12?'Very hungry! Your health will start to drop soon. Eat something: tap Eat near jellyfish, sargassum, seagrass or reef.':'You are getting hungry. Look for jellyfish, salps and tiny shrimp, especially in floating seaweed.',5);
  if(p.food<=0){p.hp-=.25*dt;ocTip('starving','Starving! You are losing health. Find food now.',4)}
  /* depth limits from real dive records: past the routine depth air runs out faster; past the species record the pressure and lack of oxygen are deadly */
  {const DL=diveLimits(p),z=dRealP;p.maxD=Math.max(p.maxD||0,z);OCN.depthZ=z<=DL.r?0:z<=DL.m?1:2;OCN.dive=DL;
    if(OCN.depthZ===1)ocTip('deepdive'+stageOf(p),stageOf(p)===0?`Deep for a hatchling! Young turtles make most dives to just a few metres. You can go to about ${Math.round(DL.m)} m, but no deeper.`:`Deep dive. ${$s.B.species}s usually stay above about ${Math.round(DL.r)} m; going deeper burns through your air faster. The deepest one ever recorded went to ${Math.round(DL.m).toLocaleString()} m.`,6);
    if(OCN.depthZ===2){const over=z/DL.m-1;p.hp-=(4+60*over)*dt;OCN.flash=Math.max(OCN.flash||0,.25);
      ocTip(null,stageOf(p)===0?'Too deep for a hatchling! Swim up now!':`Deeper than any ${$s.B.species.toLowerCase()} has ever been recorded! The pressure is crushing and your oxygen is running out. Swim up!`,1.2)}}
  if(p.hp>0&&p.food>30&&p.air>15&&p.inv<=0)p.hp=Math.min(100,p.hp+.5*dt);
  if(p.hp<50)ocTip('hp50','Your health is low. Rest, eat and stay away from predators to heal.',4);
  if(p.hp<25){ocTip('hp25','Health very low! Get to safety: surface for air, eat, and hide in seaweed or reef.',4);if((OCN.hbT=(OCN.hbT||0)-dt)<=0){OCN.hbT=1.1;blip(180,.12,'sine')}}
  /* age and size follow the real calendar */
  {const yrs=turtleYears(p);p.age=yrs*365.25;p.size=sizeAt(yrs);if(yrs>=(LIFESPAN[$s.B.species]||70)&&!OCN.elder){OCN.elder=1;ocDie('old')}}
  p.hidden=false;for(const ch of nearChunks(p.x,p.z)){for(const s of ch.sarg)if(atSurf&&Math.hypot(p.x-s[0],p.z-s[1])<s[2])p.hidden=true;for(const c of ch.cols)if(Math.hypot(p.x-c[0],p.y-c[1],p.z-c[2])<c[3]+p.size*4)p.hidden=true}
  if(p.sleep)p.hidden=true;
  if(p.hidden&&!p.sleep)ocTip('hide','Hidden! Predators lose track of you in seaweed and reef nooks.',3);
  lat=-p.z/UPD;lon=wrapLon(p.x/UPD);
  if(p.x>180*UPD)p.x-=360*UPD;if(p.x<-180*UPD)p.x+=360*UPD;
  const reg=regionAt(lat,lon),place=placeName(lat,lon,reg);
  if(place!==OCN.place){OCN.place=place;if(OCN.region!==null)ocTip('reg'+place,`${place}: ${REGIONS[reg].f}`,5.5);OCN.region=reg}
  for(const ch of nearChunks(p.x,p.z))for(const po of ch.pois){if(Math.hypot(p.x-po.x,p.z-po.z)<700&&!OCN.disc.find(d=>d.n===po.n&&Math.abs(d.lat+po.z/UPD)<.3)){OCN.disc.push({n:po.n,t:po.t,lat:-po.z/UPD,lon:wrapLon(po.x/UPD)});ocTip(null,`Discovered: ${po.n}. ${po.f}`,5);blip(660,.3,'triangle')}}
  OCN.trT-=dt*ts;if(OCN.trT<=0){OCN.trT=3;const l=OCN.trail[OCN.trail.length-1];if(!l||Math.hypot(l[0]-lat,l[1]-lon)>.02)OCN.trail.push([lat,lon])}
  OCN.saveT-=dt;if(OCN.saveT<=0){OCN.saveT=10;ocSave()}
  chunksUpdate();
  if(!$s.ODRIFT){OCN.spawnT-=dt;if(OCN.spawnT<=0){OCN.spawnT=.35;spawnLife()}}else OCN.ents=OCN.ents.filter(e=>e.dist<2500);
  /* the ocean's own day: one game hour per real minute. Night falls, the day fish sleep and the night shift comes out */
  {OCN.tod=((OCN.tod??9)+dt/60)%24;const sunH=Math.sin((OCN.tod-6)/12*Math.PI),k=Math.min(1,Math.max(0,(sunH+.12)/.27));OCN.dayK=k*k*(3-2*k);const nt=1-OCN.dayK;
    if(nt>.5&&!(OCN.night>.5))ocTip('nightfall','Night is falling. On the reef the day fish tuck into the coral to sleep, and squirrelfish, lobsters, morays and octopuses come out to hunt.',5);
    if(nt<.5&&OCN.night>.5)ocTip('dawn','Dawn. The night hunters slip back into their dens, and the reef fish come out to feed.',4.5);OCN.night=nt}
  updateLife(dt);residentsTick(dt);fxUpdate(dt);ppUpdate(dt);shipsTick(dt);humanTimers(dt);stationsTick(dt);pingsTick(dt);journalTick(dt);
  if(OCN.vents.length&&Math.random()<dt*20){for(const v of OCN.vents)if(Math.hypot(v[0]-p.x,v[2]-p.z)<3000){OCN.bub=OCN.bub||[];OCN.bub.push([v[0]+(Math.random()-.5)*60,v[1],v[2]+(Math.random()-.5)*60,2+Math.random()*4])}}
  if(OCN.bub){for(const b of OCN.bub)b[1]+=(40+b[3]*8)*dt;OCN.bub=OCN.bub.filter(b=>b[1]<-2).slice(-300)}
  if(p.hp<=0)ocDie('hurt');

}
function ocDie(why){
  if($s.phase!=='ocean')return;const P=$s.OP,lat=-P.z/UPD,lon=wrapLon(P.x/UPD);$s.ODRIFT=false;
  const used=P.rescues||0,canRescue=why!=='old'&&used<MAX_RESCUES;$s.phase='odead';
  if(canRescue){
    /* like real stranding networks: the weak turtle is found, treated at a sea turtle hospital, and released where it was found */
    P.rescues=used+1;const left=MAX_RESCUES-P.rescues;
    Object.assign(P,{hp:100,food:85,air:100,en:100,alg:0,barn:0,y:-4,vx:0,vy:0,vz:0,sleep:false,inv:4});P.Tb=seaSurfaceTemp(lat,lon);OCN.cleaning=null;ocSave();
    /* a cut scene: the rescue boat, the sea turtle hospital, and the release back where it was found */
    setTimeout(()=>rescueStart({place:OCN.place||'the open ocean',left,onDone:()=>{ocSave();ocTip(null,'Released! Swim free, and look after yourself.',3)}}),900);
    return}
  try{localStorage.removeItem(OCSAVE);localStorage.setItem('firsttide-journal',JSON.stringify(OCN.journal||{}))}catch(e){}
  const old=why==='old';
  setTimeout(()=>{$('resP').innerHTML=`<div class="art" style="${art($s.B)}"></div><div class="pb"><h2>${old?'A long, full life':'Your journey ended'}</h2>
    <p>${old?`Your ${esc($s.B.species.toLowerCase())} lived to ${fmtAge(P)}, a full life for a sea turtle, and swam about ${Math.round(P.dist).toLocaleString()} km.`:`Your turtle lived to ${fmtAge(P)} and swam about ${Math.round(P.dist).toLocaleString()} km, reaching the ${esc(OCN.place||'open ocean')}. Only about one hatchling in a thousand survives to adulthood.`} Your Field Journal is kept for your next turtle.</p>
    <dl><dt>Size</dt><dd>${P.size.toFixed(1)} cm (${STAGES[stageOf(P)].toLowerCase()})</dd><dt>Species in journal</dt><dd>${Object.keys(OCN.journal||{}).length}</dd><dt>Meals</dt><dd>${OCN.eaten||0}</dd><dt>Deepest dive</dt><dd>${Math.round(P.maxD||0)} m</dd><dt>Places discovered</dt><dd>${OCN.disc.length}</dd><dt>Last position</dt><dd>${fmtLL(lat,lon)}</dd></dl>
    <div class="btns"><button class="btn alt" id="rMenu">Main menu</button><button class="btn" id="rAgain">Start a new hatchling at ${esc($s.B.name)}</button></div></div>`;
    $('result').classList.remove('hidden');$('rMenu').onclick=toMenu;$('rAgain').onclick=()=>ocStart($s.B.id,false)},900);
}
export const fmtLL=(lat,lon)=>`${Math.abs(lat).toFixed(2)}°${lat>=0?'N':'S'} ${Math.abs(lon).toFixed(2)}°${lon>=0?'E':'W'}`;
