/* First Tide - beach-render.js
   Chapter 1 rendering: 2D overhead view, 3D scene build (terrain, vegetation, backdrop) and the turtle's-eye 3D renderer. */
import { $s } from './state.js';
import { CRABS, FIN, HATCH, NEST, SHORE, SURF, TAU, WW, XMAX, XMIN, angDiff, clamp, rnd, sstep } from './config.js';
import { BOXR, G3, LEAF, ROOT, SPHL, TUBE, WHITE, addTo, bake, batch, bindMesh, ctx, deform, gl, glc, lin, loft, lookAt, mat4mul, mixc, node, normals, ortho, part, persp, prims, ring, rot3, smooth, useProg, postBegin, postEnd, turtleVision } from './engine-webgl.js';
import { axesView, skyFrame, xrEye, xrProj } from './xr.js';
import { birdKinds, mBird, mClaw, mCrab, mDactyl, mFish, mFlipper, mLog, mMammal, mSarg, mTurtle } from './meshes.js';
import { L, SPX, SX0, SXW, SZ0, sandC, sandPat, shoreY, terrH, waterL, waveH } from './beach.js';
import { ch, cw, dpr, joy, scale } from './main.js';

/* =================== OVERHEAD VIEW (2D) =================== */
function ell(x,y,rx,ry,rot){ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot||0,0,TAU);ctx.fill()}
export function shade(hex,amt){const n=parseInt(hex.slice(1),16),f=v=>clamp(v+amt,0,255);return `rgb(${f(n>>16)},${f(n>>8&255)},${f(n&255)})`}
function hatchling(e,isP,inWater){
  if(e.me<=0)return;
  ctx.save();ctx.translate(e.x,e.y);
  const k=($s.B.big?1.25:1)*(.5+.5*e.me);
  if(isP){ctx.fillStyle=`rgba(255,236,170,${.22+.08*Math.sin($s.S.t*4)})`;ell(0,0,17*k,17*k);ctx.strokeStyle='rgba(255,226,140,.75)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,17*k,0,TAU);ctx.stroke()}
  if(isP&&e.inv>0&&Math.floor(e.inv*12)%2)ctx.globalAlpha=.35;
  ctx.rotate(e.a);ctx.scale(k,k);
  const f=e.mv?Math.sin(e.ph*14):0,sh=$s.B.shell;
  if(inWater){ctx.fillStyle='rgba(0,20,40,.25)';ell(3,5,11,8.5)}else{ctx.fillStyle='rgba(0,0,0,.28)';ell(2,2.5,10.5,8.5)}
  ctx.fillStyle=shade(sh,-12);
  for(const sd of [-1,1]){
    ctx.save();ctx.translate(3,5*sd);ctx.rotate(sd*(2.05-f*.6));ell(6,0,7.5,2.5);ctx.restore();
    ctx.save();ctx.translate(-6,4*sd);ctx.rotate(sd*(2.6+f*.3));ell(3.5,0,4,2);ctx.restore();
  }
  ctx.fillStyle=sh;ell(10.5,0,4,3.6);
  ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(12,-2,.9,0,TAU);ctx.arc(12,2,.9,0,TAU);ctx.fill();
  const g=ctx.createRadialGradient(-2,-3,1,0,0,9);g.addColorStop(0,shade(sh,40));g.addColorStop(1,sh);ctx.fillStyle=g;ell(0,0,9,7.5);
  ctx.strokeStyle='rgba(255,255,255,.28)';ctx.lineWidth=.9;ctx.beginPath();ctx.ellipse(0,0,8.4,6.9,0,0,TAU);ctx.stroke();
  ctx.strokeStyle=$s.B.big?'rgba(255,255,255,.55)':'rgba(255,255,255,.16)';ctx.setLineDash($s.B.big?[1.4,1.6]:[]);
  ctx.beginPath();ctx.moveTo(-7,0);ctx.lineTo(7,0);if($s.B.big){ctx.moveTo(-6,-3.6);ctx.lineTo(6,-3.6);ctx.moveTo(-6,3.6);ctx.lineTo(6,3.6)}else{ctx.moveTo(-2,-6.5);ctx.lineTo(-2,6.5);ctx.moveTo(3,-6);ctx.lineTo(3,6)}ctx.stroke();ctx.setLineDash([]);
  ctx.restore();
}
function crab2(c){
  ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.a+Math.PI/2);
  ctx.fillStyle='rgba(0,0,0,.25)';ell(2,3,11,8);
  const V=CRABS[($s.B.fauna||{crabs:['quadL']}).crabs[c.v||0]]||CRABS.quadL;ctx.strokeStyle=V.leg;ctx.lineWidth=1.4;
  for(const sd of [-1,1])for(let i=0;i<4;i++){const w=Math.sin(c.ph+i*1.3)*2;ctx.beginPath();ctx.moveTo(sd*5,-3+i*2.4);ctx.lineTo(sd*11,-5+i*3.4+w);ctx.lineTo(sd*13,-2+i*3.6+w);ctx.stroke()}
  const g=ctx.createRadialGradient(-2,-2,1,0,0,9);g.addColorStop(0,shade(V.body,25));g.addColorStop(1,V.dorsal);ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(-7,-5.5,14,11,4);ctx.fill();
  if(V.dots){ctx.fillStyle=V.dots;for(const [dx,dy] of [[-3,-2],[2,-1],[-1,2],[3,3],[-4,2]])ell(dx,dy,.9,.9)}
  ctx.fillStyle=V.claw;ell(-6.5,-7,3,2.4,-.4);ell(6.5,-7,3.6,2.8,.4);
  ctx.fillStyle='#111';ell(-3,-6.5,1.6,1.6);ell(3,-6.5,1.6,1.6);
  ctx.restore();
}
function mammal2(m){
  ctx.save();ctx.translate(m.x,m.y);ctx.rotate(m.a);
  const w=Math.sin(m.ph)*2.5,raccoon=$s.B.mammal==='Raccoon';
  ctx.fillStyle='rgba(0,0,0,.28)';ell(3,4,20,11);
  ctx.fillStyle=shade($s.B.mamCol,-15);
  for(const [lx,ly] of [[8,-8],[8,8],[-9,-8],[-9,8]])ell(lx+(ly>0?w:-w)*(lx>0?1:-1),ly,3.6,2.4);
  ctx.strokeStyle=$s.B.mamCol;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-15,0);ctx.quadraticCurveTo(-24,Math.sin(m.ph*.5)*6,-30,Math.sin(m.ph*.5+1)*4);ctx.stroke();
  if(raccoon){ctx.strokeStyle='#2c2a27';ctx.setLineDash([2.5,3]);ctx.stroke();ctx.setLineDash([])}
  const g=ctx.createRadialGradient(0,-3,2,0,0,16);g.addColorStop(0,shade($s.B.mamCol,25));g.addColorStop(1,$s.B.mamCol);ctx.fillStyle=g;ell(0,0,16,8.5);ell(15,0,6.5,6);
  ctx.fillStyle=$s.B.mamCol;ctx.beginPath();ctx.moveTo(13,-5);ctx.lineTo(10,-10);ctx.lineTo(17,-6);ctx.moveTo(13,5);ctx.lineTo(10,10);ctx.lineTo(17,6);ctx.fill();
  ctx.fillStyle=shade($s.B.mamCol,-25);ell(21,0,3.6,2.6);
  if(raccoon){ctx.fillStyle='#2c2a27';ctx.fillRect(13.5,-5,3,10)}
  ctx.fillStyle='#111';ell(23.6,0,1.3,1.3);
  ctx.restore();
}
function fish2(f){
  ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.a);ctx.globalAlpha=.62;
  if(f.big){
    ctx.fillStyle='rgba(0,20,40,.3)';ell(5,8,30,9);
    ctx.fillStyle='#6f8590';ctx.beginPath();ctx.moveTo(-26,0);ctx.lineTo(-38,-9+Math.sin($s.S.t*6)*3);ctx.lineTo(-34,0);ctx.lineTo(-38,9+Math.sin($s.S.t*6)*3);ctx.fill();
    ctx.beginPath();ctx.moveTo(2,-6);ctx.lineTo(-8,-20);ctx.lineTo(-6,-6);ctx.moveTo(2,6);ctx.lineTo(-8,20);ctx.lineTo(-6,6);ctx.fill();
    ell(0,0,28,7.5);ctx.globalAlpha=1;ctx.fillStyle='#4b5d68';ctx.fillRect(-7,-1.2,10,2.4);
  }else{
    ctx.fillStyle='rgba(0,20,40,.25)';ell(4,6,13,5);
    ctx.fillStyle=$s.B.fish==='Snapper'?'#8a5444':'#d6b436';ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(-18,-6+Math.sin($s.S.t*9)*2);ctx.lineTo(-18,6+Math.sin($s.S.t*9)*2);ctx.fill();
    ctx.fillStyle=$s.B.fish==='Snapper'?'#9a7a66':'#9fb4a8';ell(0,0,13,5);if($s.B.fish!=='Snapper'){ctx.fillStyle='#111';ell(6.5,0,1.2,1.6)}
    ctx.fillStyle='#fff';ell(8,-1.5,1.6,1.6);
  }
  ctx.globalAlpha=1;
  if(f.st==='aim'){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,f.big?34:18,-.4,.4);ctx.stroke()}
  ctx.restore();
}
function birdShape(x,y,sz,flap){
  ctx.save();ctx.translate(x,y);ctx.scale(sz,sz);ctx.fillStyle=$s.B.birdCol;
  const w=Math.sin(flap)*6;
  ctx.beginPath();ctx.moveTo(0,-6);ctx.quadraticCurveTo(-10,-4-w,-24,2-w);ctx.quadraticCurveTo(-10,2,-3,5);ctx.lineTo(0,10);ctx.lineTo(3,5);ctx.quadraticCurveTo(10,2,24,2-w);ctx.quadraticCurveTo(10,-4-w,0,-6);ctx.fill();
  ctx.restore();
}
function blobsDraw(o,alpha){
  ctx.globalAlpha=alpha*.5;ctx.fillStyle='#000';for(const b of o.bl)ell(o.x+b.dx+2.5,o.y+b.dy+3,b.r,b.r*.8);
  ctx.globalAlpha=alpha;for(const b of o.bl){ctx.fillStyle=b.c;ell(o.x+b.dx,o.y+b.dy,b.r,b.r*.8)}
  ctx.fillStyle='rgba(255,255,255,.08)';for(const b of o.bl)ell(o.x+b.dx-b.r*.25,o.y+b.dy-b.r*.25,b.r*.45,b.r*.35);ctx.globalAlpha=1;
}
export function draw2D(){
  const t=$s.S.t,vh=ch/scale,shx=$s.S.shake>0?rnd(-3,3)*$s.S.shake*3:0,vw=cw/scale;
  const tx=clamp($s.S.p.x-vw/2,XMIN-40,XMAX+40-vw);$s.S.camX=$s.S.camX===undefined?tx:$s.S.camX+(tx-$s.S.camX)*.08;const ox=-$s.S.camX*scale;
  ctx.setTransform(scale*dpr,0,0,scale*dpr,(ox+shx)*dpr,-$s.S.cam*scale*dpr);
  const x0=-ox/scale-12,x1=(cw-ox)/scale+12,y0=$s.S.cam-12,y1=$s.S.cam+vh+12,sy=shoreY(t);
  ctx.fillStyle=sandPat;ctx.fillRect(x0,y0,x1-x0,y1-y0);
  ctx.imageSmoothingEnabled=true;ctx.drawImage(sandC,SX0,SZ0,SXW,2048/SPX);
  if(y0<140){
    const top=$s.B.bld?-140:y0;
    if($s.B.bld&&y0<-140){ctx.fillStyle='#151a26';ctx.fillRect(x0,y0,x1-x0,-140-y0);for(const b of L.bld){ctx.fillStyle='#1d2233';ctx.fillRect(b.x,-140-b.h,b.w,b.h);ctx.fillStyle='#ffcf7a';if($s.B.night)for(const w of b.win)if(w.on)ctx.fillRect(b.x+w.x,-140-b.h+w.y,4,3)}}
    ctx.fillStyle=$s.B.veg;ctx.beginPath();ctx.moveTo(x0,top);for(let x=x0;x<=x1+12;x+=12)ctx.lineTo(x,118+Math.sin(x*.045)*9+Math.sin(x*.13)*4);ctx.lineTo(x1+12,top);ctx.closePath();ctx.fill();
    for(const v of L.veg){ctx.fillStyle='rgba(0,0,0,.18)';ell(v.x+4,v.y+5,v.r,v.r*.8);ctx.fillStyle=v.c;ell(v.x,v.y,v.r,v.r*.8)}
    for(const pm of L.palms){ctx.save();ctx.translate(pm.x+pm.lean*40,pm.y-10);ctx.rotate(pm.dir);ctx.fillStyle='rgba(0,0,0,.25)';for(let i=0;i<7;i++){ctx.rotate(TAU/7);ell(26,6,26,5)}ctx.fillStyle=shade($s.B.veg,25);for(let i=0;i<7;i++){ctx.rotate(TAU/7);ell(24,0,25,4.5)}ctx.fillStyle='#5b4630';ell(0,0,5,5);ctx.restore()}
    ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1.6;
    for(const s of L.shells){ctx.beginPath();ctx.arc(s.x,s.y,3,s.a,s.a+2.2);ctx.stroke()}
  }
  /* logs */
  ctx.lineCap='round';
  for(const g of L.logs){if(Math.max(g.y1,g.y2)<y0-20||Math.min(g.y1,g.y2)>y1+20)continue;
    ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=g.r*2;ctx.beginPath();ctx.moveTo(g.x1+3,g.y1+4);ctx.lineTo(g.x2+3,g.y2+4);ctx.stroke();
    ctx.strokeStyle='#9c8566';ctx.beginPath();ctx.moveTo(g.x1,g.y1);ctx.lineTo(g.x2,g.y2);ctx.stroke();
    ctx.strokeStyle='#c8b796';ctx.lineWidth=g.r*.7;ctx.beginPath();ctx.moveTo(g.x1,g.y1-g.r*.35);ctx.lineTo(g.x2,g.y2-g.r*.35);ctx.stroke()}
  /* water */
  if(y1>sy-40){
    const deepC=$s.B.night?'#0a2440':'#14628a';
    /* sheen left on the sand by the last wave */
    const sh=ctx.createLinearGradient(0,sy-50,0,sy);sh.addColorStop(0,'rgba(200,225,235,0)');sh.addColorStop(1,`rgba(200,225,235,${$s.B.night?.12:.22})`);ctx.fillStyle=sh;ctx.fillRect(x0,sy-50,x1-x0,52);
    const gg=ctx.createLinearGradient(0,SHORE-60,0,FIN+300);gg.addColorStop(0,$s.B.sea+'aa');gg.addColorStop(.12,$s.B.sea+'ee');gg.addColorStop(.35,$s.B.sea);gg.addColorStop(1,deepC);
    const edge=x=>sy+Math.sin(x*.05+t*1.3)*4+Math.sin(x*.017-t)*5;
    ctx.fillStyle=gg;ctx.beginPath();ctx.moveTo(x0,y1+20);for(let x=x0;x<=x1+12;x+=10)ctx.lineTo(x,edge(x));ctx.lineTo(x1+12,y1+20);ctx.closePath();ctx.fill();
    /* caustic shimmer in the shallows */
    ctx.strokeStyle=`rgba(255,255,255,${$s.B.night?.05:.1})`;ctx.lineWidth=1;
    for(let k=0;k<14;k++){const yy=sy+20+k*22;if(yy<y0||yy>y1)continue;ctx.beginPath();for(let x=x0;x<=x1;x+=14){const y=yy+Math.sin(x*.09+t*1.7+k)*4;x===x0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke()}
    /* moon / sun glade */
    for(let i=0;i<40;i++){const gy=SHORE+40+((i*53+t*18)%900);if(gy<y0||gy>y1)continue;const gx=WW*.5+Math.sin(i*7.3+t*.8)*(30+(gy-SHORE)*.08);ctx.fillStyle=`rgba(255,250,225,${(.35+.35*Math.sin(t*4+i))*($s.B.night?.7:.9)})`;ctx.fillRect(gx,gy,rnd(6,14),1.6)}
    ctx.strokeStyle='rgba(245,252,250,.9)';ctx.lineWidth=3.5;ctx.beginPath();for(let x=x0;x<=x1+12;x+=10){const y=edge(x);x===x0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
    ctx.strokeStyle='rgba(245,252,250,.35)';ctx.lineWidth=7;ctx.beginPath();for(let x=x0;x<=x1+12;x+=10){const y=edge(x)+6;x===x0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke();
    for(let k=0;k<3;k++){const ph=(t/2.2+k/3)%1,yb=SURF+170-ph*190;ctx.strokeStyle=`rgba(245,252,250,${Math.sin(ph*Math.PI)*.6})`;ctx.lineWidth=2.5+ph*3;ctx.beginPath();for(let x=x0;x<=x1+12;x+=12){const y=yb+Math.sin(x*.04+k*2)*5;x===x0?ctx.moveTo(x,y):ctx.lineTo(x,y)}ctx.stroke()}
    for(const g of L.glints){if(g.y<Math.max(y0,sy+8)||g.y>y1)continue;ctx.fillStyle=`rgba(255,255,240,${(Math.sin(t*3+g.p)*.5+.5)*($s.B.night?.45:.6)})`;ctx.fillRect(g.x,g.y,g.w,1.4)}
    if(FIN>y0&&FIN<y1+40){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.setLineDash([8,10]);ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,FIN);ctx.lineTo(x1,FIN);ctx.stroke();ctx.setLineDash([]);
      ctx.fillStyle='rgba(255,255,255,.85)';ctx.font='600 18px Fredoka, sans-serif';ctx.textAlign='center';ctx.fillText('Open ocean',WW/2,FIN+28)}
  }
  for(const b of $s.S.birds){if(b.t>b.dur)continue;const q=b.t/b.dur;ctx.fillStyle=`rgba(0,0,0,${.12+.33*q})`;ell(b.x,b.y,30-14*q,(30-14*q)*.7);
    ctx.strokeStyle=`rgba(255,120,90,${.25+.4*q})`;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(b.x,b.y,24,17,0,0,TAU);ctx.stroke()}
  for(const f of $s.S.fish)if(f.y>y0-40&&f.y<y1+40)fish2(f);
  for(const c of $s.S.crabs)if(c.y>y0-20&&c.y<y1+20)crab2(c);
  for(const s of $s.S.sibs)if(s.alive&&!s.done&&s.em<=0&&s.y>y0-20&&s.y<y1+20)hatchling(s,false,s.y>sy);
  hatchling($s.S.p,true,$s.S.p.y>sy);
  for(const m of $s.S.mams)if(m.y>y0-30&&m.y<y1+30)mammal2(m);
  for(const c of L.covers)if(c.y>y0-40&&c.y<y1+40)blobsDraw(c,.92);
  for(const c of L.sarg)if(c.y>y0-50&&c.y<y1+50)blobsDraw(c,.88);
  for(const b of $s.S.birds){
    const pre=.45;
    if(b.t>b.dur-pre&&b.t<=b.dur){const q=(b.t-(b.dur-pre))/pre;birdShape(b.x+b.from*170*(1-q),b.y-230*(1-q),1+.8*(1-q),$s.S.t*20)}
    else if(b.t>b.dur){const q=(b.t-b.dur)/1.2;birdShape(b.x-b.from*180*q,b.y-260*q,1+.8*q,$s.S.t*14)}
  }
  for(const q of $s.S.parts){ctx.globalAlpha=clamp(q.life*1.6,0,1);ctx.fillStyle=q.col;ell(q.x,q.y-q.z,q.r,q.r)}ctx.globalAlpha=1;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  const px=ox+$s.S.p.x*scale,py=($s.S.p.y-$s.S.cam)*scale;
  if($s.B.night){
    const r0=70*scale,g=ctx.createRadialGradient(px,py,r0,px,py,Math.max(cw,ch)*.75);
    g.addColorStop(0,'rgba(4,10,30,0)');g.addColorStop(1,`rgba(4,10,30,${$s.B.dark})`);ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch);
    ctx.fillStyle='rgba(10,22,64,.36)';ctx.fillRect(0,0,cw,ch);
    const sea=(SHORE-$s.S.cam)*scale,mg=ctx.createLinearGradient(0,sea-200,0,ch);mg.addColorStop(0,'rgba(200,220,255,0)');mg.addColorStop(1,'rgba(200,220,255,.12)');ctx.fillStyle=mg;ctx.fillRect(0,Math.max(0,sea-200),cw,ch);
    if($s.B.lights){const ty=(-200-$s.S.cam)*scale,lg=ctx.createRadialGradient(cw/2,ty,10,cw/2,ty,Math.max(cw,ch)*.9);lg.addColorStop(0,'rgba(255,180,80,.38)');lg.addColorStop(1,'rgba(255,180,80,0)');ctx.fillStyle=lg;ctx.fillRect(0,0,cw,ch)}
  }else{const g=ctx.createRadialGradient(px,py,100*scale,px,py,Math.max(cw,ch));g.addColorStop(0,'rgba(255,230,180,0)');g.addColorStop(1,'rgba(120,80,30,.18)');ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch)}
  overlayUI();
}
function overlayUI(){
  if($s.S.flash>0){const g=ctx.createRadialGradient(cw/2,ch/2,Math.min(cw,ch)*.3,cw/2,ch/2,Math.max(cw,ch)*.7);g.addColorStop(0,'rgba(200,40,30,0)');g.addColorStop(1,`rgba(200,40,30,${$s.S.flash*.8})`);ctx.fillStyle=g;ctx.fillRect(0,0,cw,ch)}
  if(joy){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(joy.ox,joy.oy,45,0,TAU);ctx.stroke();
    const dx=joy.x-joy.ox,dy=joy.y-joy.oy,d=Math.hypot(dx,dy),k=d>45?45/d:1;ctx.fillStyle='rgba(255,255,255,.4)';ctx.beginPath();ctx.arc(joy.ox+dx*k,joy.oy+dy*k,18,0,TAU);ctx.fill()}
}

/* static scenery: beach (casts shadows) and dunes */
function buildStatic(){
  const beach=batch(),dune=batch();
  const weed=[lin('#6b6a2e'),lin('#8a7a35'),lin('#6e5a2a'),lin('#9a8f3c'),lin('#a07a34')];
  for(const c of L.covers)for(let k=0;k<95;k++){const b=c.bl[k%c.bl.length],a=rnd(0,TAU),d=Math.sqrt(Math.random())*b.r*1.05,x=c.x+b.dx+Math.cos(a)*d,z=c.y+b.dy+Math.sin(a)*d*.85;
    const hh=terrH(x,z)+rnd(0,b.h*1.25)*(1-d/(b.r*1.1));
    if(k%5<3)addTo(beach,SPHL,{t:[x,hh,z],s:[rnd(.45,.95),rnd(.45,.9),rnd(.45,.95)],col:weed[k%5],mat:10});
    else addTo(beach,SPHL,{t:[x,hh,z],R:rot3(rnd(0,TAU),rnd(-.5,.5),rnd(-.4,.4)),s:[rnd(2.2,3.6),.14,rnd(.6,1)],col:weed[(k+2)%5],mat:10})}
  const shellCols=[lin('#efe4d4'),lin('#e8c9b6'),lin('#d9b48f'),lin('#f3efe6'),lin('#b9a58a')];
  for(let i=0;i<700;i++){const x=rnd(XMIN-20,XMAX+20),z=rnd(150,SHORE-20),h=terrH(x,z),ty=i%5;
    if(ty<3)addTo(beach,deform(SPHL,(px,py,pz)=>[px,-Math.abs(py)*.45,pz]),{t:[x,h+.15,z],R:rot3(rnd(0,TAU),rnd(-.3,.3),rnd(-.3,.3)),s:[rnd(.8,1.7),1,rnd(.6,1.4)],col:shellCols[i%5],mat:0});
    else if(ty===3)addTo(beach,SPHL,{t:[x,h+.1,z],s:[rnd(.5,1.1),rnd(.3,.6),rnd(.5,1)],col:lin(['#7d776e','#a39b8d','#5b5650'][i%3]),mat:0});
    else addTo(beach,TUBE,{t:[x,h+.25,z],R:rot3(rnd(0,TAU),0,0),s:[rnd(3,8),.25,.25],col:lin('#7a5f43'),mat:5})}
  const egg=lin('#efe9d8');
  for(let i=0;i<16;i++){const a=rnd(0,TAU),r=rnd(3,22),x=WW/2+Math.cos(a)*r,z=NEST+Math.sin(a)*r*.7;addTo(beach,deform(SPHL,(px,py,pz)=>[px,Math.min(py,.15+.2*Math.sin(px*9+pz*7)),pz]),{t:[x,terrH(x,z)+.9,z],R:rot3(rnd(0,TAU),rnd(-1.2,1.2),rnd(-1,1)),s:[2.3,2.3,2.3],col:egg,mat:0})}
  /* dune plants: sea grape style bushes */
  const greens=[lin('#3c6a2a'),lin('#4f7d2f'),lin('#6b8c36'),lin('#2f5524'),lin('#7a3a22')];
  for(const v of L.veg){const R2=v.r*2.1,Hh=v.h*2.2,n=Math.round(clamp(R2*1.6,22,70)),h0=terrH(v.x,v.y);
    for(let k=0;k<n;k++){const a=rnd(0,TAU),el=rnd(.05,1.4),rr=rnd(.55,1),x=v.x+Math.cos(a)*Math.cos(el)*R2*rr,z=v.y+Math.sin(a)*Math.cos(el)*R2*rr*.85,y=h0+Math.sin(el)*Hh*rr;
      addTo(dune,LEAF,{t:[x,y,z],R:rot3(a,rnd(-.9,.9),rnd(-.4,.9)),s:[rnd(3.5,6.5),1,rnd(3.5,6.5)],col:greens[(k%17===0)?4:k%4],mat:6})}}
  /* sea oats */
  const straw=lin('#a39d62'),gbase=lin('#4f6b33');
  for(let i=0;i<420;i++){const x=rnd(XMIN-260,XMAX+260),z=rnd(25,132);if(Math.abs(x-WW/2)<40&&z>50)continue;const h0=terrH(x,z);
    for(let b=0;b<9;b++){const H=rnd(14,32),bend=rnd(-6,6),a=rnd(0,TAU),w=rnd(.5,.9),P=[],I=[0,1,2,1,3,2,2,3,4];
      for(const [t,s] of [[0,-1],[0,1],[.55,-1],[.55,1],[1,0]])P.push(s*w*(1-t),H*t,bend*t*t);
      addTo(dune,{P,I,N:normals(P,I,false)},{t:[x+rnd(-3,3),h0-.5,z+rnd(-3,3)],R:rot3(a,0,0),col:(px,py)=>mixc(gbase,straw,clamp(py/30,0,1)),mat:6})}
    if(i%3===0)for(let k=0;k<6;k++)addTo(dune,LEAF,{t:[x+1,h0+30-k*1.6,z+k*.4],R:rot3(rnd(0,TAU),1.3,0),s:[1.1,1,.6],col:straw,mat:6})}
  /* palms */
  const trunk=lin('#6e5a44'),frondA=lin($s.B.veg,1.6),frondB=lin('#7d7444');
  for(const pm of L.palms){const h=terrH(pm.x,pm.y),Hp=pm.h*1.8,dx=Math.cos(pm.dir)*pm.lean,dz=Math.sin(pm.dir)*pm.lean,rs=[];
    for(let i=0;i<=10;i++){const t=i/10;rs.push(ring(pm.x+dx*Hp*t*t,h+Hp*t,pm.y+dz*Hp*t*t,4.6-1.6*t))}
    addTo(dune,loft(rs,12,true),{col:trunk,mat:11});
    const top=[pm.x+dx*Hp,h+Hp,pm.y+dz*Hp];
    for(let k=0;k<5;k++)addTo(dune,SPHL,{t:[top[0]+Math.cos(k*1.3)*3,top[1]-3,top[2]+Math.sin(k*1.3)*3],s:[2.2,2.4,2.2],col:lin('#5a4a2a'),mat:0});
    for(let f=0;f<12;f++){const a=f/12*TAU+pm.f,Lf=rnd(55,78),droop=rnd(.6,1.1),dry=f%5===0,P=[],I=[];let base=0;
      const pt=t=>{const r=Lf*t;return [Math.cos(a)*r,(18*t-26*droop*t*t),Math.sin(a)*r]};
      for(let i=0;i<20;i++){const t=(i+1)/21,c=pt(t),ll=11*Math.sin(Math.PI*Math.min(1,t*1.15))+2,perp=[-Math.sin(a),0,Math.cos(a)];
        for(const s of [-1,1]){const tipP=[c[0]+perp[0]*s*ll+Math.cos(a)*3,c[1]-ll*.55,c[2]+perp[2]*s*ll+Math.sin(a)*3];
          P.push(...c,c[0]+Math.cos(a)*1.4,c[1],c[2]+Math.sin(a)*1.4,...tipP);I.push(base,base+1,base+2);base+=3}}
      addTo(dune,{P,I,N:normals(P,I,false)},{t:top,col:dry?frondB:mixc(frondA,lin('#3c5a22'),Math.random()*.5),mat:6})}}
  /* backdrop from photo research: forested hills, headlands, coral ledge */
  if($s.B.hills||$s.B.head){const H=$s.B.hills,Hd=$s.B.head,nz=(x,z)=>.5+.25*Math.sin(x*.0061+z*.0017)+.15*Math.sin(x*.0023-z*.0041+1.3)+.1*Math.sin(x*.017+z*.011);
    const hgt=(x,z)=>{let b=0,sd=0;
      if(H){b=H.rock?H.h*sstep(-110,-150,z)*(.85+.15*nz(x*3,z)):H.h*sstep(-330,-700,z)*(.45+.55*nz(x,z))}
      if(Hd){sd=Hd.h*Math.max(sstep(-850,-1150,x),sstep(1210,1520,x))*sstep(SHORE+Hd.ext,SHORE-180,z)*(.7+.3*nz(x,z))}
      const h=Math.max(b,sd),can=H&&H.rock?0:(Math.abs(Math.sin(x*.05)*Math.sin(z*.047))+Math.abs(Math.sin(x*.13+z*.09))*.5)*9*Math.min(1,h/25);return h+can};
    const X0=-2300,X1=2700,Z0=-1600,Z1=SHORE+(Hd?Hd.ext+60:0),st=40,nx=Math.round((X1-X0)/st),nzz=Math.round((Z1-Z0)/st),P=[],I=[],HH=[];
    for(let j=0;j<=nzz;j++)for(let i=0;i<=nx;i++){const x=X0+i*st,z=Z0+j*st,h=hgt(x,z);HH.push(h);P.push(x,terrH(x,z)+h-1.5,z)}
    const outside=(x,z)=>x<-740||x>1100||z<-500;
    for(let j=0;j<nzz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1,x=X0+i*st,z=Z0+j*st;
      if(Math.max(HH[a],HH[a+1],HH[b],HH[b+1])>2||(outside(x,z)&&outside(x+st,z+st)&&z<SHORE-40))I.push(a,b,a+1,b,b+1,a+1)}
    const fc=lin(H?H.col:'#24402a'),fc2=lin(H?H.col2:'#3a5a2c'),rk=lin('#6b665c'),cay=lin('#9a907a');
    addTo(dune,{P,I,N:normals(P,I,false)},{col:(x,y,z)=>{const h=y-terrH(x,z)+1.5,n=nz(x*2.3,z*2.1);
        if(H&&H.rock&&z>-200)return h>H.h*.8?mixc(fc2,lin('#a39a6a'),n):mixc(cay,rk,n*.6);
        if(Hd&&z>SHORE-260&&(x<-760||x>1120))return mixc(rk,fc,clamp((SHORE-z)/200,0,1)*.6);
        return h<3?lin($s.B.sand2,.9):mixc(fc,fc2,n)},mat:(x,y,z)=>(H&&H.rock&&z>-200&&y-terrH(x,z)<H.h*.8)||(Hd&&z>SHORE-260&&(x<-760||x>1120))?20:0})}
  if($s.B.beachrock)for(let i=0;i<9;i++){const x=rnd(XMIN-200,XMAX+200);if(Math.abs(x-WW/2)<70)continue;const z=rnd(SHORE-50,SHORE+60);
    addTo(beach,BOXR,{t:[x,terrH(x,z)+.2,z],R:rot3(rnd(-.4,.4),0,rnd(-.04,.04)),s:[rnd(40,90),2.2,rnd(10,22)],col:mixc(lin('#8a8270'),lin('#5d6a55'),Math.random()*.5),mat:20})}
  if($s.B.bld)for(const b of L.bld){const w=b.w,hh=b.h*.7;addTo(dune,BOXR,{t:[b.x+w/2,terrH(b.x,-160)+hh/2-2,-160-w/2],s:[w,hh,w],col:$s.B.night?lin('#262b38'):lin(['#d8cfc0','#e6dccb','#c9d3d0','#e3cdb8'][Math.floor(b.x)&3]),mat:9})}
  return {beach:bake(beach),dune:bake(dune)};
}
function buildTerrain(){
  const P=[],N=[],C=[],I=[],nx=110,nz=230,X0=-760,X1=1120,Z0=-520,Z1=2250;
  const veg=lin($s.B.veg,.8),sand=lin($s.B.sand),sea=lin($s.B.sand2,.75);
  for(let j=0;j<=nz;j++){const z=Z0+(Z1-Z0)*j/nz;for(let i=0;i<=nx;i++){const x=X0+(X1-X0)*i/nx,h=terrH(x,z);
    P.push(x,h,z);const e=2,hx=terrH(x+e,z)-terrH(x-e,z),hz=terrH(x,z+e)-terrH(x,z-e),l=Math.hypot(hx,2*e,hz);N.push(-hx/l,2*e/l,-hz/l);
    const v=sstep(120,95,z),w=sstep(SHORE+60,SHORE+260,z);C.push(...mixc(mixc(sand,veg,v),sea,w))}}
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;I.push(a,b,a+1,b,b+1,a+1)}
  G3.terrain=G3.mk(P,N,I,C);
  gl.bindTexture(gl.TEXTURE_2D,G3.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
}
function build3D(){
  for(const m of G3.owned)if(!G3.perm.includes(m))for(const b of ['vb','nb','cb','mb','ib'])if(m[b])gl.deleteBuffer(m[b]);
  G3.owned=G3.perm.slice();
  if(!TUBE)prims();
  buildTerrain();
  G3.turtle=mTurtle();G3.flipF=mFlipper(8.5,2.5);G3.flipR=mFlipper(4.6,1.8);
  G3.crabV=($s.B.fauna||{crabs:['quadL']}).crabs.map(k=>{const V=CRABS[k];return {body:mCrab(V),claw:mClaw(V),dactyl:mDactyl(V),leg:lin(V.leg),leg2:lin(V.leg2),V}});G3.crab=G3.crabV[0].body;{const tb=batch();addTo(tb,TUBE,{col:WHITE,mat:3});G3.seg=bake(tb)}{const tb=batch();addTo(tb,loft([ring(-.5,0,0,1),ring(.5,0,0,.12)],8,true),{col:WHITE,mat:3});G3.tip=bake(tb)}{const tb=batch();addTo(tb,loft(smooth([ring(-.5,0,0,.85),ring(-.3,0,.05,1.05),ring(0,0,.04,.95),ring(.3,0,0,.7),ring(.5,0,0,.55)],3),12,true),{col:WHITE,mat:14});G3.tube4=bake(tb)}{const tb=batch();addTo(tb,loft(smooth([ring(-.5,0,0,1),ring(-.2,0,.08,.95),ring(.25,0,0,.6),ring(.5,0,0,.5)],3),10,true),{col:WHITE,mat:14});G3.shin=bake(tb)}
  if($s.B.mammal)G3.mam=mMammal();
  G3.fishM=mFish(!!$s.B.shark);G3.birdV=birdKinds().map(k=>mBird(k));G3.bird=G3.birdV[0].body;G3.wing=G3.birdV[0].wing;G3.wingSpan=G3.birdV[0].span;G3.sargM=mSarg();
  G3.logs=L.logs.map(mLog);
  const st=buildStatic();G3.beachS=st.beach;G3.duneS=st.dune;
  G3.built=$s.S.t0;$s.G3t0=-9;
}

function turtle3(e,h){
  const k=($s.B.big?1.25:1)*(.4+.6*e.me),f=e.mv?Math.sin(e.ph*14):Math.sin($s.S.t*1.5+(e.seed||0))*.15;
  const N=node(e.x,h+1.45*k-(1-e.me)*3,e.y,-e.a,0,f*.04);
  /* hatchlings on the beach wear their species' look, and are dusted with sand from the nest until the sea washes it off */
  if (h > terrH(e.x, e.y) + .3) e.sand = Math.max(0, (e.sand ?? .55) - .025);
  const U = G3.obj.u, sandy = e.sand ?? .45; gl.uniform4f(U.uPat, 0, 0, 1, (HATCH[$s.B.species] || {}).mosaic ? 1 : 0); gl.uniform1f(U.uSandA, sandy); gl.uniform3fv(U.uSandC, lin($s.B.sand)); gl.uniform1f(U.uRim, $s.B.night ? 0 : .7);
  part(G3.turtle,N,0,0,0,0,0,0,k,k,k);
  for(const s of [-1,1]){
    const ph=s*(1.85-f*.7);part(G3.flipF,N,3*k,-.35*k,s*4.6*k,-ph,s*f*.35,-.08,k,k,k);
    const pr=s*(2.55+f*.3);part(G3.flipR,N,-6.3*k,-.5*k,s*3.4*k,-pr,0,0,k,k,k);
  }
  gl.uniform4f(U.uPat, 0, 0, 1, 0); gl.uniform1f(U.uSandA, 0); gl.uniform1f(U.uRim, 0);
}
function limb2(Pn,p1,p2,ry,rz,tint,mesh){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],dz=p2[2]-p1[2],L=Math.hypot(dx,dy,dz);part(mesh,Pn,(p1[0]+p2[0])/2,(p1[1]+p2[1])/2,(p1[2]+p2[2])/2,-Math.atan2(dz,dx),0,Math.atan2(dy,Math.hypot(dx,dz)),L,ry,rz,tint)}
function crab3(c,h){
  const N=node(c.x,h+4.4,c.y,-c.a,0,0),CV=G3.crabV[c.v||0]||G3.crabV[0],CRAB_LEG=CV.leg,CRAB_LEG2=CV.leg2;
  part(CV.body,N,0,0,0,0,0,0,1,1,1);
  for(const s of [-1,1])for(let i=0;i<4;i++){
    const ph=c.ph+i*1.4+(s>0?Math.PI:0),sw=Math.sin(ph)*.26,lift=Math.max(0,Math.sin(ph+1.2))*1.4;
    const th=.95+i*.4+sw,dx=Math.cos(th),dz=s*Math.sin(th);
    const hip=[2.6-i*2.1,-.1,s*6.4],knee=[hip[0]+dx*6.4,3.5+lift,hip[2]+dz*6.4],ank=[knee[0]+dx*2.6,2.6+lift,knee[2]+dz*2.6],foot=[ank[0]+dx*3.6,-1+lift*.6,ank[2]+dz*3.6],tip=[foot[0]+dx*1.5,-4.3+lift*.4,foot[2]+dz*1.5];
    limb2(N,hip,knee,1,.5,CRAB_LEG,G3.seg);limb2(N,knee,ank,.62,.55,CRAB_LEG2,G3.seg);limb2(N,ank,foot,.55,.42,CRAB_LEG,G3.seg);limb2(N,foot,tip,.42,.42,CRAB_LEG2,G3.tip);
  }
  const open=c.st==='chase'?.1+Math.max(0,Math.sin($s.S.t*14))*.4:-.06;
  for(const s of [-1,1]){const big=s>0?1.3:.85,sh=[4.4,-.4,s*4.9],el=[6.3,.9,s*7.6],wr=[8.2,.4,s*6.9];
    limb2(N,sh,el,.9*big,.75*big,CRAB_LEG,G3.seg);limb2(N,el,wr,.8*big,.7*big,CRAB_LEG2,G3.seg);
    part(CV.claw,N,wr[0]+2.4*big,wr[1],wr[2],s*.25,0,-.05,big,big,big);
    part(CV.dactyl,N,wr[0]+2.4*big+Math.cos(s*.25)*2*big,wr[1]+.8*big,wr[2]-Math.sin(s*.25)*2*big,s*.25,0,open,big,big,big);
  }
}
function mammal3(m){
  const M=G3.mspec,S3=2.3,G=M.ground,ox=m.x-Math.cos(m.a)*20*S3,oz=m.y-Math.sin(m.a)*20*S3,h=terrH(ox,oz),bob=Math.abs(Math.sin(m.ph))*.35;
  const N=node(ox,h+(G+bob)*S3,oz,-m.a,0,0),upC=mixc(M.base,M.back,.35);
  part(G3.mam,N,0,0,0,0,0,0,S3,S3,S3);
  part(G3.tail,N,(M.prof[0][0]+.8)*S3,M.prof[0][1]*S3,0,Math.sin(m.ph*.5)*.3,0,M.coa?.15:-.05,S3,S3,S3);
  const wF=M.prof[4][3]*.5,wR=M.prof[1][3]*.52,tF=M.rac?2.6:2.1,tR=M.rac?3.2:2.6;
  for(const [lx,lz,ph,fr] of [[6.5,-wF,0,1],[6.5,wF,Math.PI,1],[-9.5,-wR,Math.PI,0],[-9.5,wR,0,0]]){
    const sw=Math.sin(m.ph+ph),lift=Math.max(0,-Math.cos(m.ph+ph));
    const top=[lx*S3,(fr?M.prof[4][1]-2.5:M.prof[1][1]-2.5)*S3,lz*S3],knee=[(lx+(fr?.8:-2.4)+sw*1.6)*S3,(-G*.45+lift*.8)*S3,lz*1.05*S3],paw=[(lx+sw*3)*S3,(-G+.9+lift*1.4)*S3,lz*1.05*S3];
    limb2(N,top,knee,(fr?tF:tR)*S3,(fr?tF*.85:tR*.85)*S3,upC,G3.tube4);
    part(SPHLm(),N,knee[0],knee[1],knee[2],0,0,0,1.25*S3,1.25*S3,1.15*S3,mixc(upC,M.leg,.5));
    limb2(N,knee,paw,1.4*S3,1.25*S3,M.leg,G3.shin);
    part(G3.paw,N,paw[0]+.7*S3,paw[1]-.3*S3,paw[2],0,0,0,S3,S3,S3);
  }
}
let _sphLm=null;function SPHLm(){if(!_sphLm){const b=batch();addTo(b,SPHL,{col:WHITE,mat:4});_sphLm=bake(b);G3.perm.push(..._sphLm)}return _sphLm}
function fish3(f,wl){
  const big=f.big,N=node(f.x,wl-(big?5:3.2),f.y,-f.a,0,0),sw=Math.sin($s.S.t*(f.st==='lunge'?18:8)+f.seed);
  part(G3.fishM.body,N,0,0,0,sw*.06,0,0,1,1,1);part(G3.fishM.tail,N,-11.5*(big?2.5:1),0,0,sw*.45,0,0,1,1,1);
}
function bird3(x,y,z,yaw,flap,sz,bank,v){
  const N=node(x,y,z,yaw,bank||0,0),w=Math.sin(flap)*.55,BV=G3.birdV[Math.floor((v||0)*G3.birdV.length)]||G3.birdV[0];
  part(BV.body,N,0,0,0,0,0,0,sz,sz,sz);
  part(BV.wing,N,1*sz,1.5*sz,2.5*sz,0,-w,0,sz,sz,sz);part(BV.wing,N,1*sz,1.5*sz,-2.5*sz,0,w,0,sz,sz,-sz);
}
function drawCasters(){
  const F=G3.frame,{t,wl,sy}=F,p=$s.S.p,cull=G3.cull;
  for(const lg of G3.logs)if(cull(lg.cx,lg.cz,70))part(lg.m,lg.n,0,0,0,0,0,0,1,1,1);
  part(G3.beachS,ROOT,0,0,0,0,0,0,1,1,1);
  for(const c of $s.S.crabs)if(cull(c.x,c.y,20))crab3(c,terrH(c.x,c.y));
  if($s.B.mammal)for(const m of $s.S.mams)if(cull(m.x,m.y,140))mammal3(m);
  for(const s of $s.S.sibs)if(s.alive&&!s.done&&s.em<=0&&cull(s.x,s.y,15))turtle3(s,s.y>sy+4?Math.max(terrH(s.x,s.y),wl+waveH(s.x,s.y,t)-1.6):terrH(s.x,s.y));
  if(G3.depth&&p.me>.3)turtle3(p,p.y>sy+4?Math.max(terrH(p.x,p.y),wl+waveH(p.x,p.y,t)-1.6):terrH(p.x,p.y));
  for(const f of $s.S.fish)if(cull(f.x,f.y,60))fish3(f,wl+waveH(f.x,f.y,t));
  for(const b of $s.S.birds){
    const pre=.7;if(b.t<b.dur-pre)continue;let q,bx,by,bz,flap=t*14,yaw,bank;const gh=b.y>sy?wl:terrH(b.x,b.y);
    if(b.t<=b.dur){q=(b.t-(b.dur-pre))/pre;bx=b.x+b.from*220*(1-q);by=gh+7+190*(1-q)*(1-q);bz=b.y-130*(1-q);yaw=-Math.atan2(130,-b.from*220);bank=b.from*.5;flap=q>.7?1.2:t*12}
    else{q=(b.t-b.dur)/1.2;bx=b.x-b.from*230*q;by=gh+7+210*q*q;bz=b.y+130*q;yaw=-Math.atan2(130,-b.from*230);bank=-b.from*.4;flap=t*20}
    if(!cull(bx,bz,60))continue;bird3(bx,by,bz,yaw,flap,1.5,bank,b.v);
    if(b.carry&&b.t>b.dur)turtle3({x:bx,y:bz,a:yaw,me:1,mv:true,ph:t},by-12);
  }
}

export function render3D(){
  if(!gl)return;
  if(G3.built!==$s.S.t0)build3D();
  const XT=$s.XRT,t=$s.S.t,p=$s.S.p,W=XT?XT.vp[2]:glc.width,Hh=XT?XT.vp[3]:glc.height,night=$s.B.night,sy=shoreY(t),wl=waterL(t),swim=p.y>sy+4;
  const ca=Math.cos(p.a),sa=Math.sin(p.a),k=$s.B.big?1.25:1,hx=p.x+ca*9*k,hz=p.y+sa*9*k;let ey;
  if(swim)ey=Math.max(terrH(hx,hz)+1.6,wl+waveH(hx,hz,t)+1.3);
  else ey=terrH(hx,hz)+2.8*k+(p.mv?Math.abs(Math.sin(p.ph*14))*.3:0);
  if(!swim)ey=terrH(hx,hz)+.9+(ey-terrH(hx,hz)-.9)*p.me;
  const shx=$s.S.shake>0?rnd(-1,1)*$s.S.shake*4:0,roll=swim?Math.sin(t*2.2+p.y*.045)*.05:(p.mv?Math.sin(p.ph*14)*.022:0),pitch=swim?-.02:-.06+(1-p.me)*.3;
  let eye=[hx-ca*2+shx*-sa,ey,hz-sa*2+shx*ca];const fwd=[ca*Math.cos(pitch),Math.sin(pitch),sa*Math.cos(pitch)],up=[-sa*Math.sin(roll),Math.cos(roll),ca*Math.sin(roll)];
  /* in VR: the headset eye rides at the hatchling's eye; a real metre of head movement is about 35 beach units (hatchling-sized) */
  const rigO=eye.slice(),XE=XT?xrEye(rigO,35*k):null;if(XE)eye=XE.E;
  const fov=1.15,as=W/Hh,V=XE?axesView(XE.x,XE.y,XE.z,eye):lookAt(eye,[eye[0]+fwd[0],eye[1]+fwd[1],eye[2]+fwd[2]],up),VP=mat4mul(XT?xrProj(XT.P,.3,1800):persp(fov,as,.3,1800),V.m);
  const SF=XT?skyFrame(V,XT.P):{F:V.z.map(v=>-v),tx:Math.tan(fov/2)*as,ty:Math.tan(fov/2)},cC=XE?-XE.z[0]:ca,cS=XE?-XE.z[2]:sa;
  const L3=night?{L:[.12,.34,.93],LC:[.34,.4,.58],sky:[.03,.045,.09],gnd:[.012,.01,.009],fog:lin($s.B.sky[1],.3),top:lin($s.B.sky[0],.22),fd:.0026,exp:3.2}
               :{L:[.42,.24,.87],LC:[2.7,1.85,1.15],sky:[.17,.2,.32],gnd:[.11,.075,.045],fog:mixc(lin($s.B.sky[1],.8),[1.,.7,.42],.55),top:mixc(lin($s.B.sky[0],.9),[.5,.55,.7],.25),fd:.00028,exp:.74};
  const ll=Math.hypot(...L3.L);L3.L=L3.L.map(v=>v/ll);
  /* this is the hatchling's own view: turtle colour vision, dim-light vision at night */
  /* with human eyes, a day on the beach is a low golden morning: everything warms a little, like dawn footage */
  const TV0=turtleVision(true,night?.85:0),TV=TV0[0]===0&&!night?[-.02,1,0,0]:TV0;
  G3.frame={t,wl,sy};
  /* shadow pass */
  const scx=p.x+ca*45,scz=p.y+sa*45,sc=[scx,terrH(scx,scz),scz];
  const LV=lookAt([sc[0]+L3.L[0]*420,sc[1]+L3.L[1]*420,sc[2]+L3.L[2]*420],sc,[0,1,0]),LVP=mat4mul(ortho(-135,135,-135,135,60,900),LV.m);
  gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  $s.curProg=null;$s.curMesh=null;
  if(G3.shadow&&(!XT||XT.first)){if(XT)gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,G3.sfb);gl.viewport(0,0,G3.SZ,G3.SZ);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    useProg(G3.dep);gl.uniformMatrix4fv(G3.dep.u.uLVP,false,LVP);G3.depth=true;G3.cull=(x,z,r)=>Math.hypot(x-scx,z-scz)<195+r;drawCasters();G3.depth=false;gl.bindFramebuffer(gl.FRAMEBUFFER,XT?XT.fb:null);if(XT){gl.enable(gl.SCISSOR_TEST);gl.viewport(...XT.vp)}}
  /* draw off-screen so the short-sighted blur can be applied */
  /* a low lens at sand level: the background melts into a soft blur, like close-up hatchling photos */
  const post=!XT&&postBegin(W,Hh,true);if(!post&&!XT)gl.viewport(0,0,W,Hh);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  /* sky */
  useProg(G3.sky);const su=G3.sky.u;gl.uniform4fv(su.uTV,TV);
  gl.bindBuffer(gl.ARRAY_BUFFER,G3.skyb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);$s.curMesh=null;
  gl.uniform3fv(su.uR,V.x);gl.uniform3fv(su.uU,V.y);gl.uniform3fv(su.uF,SF.F);gl.uniform2f(su.uTan,SF.tx,SF.ty);
  gl.uniform3fv(su.uTop,L3.top);gl.uniform3fv(su.uHor,L3.fog);gl.uniform3fv(su.uMoon,L3.L);gl.uniform3fv(su.uLC,L3.LC);gl.uniform1f(su.uNight,night?1:0);gl.uniform3fv(su.uGlow,[1.2,.55,.18]);gl.uniform1f(su.uGlowAmt,$s.B.lights?.25:0);gl.uniform1f(su.uExp,L3.exp);gl.uniform1f(su.uTf,t);
  gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,G3.stex);gl.activeTexture(gl.TEXTURE0);
  const setL=P=>{const u=P.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uL,L3.L);gl.uniform3fv(u.uLC,L3.LC);gl.uniform3fv(u.uSky,L3.sky);gl.uniform3fv(u.uGnd,L3.gnd);gl.uniform3fv(u.uFog,L3.fog);gl.uniform1f(u.uFogD,L3.fd);gl.uniform3fv(u.uEye,eye);
    gl.uniformMatrix4fv(u.uLVP,false,LVP);gl.uniform4fv(u.uTV,TV);gl.uniform1i(u.uShadow,1);gl.uniform1f(u.uShOn,G3.shadow?1:0);gl.uniform1f(u.uExp,L3.exp);gl.uniform1f(u.uNight,night?1:0);gl.uniform1f(u.uSpecies,$s.B.big?1:0);gl.uniform1f(u.uCost,{'Loggerhead':5,'Green turtle':4,"Kemp's ridley":5,'Olive ridley':6}[$s.B.species]||5)};
  /* terrain */
  useProg(G3.ter);setL(G3.ter);gl.bindTexture(gl.TEXTURE_2D,G3.tex);
  if($s.sandDirty&&(t-$s.G3t0>.2||t<$s.G3t0)){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sandC);gl.generateMipmap(gl.TEXTURE_2D);$s.sandDirty=false;$s.G3t0=t}
  gl.uniform1i(G3.ter.u.uTex,0);gl.uniform1f(G3.ter.u.uWl,wl);
  /* remember how far up the last wave ran so the swash zone can dry */
  {const dtw=G3.wetT===undefined?0:clamp(t-G3.wetT,0,.2);G3.wetT=t;if(G3.wetHi===undefined||wl>=G3.wetHi){G3.wetHi=wl;G3.dryT=0}else{G3.wetHi-=dtw*.12;G3.dryT+=dtw}
    gl.uniform1f(G3.ter.u.uWetHi,G3.wetHi);gl.uniform1f(G3.ter.u.uDryT,G3.dryT)}bindMesh(G3.terrain);gl.drawElements(gl.TRIANGLES,G3.terrain.n,gl.UNSIGNED_SHORT,0);
  /* objects */
  useProg(G3.obj);setL(G3.obj);
  G3.cull=(x,z,r)=>{const dx=x-eye[0],dz=z-eye[2];return dx*dx+dz*dz<1000*1000&&dx*cC+dz*cS>-r-14-(XE?60:0)};
  part(G3.duneS,ROOT,0,0,0,0,0,0,1,1,1);
  drawCasters();
  for(const q of $s.S.parts)if(G3.cull(q.x,q.y,5)){const h=(q.y>sy?wl+waveH(q.x,q.y,t):terrH(q.x,q.y))+q.z*.12;part(SPHLm(),node(q.x,h,q.y),0,0,0,0,0,0,q.r*.45,q.r*.45,q.r*.45,lin(q.col),.2,clamp(q.life*2,0,1))}
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(const b of $s.S.birds)if(b.t<=b.dur){const q=b.t/b.dur,h=b.y>sy?wl+.3:terrH(b.x,b.y)+.35;part(G3.ring,node(b.x,h,b.y),0,0,0,0,0,0,26,1,19,[1.2,.3,.2],1,.25+.5*q)}
  /* water */
  useProg(G3.wat);setL(G3.wat);const wu=G3.wat.u;gl.uniform1f(wu.uT,t);gl.uniform1f(wu.uTf,t);gl.uniform1f(wu.uWl,wl);
  gl.uniform3fv(wu.uShal,lin($s.B.sea,night?.55:.9));gl.uniform3fv(wu.uDeep,night?[.002,.008,.02]:[.004,.04,.09]);gl.uniform3fv(wu.uSkyTop,L3.top);
  gl.depthMask(true);bindMesh(G3.water);gl.drawElements(gl.TRIANGLES,G3.water.n,gl.UNSIGNED_SHORT,0);
  gl.disable(gl.BLEND);
  useProg(G3.obj);setL(G3.obj);
  for(const c of L.sarg)if(G3.cull(c.x,c.y,c.r)){part(G3.sargM,node(c.x,wl+waveH(c.x,c.y,t)-.1,c.y),0,0,0,c.x,0,0,c.r*1.1,c.r*1.1,c.r*1.1)}
  gl.depthMask(true);
  /* hatchlings are very short-sighted on land: sharp within ~30 cm, a soft diffuse image by a few metres */
  if(post)$s.eyes==='human'?postEnd(.3,1800,22,240,Hh*.017):postEnd(.3,1800,30,420,Hh*.016);
  G3.cam=XT?{VP,E:eye,rel:false,origin:rigO,S:35*k}:null;
  if(XT)return;
  /* 2D overlay: danger arrows, vignette, joystick, hit flash */
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
  const threats=[];
  for(const c of $s.S.crabs)if(c.st==='chase'&&c.tg===p)threats.push(c);
  for(const m of $s.S.mams)if(m.st==='chase'&&m.tg===p)threats.push(m);
  for(const f of $s.S.fish)if((f.st==='aim'||f.st==='lunge')&&f.tg===p)threats.push(f);
  for(const b of $s.S.birds)if(b.t<b.dur&&Math.hypot(b.x-p.x,b.y-p.y)<70)threats.push(b);
  for(const th of threats){
    const rel=angDiff(Math.atan2(th.y-p.y,th.x-p.x),p.a);if(Math.abs(rel)<.45&&!th.dur)continue;
    const sx=Math.sin(rel),sy2=-Math.cos(rel),m=Math.min(cw/2/Math.max(Math.abs(sx),.01),ch/2/Math.max(Math.abs(sy2),.01))-46;
    const ax=cw/2+sx*m,ay=ch/2+sy2*m,pulse=.6+.4*Math.sin(t*10);
    ctx.save();ctx.translate(ax,ay);ctx.rotate(Math.atan2(sy2,sx));ctx.fillStyle=`rgba(255,90,70,${pulse})`;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-8,-14);ctx.lineTo(-2,0);ctx.lineTo(-8,14);ctx.closePath();ctx.fill();ctx.restore();
  }
  const vg=ctx.createRadialGradient(cw/2,ch/2,Math.min(cw,ch)*.4,cw/2,ch/2,Math.max(cw,ch)*.78);vg.addColorStop(0,'rgba(0,0,8,0)');vg.addColorStop(1,`rgba(0,0,8,${night?.5:.25})`);ctx.fillStyle=vg;ctx.fillRect(0,0,cw,ch);
  overlayUI();
}
