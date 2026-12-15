/* First Tide - render-ocean.js
   Ocean rendering: cameras, the frame (light absorption, fog, Snell's window, particles, FX), creature/player drawing, ocean HUD and world map. */
import { $s } from './state.js';
import { nestsToDraw } from './residents.js';
import { $, BEACHES, BEACH_GEO, NAMED, REEF_BOX, REGIONS, TAU, UPD, angDiff, clamp, esc, ihash, inBox, wrapLon } from './config.js';
import { G3, bindMesh, child, ctx, gl, glc, lin, lookAt, mat4mul, mixc, node, part, persp, postBegin, postEnd, turtleVision, useProg } from './engine-webgl.js';
import { speciesMesh } from './meshes.js';
import { AC, SND, bedSet, habitatDue, habitatVoices, snd } from './audio-vox.js';
import { OYSTER, REDDRUM_AREA } from './habitat-data.js';
const inHab=(L,la,lo)=>L.some(b=>la>=b[0]&&la<=b[1]&&lo>=b[2]&&lo<=b[3]);
import { CS, OCN, WD, biomeAt, currentAt, depthAt, floorY, localToReal, placeName, regionAt } from './world-ocean.js';
import { STAGES, diveLimits, fmtAge, fmtLL, stageOf } from './turtle-biology.js';
import { lookReset, lookUniforms } from './style.js';
import { axesView, oceanRig, skyFrame, xrEye, xrProj } from './xr.js';
import { drawShips, mapHuman } from './human.js';
const PINGC={shipNoise:[1,.45,.3],fishBoat:[1,.55,.35],outboard:[1,.65,.4],whistle:[.4,1,1],clicks:[.4,1,1],squawk:[.4,1,1],dBlow:[.4,1,1],orca:[1,.55,.9],humpSong:[.75,.6,1],humpCall:[.75,.6,1],hBlow:[.75,.6,1],shrimp:[1,.88,.4],bark:[1,.7,.45],dugong:[.6,1,.6]};
const pingCol=k=>PINGC[k]||[.6,1,.7];
const smoothstep2=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
import { ch, cw, dpr, joy } from './main.js';

const CAM={};
function ocCamera(){
  if(OCN.cutCam){const c=OCN.cutCam();if(c)return c}
  const p=$s.OP,cp=Math.cos(p.pitch);let f=[cp*Math.cos(p.yaw),Math.sin(p.pitch),cp*Math.sin(p.yaw)],E;
  if($s.OCAM==='eye'&&$s.phase!=='ostyle'){const k=p.size/18,bob=Math.sin((p.stroke||0)*2)*k*.25,C=child(node(p.x,p.y,p.z,-p.yaw,0,p.pitch),9.4*k,4.4*k+bob,0);E=C.t.slice();if(p.y>-6)E[1]=Math.max(E[1],p.y+3);const pc=p.pitch-.2;f=[Math.cos(pc)*Math.cos(p.yaw),Math.sin(pc),Math.cos(pc)*Math.sin(p.yaw)]}
  else if($s.OCAM==='chase'&&$s.phase!=='ostyle'){const Z=$s.OZ||1,back=(p.size*7+25)*Z;E=[p.x-Math.cos(p.yaw)*back,p.y+(p.size*2.2+8)*Math.sqrt(Z),p.z-Math.sin(p.yaw)*back];const fl=floorY(E[0],E[2]);if(E[1]<fl+15)E[1]=fl+15}
  else{/* orbit: circle the turtle at any angle and distance; the style screen uses a close, slowly turning orbit */
    const sty=$s.phase==='ostyle',Z=sty?.42:($s.OZ||1),a=p.yaw+($s.OANG||0)+(sty?Math.PI*.8+($s.styleA||0):0),el=sty?.42:($s.OEL??.3),d=(p.size*6+30)*Z;
    E=[p.x-Math.cos(a)*Math.cos(el)*d,p.y+Math.sin(el)*d,p.z-Math.sin(a)*Math.cos(el)*d];const fl=floorY(E[0],E[2]);if(E[1]<fl+15)E[1]=fl+15}
  /* outside cameras stay on the turtle's side of the surface, or the surface would hide it */
  if($s.OCAM!=='eye'||$s.phase==='ostyle'){if(p.y<-6)E[1]=Math.min(E[1],-14);else E[1]=Math.max(E[1],12)}
  if(Math.abs(E[1])<12)E[1]=p.y>-6?12:-12;
  /* outside cameras follow on a critically damped spring: same framing when settled, but no jolts from bumps,
     and the camera glides through the surface when the turtle comes up to breathe instead of popping across */
  if($s.OCAM!=='eye'&&!$s.XR){const now=performance.now(),dt=Math.min(.05,Math.max(0,(now-(CAM.t||now))/1000));CAM.t=now;
    const aim=[E[0]+f[0]*1000,E[1]+f[1]*1000,E[2]+f[2]*1000];
    if(!CAM.p||Math.hypot(CAM.p[0]-E[0],CAM.p[1]-E[1],CAM.p[2]-E[2])>p.size*40+3000||CAM.mode!==$s.OCAM){CAM.p=E.slice();CAM.v=[0,0,0]}
    else{const w=$s.phase==='ostyle'?14:9;for(let i=0;i<3;i++){const x=CAM.p[i]-E[i];CAM.v[i]+=(-w*w*x-2*w*CAM.v[i])*dt;CAM.p[i]+=CAM.v[i]*dt}}
    CAM.mode=$s.OCAM;const fl=floorY(CAM.p[0],CAM.p[2]);if(CAM.p[1]<fl+10)CAM.p[1]=fl+10;
    E=CAM.p.slice();const d=Math.hypot(aim[0]-E[0],aim[1]-E[1],aim[2]-E[2])||1;f=[(aim[0]-E[0])/d,(aim[1]-E[1])/d,(aim[2]-E[2])/d]}
  else CAM.p=null;
  return {E,f}
}
export function ocRender(){
  const XT=$s.XRT,W=XT?XT.vp[2]:glc.width,Hh=XT?XT.vp[3]:glc.height,p=$s.OP,t=OCN.t;if(!XT)gl.viewport(0,0,W,Hh);
  /* in VR the camera is the headset eye, riding at the turtle's own eye position */
  const rig=XT?oceanRig():null,XE=XT?xrEye(rig.o,rig.S):null;
  let {E,f}=ocCamera();if(XE){E=XE.E;f=XE.z.map(v=>-v)}
  const under=E[1]<0,lat=-p.z/UPD,lon=wrapLon(p.x/UPD),al=Math.abs(lat);
  const fwd=XE||OCN.cutCam||($s.OCAM==='eye'&&$s.phase!=='ostyle')?f:[p.x-E[0],p.y-E[1]+p.size-($s.phase==='ostyle'?Math.hypot(p.x-E[0],p.z-E[2])*.62:0),p.z-E[2]],fl=Math.hypot(...fwd),fn=fwd.map(v=>v/fl);
  const eyeCam=!!XE||($s.OCAM==='eye'&&$s.phase!=='ostyle'),fov=eyeCam?1.35:1.15,as=W/Hh,V=XE?axesView(XE.x,XE.y,XE.z,[0,0,0]):lookAt([0,0,0],fn,[0,1,0]),PM=XT?xrProj(XT.P,E[1]<0?.4:2.5,E[1]<0?14000:40000):persp(fov,as,E[1]<0?.4:2.5,E[1]<0?14000:40000),VP=mat4mul(PM,V.m);
  const SF=XT?skyFrame(V,XT.P):{F:V.z.map(v=>-v),tx:Math.tan(fov/2)*as,ty:Math.tan(fov/2)};
  const warm=al<25?1:al<40?.55:.15,surfC=mixc(lin('#1d7a90'),lin('#2a9fb2'),warm),deepC=lin('#05233a'),depthE=Math.max(0,-E[1]);
  SND.lis={x:E[0],y:E[1],z:E[2],yaw:Math.atan2(fn[2],fn[0]),under,upm:100,map:false};
  if(AC&&(OCN.bedT=(OCN.bedT||0)-1)<=0){OCN.bedT=12;const dm=depthE/100,dR=depthAt(lat,lon),bio=biomeAt(lat,lon,dR),hf=Math.max(1,(E[1]-floorY(E[0],E[2]))/100);
    /* open-ocean ambient ~ wind and wave noise; snapping shrimp crackle dominates warm shallow reefs */
    const shr=dR<120&&al<40?(bio==='reef'?60:bio==='rock'||bio==='kelp'||bio==='grass'?52:0)-20*Math.log10(Math.max(1,hf/4)):0;
    if(under){bedSet('rumble',47-Math.min(14,dm*.12));bedSet('slosh',dm<5?45-dm*3:0);bedSet('shrimp',shr);bedSet('surf',0);bedSet('wind',0);bedSet('slap',0)}
    else{bedSet('surf',56);bedSet('wind',al>35?54:48);bedSet('slap',52);bedSet('rumble',0);bedSet('slosh',0);bedSet('shrimp',shr>0?shr-30:0)}}
  if(habitatDue()){const dR2=depthAt(lat,lon);habitatVoices({bio:biomeAt(lat,lon,dR2),hr:Math.floor(OCN.tod??12),temp:al<25?27:al<35?22:al<45?16:9,oyster:dR2<12&&inHab(OYSTER,lat,lon),drum:dR2<30&&inHab(REDDRUM_AREA,lat,lon)})}
  if(SND.wasUnder!==undefined&&SND.wasUnder!==under){snd('splash',[p.x,0,p.z],{size:Math.max(8,p.size*2),vol:-8});if(under)snd('bubbles',[E[0],E[1]-5,E[2]])}SND.wasUnder=under;
  const dReal=depthAt(lat,lon),murk=clamp((dReal<60?(inBox(REEF_BOX,lat,lon)&&Math.abs(lat)<30?.15:.6):dReal<250?.3:0)+(al>32?.45:0),0,1),turb=.85+murk*1.3;
  /* time of day: at night only blue moonlight is left (the eye adapts some of the way) */
  const DK=OCN.dayK??1,NT=1-DK,NC=[.42,.55,.95],dimC=c=>c.map((v,i)=>v*(DK+NT*.13*NC[i]));
  const waterC=dimC(mixc(surfC,lin('#2e6a58'),murk*.55)),fogC=under?waterC:dimC(lin('#b8d6e6')),L=[.3,.85,.4].map(v=>v/Math.hypot(.3,.85,.4));
  const LC=dimC(under?[1.35,1.35,1.28]:[2.3,2.15,1.9]);
  const sky=under?mixc(waterC,dimC([.45,.62,.66]),.45):dimC([.3,.38,.52]),gnd=under?waterC.map(v=>v*.3):dimC([.12,.1,.08]),fd=under?.00026+murk*.0009:.00005;
  /* Beer-Lambert absorption coefficients per metre (red goes first), exp2 haze from suspended particles, and how deep the eye is in real metres */
  const ABS=[.45,.12,.05],fog2=under?.00034+murk*.0005:0,camD=under?localToReal(E[1]):0;
  /* through the turtle's eyes: its colour vision, switching to dim-light vision as sunlight fades with depth; short-sighted above water */
  const eyeV=eyeCam,TV=turtleVision(true,smoothstep2(35,220,camD)),post=eyeV&&!under&&!XT&&postBegin(W,Hh);
  /* daylight fades with depth: about 1% is left at 100 m in clear ocean, little beyond 200 m and none below 1,000 m.
     Murky coastal water dims faster. Eyes adapt (cube-root response), and turtle eyes work in dimmer light than ours */
  /* perceived brightness after the eye adapts: clear and blue through the top few tens of metres, dusky by ~200 m, near black past ~600 m */
  const adapt=under?Math.max(.005,Math.exp(-camD*(1+murk*1.8)/($s.eyes==='human'?115:135))):1,adaptX=(window.__xb||1)*(1+NT*1.5),bio=under?Math.max(smoothstep2(250,700,camD),NT*.5):0;
  gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.clearColor(...fogC.map(v=>Math.pow(Math.min(1,v*1.2*adapt),1/2.2)),1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);$s.curProg=null;$s.curMesh=null;
  {useProg(G3.sky);const su=G3.sky.u;gl.uniform4fv(su.uTV,TV);gl.uniform1f(su.uUnderS,under?1:0);gl.uniform1f(su.uDim,under?adapt:1);gl.bindBuffer(gl.ARRAY_BUFFER,G3.skyb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);$s.curMesh=null;
    gl.uniform3fv(su.uR,V.x);gl.uniform3fv(su.uU,V.y);gl.uniform3fv(su.uF,SF.F);gl.uniform2f(su.uTan,SF.tx,SF.ty);
    gl.uniform3fv(su.uTop,dimC(lin('#3a7cc8')));gl.uniform3fv(su.uHor,fogC);gl.uniform3fv(su.uMoon,L);gl.uniform3fv(su.uLC,LC);gl.uniform1f(su.uNight,NT>.5?1:0);gl.uniform1f(su.uGlowAmt,0);gl.uniform1f(su.uExp,.8);gl.uniform1f(su.uTf,t);
    gl.depthMask(false);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true)}
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,G3.stex);gl.activeTexture(gl.TEXTURE0);
  const off=[((E[0]%10000)+10000)%10000,((E[2]%10000)+10000)%10000];
  const setO=P=>{const u=P.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uL,L);gl.uniform3fv(u.uLC,LC);gl.uniform3fv(u.uSky,sky);gl.uniform3fv(u.uGnd,gnd);gl.uniform3fv(u.uFog,fogC);gl.uniform1f(u.uFogD,fd);gl.uniform3fv(u.uEye,[0,0,0]);
    gl.uniform1i(u.uShadow,1);gl.uniform1f(u.uShOn,0);gl.uniform1f(u.uExp,under?1.3*adapt*adaptX:1.05*(1+NT*1.5));gl.uniform1f(u.uNight,0);gl.uniform1f(u.uSpecies,$s.B.big?1:0);gl.uniform1f(u.uUnder,under?1:0);gl.uniform1f(u.uTurb,turb);gl.uniform1f(u.uSurf,-E[1]);gl.uniform2fv(u.uOff,off);gl.uniform2fv(u.uOffv,off);gl.uniform1f(u.uTf,t);gl.uniform1f(u.uTv,t);
    gl.uniform3fv(u.uAbs,ABS);gl.uniform1f(u.uFog2,fog2);gl.uniform1f(u.uCamD,camD);gl.uniform1f(u.uCost,{'Loggerhead':5,'Green turtle':4,"Kemp's ridley":5,'Olive ridley':6}[$s.B.species]||5);
    gl.uniform1f(u.uBarn,0);gl.uniform1f(u.uAlg,0);gl.uniform4fv(u.uTV,TV)};
  useProg(G3.obj);setO(G3.obj);
  const R=(x,y,z)=>[x-E[0],y-E[1],z-E[2]];
  const vis=(x,z,r)=>{const dx=x-E[0],dz=z-E[2],d=Math.hypot(dx,dz);return d<(under?5200:9000)+r&&(dx*fn[0]+dz*fn[2])>-r-d*.55};
  for(const ch of OCN.chunks.values()){const cx=ch.x0+CS/2,cz=ch.z0+CS/2;if(!vis(cx,cz,CS*.75))continue;const n=node(...R(ch.x0,0,ch.z0));part(ch.terr,n,0,0,0,0,0,0,1,1,1);if(ch.feat)part(ch.feat,n,0,0,0,0,0,0,1,1,1)}
  const jel=[];
  for(const e of OCN.ents){if(!vis(e.cx??e.x,e.cz??e.z,e.sp.L*4))continue;if(e.sp.t==='jelly'||e.sp.t==='plastic'){jel.push(e);continue}
    if(e.mem)for(const m of e.mem)drawEnt(e,m.x,m.y,m.z,m.ph,R,m.yaw,m.pitch,m.roll);else drawEnt(e,e.x,e.y,e.z,e.ph,R,undefined,undefined,e.roll)}
  /* reef residents: drawn only near enough to be seen (small fish vanish in the blue within a few metres) */
  for(const [ms,x,y,z,a] of nestsToDraw())part(ms,node(...R(x,y,z),-a,0,0),0,0,0,0,0,0,1,1,1);
  if(OCN.res)for(const g of OCN.res){const lim=Math.min(2600,g.sp.L*110+400);for(const m of g.mem){const dx=m.x-E[0],dz=m.z-E[2],d=Math.hypot(dx,dz);if(d>lim||(dx*fn[0]+dz*fn[2])<-g.sp.L-d*.55)continue;g.sc=m.sc;drawEnt(g,m.x,m.y,m.z,m.ph,R,m.yaw,m.pitch,m.roll)}}
  drawShips(R,E,under);if(OCN.cutDraw)OCN.cutDraw(R,E,under);
  if(!eyeCam)drawPlayerTurtle(R);
  if(OCN.cutWater)OCN.cutWater();
  if(OCN.cutCam)setO(G3.obj);
  if(OCN.bub)for(const b of OCN.bub)part(G3.bubM,node(...R(b[0],b[1],b[2])),0,0,0,0,0,0,b[3],b[3],b[3],[.8,.95,1],.7,1);
  gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);
  for(const e of jel){if(e.mem){for(const m of e.mem)drawJelly(e,m.x,m.y,m.z,m.ph,R)}else drawJelly(e,e.x,e.y,e.z,e.ph,R)}
  const fxDraw=(pass)=>{if(!OCN.fx||!OCN.fx.length)return;useProg(G3.obj);setO(G3.obj);
    for(const f of OCN.fx){const air=f.k==='drop'||f.k==='mist'||(f.k==='foam'&&!under);if(pass===0?(air&&!under):(!air||under))continue;
      if(Math.hypot(f.x-E[0],f.z-E[2])>4500)continue;const q=f.t/f.T;
      if(f.k==='foam'){const r=f.s0+(f.s1-f.s0)*Math.sqrt(q);part(G3.bubM,node(...R(f.x,under?-1.5:1.5,f.z)),0,0,0,0,0,0,r,.6,r,[1,1,1],.8,(1-q)*(1-q)*(under?.4:.6))}
      else if(f.k==='drop')part(G3.bubM,node(...R(f.x,f.y,f.z)),0,0,0,0,0,0,f.s,f.s*1.3,f.s,[.95,.98,1],.7,.85*(1-q*q))
      else if(f.k==='mist')part(G3.bubM,node(...R(f.x,f.y,f.z)),0,0,0,0,0,0,f.s,f.s,f.s,[1,1,1],.85,.32*(1-q))
      else part(G3.bubM,node(...R(f.x,f.y,f.z)),0,0,0,0,0,0,f.s,f.s,f.s,[.8,.95,1],.7,.8*(1-q*q))}};
  fxDraw(0);
  /* sea surface */
  useProg(G3.osurf);const ou=G3.osurf.u;gl.uniformMatrix4fv(ou.uVP,false,VP);gl.uniform2fv(ou.uOffv,off);gl.uniform2fv(ou.uOff,off);gl.uniform1f(ou.uTv,t);gl.uniform1f(ou.uTf,t);gl.uniform1f(ou.uY,-E[1]);
  gl.uniform1f(ou.uUnder,under?1:0);gl.uniform1f(ou.uFogD,fd);gl.uniform3fv(ou.uFog,fogC.map(v=>v*Math.exp(-depthE*.00025)));gl.uniform3fv(ou.uSkyC,lin('#9cc8ea'));gl.uniform3fv(ou.uSun,[2.2,2.1,1.8]);gl.uniform3fv(ou.uWater,mixc(surfC,deepC,.4));gl.uniform3fv(ou.uL,L);gl.uniform1f(ou.uExp,under?adapt*adaptX:1);gl.uniform1f(ou.uFog2,fog2);gl.uniform4fv(ou.uTV,TV);
  gl.depthMask(true);bindMesh(G3.osm);gl.drawElements(gl.TRIANGLES,G3.osm.n,gl.UNSIGNED_SHORT,0);gl.depthMask(false);
  fxDraw(1);
  if(under){
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    useProg(G3.pts);gl.uniformMatrix4fv(G3.pts.u.uVP,false,VP);gl.uniform1f(G3.pts.u.uLit,Math.min(1,adapt*1.4));gl.uniform1f(G3.pts.u.uBio,bio);gl.uniform1f(G3.pts.u.uTf,t);gl.uniform3f(G3.pts.u.uCam,((E[0]+t*6)%800+800)%800,((E[1]-t*3)%800+800)%800,((E[2])%800+800)%800);
    gl.bindBuffer(gl.ARRAY_BUFFER,G3.ptb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);$s.curMesh=null;gl.drawArrays(gl.POINTS,0,500);
    /* bubbles, silt and detritus kicked up by the turtle */
    if(OCN.pp&&OCN.pp.length){const D=G3.ppData;let n=0;
      for(const q of OCN.pp){if(n>=1800)break;const x=q.x-E[0],y=q.y-E[1],z=q.z-E[2];if(x*x+y*y+z*z>9e6)continue;const o=n*7,u=q.t/q.T;
        D[o]=x;D[o+1]=y;D[o+2]=z;D[o+3]=q.s;D[o+4]=q.a*(q.k===0?1-u*u:Math.min(1,q.t*4)*(1-u));D[o+5]=q.k;D[o+6]=q.w;n++}
      if(n){useProg(G3.pp);const pu=G3.pp.u;gl.uniformMatrix4fv(pu.uVP,false,VP);gl.uniform1f(pu.uPx,Hh*PM[5]/2);gl.uniform1f(pu.uFog2,fog2);
        const aD=G3.ppAD??(G3.ppAD=gl.getAttribLocation(G3.pp.p,'aD'));
        gl.bindBuffer(gl.ARRAY_BUFFER,G3.ppB);gl.bufferData(gl.ARRAY_BUFFER,D.subarray(0,n*7),gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.enableVertexAttribArray(aD);gl.vertexAttribPointer(aD,4,gl.FLOAT,false,28,12);$s.curMesh=null;
        gl.drawArrays(gl.POINTS,0,n);gl.disableVertexAttribArray(aD)}}
    /* volumetric light shafts: sunlight refracted at the surface (Snell, n=1.33) scattering in the water; strongest looking towards the sun, fading with depth */
    {const amt=1.05*Math.exp(-camD/12)*(1-murk*.5)*adapt;if(amt>.01){const sn=[-L[0]/1.33,-L[1],-L[2]/1.33],sl=Math.hypot(...sn);
      useProg(G3.rays);const ru=G3.rays.u;gl.uniform3fv(ru.uR,V.x);gl.uniform3fv(ru.uU,V.y);gl.uniform3fv(ru.uF,SF.F);gl.uniform2f(ru.uTan,SF.tx,SF.ty);
      gl.uniform3fv(ru.uS,sn.map(v=>v/sl));gl.uniform3fv(ru.uLC,LC);gl.uniform1f(ru.uTf,t);gl.uniform1f(ru.uAmt,amt);
      gl.disable(gl.DEPTH_TEST);gl.blendFunc(gl.ONE,gl.ONE);gl.bindBuffer(gl.ARRAY_BUFFER,G3.skyb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);$s.curMesh=null;
      gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}}
    /* hydrophone: each sound leaves expanding rings where it came from */
    if(OCN.hydro&&OCN.pings&&OCN.pings.length){useProg(G3.obj);setO(G3.obj);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
      for(const q of OCN.pings){const dx=q.x-E[0],dy=q.y-E[1],dz=q.z-E[2],d=Math.hypot(dx,dy,dz);if(d>9000)continue;const base=Math.max(25,d*.05),c=pingCol(q.kind);
        for(let i=0;i<3;i++){const u=q.t*.9-i*.28;if(u<0||u>1.6)continue;const r=base*(.3+u*2.2),a=(1-u/1.6)*(1-q.t/6)*.85;
          part(G3.ringM,node(dx,dy,dz,Math.atan2(-dx,-dz),0,0),0,0,0,0,0,0,r,r,r*.6,c,1,a)}}
      gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)}
  }
  gl.disable(gl.BLEND);gl.depthMask(true);
  /* head out of the water: the same rigid lens that focuses underwater leaves the turtle short-sighted in air */
  if(post)postEnd(.4,14000,60,1500,Hh*.014);
  if(eyeCam){gl.clear(gl.DEPTH_BUFFER_BIT);useProg(G3.obj);setO(G3.obj);gl.uniformMatrix4fv(G3.obj.u.uVP,false,mat4mul(XT?xrProj(XT.P,.02,500):persp(2.05,as,.02,500),V.m));drawPlayerTurtle(R,true)}
  G3.cam=XT?{VP,E,rel:true,origin:rig.o,S:rig.S}:null;
  if(XT)return;
  /* overlay */
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,cw,ch);
  for(const e of OCN.ents)if(e.chasing){const dx=e.x-p.x,dz=e.z-p.z,rel=angDiff(Math.atan2(dz,dx),p.yaw);if(Math.abs(rel)<.45&&$s.OCAM==='eye')continue;
    const sx=Math.sin(rel),sy2=-Math.cos(rel),m=Math.min(cw/2/Math.max(Math.abs(sx),.01),ch/2/Math.max(Math.abs(sy2),.01))-46,pulse=.6+.4*Math.sin(t*10);
    ctx.save();ctx.translate(cw/2+sx*m,ch/2+sy2*m);ctx.rotate(Math.atan2(sy2,sx));ctx.fillStyle=`rgba(255,90,70,${pulse})`;ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(-8,-14);ctx.lineTo(-2,0);ctx.lineTo(-8,14);ctx.closePath();ctx.fill();ctx.restore()}
  /* when zoomed out, a small marker keeps your own turtle easy to find */
  if(!eyeCam&&$s.phase==='ocean'){const q=R(p.x,p.y+p.size*.9,p.z),c=[0,1,2,3].map(i=>VP[i]*q[0]+VP[4+i]*q[1]+VP[8+i]*q[2]+VP[12+i]);
    if(c[3]>0){const sx=(c[0]/c[3]*.5+.5)*cw,sy=(1-(c[1]/c[3]*.5+.5))*ch,px=p.size/c[3]*ch/(2*Math.tan(fov/2));
      if(px<26){const a=clamp((26-px)/14,0,1)*.9;ctx.save();ctx.globalAlpha=a;ctx.fillStyle='#ffd27a';ctx.strokeStyle='rgba(6,21,43,.8)';ctx.lineWidth=3;ctx.font='600 13px Fredoka,sans-serif';ctx.textAlign='center';
        ctx.beginPath();ctx.moveTo(sx,sy-6);ctx.lineTo(sx-7,sy-16);ctx.lineTo(sx+7,sy-16);ctx.closePath();ctx.stroke();ctx.fill();ctx.strokeText('You',sx,sy-21);ctx.fillText('You',sx,sy-21);ctx.restore()}}}
  /* hydrophone direction cues: arrows at the screen edge point towards sounds you can't see */
  if(OCN.hydro&&OCN.pings){const yawC=Math.atan2(fn[2],fn[0]);for(const q of OCN.pings){if(q.t>1.6)continue;const rel=angDiff(Math.atan2(q.z-E[2],q.x-E[0]),yawC);if(Math.abs(rel)<.5)continue;
    const sx=Math.sin(rel),sy2=-Math.cos(rel),m=Math.min(cw/2/Math.max(Math.abs(sx),.01),ch/2/Math.max(Math.abs(sy2),.01))-40,c=pingCol(q.kind),a=(1-q.t/1.6)*.9;
    ctx.save();ctx.translate(cw/2+sx*m,ch/2+sy2*m);ctx.rotate(Math.atan2(sy2,sx));ctx.strokeStyle=`rgba(${c.map(v=>Math.round(v*255)).join(',')},${a})`;ctx.lineWidth=3;
    for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(-14,0,8+k*7,-.6,.6);ctx.stroke()}ctx.restore()}}
  const vg=ctx.createRadialGradient(cw/2,ch/2,Math.min(cw,ch)*.35,cw/2,ch/2,Math.max(cw,ch)*.75);vg.addColorStop(0,'rgba(0,10,20,0)');vg.addColorStop(1,`rgba(0,10,20,${under?.45:.2})`);ctx.fillStyle=vg;ctx.fillRect(0,0,cw,ch);
  if(OCN.flash>0){ctx.fillStyle=`rgba(200,40,30,${OCN.flash*.5})`;ctx.fillRect(0,0,cw,ch)}
  if($s.OP.air<25&&under){ctx.fillStyle=`rgba(0,0,0,${(1-$s.OP.air/25)*.45})`;ctx.fillRect(0,0,cw,ch)}
  if($s.ODRIFT){ctx.fillStyle='rgba(255,255,255,.08)';ctx.fillRect(0,0,cw,ch)}
  if(joy){ctx.strokeStyle='rgba(255,255,255,.35)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(joy.ox,joy.oy,45,0,TAU);ctx.stroke();const dx=joy.x-joy.ox,dy=joy.y-joy.oy,d=Math.hypot(dx,dy),k=d>45?45/d:1;ctx.fillStyle='rgba(255,255,255,.4)';ctx.beginPath();ctx.arc(joy.ox+dx*k,joy.oy+dy*k,18,0,TAU);ctx.fill()}
}
function drawEnt(e,x,y,z,ph,R,yw,pt,rl){
  const sp=e.sp,m=speciesMesh(e.id),s=e.sc,sw=Math.sin(ph*(e.chasing?2:1)),n=node(...R(x,y,z),-(yw===undefined?e.yaw:yw),rl||0,pt===undefined?e.pitch:pt);
  if(m.turtle){const k=sp.L/18,U=G3.obj.u;gl.uniform1f(U.uSpecies,sp.H&&sp.H.big?1:0);gl.uniform1f(U.uCost,sp.H&&sp.H.ridged?5:4);part(m.body,n,0,0,0,0,0,0,k,k,k);for(const sd of [-1,1]){const a=sd*(1.7-sw*.6);part(m.ff,n,3*k,-.3*k,sd*4.6*k,-a,sd*sw*.4,0,k,k,k);part(m.fr,n,-6.3*k,-.5*k,sd*3.4*k,-sd*2.55,0,0,k,k,k)}gl.uniform1f(U.uSpecies,$s.B.big?1:0);gl.uniform1f(U.uCost,{'Loggerhead':5,'Green turtle':4,"Kemp's ridley":5,'Olive ridley':6}[$s.B.species]||5);return}
  if(sp.t==='ray'){part(m.body,n,0,0,0,0,0,0,s,s,s);const fl=Math.sin(ph*.8)*.35;part(m.wing,n,0,0,sp.L*.12*s,0,-fl,0,s,s,s);part(m.wing,n,0,0,-sp.L*.12*s,0,fl,0,s,s,-s);return}
  if(m.mam){const w=Math.sin(ph*m.rate*(e.chasing?1.6:1)),air=e.st==='air'||e.st==='breach';
    part(m.body,n,0,0,0,0,0,w*.03*(air?.3:1),s,s,s);part(m.tail,n,m.tailX*s,0,0,0,0,w*(air?.12:.34),s,s,s);
    if(m.ff)for(const sd of [-1,1])part(m.ff,n,m.ffX*s,m.ffY*s,sd*m.ffZ*s,0,sd*(Math.sin(ph*m.rate*.8)*.55-.2),0,s,s,s*sd);return}
  part(m.body,n,0,0,0,sw*.04,0,0,s,s,s);
  if(m.tail){if(m.flukes)part(m.tail,n,m.tailX*s,0,0,0,0,sw*.3,s,s,s);else part(m.tail,n,m.tailX*s,0,0,sw*.4,0,0,s,s,s)}
}
function drawJelly(e,x,y,z,ph,R){const m=speciesMesh(e.id),s=e.sc,pu=1+Math.sin(ph*1.6)*.12;part(m.body,node(...R(x,y,z),e.yaw*.2,0,e.sp.t==='plastic'?Math.sin(ph*.4)*.6:0),0,0,0,0,0,0,s*pu,s/pu,s*pu,null,e.sp.t==='plastic'?.15:.35,e.sp.t==='plastic'?.75:.6)}
function drawPlayerTurtle(R,eye){const p=$s.OP,k=p.size/18,ph=$s.ODRIFT?OCN.t*2:p.sleep?OCN.t*.3:(p.stroke||0),f=Math.sin(ph),n=child(node(...R(p.x,p.y,p.z),-p.yaw,0,p.pitch),0,0,0,0,(p.roll||0)*(eye?.35:1),0),ws=eye&&ch>cw?.5:1,fx=eye?5:3,sweep=eye?1.25:.95;
  const U=G3.obj.u,rest=OCN.cutRest||0;
  gl.uniform1f(U.uBarn,p.barn||0);gl.uniform1f(U.uAlg,OCN.cutClean||p.alg||0);lookUniforms(U,p.look,stageOf(p));if(!eye)part(G3.turtle,n,0,0,0,0,0,0,k,k,k);lookReset(U);gl.uniform1f(U.uBarn,0);gl.uniform1f(U.uAlg,0);
  /* figure-eight front flipper stroke: flap (sin), fore-aft sweep (sin 2φ), and feathering (cos) so the blade cuts edge-on on the recovery */
  const tuck=p.sleep?.7:1,sw2=Math.sin(ph*2)*.22*tuck,fea=Math.cos(ph)*.45*tuck,yawR=(p.roll||0);
  for(const s of [-1,1]){const a=s*(1.5-f*sweep*tuck*(1-rest)+rest*.48);part(G3.flipF,n,fx*k,(eye?-1.1:-.3)*k,s*(eye?5.6:4.6)*k*ws,-a+sw2*s*(1-rest),s*f*.85*tuck*(1-rest),(-.1+fea*.4)*(1-rest)+.064*rest,k,k,k*ws);
    if(!eye)part(G3.flipR,n,-6.3*k,-.5*k,s*3.4*k,-s*(2.5+f*.25*(1-rest))+yawR*.6,s*Math.sin(ph+1)*.12*(1-rest),rest*.1,k,k,k)}}

/* ---------- HUD ---------- */
export function ocHud(){
  const p=$s.OP,set=(id,v,low)=>{const el=$(id);el.style.width=clamp(v,0,100)+'%';el.parentNode.classList.toggle('tired',v<(low||25))};
  set('oFood',p.food);set('oAir',p.air,30);set('oHp',p.hp,35);set('oEn',p.en,15);
  {const DL=diveLimits(p),z=localToReal(Math.min(0,p.y));set('oDepth',z/DL.m*100,0);$('oDepth').parentNode.classList.toggle('deep',z>DL.r);$('oDepth').parentNode.classList.toggle('danger',z>DL.m*.9);$('oDepthL').textContent=`${Math.round(z)} m`}
  set('oWarm',clamp((p.Tb-8)/20,0,1)*100,40);set('oShell',100-Math.min(100,((p.alg||0)+(p.barn||0))/1.2*100),45);
  const lat=-p.z/UPD,lon=wrapLon(p.x/UPD),dReal=depthAt(lat,lon);
  const txt=`${OCN.place||''} · ${fmtLL(lat,lon)} · ${Math.round(localToReal(Math.min(0,p.y)))} m down · seafloor ${dReal>.5?Math.round(dReal).toLocaleString()+' m':'shore'} · ${fmtAge(p)} · ${STAGES[stageOf(p)].toLowerCase()} ${p.size.toFixed(1)} cm · ${(()=>{const h=OCN.tod??9,H=Math.floor(h),M=Math.floor((h-H)*60);return `${(H+11)%12+1}:${String(M).padStart(2,'0')} ${H<12?'am':'pm'}`})()} · water ${(OCN.Tw??0).toFixed(0)} °C, you ${(p.Tb??0).toFixed(0)} °C${$s.ODRIFT?' · drifting':''}${p.sleep?' · asleep':''}${OCN.cleaning?' · being cleaned':''}`;
  if(txt!==OCN.lastHud){OCN.lastHud=txt;$('oInfo').textContent=txt}
}

/* ---------- world map ---------- */
export const WM={lon:0,lat:0,z:3};
export function wmOpen(){if(!OCN.active)return;$s.phase='omap';$('wmap').classList.remove('hidden');WM.lat=-$s.OP.z/UPD;WM.lon=wrapLon($s.OP.x/UPD);WM.z=Math.max(WM.z,2);wmDraw()}
export function wmClose(){$('wmap').classList.add('hidden');$s.phase='ocean';$s.last=performance.now()}
export function wmDraw(){
  const c=$('wmc'),r=c.getBoundingClientRect(),d=Math.min(2,window.devicePixelRatio||1);c.width=r.width*d;c.height=r.height*d;const g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);
  const Wc=r.width,Hc=r.height,ppd=WM.z*Wc/360,X=lo=>Wc/2+(lo-WM.lon)*ppd,Y=la=>Hc/2-(la-WM.lat)*ppd;
  g.fillStyle='#0a2a44';g.fillRect(0,0,Wc,Hc);g.imageSmoothingEnabled=WM.z<6;
  for(const k of [-360,0,360]){const x0=X(-180+k),y0=Y(90);g.drawImage(WD.mapImg,x0,y0,360*ppd,180*ppd)}
  g.strokeStyle='rgba(255,255,255,.12)';g.lineWidth=1;const step=WM.z>8?5:WM.z>3?10:30;
  for(let lo=-180;lo<=180;lo+=step){g.beginPath();g.moveTo(X(lo),0);g.lineTo(X(lo),Hc);g.stroke()}for(let la=-90;la<=90;la+=step){g.beginPath();g.moveTo(0,Y(la));g.lineTo(Wc,Y(la));g.stroke()}
  g.strokeStyle='rgba(255,255,255,.45)';g.fillStyle='rgba(255,255,255,.45)';const cs=WM.z>6?2:WM.z>2.5?4:8;
  for(let la=-70;la<=70;la+=cs)for(let lo=-180;lo<180;lo+=cs){if(depthAt(la,lo)<200)continue;const [u,v]=currentAt(la,lo),m=Math.hypot(u,v);if(m<.08)continue;const x=X(lo),y=Y(la);if(x<-10||x>Wc+10||y<-10||y>Hc+10)continue;
    const L=Math.min(1,m*1.4)*cs*ppd*.45,ux=u/m,uy=-v/m;g.globalAlpha=.25+Math.min(.5,m*.6);g.beginPath();g.moveTo(x-ux*L/2,y-uy*L/2);g.lineTo(x+ux*L/2,y+uy*L/2);g.stroke();
    g.beginPath();g.moveTo(x+ux*L/2,y+uy*L/2);g.lineTo(x+ux*L/2-ux*4-uy*3,y+uy*L/2-uy*4+ux*3);g.lineTo(x+ux*L/2-ux*4+uy*3,y+uy*L/2-uy*4-ux*3);g.fill()}
  g.globalAlpha=1;g.font='600 13px Nunito, sans-serif';g.textAlign='left';
  const OCL=[['Atlantic Ocean',30,-40],['Pacific Ocean',10,-150],['Pacific Ocean',0,170],['Indian Ocean',-20,75],['Southern Ocean',-62,20],['Arctic Ocean',80,0],['Caribbean Sea',15,-75],['Sargasso Sea',30,-55],['Mediterranean',36,18],['Coral Sea',-15,155],['Gulf of Mexico',25,-91]];
  g.fillStyle='rgba(220,240,255,.55)';for(const [n,la,lo] of OCL){if(WM.z<1.5&&n.length>14&&!n.includes('Ocean'))continue;g.fillText(n,X(lo),Y(la))}
  const trail=OCN.trail;g.strokeStyle='#ffd27a';g.lineWidth=2;g.beginPath();trail.forEach(([la,lo],i)=>{const x=X(lo),y=Y(la);if(i&&Math.abs(lo-trail[i-1][1])>180)g.moveTo(x,y);else i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke();
  for(const b of BEACHES){const [la,lo]=BEACH_GEO[b.id];const x=X(lo),y=Y(la);g.fillStyle='#ffb070';g.beginPath();g.arc(x,y,4,0,TAU);g.fill();if(WM.z>3){g.fillStyle='#fff';g.fillText(b.name,x+7,y+4)}}
  mapHuman(g,X,Y,ppd);
  for(const nm of NAMED){const x=X(nm.lon),y=Y(nm.lat),found=OCN.disc.find(d=>d.n===nm.n);g.fillStyle=found?'#7dffb0':'rgba(255,255,255,.6)';g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillRect(-3.5,-3.5,7,7);g.restore();if(WM.z>5){g.fillStyle='rgba(255,255,255,.85)';g.fillText(nm.n,x+7,y+4)}}
  for(const dd of OCN.disc){if(NAMED.find(n=>n.n===dd.n))continue;const x=X(dd.lon),y=Y(dd.lat);g.fillStyle='#7dffb0';g.beginPath();g.arc(x,y,3,0,TAU);g.fill()}
  const pl=-$s.OP.z/UPD,plo=wrapLon($s.OP.x/UPD),px=X(plo),py=Y(pl);g.save();g.translate(px,py);g.rotate($s.OP.yaw);g.fillStyle='#fff';g.strokeStyle='#0b2440';g.lineWidth=2;g.beginPath();g.moveTo(11,0);g.lineTo(-7,-7);g.lineTo(-3,0);g.lineTo(-7,7);g.closePath();g.fill();g.stroke();g.restore();
  g.strokeStyle='rgba(255,255,255,.7)';g.beginPath();g.arc(px,py,14+3*Math.sin(performance.now()/300),0,TAU);g.stroke();
  const reg=regionAt(pl,plo);$('wmInfo').innerHTML=WM.sel?WM.sel:`<b>You are here:</b> ${esc(placeName(pl,plo,reg))}<br>${fmtLL(pl,plo)} · ${fmtAge($s.OP)} · ${Math.round($s.OP.dist).toLocaleString()} km travelled · ${OCN.disc.length} discoveries<br><span class="dim2">Arrows show surface currents. Orange: nesting beaches. Diamonds: famous sites (green once discovered). Dashed: shipping lanes. White: bridges, dotted: tunnels. Orange: oil and gas fields. Pale blue: wind farms (zoom in).</span>`;
}
export function wmPick(cx,cy){const c=$('wmc'),r=c.getBoundingClientRect(),ppd=WM.z*r.width/360,lo=wrapLon(WM.lon+(cx-r.left-r.width/2)/ppd),la=clamp(WM.lat-(cy-r.top-r.height/2)/ppd,-89,89);
  const d=depthAt(la,lo),reg=regionAt(la,lo),[u,v]=currentAt(la,lo),sp=Math.hypot(u,v);
  WM.sel=`<b>${esc(placeName(la,lo,reg))}</b> · ${fmtLL(la,lo)}<br>${d>.5?'Depth about '+Math.round(d).toLocaleString()+' m':'Land'}${sp>.1&&d>.5?' · current toward the '+['east','northeast','north','northwest','west','southwest','south','southeast'][((Math.round(Math.atan2(v,u)/(Math.PI/4))%8)+8)%8]:''}<br><span class="dim2">${esc(REGIONS[reg].f)}</span>`;wmDraw()}
