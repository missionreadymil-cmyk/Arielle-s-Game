/* First Tide - turtle-biology.js
   The player turtle in the ocean: save/load, start, swimming physics, breath, hunger, energy, growth and colour stages, eating and injury. */
import { $s } from './state.js';
import { $, BEACHES, BEACH_GEO, JUV, REGIONS, SPECIES, TAU, UPD, clamp, esc, rnd, wrapLon } from './config.js';
import { G3, TUBE, glc, ocInitGL, prims } from './engine-webgl.js';
import { mFlipper, mTurtle } from './meshes.js';
import { blip, snd } from './audio-vox.js';
import { OCN, biomeAt, chunksUpdate, currentAt, delMesh, depthAt, floorY, fxUpdate, nearChunks, placeName, regionAt, spawnLife, updateLife, worldBuild } from './world-ocean.js';
import { art, joy, keys, ocTip, sprintBtn, toMenu } from './main.js';

export function ocHurt(amt,why,from){if($s.OP.inv>0)return;$s.OP.hp-=amt;$s.OP.inv=1.4;OCN.flash=.5;snd('pHurt','self');if(from){const dx=$s.OP.x-from.x,dy=$s.OP.y-from.y,dz=$s.OP.z-from.z,l=Math.hypot(dx,dy,dz)||1;$s.OP.vx+=dx/l*160;$s.OP.vy+=dy/l*80;$s.OP.vz+=dz/l*160}
  OCN.tips['h'+Math.round($s.OP.hp)]=0;if($s.OP.hp>0)ocTip(null,why,2.6)}
function ocFood(){const p=$s.OP,fx=Math.cos(p.pitch)*Math.cos(p.yaw),fy=Math.sin(p.pitch),fz=Math.cos(p.pitch)*Math.sin(p.yaw);let best=null,bd=1e9;
  for(const e of OCN.ents){const sp=e.sp;if(!sp.e)continue;const pts=e.mem||[e];for(const m of pts){const dx=m.x-p.x,dy=m.y-p.y,dz=m.z-p.z,d=Math.hypot(dx,dy,dz);if(d<bd&&(dx*fx+dy*fy+dz*fz)/(d||1)>-.2){bd=d;best={m,sp,d}}}}return best}
export function ocEat(){const p=$s.OP;if(!p||$s.phase!=='ocean'||p.hp<=0)return 'off';if((OCN.eatCd||0)>0)return 'cd';OCN.eatCd=.6;
  const f=ocFood(),reach=p.size*6+260;
  if(f&&f.d<reach+f.sp.L){const dx=f.m.x-p.x,dy=f.m.y-p.y,dz=f.m.z-p.z,d=f.d||1;p.yaw=Math.atan2(dz,dx);p.pitch=clamp(Math.atan2(dy,Math.hypot(dx,dz)),-1.3,1.3);
    const v=Math.max(320,d*3.2);p.vx=dx/d*v;p.vy=dy/d*v;p.vz=dz/d*v;OCN.lunge=.55;snd('pLunge','self');return 'lunge'}
  const lat=-p.z/UPD,lon=wrapLon(p.x/UPD),fl=floorY(p.x,p.z),bio=biomeAt(lat,lon,depthAt(lat,lon));
  if(p.y>-40&&nearChunks(p.x,p.z).some(c=>c.sarg.some(q=>Math.hypot(p.x-q[0],p.z-q[1])<q[2]+p.size*2))){$s.OP.food=Math.min(100,$s.OP.food+4);snd('pCrunch','self',{vol:-4});ocTip('grazesarg','You nibble the sargassum and the tiny crabs and shrimp hiding in it. +4 food each bite.',3);return}
  if(p.y-fl<p.size*3+60&&(bio==='grass'||bio==='reef'||bio==='kelp')){$s.OP.food=Math.min(100,$s.OP.food+5);snd(bio==='reef'?'pCrunch':'pTear','self');
    ocTip('graze'+bio,bio==='grass'?'You crop seagrass, the main food of green turtles once they leave the open ocean. +5 food each bite.':bio==='reef'?'You pick at sponges and algae on the reef, like a hawksbill. +5 food each bite.':'You tear at the kelp and the snails living on it. +5 food each bite.',3.5);return}
  ocTip(null,f?`Nothing within reach. The nearest food, a ${f.sp.n.toLowerCase()}, is ${Math.round(f.d/100)} m away.`:'Nothing to eat here. Look for pale jellyfish in open water, floating golden sargassum at the surface, or seagrass and reef on shallow bottoms.',3.2)}
export function eatReward(sp){snd(sp.bad?'pCrinkle':sp.t==='jelly'?'pSquelch':'pCrunch','self');if(sp.bad){$s.OP.hp-=18;$s.OP.food=Math.min(100,$s.OP.food+5);OCN.flash=.4;ocTip('plastic','That was a plastic bag, not a jellyfish! Plastic in the ocean harms turtles. -18 health.',4.2)}
  else{const v=sp.t==='shrimp'?6:sp.L>40?28:18;$s.OP.food=Math.min(100,$s.OP.food+v);OCN.eaten=(OCN.eaten||0)+1;blip(520,.15,'sine');ocTip('ate'+sp.n,`Yum, a ${sp.n.toLowerCase()}! +${v} food.`,2)}}
/* ---------- player ---------- */
const OCSAVE='firsttide-ocean';
export function ocSave(){if(!$s.OP)return;try{localStorage.setItem(OCSAVE,JSON.stringify({x:$s.OP.x,y:$s.OP.y,z:$s.OP.z,yaw:$s.OP.yaw,hp:$s.OP.hp,food:$s.OP.food,air:$s.OP.air,en:$s.OP.en,age:$s.OP.age,dist:$s.OP.dist,beach:$s.OP.beach,sp:$s.OP.species,big:$s.OP.big,shell:$s.OP.shell,trail:OCN.trail.slice(-600),disc:OCN.disc,eaten:OCN.eaten||0}))}catch(e){}}
export function ocLoad(){try{return JSON.parse(localStorage.getItem(OCSAVE))}catch(e){return null}}
export function ocStart(beachId,cont){
  if(!G3.ok){alertMsg('Your device does not support the 3D view needed for the open ocean.');return}
  worldBuild();ocInitGL();
  for(const [k,ch] of OCN.chunks){delMesh(ch.terr);if(ch.feat)ch.feat.forEach(delMesh)}OCN.chunks.clear();OCN.ents=[];OCN.vents=[];OCN.tips={};
  if(OCN.meshes)for(const id in OCN.meshes){const m=OCN.meshes[id];for(const key of ['body','tail','wing','ff','fr'])if(m[key])m[key].forEach(delMesh)}OCN.meshes={};
  const sv=cont?ocLoad():null;
  const b=BEACHES.find(x=>x.id===(sv?sv.beach:beachId))||BEACHES[0];$s.B=b;
  if(!TUBE)prims();if(!G3.turtle||G3.turtleFor!==b.id){G3.turtle=mTurtle();G3.flipF=mFlipper(8.5,2.5);G3.flipR=mFlipper(4.6,1.8);G3.turtleFor=b.id;G3.turtleStage='hatch';G3.perm.push(...G3.turtle,...G3.flipF,...G3.flipR)}
  let [lat,lon]=BEACH_GEO[b.id];
  if(!sv){for(let r=0;r<40&&depthAt(lat,lon)<8;r++){let best=null,bd=0;for(let a=0;a<16;a++){const la=lat+Math.sin(a/16*TAU)*.1,lo=lon+Math.cos(a/16*TAU)*.1,dd=depthAt(la,lo);if(dd>bd){bd=dd;best=[la,lo]}}[lat,lon]=best}}
  $s.OP=sv?{...sv}:{x:lon*UPD,y:-40,z:-lat*UPD,yaw:0,hp:100,food:80,air:100,en:100,age:0,dist:0,beach:b.id};
  Object.assign($s.OP,{vx:0,vy:0,vz:0,pitch:0,inv:0,hidden:false,size:5,beach:b.id});
  OCN.trail=sv&&sv.trail?sv.trail:[[lat,lon]];OCN.disc=sv&&sv.disc?sv.disc:[];OCN.eaten=sv?sv.eaten||0:0;OCN.region=null;OCN.place=null;OCN.saveT=10;OCN.spawnT=0;OCN.trT=0;OCN.flash=0;
  {const dir=[0,0];for(let a=0;a<16;a++){const t=a/16*TAU;const dd=depthAt(lat+Math.sin(t)*.3,lon+Math.cos(t)*.3);if(dd>dir[1]){dir[0]=t;dir[1]=dd}}if(!sv)$s.OP.yaw=Math.atan2(-Math.sin(dir[0]),Math.cos(dir[0]))}
  for(let i=0;i<9;i++)chunksUpdate();
  OCN.active=true;$s.phase='ocean';$s.S=$s.S||{tips:{}};
  for(const id of ['menu','brief','result','pause','hud','sprint','hint','wmap'])$(id).classList.add('hidden');
  for(const id of ['ohud','sprint','driftB','eatB','hint'])$(id).classList.remove('hidden');
  glc.classList.remove('hidden');$('hint').textContent='Drag to steer: up to rise, down to dive';
  ocTip('start',sv?`Welcome back. Day ${Math.floor($s.OP.age)+1} of your journey.`:`You made it to the open ocean off ${b.name}. Find food, surface to breathe, and ride the currents.`,4.5);
  $s.last=performance.now();
}
window.__oc={tp(lat,lon,y){$s.OP.x=lon*UPD;$s.OP.z=-lat*UPD;$s.OP.y=y||-300;for(const [k,ch] of OCN.chunks){delMesh(ch.terr);if(ch.feat)ch.feat.forEach(delMesh)}OCN.chunks.clear();OCN.ents=[];for(let i=0;i<40;i++)chunksUpdate();for(let i=0;i<60;i++)spawnLife()},op:()=>$s.OP,ents:()=>OCN.ents,ocn:()=>OCN,pose(id,ang,dist,dy){const sp=SPECIES[id],L=sp.L,p=$s.OP,d=dist||L*1.6,fx=Math.cos(p.yaw),fz=Math.sin(p.yaw);OCN.ents=OCN.ents.filter(e=>!e.frozen);const e={id,sp,frozen:1,x:p.x+fx*d,y:p.y+(dy||0),z:p.z+fz*d,yaw:p.yaw+Math.PI/2+(ang||0),pitch:0,roll:0,ph:0,sc:1,vx:0,vy:0,vz:0,dist:d};OCN.ents.push(e);return e},eat:()=>ocEat(),bio:()=>{const la=-$s.OP.z/UPD,lo=wrapLon($s.OP.x/UPD),d=depthAt(la,lo);return [biomeAt(la,lo,d),d,floorY($s.OP.x,$s.OP.z),$s.OP.y]}};
function alertMsg(t){ocTip(null,t,4)}
export function ocUpdate(dt){
  const p=$s.OP,ts=$s.ODRIFT?14:1;OCN.t+=dt;
  if(p.size>=20&&G3.turtleStage!=='juv'&&JUV[$s.B.species]){const H=JUV[$s.B.species];G3.turtle=mTurtle(H);G3.flipF=mFlipper(8.5,2.5,H);G3.flipR=mFlipper(4.6,1.8,H);G3.perm.push(...G3.turtle,...G3.flipF,...G3.flipR);G3.turtleStage='juv';
    if(!OCN.tips.juvcol)ocTip('juvcol',$s.B.species==='Green turtle'?'Your shell is turning brown with golden streaks, and your belly is cream now. Juvenile green turtles look like this.':'Your colours are changing as you grow out of the hatchling stage.',4)}
  if($s.tipT>0){$s.tipT-=dt;if($s.tipT<=0)$('tip').classList.add('hidden')}
  OCN.flash=Math.max(0,OCN.flash-dt);p.inv=Math.max(0,p.inv-dt);OCN.eatCd=Math.max(0,(OCN.eatCd||0)-dt);OCN.lunge=Math.max(0,(OCN.lunge||0)-dt);
  OCN.fT=(OCN.fT||0)-dt;if(OCN.fT<=0){OCN.fT=.4;const f=ocFood(),near=f&&f.d<p.size*6+260+f.sp.L;$('eatB').classList.toggle('go',!!near);if(f&&f.d<1600&&p.food<75&&$('tip').classList.contains('hidden'))ocTip('near'+f.sp.n,`Food! A ${f.sp.n.toLowerCase()} ahead. Swim close and tap Eat (or press E) to snap it up.`,3.5)}
  let lat=-p.z/UPD,lon=wrapLon(p.x/UPD);
  let ix=0,iy=0;if(keys.ArrowLeft||keys.KeyA)ix-=1;if(keys.ArrowRight||keys.KeyD)ix+=1;if(keys.ArrowUp||keys.KeyW)iy-=1;if(keys.ArrowDown||keys.KeyS)iy+=1;
  if(joy){const dx=joy.x-joy.ox,dy=joy.y-joy.oy,d=Math.hypot(dx,dy);if(d>8){ix=dx/Math.max(d,75);iy=dy/Math.max(d,75)}}
  {const k=Math.min(1,dt*5);p.six=(p.six||0)+(ix-(p.six||0))*k;p.siy=(p.siy||0)+(iy-(p.siy||0))*k;ix=Math.abs(p.six)<.02?0:p.six;iy=Math.abs(p.siy)<.02?0:p.siy}
  const atSurf=p.y>-14,[cu,cv]=currentAt(lat,lon),curK=40*Math.exp(p.y/700);
  if($s.ODRIFT&&!atSurf)$s.ODRIFT=false;
  if($s.ODRIFT){p.vx*=.9;p.vy=0;p.vz*=.9;p.y=-4;if(Math.abs(ix)>.3||Math.abs(iy)>.3){$s.ODRIFT=false;$('driftB').classList.remove('on')}}
  else{
    if(OCN.lunge<=0){p.yaw+=ix*1.55*dt;p.pitch=clamp(p.pitch+(-iy)*1.2*dt,-1.3,1.3)}if(Math.abs(iy)<.1)p.pitch*=1-dt*.5;
    const want=keys.ShiftLeft||keys.ShiftRight||keys.Space||sprintBtn;if(p.en<=1)p.tired=true;if(p.en>30)p.tired=false;
    const steering=Math.abs(ix)+Math.abs(iy)>.1,dash=want&&!p.tired,grow=.8+p.size/25;
    /* real turtles swim in powerful flipper strokes: cruise, then bursts when dashing */
    const base=(steering?150:90)*grow,spd=base*(dash?2.4:1);
    OCN.stroke=(OCN.stroke||0)+dt*(dash?9:steering?5.5:3.5);p.stroke=OCN.stroke;{const k=Math.floor(OCN.stroke/Math.PI);if(k!==OCN.stK){OCN.stK=k;if(k%2===0)snd('pStroke','self',{vol:(dash?4:0)+(p.y>-8?-6:0)})}}const surge=1+.38*Math.max(0,Math.sin(OCN.stroke));
    if(dash)p.en=Math.max(0,p.en-20*dt);else p.en=Math.min(100,p.en+14*dt);
    const fx=Math.cos(p.pitch)*Math.cos(p.yaw),fy=Math.sin(p.pitch),fz=Math.cos(p.pitch)*Math.sin(p.yaw);let k=Math.min(1,dt*3.2);
    if(OCN.lunge>0)k*=.15;p.vx+=(fx*spd*surge-p.vx)*k;p.vy+=(fy*spd*surge-p.vy)*k+(atSurf?0:3*dt);p.vz+=(fz*spd*surge-p.vz)*k;
    p.rest=!steering&&!dash;
  }
  const ox=p.x,oz=p.z,mx=(p.vx+cu*curK)*dt*ts,mz=(p.vz-cv*curK)*dt*ts;
  p.x+=mx;p.z+=mz;p.y+=p.vy*dt;p.dist+=Math.hypot(mx,mz)/100;
  if(p.y>-3){p.y=-3;p.vy=Math.min(0,p.vy)}
  const f=floorY(p.x,p.z);
  if(f>-25){p.x=ox;p.z=oz;p.vx*=-.4;p.vz*=-.4;ocTip('land','Land ahead! Turtles only come ashore to nest. Turn back to open water.',3)}
  else if(p.y<f+p.size+4){p.y=f+p.size+4;p.vy=Math.max(0,p.vy)}
  for(const ch of nearChunks(p.x,p.z))for(const c of ch.cols){const dx=p.x-c[0],dy=p.y-c[1],dz=p.z-c[2],d=Math.hypot(dx,dy,dz),m=c[3]+p.size;if(d<m&&d>.01){p.x=c[0]+dx/d*m;p.y=c[1]+dy/d*m;p.z=c[2]+dz/d*m}}
  /* needs */
  if(atSurf){p.air=Math.min(100,p.air+45*dt);OCN.brT=(OCN.brT||0)-dt;if(p.air<99&&OCN.brT<=0){OCN.brT=rnd(2.2,3.2);snd('pBreath','self',{vol:Math.min(12,p.size*.3)})}if(p.air<60&&!OCN.breath)OCN.breath=1}else{OCN.breath=0;OCN.brT=.35;const cap=180+p.size*28,use=($s.ODRIFT?.3:p.rest?.35:1)*(keys.ShiftLeft||keys.ShiftRight||keys.Space||sprintBtn?1.8:1);p.air=Math.max(0,p.air-dt*use*100/cap);if(!OCN.tips.breathfact&&p.air<85)ocTip('breathfact','Sea turtles can hold their breath for a long time. Resting uses much less air than dashing. Bigger turtles can stay down longer.',5)}
  if(p.air<20&&!atSurf)ocTip('air','You are running out of air! Swim up to the surface to breathe.',3);
  if(p.air<=0)p.hp-=9*dt;
  p.food=Math.max(0,p.food-.22*dt*ts);if(p.food<20)ocTip('hungry','You are hungry. Look for jellyfish, salps and tiny shrimp, especially in floating seaweed.',4);if(p.food<=0)p.hp-=1.5*dt*ts;
  if(p.y<-1700){p.hp-=5*dt;ocTip('deep','Too deep for a hatchling! Young turtles live near the surface.',3)}
  if(p.food>30&&p.air>15&&p.inv<=0)p.hp=Math.min(100,p.hp+.5*dt*ts);
  p.age+=dt*ts/180;p.size=5+13*(1-Math.exp(-p.age/120));
  p.hidden=false;for(const ch of nearChunks(p.x,p.z)){for(const s of ch.sarg)if(atSurf&&Math.hypot(p.x-s[0],p.z-s[1])<s[2])p.hidden=true;for(const c of ch.cols)if(Math.hypot(p.x-c[0],p.y-c[1],p.z-c[2])<c[3]+p.size*4)p.hidden=true}
  if(p.hidden)ocTip('hide','Hidden! Predators lose track of you in seaweed and reef nooks.',3);
  lat=-p.z/UPD;lon=wrapLon(p.x/UPD);
  if(p.x>180*UPD)p.x-=360*UPD;if(p.x<-180*UPD)p.x+=360*UPD;
  const reg=regionAt(lat,lon),place=placeName(lat,lon,reg);
  if(place!==OCN.place){OCN.place=place;if(OCN.region!==null)ocTip('reg'+place,`${place}: ${REGIONS[reg].f}`,5.5);OCN.region=reg}
  for(const ch of nearChunks(p.x,p.z))for(const po of ch.pois){if(Math.hypot(p.x-po.x,p.z-po.z)<700&&!OCN.disc.find(d=>d.n===po.n&&Math.abs(d.lat+po.z/UPD)<.3)){OCN.disc.push({n:po.n,t:po.t,lat:-po.z/UPD,lon:wrapLon(po.x/UPD)});ocTip(null,`Discovered: ${po.n}. ${po.f}`,5);blip(660,.3,'triangle')}}
  OCN.trT-=dt*ts;if(OCN.trT<=0){OCN.trT=3;const l=OCN.trail[OCN.trail.length-1];if(!l||Math.hypot(l[0]-lat,l[1]-lon)>.02)OCN.trail.push([lat,lon])}
  OCN.saveT-=dt;if(OCN.saveT<=0){OCN.saveT=10;ocSave()}
  chunksUpdate();
  if(!$s.ODRIFT){OCN.spawnT-=dt;if(OCN.spawnT<=0){OCN.spawnT=.35;spawnLife()}}else OCN.ents=OCN.ents.filter(e=>e.dist<2500);
  updateLife(dt);fxUpdate(dt);
  if(OCN.vents.length&&Math.random()<dt*20){for(const v of OCN.vents)if(Math.hypot(v[0]-p.x,v[2]-p.z)<3000){OCN.bub=OCN.bub||[];OCN.bub.push([v[0]+(Math.random()-.5)*60,v[1],v[2]+(Math.random()-.5)*60,2+Math.random()*4])}}
  if(OCN.bub){for(const b of OCN.bub)b[1]+=(40+b[3]*8)*dt;OCN.bub=OCN.bub.filter(b=>b[1]<-2).slice(-300)}
  if(p.hp<=0)ocDie();

}
function ocDie(){
  if($s.phase!=='ocean')return;$s.phase='odead';$s.ODRIFT=false;
  const lat=-$s.OP.z/UPD,lon=wrapLon($s.OP.x/UPD);
  try{localStorage.removeItem(OCSAVE)}catch(e){}
  setTimeout(()=>{$('resP').innerHTML=`<div class="art" style="${art($s.B)}"></div><div class="pb"><h2>Your journey ended</h2>
    <p>You survived ${Math.max(1,Math.floor($s.OP.age)+1)} days at sea and travelled about ${Math.round($s.OP.dist).toLocaleString()} km, reaching the ${esc(OCN.place||'open ocean')}. Very few hatchlings make it through their first year.</p>
    <dl><dt>Size</dt><dd>${$s.OP.size.toFixed(1)} cm</dd><dt>Meals</dt><dd>${OCN.eaten||0}</dd><dt>Places discovered</dt><dd>${OCN.disc.length}</dd><dt>Last position</dt><dd>${fmtLL(lat,lon)}</dd></dl>
    <div class="btns"><button class="btn alt" id="rMenu">Main menu</button><button class="btn" id="rAgain">Start again from ${esc($s.B.name)}</button></div></div>`;
    $('result').classList.remove('hidden');$('rMenu').onclick=toMenu;$('rAgain').onclick=()=>ocStart($s.B.id,false)},900);
}
export const fmtLL=(lat,lon)=>`${Math.abs(lat).toFixed(2)}°${lat>=0?'N':'S'} ${Math.abs(lon).toFixed(2)}°${lon>=0?'E':'W'}`;
