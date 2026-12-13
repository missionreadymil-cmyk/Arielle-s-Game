/* First Tide - beach.js
   Chapter 1 simulation: beach shape and waves, sand tracks, start(), hatchling physics, siblings, crabs, birds, mammals, collisions. */
import { $s } from './state.js';
import { $, BEACHES, FAUNA, FIN, HATCH, K, NEST, SHORE, SURF, TAU, WAVE, WW, XMAX, XMIN, angDiff, clamp, dist, rnd, sstep } from './config.js';
import { ctx } from './engine-webgl.js';
import { AC, SND, bedSet, snd } from './audio-vox.js';
import { ch, finish, joy, keys, scale, setView, sprintBtn, tip, view } from './main.js';

export function withTime(b,night){
  const o=Object.assign({},b);o.base=b;o.shell=(HATCH[b.species]||{}).shell||b.shell;o.fauna=FAUNA[b.id]||{crabs:['quadL']};o.night=night;o.bld=b.lights;o.lights=night?b.lights:0;
  if(night===b.night){o.when=b.when}else if(night){o.when='Night';o.sky=b.N.sky;o.sea=b.N.sea;o.dark=b.N.dark;o.birdEvery=b.birdEvery*1.5;o.crabs=Math.round(b.crabs*1.3)}
  else{o.when='Day';o.sky=b.D.sky;o.sea=b.D.sea;o.dark=0;o.birdEvery=b.birdEvery*.65;o.crabs=Math.round(b.crabs*.6);o.mammals=Math.ceil(b.mammals/2)}
  o.tip=night?(b.night?b.tip:'Head for the brightest horizon: moonlight on the water.'):(b.night?'Daytime is risky. Birds see everything and the sand is hot. Hop from cover to cover.':b.tip);
  return o}

export let L=null,sandPat=null;

/* ---------- shared world shape ---------- */
export const terrH=(x,z)=>(SHORE-z)*K+sstep(150,30,z)*9+(Math.sin(x*.05+z*.03)*.5+Math.sin(z*.11-x*.07)*.35)*sstep(1250,1100,z);
export const shoreY=t=>SHORE+60*Math.sin(t*TAU/WAVE);
const shoreV=t=>60*TAU/WAVE*Math.cos(t*TAU/WAVE);
export const waterL=t=>(SHORE-shoreY(t))*K;
export function waveH(x,z,t){const d=clamp((z-1180)/260,0,1);return (Math.sin(z*.045+t*2.2)*1.1*(.25+.75*d)+Math.sin(z*.11-x*.03+t*3)*.3+Math.sin(x*.07+z*.05+t*1.6)*.25)*(.15+.85*sstep(1120,1300,z))}

/* ---------- level + sand canvas (shared by both views; holds the flipper tracks) ---------- */
export const SPX=1.28,SX0=-380,SZ0=-120,SXW=1120,SPXX=1024/1120;
export const sandC=document.createElement('canvas');sandC.width=1024;sandC.height=2048;const sctx=sandC.getContext('2d');
const baseC=document.createElement('canvas');baseC.width=1024;baseC.height=2048;const bctx=baseC.getContext('2d');
let washT=0;
function blobs(r,n,cols){const a=[];for(let k=0;k<n;k++){const an=rnd(0,TAU),d=rnd(0,r*.65);a.push({dx:Math.cos(an)*d,dy:Math.sin(an)*d*.8,r:rnd(r*.25,r*.48),c:cols[k%cols.length],h:rnd(1.5,4.5)})}return a}
function gen(){
  const G={covers:[],logs:[],burrows:[],ruts:[],veg:[],glints:[],sarg:[],bld:[],palms:[],shells:[]};
  for(let i=0;i<$s.B.wrack*2.4;i++){const r=rnd(20,30);G.covers.push({x:i<$s.B.wrack?rnd(24,WW-24):rnd(XMIN+30,XMAX-30),y:i<3?rnd(980,1110):rnd(240,1080),r,bl:blobs(r,9,['#3f4620','#5b5425','#4c3f1f','#6d6a2c'])})}
  for(let i=0;i<$s.B.logs*2.2;i++){const x=i<$s.B.logs?rnd(30,WW-30):rnd(XMIN+40,XMAX-40),y=rnd(250,1060),a=rnd(-.6,.6),len=rnd(48,96);G.logs.push({x1:x-Math.cos(a)*len/2,y1:y-Math.sin(a)*len/2,x2:x+Math.cos(a)*len/2,y2:y+Math.sin(a)*len/2,r:rnd(6,9)})}
  for(let i=0;i<Math.round($s.B.crabs*2.2);i++)G.burrows.push({x:i<$s.B.crabs?rnd(20,WW-20):rnd(XMIN+20,XMAX-20),y:rnd(300,1180)});
  for(let i=0;i<3;i++)G.ruts.push({y:rnd(360,980),h:rnd(14,22)});
  for(let i=0;i<150;i++){const y=rnd(-430,112),x0=rnd(XMIN-320,XMAX+320);if(Math.abs(x0-WW/2)<80&&y>-60)continue;G.veg.push({x:x0,y,r:rnd(10,26),c:['#ffffff10','#00000022','#ffffff08'][i%3],h:rnd(8,26)})}
  for(let i=0;i<140;i++)G.glints.push({x:rnd(XMIN-300,XMAX+300),y:rnd(SHORE,FIN+400),p:rnd(0,TAU),w:rnd(3,8)});
  for(let i=0;i<22;i++){const r=rnd(24,38);G.sarg.push({x:rnd(XMIN+10,XMAX-10),y:rnd(1800,2060),r,bl:blobs(r,12,['#b8892e','#9c7426','#d1a245'])})}
  if($s.B.palms)for(let i=0;i<24;i++)G.palms.push({x:(Math.random()<.5?rnd(XMIN-260,WW/2-90):rnd(WW/2+90,XMAX+260)),y:rnd(-160,95),h:rnd(70,120),lean:rnd(-.35,.35),dir:rnd(0,TAU),f:rnd(0,TAU)});
  for(let i=0;i<10;i++){const a=rnd(0,TAU),r=rnd(6,18);G.shells.push({x:WW/2+Math.cos(a)*r,y:NEST+Math.sin(a)*r*.6,a})}
  if($s.B.bld)for(let x=XMIN-340;x<XMAX+340;x+=rnd(55,85)){const h=rnd(90,220),w=rnd(40,64),win=[];for(let k=0;k<14;k++)win.push({x:rnd(5,w-9),y:rnd(8,h-10),on:Math.random()<.6});G.bld.push({x,w,h,win})}
  return G;
}
const SXp=x=>(x-SX0)*SPXX,SZp=z=>(z-SZ0)*SPX;
function makeSand(){
  const c=document.createElement('canvas');c.width=c.height=96;const g=c.getContext('2d');
  g.fillStyle=$s.B.sand;g.fillRect(0,0,96,96);
  for(let i=0;i<320;i++){g.globalAlpha=rnd(.25,.8);g.fillStyle=Math.random()<.55?$s.B.sand2:'rgba(255,255,255,.22)';g.fillRect(Math.random()*96,Math.random()*96,rnd(.6,1.7),rnd(.6,1.7))}
  g.globalAlpha=1;sandPat=ctx.createPattern(c,'repeat');
  const pat=bctx.createPattern(c,'repeat');
  bctx.fillStyle=pat;bctx.fillRect(0,0,1024,2048);
  /* wind ripples */
  bctx.lineWidth=1.3;
  for(let i=0;i<520;i++){const x=rnd(-40,1024),y=rnd(0,2048),w=rnd(30,90);bctx.strokeStyle=Math.random()<.5?'rgba(0,0,0,.07)':'rgba(255,255,255,.07)';bctx.beginPath();bctx.moveTo(x,y);bctx.bezierCurveTo(x+w*.3,y-3,x+w*.7,y+3,x+w,y);bctx.stroke()}
  /* wet sand toward the sea, with a darker high-tide wrack line */
  const z1=SZp(SHORE-170),z2=SZp(SHORE+80);const wg=bctx.createLinearGradient(0,z1,0,z2);wg.addColorStop(0,'rgba(25,14,4,0)');wg.addColorStop(.55,'rgba(25,14,4,.22)');wg.addColorStop(1,'rgba(25,14,4,.38)');bctx.fillStyle=wg;bctx.fillRect(0,z1,1024,2048-z1);
  for(let i=0;i<240;i++){bctx.fillStyle=`rgba(40,30,12,${rnd(.1,.3)})`;bctx.fillRect(rnd(0,1024),SZp(SHORE-150+rnd(-8,8)),rnd(2,7),rnd(1,2))}
  /* ruts / footprints */
  for(const r of L.ruts){bctx.fillStyle='rgba(0,0,0,.08)';bctx.fillRect(0,SZp(r.y),1024,r.h*SPX);bctx.fillStyle='rgba(0,0,0,.16)';for(let x=(r.y*7)%20;x<1024;x+=22){bctx.beginPath();bctx.ellipse(x,SZp(r.y+r.h/2)+((x*3)%7)-3,5,3.4,.2,0,TAU);bctx.fill()}}
  /* burrows with spoil heaps */
  for(const b of L.burrows){bctx.fillStyle='rgba(255,255,255,.12)';bctx.beginPath();bctx.ellipse(SXp(b.x)+4,SZp(b.y)+3,9,6,0,0,TAU);bctx.fill();bctx.fillStyle='rgba(10,5,0,.75)';bctx.beginPath();bctx.ellipse(SXp(b.x),SZp(b.y),5.5,4,0,0,TAU);bctx.fill()}
  /* nest */
  bctx.fillStyle='rgba(0,0,0,.25)';bctx.beginPath();bctx.ellipse(SXp(WW/2),SZp(NEST),32,22,0,0,TAU);bctx.fill();
  sctx.drawImage(baseC,0,0);$s.sandDirty=true;
}
function stampTrack(e){
  const sy=shoreY($s.S.t);
  if(e.y>sy-3||e.y<95){e.lx=e.x;e.ly=e.y;return}
  if(e.lx===undefined){e.lx=e.x;e.ly=e.y;e.td=0}
  e.td+=Math.hypot(e.x-e.lx,e.y-e.ly);e.lx=e.x;e.ly=e.y;
  if(e.td<3.4)return;e.td=0;e.side=-(e.side||1);
  const k=$s.B.big?1.25:1,px=-Math.sin(e.a)*5.5*k,py=Math.cos(e.a)*5.5*k;
  sctx.save();sctx.fillStyle='rgba(30,18,6,.2)';
  for(const s of [-1,1]){sctx.beginPath();sctx.ellipse(SXp(e.x+px*s),SZp(e.y+py*s),2.6*k,1.3*k,e.a+s*.5,0,TAU);sctx.fill()}
  sctx.fillStyle='rgba(30,18,6,.08)';sctx.beginPath();sctx.ellipse(SXp(e.x),SZp(e.y),2.2,1.6,e.a,0,TAU);sctx.fill();
  sctx.restore();$s.sandDirty=true;
}
function washTracks(){const z=Math.max(0,Math.floor(SZp(shoreY($s.S.t)-2)));if(z<2048){sctx.drawImage(baseC,0,z,1024,2048-z,0,z,1024,2048-z);$s.sandDirty=true}}

let S0=0;
export function start(b){
  $s.B=b;L=gen();makeSand();
  $s.S={t:0,intro:2,cam:-200,shake:0,birdT:4,tips:{},parts:[],birds:[],lost:0,lights:0,end:0,kick:0,flash:0,
    p:{x:WW/2,y:NEST,vx:0,vy:0,a:Math.PI/2,hp:3,en:100,tired:false,inv:0,cov:false,mv:false,ph:0,me:0,spd:0},
    crabs:L.burrows.map(h=>({v:($s.B.fauna&&$s.B.fauna.crabs.length>1&&Math.random()<.4)?1:0,x:h.x+rnd(-8,8),y:h.y+rnd(-6,6),hx:h.x,hy:h.y,st:'idle',tt:rnd(0,2),tg:null,a:rnd(0,TAU),ph:rnd(0,9),mv:false})),
    mams:Array.from({length:$s.B.mammals},(_,i)=>({x:i%2?XMAX+60:XMIN-60,y:rnd(380,1000),dir:i%2?-1:1,st:'roam',tt:0,tg:null,a:0,ph:rnd(0,9),seed:rnd(0,9)})),
    fish:Array.from({length:Math.round($s.B.fishN*2)},()=>({x:rnd(XMIN,XMAX),y:rnd(SURF+170,FIN-40),dir:Math.random()<.5?-1:1,st:'swim',tt:0,tg:null,a:0,lx:0,ly:0,seed:rnd(0,9),big:$s.B.shark})),
    sibs:Array.from({length:$s.B.sib},()=>({x:WW/2+rnd(-24,24),y:NEST+rnd(-12,12),a:Math.PI/2+rnd(-.5,.5),sp:rnd(52,70),alive:true,done:false,em:rnd(.3,3.2),conf:$s.B.lights&&Math.random()<.35,seed:rnd(0,9),vx:0,vy:0,ph:rnd(0,9),cov:false,mv:true,me:0}))
  };
  $s.S.t0=++S0;$s.phase='intro';
  for(const id of ['menu','brief','result','pause'])$(id).classList.add('hidden');
  for(const id of ['hud','sprint','hint'])$(id).classList.remove('hidden');
  $('hearts').innerHTML='<i></i><i></i><i></i>';
  setView(view);
  tip('start',`${$s.B.when} on ${$s.B.name}. ${$s.B.tip}`,4.5);
  $s.last=performance.now();
}

/* ---------- simulation ---------- */
function prey(){const r=[];if($s.S.p.hp>0&&!$s.S.end)r.push($s.S.p);for(const s of $s.S.sibs)if(s.alive&&!s.done&&s.em<=0)r.push(s);return r}
function isCovered(e){const list=e.y<SURF?L.covers:L.sarg;for(const c of list)if(Math.hypot(e.x-c.x,e.y-c.y)<c.r-3)return true;return false}
function pushLogs(e,r){
  let hitT=null;
  for(const g of L.logs){
    const dx=g.x2-g.x1,dy=g.y2-g.y1,t=clamp(((e.x-g.x1)*dx+(e.y-g.y1)*dy)/(dx*dx+dy*dy),0,1);
    const px=g.x1+dx*t,py=g.y1+dy*t,d=Math.hypot(e.x-px,e.y-py),m=g.r+r;
    if(d<m&&d>0.001){const nx=(e.x-px)/d,ny=(e.y-py)/d;e.x=px+nx*m;e.y=py+ny*m;const vn=(e.vx||0)*nx+(e.vy||0)*ny;if(vn<0){e.vx-=vn*nx*1.3;e.vy-=vn*ny*1.3}const l=Math.hypot(dx,dy);hitT={x:dx/l,y:dy/l}}
  }
  return hitT;
}
function inRut(e){if(e.y>SHORE-60)return false;for(const r of L.ruts)if(e.y>r.y&&e.y<r.y+r.h)return true;return false}
function puff(x,y,col,n,up){for(let i=0;i<(n||14);i++){const a=rnd(0,TAU),v=rnd(20,90);$s.S.parts.push({x,y,z:0,vx:Math.cos(a)*v,vy:Math.sin(a)*v,vz:rnd(10,40)*(up||1),life:rnd(.4,.9),r:rnd(1.5,4),col})}}
const NAMES={crab:'A ghost crab',bird:()=>'A '+$s.B.bird.toLowerCase(),mam:()=>'A '+($s.B.mammal||'').toLowerCase(),fish:()=>'A '+$s.B.fish.toLowerCase()};
function hit(e,src,from){
  if(e===$s.S.p){
    if(e.inv>0||$s.S.end)return false;
    e.hp--;e.inv=1.7;$s.S.shake=.35;$s.S.flash=.5;puff(e.x,e.y,e.y>shoreY($s.S.t)?'#e8f6f3':$s.B.sand2,16);snd('pHurt','self');
    if(from){const dx=e.x-from.x,dy=e.y-from.y,d=Math.hypot(dx,dy)||1;e.vx+=dx/d*170;e.vy+=dy/d*170}
    const who=typeof NAMES[src]==='function'?NAMES[src]():NAMES[src];
    $s.S.tips['hit'+e.hp]=0;
    if(e.hp<=0)finish(false,who);
    else tip('hit'+e.hp,`${who} grabbed you, but you wriggled free! ${e.hp} shell${e.hp>1?'s':''} left.`,2.6);
    renderHearts();return true;
  }
  e.alive=false;$s.S.lost++;puff(e.x,e.y,e.y>SHORE?'#e8f6f3':$s.B.sand2,10);return true;
}
function renderHearts(){[...$('hearts').children].forEach((h,i)=>h.classList.toggle('off',i>=$s.S.p.hp))}
function nearest(from,r,filter){let best=null,bd=r;for(const e of prey()){if(e.cov||!filter(e))continue;const d=dist(from,e);if(d<bd){bd=d;best=e}}return best}
const valid=e=>e&&(e===$s.S.p?e.hp>0:e.alive&&!e.done);
function moveTo(a,tx,ty,spd,dt){const dx=tx-a.x,dy=ty-a.y,d=Math.hypot(dx,dy)||1,s=Math.min(spd*dt,d);a.x+=dx/d*s;a.y+=dy/d*s;a.a=Math.atan2(dy,dx);return d}

/* solid bodies: hatchlings shove each other instead of overlapping */
function collideHatchlings(){
  const H=prey(),D=($s.B.big?11.5:9.5)*2;
  for(let it=0;it<4;it++)for(let i=0;i<H.length;i++)for(let j=i+1;j<H.length;j++){
    const a=H[i],b=H[j];let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
    if(d>=D)continue;if(d<.01){dx=rnd(-1,1);dy=rnd(-1,1);d=Math.hypot(dx,dy)}
    const nx=dx/d,ny=dy/d,o=(D-d)/2;a.x-=nx*o;a.y-=ny*o;b.x+=nx*o;b.y+=ny*o;
    if(it===0){const rv=((b.vx||0)-(a.vx||0))*nx+((b.vy||0)-(a.vy||0))*ny;if(rv<0){const jn=-rv*.6;a.vx-=jn*nx;a.vy-=jn*ny;b.vx+=jn*nx;b.vy+=jn*ny}}
  }
  for(const e of H){e.x=clamp(e.x,XMIN+6,XMAX-6);pushLogs(e,7)}
}
export function update(dt){
  $s.S.t+=dt;const t=$s.S.t,p=$s.S.p,sy=shoreY(t),sv=shoreV(t);
  SND.lis={x:p.x,y:6,z:p.y,yaw:p.a,under:false,upm:250,map:view!=='eye'};
  if($s.tipT>0){$s.tipT-=dt;if($s.tipT<=0)$('tip').classList.add('hidden')}
  $s.S.flash=Math.max(0,$s.S.flash-dt);
  if($s.phase==='intro'){$s.S.intro-=dt;p.me=clamp(1-$s.S.intro/2,0,1);if($s.S.intro<=0)$s.phase='play'}
  /* player: momentum physics */
  if($s.phase==='play'&&!$s.S.end){
    let ix=0,iy=0;
    if(keys.ArrowLeft||keys.KeyA)ix-=1;if(keys.ArrowRight||keys.KeyD)ix+=1;if(keys.ArrowUp||keys.KeyW)iy-=1;if(keys.ArrowDown||keys.KeyS)iy+=1;
    if(joy){const dx=joy.x-joy.ox,dy=joy.y-joy.oy,d=Math.hypot(dx,dy);if(d>8){ix=dx/Math.max(d,70);iy=dy/Math.max(d,70)}}
    if($s.XRIN){ix=$s.XRIN.ix;iy=$s.XRIN.iy}
    if(view==='eye'){const k=Math.min(1,dt*6);p.six=(p.six||0)+(ix-(p.six||0))*k;ix=Math.abs(p.six)<.02?0:p.six}
    const wet=p.y>sy,deep=p.y>SURF;
    let spd=(deep?125:wet?84:72)*($s.B.big?1.08:1);
    const want=keys.ShiftLeft||keys.ShiftRight||keys.Space||sprintBtn;
    if(p.en<=1)p.tired=true;if(p.en>30)p.tired=false;
    let dvx,dvy,act;
    if(view==='eye'){
      const turn=clamp(ix,-1,1),thr=Math.max(clamp(-iy,0,1),Math.abs(turn)*.8);
      p.a+=turn*(deep?1.7:2.0)*dt;act=thr>.05;
      dvx=Math.cos(p.a)*thr;dvy=Math.sin(p.a)*thr;
    }else{
      const len=Math.hypot(ix,iy);if(len>1){ix/=len;iy/=len}
      dvx=ix;dvy=iy;act=len>.1;
      if(act){p.a+=angDiff(Math.atan2(iy,ix),p.a)*Math.min(1,dt*10)}
    }
    const moving=Math.hypot(dvx,dvy)>.1,dash=want&&!p.tired&&moving;
    if(dash){spd*=deep?1.5:1.7;p.en=Math.max(0,p.en-32*dt)}else p.en=Math.min(100,p.en+(moving?11:20)*dt*(!$s.B.night&&!wet?.6:1));if(!$s.B.night&&!wet&&p.y>150)tip('heat','The sun-baked sand saps your strength. Reach the wet sand to cool off.');
    if(!wet&&inRut(p)){spd*=.55;tip('rut','Churned-up sand slows you down. Go around it when you can.')}
    p.cov=isCovered(p);if(p.cov&&!deep)spd*=.85;
    const acc=deep?2.6:wet?5:8,k=Math.min(1,acc*dt);
    p.vx+=(dvx*spd-p.vx)*k;p.vy+=(dvy*spd-p.vy)*k;
    if(!wet)p.vy+=(p.y<150?40:7)*dt;            /* downhill pull toward the sea */
    let fx=0,fy=0;
    if($s.B.lights&&!wet){const dx=WW*.5-p.x,dy=-320-p.y,d=Math.hypot(dx,dy);fx+=dx/d*30;fy+=dy/d*30;if(p.y>200)tip('lights','You feel a tug toward the bright lights. Fight it! The sea is the other way.')}
    if(wet&&!deep){fy+=sv*.65;tip('surf','The waves push you back, then pull you out. Ride the pull!')}
    if(deep){fx+=12;if(p.y<SURF+150)fy-=22;tip('water','You are swimming! Get past the breakers to the floating seaweed line.')}
    p.x=clamp(p.x+(p.vx+fx)*dt,XMIN+8,XMAX-8);p.y=Math.max(-40,p.y+(p.vy+fy)*dt);
    if(p.x<=XMIN+8||p.x>=XMAX-8)p.vx*=-.3;
    pushLogs(p,7*($s.B.big?1.25:1));
    p.spd=Math.hypot(p.vx,p.vy);p.mv=p.spd>8;
    p.ph+=dt*(p.mv?p.spd/72:0);
    {const st=Math.floor(p.ph*2);if(p.mv&&st!==$s.S.stepI){$s.S.stepI=st;snd(deep?'pStroke':'pCrawl','self',{wet,vol:dash?3:0})}}
    if(p.mv&&!wet){$s.S.kick-=dt;if($s.S.kick<=0){$s.S.kick=.07;$s.S.parts.push({x:p.x-Math.cos(p.a)*7+rnd(-3,3),y:p.y-Math.sin(p.a)*7+rnd(-3,3),z:0,vx:-Math.cos(p.a)*rnd(15,40),vy:-Math.sin(p.a)*rnd(15,40),vz:rnd(10,25),life:.45,r:rnd(.8,1.6),col:$s.B.sand2})}}
    if(p.mv&&deep&&Math.random()<dt*8)$s.S.parts.push({x:p.x+rnd(-6,6),y:p.y+rnd(-6,6),z:0,vx:rnd(-10,10),vy:rnd(-10,10),vz:rnd(15,30),life:.5,r:rnd(1,2),col:'#e8f6f3'});
    if(p.cov&&!wet)tip('cover','Hidden in the seaweed. Birds and hunters cannot see you here.');
    stampTrack(p);
    if(p.y>=FIN)finish(true);
  }
  p.inv=Math.max(0,p.inv-dt);
  /* siblings */
  for(const s of $s.S.sibs){
    if(!s.alive||s.done)continue;
    if(s.em>0){s.em-=dt;continue}s.me=Math.min(1,s.me+dt*1.2);
    const wet=s.y>sy,deep=s.y>SURF;let spd=deep?110:s.sp;if(!wet&&inRut(s))spd*=.55;
    let ta=Math.PI/2+Math.sin(t*.9+s.seed)*.55;
    if(s.conf&&!wet)ta=Math.atan2(-320-s.y,WW*.5-s.x)+Math.sin(t+s.seed)*.4;
    s.a+=angDiff(ta,s.a)*Math.min(1,dt*3);
    const k=Math.min(1,(deep?2.6:6)*dt);s.vx+=(Math.cos(s.a)*spd-s.vx)*k;s.vy+=(Math.sin(s.a)*spd-s.vy)*k;
    let fy=0,fx=0;if(wet&&!deep)fy+=sv*.65;if(deep){fx+=12;if(s.y<SURF+150)fy-=22}
    s.x=clamp(s.x+(s.vx+fx)*dt,XMIN+6,XMAX-6);s.y+=(s.vy+fy)*dt;
    const tg=pushLogs(s,7);if(tg){const kk=(tg.y>=0?1:-1)*(s.conf?-1:1);s.x+=tg.x*kk*40*dt;s.y+=tg.y*kk*40*dt;if(Math.abs(tg.y)<.15)s.x+=(s.seed>4.5?1:-1)*40*dt}
    s.ph+=dt;s.cov=isCovered(s);s.mv=true;stampTrack(s);
    if(Math.hypot(s.x-p.x,s.y-p.y)<500){if(Math.random()<dt*2.2)snd('sCrawl',[s.x,1,s.y]);if(Math.random()<dt*.04)snd('sibChirp',[s.x,1,s.y])}
    if(s.y<-30){s.alive=false;$s.S.lights++}
    if(s.y>FIN)s.done=true;
  }
  collideHatchlings();
  /* crabs */
  for(const c of $s.S.crabs){
    c.mv=false;
    if(c.st==='idle'){c.tt-=dt;if(c.tt<=0){c.tt=.25;const g=nearest(c,115,e=>e.y<SURF&&(e===$s.S.p||dist(c,e)<80));if(g){c.st='chase';c.tg=g;c.tt=2.6;snd('crabRasp',[c.x,1,c.y]);if(g===$s.S.p)tip('crab','Ghost crab! Hold Dash to outrun it.')}}}
    else if(c.st==='chase'){
      c.tt-=dt;
      if(!valid(c.tg)||c.tg.cov||c.tg.y>SURF+20||c.tt<=0){c.st='home';c.tg=null}
      else{const d=moveTo(c,c.tg.x,c.tg.y,92,dt);c.mv=true;if(d<13){hit(c.tg,'crab',c);c.st='home';c.tg=null}}
    }else{const d=moveTo(c,c.hx,c.hy,55,dt);c.mv=true;if(d<3){c.st='idle';c.tt=rnd(1.4,3)}}
    c.ph+=dt*(c.mv?14:0);c.sT=(c.sT||rnd(0,.5))-dt;if(c.mv&&c.sT<=0){c.sT=rnd(.35,.6);snd('crabRun',[c.x,1,c.y])}else if(!c.mv&&Math.random()<dt*.015)snd('crabRasp',[c.x,1,c.y]);
  }
  /* birds */
  $s.S.birdT-=dt;
  if($s.phase==='play'&&$s.S.birdT<=0&&!$s.S.end){
    $s.S.birdT=$s.B.birdEvery*rnd(.7,1.3);
    const list=prey().filter(e=>!e.cov&&e.y<1750&&e.y>140);
    const g=list.includes(p)&&Math.random()<.6?p:list[Math.floor(Math.random()*list.length)];
    if(g){$s.S.birds.push({v:Math.random(),x:g.x+g.vx*.7,y:g.y+g.vy*.7,t:0,dur:1.6,from:Math.random()<.5?-1:1,struck:false,tg:g});if(/gull/i.test($s.B.bird))snd(Math.random()<.6?'gull':'gullK',[g.x,700,g.y]);if(g===p)tip('bird',`A shadow! A ${$s.B.bird.toLowerCase()} is diving. Dodge, or hide in seaweed.`)}
  }
  for(const b of $s.S.birds){
    b.t+=dt;if(!b.wh&&b.t>b.dur-.4){b.wh=1;snd('wing',[b.x,120,b.y])}if(b.struck&&!b.cl){b.cl=1;if(/vulture/i.test($s.B.bird))snd('hiss',[b.x,20,b.y]);else if(/gull/i.test($s.B.bird)&&Math.random()<.5)snd('gullK',[b.x,60,b.y])}
    if(!b.struck&&b.t>=b.dur){b.struck=true;const g=prey().filter(e=>!e.cov&&Math.hypot(e.x-b.x,e.y-b.y)<24).sort((a,c)=>(a===p?-1:0)-(c===p?-1:0))[0];if(g){hit(g,'bird',b);if(g!==p)b.carry=1}}
  }
  $s.S.birds=$s.S.birds.filter(b=>b.t<b.dur+1.2);
  /* mammals */
  for(const m of $s.S.mams){
    m.ph+=dt*10;
    {const ty=$s.B.mammal||'',ch=m.st==='chase';m.vT=(m.vT===undefined?rnd(2,8):m.vT)-dt;m.pT=(m.pT||0)-dt;
     if(m.pT<=0&&m.st!=='rest'){m.pT=ch?.17:.3;snd('paw',[m.x,1,m.y])}
     if(ch&&!m.cs){m.cs=1;snd(ty==='Raccoon'?'raccoon':ty==='Coati'?'snort':ty==='Coyote'?'yip':'bark2',[m.x,30,m.y])}if(!ch)m.cs=0;
     if(m.vT<=0){m.vT=rnd(6,14);const k=ty==='Raccoon'?(Math.random()<.5?'raccoon':'sniff'):ty==='Coati'?(Math.random()<.6?'coati':'snort'):ty==='Coyote'?($s.B.night&&Math.random()<.35?'howl':Math.random()<.5?'yip':'sniff'):(ch?'pant':Math.random()<.5?'bark2':'pant');snd(k,[m.x,30,m.y])}}
    if(m.st==='roam'||m.st==='rest'){
      m.x+=m.dir*(m.st==='rest'?30:48)*dt;m.y+=Math.sin(t*.7+m.seed)*14*dt;m.y=clamp(m.y,320,SHORE-40);m.a+=angDiff(m.dir>0?0:Math.PI,m.a)*Math.min(1,dt*4);
      if(m.x<XMIN-70)m.dir=1;if(m.x>XMAX+70)m.dir=-1;
      if(m.st==='rest'){m.tt-=dt;if(m.tt<=0)m.st='roam'}
      else{const g=nearest(m,$s.B.night?140:175,e=>e.y<SHORE+30);if(g){m.st='chase';m.tg=g;m.tt=3;if(g===p)tip('mam',`A ${$s.B.mammal.toLowerCase()} smells you! Dash for seaweed or the water.`)}}
    }else{
      m.tt-=dt;
      if(!valid(m.tg)||m.tg.cov||m.tg.y>SHORE+60||m.tt<=0){m.st='rest';m.tt=3.5;m.tg=null}
      else{const d=moveTo(m,m.tg.x,m.tg.y,102,dt);m.ph+=dt*8;if(d<15){hit(m.tg,'mam',m);m.st='rest';m.tt=4;m.tg=null}}
      m.dir=Math.cos(m.a)>=0?1:-1;
    }
  }
  /* fish */
  for(const f of $s.S.fish){
    const fs=f.big?34:46;
    if(f.st==='swim'||f.st==='cool'){
      f.x+=f.dir*fs*(f.st==='cool'?.6:1)*dt;f.y+=Math.sin(t*.8+f.seed)*12*dt;f.y=clamp(f.y,SURF+120,FIN+60);f.a+=angDiff(f.dir>0?0:Math.PI,f.a)*Math.min(1,dt*3);
      if(f.x<XMIN-60)f.dir=1;if(f.x>XMAX+60)f.dir=-1;
      if(f.st==='cool'){f.tt-=dt;if(f.tt<=0)f.st='swim'}
      else{const g=nearest(f,f.big?135:110,e=>e.y>SURF);if(g){f.st='aim';f.tg=g;f.tt=.45;if(g===p)tip('fish',`A ${$s.B.fish.toLowerCase()} spotted you! Swerve when it lunges.`)}}
    }else if(f.st==='aim'){
      f.tt-=dt;if(valid(f.tg))f.a=Math.atan2(f.tg.y-f.y,f.tg.x-f.x);
      if(f.tt<=0){if(!valid(f.tg)){f.st='cool';f.tt=1}else{f.st='lunge';f.tt=.55;f.lx=Math.cos(f.a);f.ly=Math.sin(f.a)}}
    }else{
      const v=f.big?175:205;f.x+=f.lx*v*dt;f.y+=f.ly*v*dt;f.tt-=dt;
      if(valid(f.tg)&&!f.tg.cov&&dist(f,f.tg)<(f.big?20:15)){hit(f.tg,'fish',f);f.st='cool';f.tt=2.6;f.dir=f.lx>=0?1:-1}
      else if(f.tt<=0){f.st='cool';f.tt=2.2;f.dir=f.lx>=0?1:-1}
    }
  }
  /* particles with gravity */
  for(const q of $s.S.parts){q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vz-=90*dt;if(q.z<0){q.z=0;q.vz*=-.3;q.vx*=.6;q.vy*=.6}q.vx*=.95;q.vy*=.95;q.life-=dt}
  $s.S.parts=$s.S.parts.filter(q=>q.life>0);
  /* tracks washed away by each wave */
  washT-=dt;if(washT<=0){washT=.15;washTracks()}
  /* overhead camera */
  const vh=ch/scale,tg=clamp(p.y-vh*.38,-260,FIN+300-vh);$s.S.cam+=(tg-$s.S.cam)*Math.min(1,dt*4);
  $s.S.shake=Math.max(0,$s.S.shake-dt);
  if(AC){const near=clamp(1-Math.abs(p.y-SHORE)/900,0,1),sw=.5+.5*Math.sin(t*TAU/WAVE);
    /* surf at the waterline ~70-75 dB, rolling with each wave; a light sea breeze ~45 dB */
    bedSet('surf',58+16*near+6*(sw-.5),.15);bedSet('wind',$s.B.night?40:46);for(const k of ['rumble','slosh','shrimp','slap'])bedSet(k,0)}
}
