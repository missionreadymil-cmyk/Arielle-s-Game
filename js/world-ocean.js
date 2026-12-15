/* First Tide - world-ocean.js
   Open-ocean world: raster build from geography, depth/currents/biomes, streaming chunk manager and features, life spawning, home ranges, schools and bait balls, leaps/breaches/glides, splash FX and creature AI. */
import { $s } from './state.js';
import { BANKS, DEEP_LIFE, HOTSPOTS, KELP_BOX, LANDP, LIFE, NAMED, REEF_BOX, REGIONS, RIDGES, SARG_BOX, SHELVES, SPECIES, TAU, TRENCHES, UPD, angDiff, clamp, fbm2, ihash, inBox, rnd, rngS, sstep, vnoise, wrapLon } from './config.js';
import { G3, LEAF, SPHL, SPHQ, addTo, bake, batch, deform, gl, lin, loft, mixc, normals, ring, rot3 } from './engine-webgl.js';
import { arch, rock, vent, wreck } from './meshes.js';
import { SND, snd, voiceTick } from './audio-vox.js';
import { humanFeatures } from './human.js';
import { habitatFeatures } from './habitats.js';
import { reefColony, seabedLife, sfGallery } from './seafloor.js';
import { STRAITS } from './human-data.js';
import { eatReward, ocHurt } from './turtle-biology.js';
import { ocTip } from './main.js';

export const WD={ok:false};
export function worldBuild(){
  if(WD.ok)return;
  const W=1440,H=720,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{willReadFrequently:true});
  const P=(lon,lat)=>[(lon+180)*4,(90-lat)*4];
  const fillPolys=(L)=>{for(const poly of L){g.beginPath();for(let i=0;i<poly.length;i+=2){const [x,y]=P(poly[i],poly[i+1]);i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.fill()}};
  const read=()=>{const d=g.getImageData(0,0,W,H).data,o=new Float32Array(W*H);for(let i=0;i<W*H;i++)o[i]=d[i*4]/255;return o};
  const clear=()=>{g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H)};
  clear();g.fillStyle='#fff';fillPolys(LANDP);const landF=read();
  const land=new Uint8Array(W*H);for(let i=0;i<W*H;i++)land[i]=landF[i]>.5?1:0;
  const line=(pts,ws)=>{for(const [w,a] of ws){g.strokeStyle=`rgba(255,255,255,${a})`;g.lineWidth=w;g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach(([lo,la],i)=>{const [x,y]=P(lo,la);i?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()}};
  clear();for(const r of RIDGES)line(r,[[48,.08],[32,.12],[18,.2],[8,.35]]);const ridge=read();
  clear();for(const r of TRENCHES)line(r,[[20,.15],[10,.35],[4,.6]]);const trench=read();
  clear();for(const [lo,la,r] of HOTSPOTS){const [x,y]=P(lo,la),R=r*5,gr=g.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,'rgba(255,255,255,1)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(x-R,y-R,R*2,R*2)}const hot=read();
  const soft=(L)=>{clear();g.fillStyle='#fff';fillPolys(L);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=6;for(const poly of L){g.beginPath();for(let i=0;i<poly.length;i+=2){const [x,y]=P(poly[i],poly[i+1]);i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.stroke()}return read()};
  const banks=soft(BANKS),shelves=soft(SHELVES);
  const INF=1e6,dO=new Float32Array(W*H),dL=new Float32Array(W*H);
  for(let i=0;i<W*H;i++){dO[i]=land[i]?0:INF;dL[i]=land[i]?INF:0}
  const cham=d=>{const S2=1.414;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;let v=d[i];if(v===0)continue;const xl=(x-1+W)%W;v=Math.min(v,d[y*W+xl]+1);if(y>0)v=Math.min(v,d[i-W]+1,d[(y-1)*W+xl]+S2,d[(y-1)*W+(x+1)%W]+S2);d[i]=v}
    for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;let v=d[i];if(v===0)continue;const xr=(x+1)%W;v=Math.min(v,d[y*W+xr]+1);if(y<H-1)v=Math.min(v,d[i+W]+1,d[(y+1)*W+xr]+S2,d[(y+1)*W+(x-1+W)%W]+S2);d[i]=v}};
  cham(dO);cham(dL);
  const dep=new Float32Array(W*H);
  for(let y=0;y<H;y++){const lat=90-(y+.5)/4,cl=Math.cos(lat*Math.PI/180);for(let x=0;x<W;x++){const i=y*W+x;
    if(land[i]){dep[i]=-(3+Math.min(60,dL[i]*7));continue}
    const km=dO[i]*27.8*(.45+.55*cl);
    let d=km<55?6+km*1.9:km<240?110+(3790)*sstep(55,240,km):3900+700*vnoise(x*.05,y*.05);
    if(d>1500)d-=ridge[i]*Math.min(d-1400,2300);
    d+=trench[i]*Math.min(1,d/3000)*7000;
    d=d*(1-hot[i]*.93);
    if(shelves[i]>0)d=d+(Math.min(d,30+50*(1-shelves[i]))-d)*Math.min(1,shelves[i]*1.6);
    if(banks[i]>0)d=d+(Math.min(d,12+22*(1-banks[i]))-d)*Math.min(1,banks[i]*1.6);
    dep[i]=Math.max(1.5,d)}}
  Object.assign(WD,{ok:true,W,H,land,dep,hot,trench,ridge});
  /* currents on a 2-degree grid: trade-wind and westerly bands, Antarctic circumpolar flow, western boundary currents */
  const CW=180,CH=90,cu=new Float32Array(CW*CH),cv=new Float32Array(CW*CH);
  const landAtD=(la,lo)=>{const x=Math.floor((wrapLon(lo)+180)*4),y=clamp(Math.floor((90-la)*4),0,H-1);return land[y*W+((x%W)+W)%W]};
  for(let j=0;j<CH;j++){const la=89-j*2;for(let i=0;i<CW;i++){const lo=-179+i*2,al=Math.abs(la);
    let u=0,v=0;
    if(al<18)u-=.35*Math.cos(al/18*Math.PI/2);
    if(al>30&&al<55)u+=.3*Math.sin((al-30)/25*Math.PI);
    if(la<-40&&la>-65)u+=.8*sstep(-40,-52,la)*(1-sstep(-60,-66,la));
    if(al>5&&al<45){let wl=0,el=0;for(let k=1;k<=4;k++){if(landAtD(la,lo-k*2))wl=wl||k;if(landAtD(la,lo+k*2))el=el||k}
      if(wl&&!landAtD(la,lo)){const s=(5-wl)/4;v+=Math.sign(la)*.9*s;if(la>30&&la<42&&lo<-60&&lo>-82)u+=.5*s}
      if(el&&!landAtD(la,lo)){const s=(5-el)/4;v-=Math.sign(la)*.35*s}}
    cu[j*CW+i]=u;cv[j*CW+i]=v}}
  WD.cu=cu;WD.cv=cv;WD.CW=CW;WD.CH=CH;
  /* map base image */
  const im=g.createImageData(W,H);
  for(let i=0;i<W*H;i++){const d=dep[i],lat=90-(Math.floor(i/W)+.5)/4;let r,gg,b;
    if(land[i]){const al=Math.abs(lat);if(al>66||(lat<-60)){r=232;gg=236;b=240}else if(al<23){r=96;gg=128;b=72}else{r=150;gg=146;b=104}const k=Math.min(1,-d/40);r*=1-.25*k;gg*=1-.25*k;b*=1-.25*k}
    else{const t=Math.min(1,Math.log(1+d/20)/Math.log(1+6000/20));r=110*(1-t)+10*t;gg=200*(1-t)+40*t;b=215*(1-t)+90*t;if(d<30){r=150;gg=222;b=222}}
    im.data[i*4]=r;im.data[i*4+1]=gg;im.data[i*4+2]=b;im.data[i*4+3]=255}
  g.putImageData(im,0,0);
  g.strokeStyle='rgba(30,40,40,.6)';g.lineWidth=1;for(const poly of LANDP){if(poly.length>200)continue;}
  WD.mapImg=c;
}
function sampleGrid(arr,lat,lon){const W=WD.W,H=WD.H,fx=(wrapLon(lon)+180)*4-.5,fy=(90-lat)*4-.5,x0=Math.floor(fx),y0=clamp(Math.floor(fy),0,H-2),tx=fx-x0,ty=clamp(fy-y0,0,1);
  const xa=((x0%W)+W)%W,xb=(xa+1)%W,a=arr[y0*W+xa],b=arr[y0*W+xb],c=arr[(y0+1)*W+xa],d=arr[(y0+1)*W+xb];return a+(b-a)*tx+(c-a)*ty+(a-b-c+d)*tx*ty}
/* the world grid is ~28 km per cell, which closes narrow real straits; carve them back with their real width and depth */
const STR=STRAITS.map(st=>{const la=st.pts.map(q=>q[0]),lo=st.pts.map(q=>q[1]),pad=st.w/111;return {...st,b:[Math.min(...la)-pad,Math.max(...la)+pad,Math.min(...lo)-pad*1.5,Math.max(...lo)+pad*1.5]}});
function straitDepth(lat,lon){let best=0;for(const st of STR){const b=st.b;if(lat<b[0]||lat>b[1]||lon<b[2]||lon>b[3])continue;const kx=111*Math.cos(lat*Math.PI/180),h=st.w/2;
  for(let i=0;i<st.pts.length-1;i++){const [a0,o0]=st.pts[i],[a1,o1]=st.pts[i+1],ax=(o1-o0)*kx,ay=(a1-a0)*111,px=(lon-o0)*kx,py=(lat-a0)*111,l2=ax*ax+ay*ay||1,t=Math.max(0,Math.min(1,(px*ax+py*ay)/l2)),d=Math.hypot(px-ax*t,py-ay*t);
    if(d<h)best=Math.max(best,st.d*Math.sqrt(1-(d/h)**2))}}return best}
export const depthAt=(lat,lon)=>{const d=sampleGrid(WD.dep,lat,lon);return d>=60?d:Math.max(d,straitDepth(lat,lon))};
export function currentAt(lat,lon){const fx=(wrapLon(lon)+179)/2,fy=(89-lat)/2,x0=Math.floor(fx),y0=clamp(Math.floor(fy),0,WD.CH-2),tx=fx-x0,ty=clamp(fy-y0,0,1),CW=WD.CW;
  const s=(A)=>{const xa=((x0%CW)+CW)%CW,xb=(xa+1)%CW,a=A[y0*CW+xa],b=A[y0*CW+xb],c=A[(y0+1)*CW+xa],d=A[(y0+1)*CW+xb];return a+(b-a)*tx+(c-a)*ty+(a-b-c+d)*tx*ty};return [s(WD.cu),s(WD.cv)]}
const realToLocal=m=>m>=0?-100*(3.2+6.6*Math.log(1+m/12)):100*(.3+Math.min(6,-m*.12));
export function floorY(x,z){
  const lat=-z/UPD,lon=x/UPD,d=depthAt(lat,lon);let h=realToLocal(d);
  h+=(fbm2(x*.0012,z*.0012,3)-.5)*150+(vnoise(x*.012,z*.012)-.5)*22;
  if(d>150&&d<3200){const c=1-Math.abs(fbm2(x*.0004+7,z*.0004,3)*2-1);h-=Math.pow(c,6)*1100}
  /* rocky outcrops: lumpy, not smooth domes */
  const ro=fbm2(x*.0018+3,z*.0018,3),rk=ro>.58?sstep(.58,.8,ro):0;if(rk>0)h+=rk*(d<60?170:260)+rk*(vnoise(x*.021,z*.021)-.5)*50;
  /* shallow sand is never flat: low dunes a few metres apart, crests drifting with the swell's direction */
  if(d>.5&&d<45&&rk<.6){const wd=vnoise(x*.0001,z*.0001)*3,u=x*Math.cos(wd)+z*Math.sin(wd)+(vnoise(x*.002,z*.002)-.5)*260,amp=(.5+vnoise(x*.0009+5,z*.0009))*30*(1-rk/.6)*sstep(.5,3,d);
    h+=(Math.pow(.5+.5*Math.sin(u/340*TAU),1.6)-.38)*amp}
  return h;
}
export function biomeAt(lat,lon,d){const al=Math.abs(lat);
  if(d<=.5)return 'land';
  if(d<50&&al<30&&(inBox(REEF_BOX,lat,lon)&&fbm2(lon*2.2,lat*2.2,3)>.42))return 'reef';
  if(d<42&&inBox(KELP_BOX,lat,lon))return 'kelp';
  if(d<16&&al<35)return 'grass';
  if(d<220)return al>38?'coldshelf':'sand';
  return 'deep'}
function sargDensity(lat,lon){let m=0;for(const b of SARG_BOX)if(lon>=b[0]&&lon<=b[1]&&lat>=b[2]&&lat<=b[3])m=Math.max(m,b[4]);return m}
export function regionAt(lat,lon){const Bx=(a,b,c,d)=>lon>=a&&lon<=b&&lat>=c&&lat<=d;
  if(lat>66)return 'arctic';if(lat<-56)return 'south';
  if(Bx(-98,-81,18,31))return 'gulfmex';
  if(Bx(-89,-59,8,23.5)||Bx(-82,-74,23.5,27))return 'carib';
  if(Bx(-75,-30,20,40)||Bx(-81,-60,27,40))return 'sargasso';
  if(Bx(-6,36.5,30,46))return 'med';
  if(Bx(32,44,12,30))return 'red';
  if(Bx(-80,0,40,66)||Bx(-30,12,35,66))return 'natl';
  if(Bx(-60,15,-10,20))return 'tatl';
  if(Bx(-70,20,-56,-10))return 'satl';
  if(Bx(142,160,-28,-9))return 'gbr';
  if(Bx(95,141,-11,20))return 'ctri';
  if(Bx(-162,-153,17,24))return 'haw';
  if(Bx(-130,-110,22,50))return 'cali';
  if(Bx(-110,-75,-20,22))return 'etpac';
  if(Bx(20,100,-56,30))return 'indo';
  if(Bx(120,180,10,45)||Bx(100,125,20,40))return 'wpac';
  if(lat>20&&(lon>140||lon<-110))return 'npac';
  if(lon>140||lon<-70)return 'spac';
  return 'open'}
export function placeName(lat,lon,reg){
  const [u,v]=currentAt(lat,lon);
  if(reg==='sargasso'&&((lon<-60&&lat<40&&v>.45)||(lon<-74&&lat<37)))return 'Gulf Stream';
  if(reg==='wpac'&&lon>125&&lon<145&&lat>24&&lat<36&&v>.4)return 'Kuroshio Current';
  if(reg==='indo'&&lon>25&&lon<38&&lat<-24&&lat>-38)return 'Agulhas Current';
  if(reg==='gbr'&&lon>150&&lat<-25)return 'East Australian Current';
  return REGIONS[reg].n;
}

/* ---------- streaming world: chunks appear as you approach ---------- */
export const OCN={active:false,chunks:new Map(),ents:[],meshes:null,tips:{},vents:[],t:0};
export const CS=2400,CG=32;
/* OP, OCAM, ODRIFT -> state.js ($s) */
export function delMesh(m){if(!m)return;for(const b of ['vb','nb','cb','mb','ib'])if(m[b])gl.deleteBuffer(m[b]);const i=G3.owned.indexOf(m);if(i>=0)G3.owned.splice(i,1)}
function chunkBuild(ci,cj){
  const x0=ci*CS,z0=cj*CS,n=CG+1,st=CS/CG,P=[],N=[],C=[],I=[],M=[],hs=new Float64Array((n+2)*(n+2));
  for(let j=-1;j<=n;j++)for(let i=-1;i<=n;i++)hs[(j+1)*(n+2)+(i+1)]=floorY(x0+i*st,z0+j*st);
  const H=(i,j)=>hs[(j+1)*(n+2)+(i+1)];
  const tropS=lin('#cfc2a0'),tempS=lin('#a2967c'),cold=lin('#7a7466'),mud=lin('#4e4b45'),rock=lin('#6a645a'),reefS=lin('#d4c6a8'),landS=lin('#d6c69a'),grassL=lin('#6a8a4a'),volc=lin('#3a3634');
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=x0+i*st,z=z0+j*st,h=H(i,j),hx=H(i+1,j)-H(i-1,j),hz=H(i,j+1)-H(i,j-1),l=Math.hypot(hx,2*st,hz),ny=2*st/l;
    P.push(i*st,h,j*st);N.push(-hx/l,ny,-hz/l);
    const lat=-z/UPD,lon=wrapLon(x/UPD),d=depthAt(lat,lon),al=Math.abs(lat),hot=sampleGrid(WD.hot,lat,lon);
    let c=d<=.5||h>0?(h>250?grassL:landS):d>300?mud:al<30?tropS:al<45?tempS:cold;
    if(d>.5&&d<60&&al<30&&inBox(REEF_BOX,lat,lon))c=mixc(c,reefS,.5);
    if(hot>.35&&d>.5)c=mixc(c,volc,Math.min(1,(hot-.35)*2));
    if(ny<.82&&h<0)c=mixc(c,rock,Math.min(1,(.82-ny)*4));
    const v=vnoise(x*.004,z*.004);C.push(...c.map(q=>q*(.85+.3*v)));M.push(16);
  }
  for(let j=0;j<CG;j++)for(let i=0;i<CG;i++){const a=j*n+i,b=a+n;I.push(a,b,a+1,b,b+1,a+1)}
  const ch={ci,cj,x0,z0,terr:G3.mk(P,N,I,C,M),feat:null,cols:[],pois:[],sarg:[],anem:[],stations:[],food:[]};
  G3.owned.pop();return ch;
}
function chunkFeatures(ch){
  const R=rngS(Math.floor(ihash(ch.ci,ch.cj)*4294967295)),bt=batch(),cols=[];
  const cx=ch.x0+CS/2,cz=ch.z0+CS/2,lat=-cz/UPD,lon=wrapLon(cx/UPD),d=depthAt(lat,lon),bio=biomeAt(lat,lon,d),atl=lon>-100&&lon<30,hot=sampleGrid(WD.hot,lat,lon);
  const fy=(lx,lz)=>floorY(ch.x0+lx,ch.z0+lz);
  /* placement is decided now (cheap, deterministic); building each object is queued and done a few milliseconds per frame */
  const jobs=[],place=(n,fn,minD,pick)=>{for(let i=0;i<n;i++){const lx=R()*CS,lz=R()*CS,y=fy(lx,lz);if(y>-(minD||80))continue;if(pick)pick(lx,y,lz);jobs.push(()=>fn(lx,y,lz))}};
  /* reefs, meadows, kelp forests and sand, built colony by colony (see seafloor.js); food that turtles really eat is listed as it is built */
  const food=[],homes=[],sc={bt,R,cols,food,homes},trop=Math.abs(lat)<30,host=[];
  const at=(lx,lz,fn,minD)=>{lx=clamp(lx,2,CS-2);lz=clamp(lz,2,CS-2);const y=fy(lx,lz);if(y>-(minD||80))return;jobs.push(()=>fn(lx,y,lz))};
  seabedLife(sc,at,fy,bio,atl,d,trop,CS,host);
  if(bio==='sand'||bio==='coldshelf')place(10,(x,y,z)=>rock(bt,R,x,y,z,40+R()*110,cols));
  if(bio==='sand')place(6,(x,y,z)=>addTo(bt,deform(SPHQ(),(px,py,pz)=>[px,py*.1,pz]),{t:[x,y+1,z],s:[9,9,9],col:lin('#e8dcc0'),mat:0}));
  if(bio==='deep')place(6,(x,y,z)=>rock(bt,R,x,y,z,80+R()*160,cols,lin('#3e3c38')),-200);
  jobs.push(()=>{for(const h of host)ch.anem.push([ch.x0+h[0],h[1],ch.z0+h[2]]);host.length=0});
  if(d<160&&d>4&&R()<.035)place(1,(x,y,z)=>{wreck(bt,R,x,y,z,cols);ch.pois.push({n:'Shipwreck',t:'wreck',x:ch.x0+x,y,z:ch.z0+z,f:'An unnamed wreck, slowly turning into a reef.'})});
  if((bio==='reef'||bio==='sand'||bio==='coldshelf'||bio==='kelp')&&R()<.09)place(1,(x,y,z)=>{arch(bt,R,x,y,z,cols);ch.pois.push({n:'Rock arch',t:'cave',x:ch.x0+x,y,z:ch.z0+z,f:'A natural swim-through carved by waves and time.'})});
  if(hot>.3&&d>6)place(1,(x,y,z)=>{const v=vent(bt,R,x,y,z,cols,hot>.6);OCN.vents.push([ch.x0+v[0],v[1],ch.z0+v[2]]);ch.pois.push({n:'Volcanic vent',t:'volcano',x:ch.x0+x,y,z:ch.z0+z,f:'Hot gas bubbles out of the young volcanic rock.'})});
  for(const nm of NAMED){const nx=nm.lon*UPD,nz=-nm.lat*UPD;if(nx>=ch.x0&&nx<ch.x0+CS&&nz>=ch.z0&&nz<ch.z0+CS){const lx=nx-ch.x0,lz=nz-ch.z0,y=fy(lx,lz);
    if(nm.t==='wreck'&&y<-150)wreck(bt,R,lx,y,lz,cols);if(nm.t==='volcano'&&y<-150){const v=vent(bt,R,lx,y,lz,cols,true);OCN.vents.push([ch.x0+v[0],v[1],ch.z0+v[2]])}
    ch.pois.push({n:nm.n,t:nm.t,x:nx,y,z:nz,f:nm.f})}}
  const sd=sargDensity(lat,lon);
  if(sd>0){const cols2=[lin('#b8892e'),lin('#9c7426'),lin('#cfa043'),lin('#7d6020')];const nm=Math.round(sd*7*(.5+R()));for(let m=0;m<nm;m++){const mx=R()*CS,mz=R()*CS,r=80+R()*180;
    for(let i=0;i<Math.round(r*.6);i++){const a=R()*TAU,dd=Math.sqrt(R())*r,px=mx+Math.cos(a)*dd,pz=mz+Math.sin(a)*dd*.7;if(i%3)addTo(bt,SPHL,{t:[px,-4-R()*6,pz],s:[3+R()*3,3+R()*3,3+R()*3],col:cols2[i%4],mat:10});else addTo(bt,LEAF,{t:[px,-3-R()*8,pz],R:rot3(R()*TAU,R()*.6,R()*.6),s:[9+R()*6,1,3],col:cols2[(i+1)%4],mat:10})}
    ch.sarg.push([ch.x0+mx,ch.z0+mz,r])}}
  /* cleaning stations: a coral head where cleaner fish wait for clients (placed last so reef layouts stay the same) */
  if((bio==='reef'&&R()<.6)||(bio==='sand'&&R()<.15))place(1,(x,y,z)=>{rock(bt,R,x,y,z,48+R()*22,cols);for(let i=0;i<9;i++){const qx=clamp(x+(R()-.5)*160,0,CS),qz=clamp(z+(R()-.5)*160,0,CS);reefColony(sc,qx,fy(qx,qz),qz,atl,d,host)}for(const h of host)ch.anem.push([ch.x0+h[0],h[1],ch.z0+h[2]]);host.length=0;
    {const rc=cols[cols.length-1]||[0,y,0,0];ch.stations.push({x:ch.x0+x,y:Math.max(y+70,rc[1]+rc[3]+25),z:ch.z0+z})}ch.pois.push({n:'Cleaning station',t:'clean',x:ch.x0+x,y,z:ch.z0+z,f:'Cleaner fish wait here to pick algae and parasites off visiting turtles. Stay still nearby to get your shell cleaned.'})},120);
  /* seabed habitats and life: oyster and mussel beds, Posidonia, sponge gardens, cold-water coral, glass sponges, mangroves, garden eels, sea pens */
  habitatFeatures(ch,bt,place,fy,lat,lon,d,bio,cols,food);
  /* the human ocean: rigs, turbines, bridges, tunnels, cables and fishing gear */
  jobs.push(()=>{const hb=batch(),hc=[];humanFeatures(ch,hb,CS,hc);
    /* built in world coordinates; chunk meshes are stored relative to the chunk corner */
    for(const g of hb.gs){if(!g.I.length)continue;for(let i=0;i<g.P.length;i+=3){g.P[i]-=ch.x0;g.P[i+2]-=ch.z0}bt.gs.push(g)}bt.gs.push({P:[],N:[],C:[],M:[],I:[]});
    for(const c of hc)cols.push([c[0]-ch.x0,c[1],c[2]-ch.z0,c[3]])});
  ch.bio=bio;ch.job={jobs,i:0,bt,cols,food,homes};
}
/* run queued object builds for a chunk within a time budget; bake the mesh when the queue is empty */
function chunkFeatStep(ch,budget){const J=ch.job,t0=performance.now();
  while(J.i<J.jobs.length){J.jobs[J.i++]();if(performance.now()-t0>budget)return false}
  ch.feat=bake(J.bt);for(const m of ch.feat)G3.owned.pop();ch.cols=J.cols.map(c=>[ch.x0+c[0],c[1],ch.z0+c[2],c[3]]);
  /* food spots in world coordinates; each has a key so grazing it down is remembered while it regrows */
  ch.food=J.food.map((f,i)=>({x:ch.x0+f[0],y:f[1],z:ch.z0+f[2],kind:f[3],n:f[4],r:f[5]||30,key:ch.ci+','+ch.cj+','+i}));
  ch.homes=J.homes.map(h=>Object.assign(h,{x:ch.x0+h.x,z:ch.z0+h.z}));ch.job=null;return true}
/* rolling timings for chunk work (read by tests and the debug overlay) */
const perfNote=(k,t0)=>{const P=OCN.perf=OCN.perf||{};(P[k]=P[k]||[]).push(+(performance.now()-t0).toFixed(1));if(P[k].length>60)P[k].shift()};
export function chunksUpdate(budget=5){
  const ci=Math.floor($s.OP.x/CS),cj=Math.floor($s.OP.z/CS);let built=0,fb=0,tUsed=performance.now();
  for(let r=0;r<=2;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;const k=(ci+di)+','+(cj+dj);
    let ch=OCN.chunks.get(k);if(!ch){if(built<1){const t0=performance.now();ch=chunkBuild(ci+di,cj+dj);perfNote('build',t0);OCN.chunks.set(k,ch);built++}else continue}
    if(r<=1&&!ch.feat&&!$s.ODRIFT&&fb<1){const t0=performance.now();if(!ch.job)chunkFeatures(ch);const left=budget-(t0-tUsed);if(left>0&&chunkFeatStep(ch,left))perfNote('feat',t0);else perfNote('slice',t0);fb++}}
  for(const [k,ch] of OCN.chunks)if(Math.max(Math.abs(ch.ci-ci),Math.abs(ch.cj-cj))>3){delMesh(ch.terr);if(ch.feat)ch.feat.forEach(delMesh);OCN.chunks.delete(k)}
}
/* test hook: build named seafloor pieces in a row in front of the turtle, in its chunk, replacing that chunk's features */
if(typeof window!=='undefined')window.__ocg=(names,gap=160,ahead=260,keep)=>{const p=$s.OP,ci=Math.floor(p.x/CS),cj=Math.floor(p.z/CS),ch=OCN.chunks.get(ci+','+cj);if(!ch)return 'nochunk';
  const fx=Math.cos(p.yaw),fz=Math.sin(p.yaw),R=rngS(7),bt=batch(),cols=[],food=[],c={bt,R,cols,food};
  const x0=p.x-ch.x0+fx*ahead-(-fz)*gap*(names.length-1)/2,z0=p.z-ch.z0+fz*ahead-fx*gap*(names.length-1)/2;
  sfGallery(c,names,x0,z0,-fz,fx,gap,(lx,lz)=>floorY(ch.x0+lx,ch.z0+lz));
  const ms=bake(bt);for(const m of ms)G3.owned.pop();if(!keep&&ch.feat)ch.feat.forEach(delMesh);ch.feat=keep&&ch.feat?ch.feat.concat(ms):ms;ch.job=null;
  return bt.gs.reduce((a,g)=>a+g.P.length/3,0)};
export const nearChunks=(x,z)=>{const ci=Math.floor(x/CS),cj=Math.floor(z/CS),o=[];for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){const c=OCN.chunks.get((ci+di)+','+(cj+dj));if(c)o.push(c)}return o};

/* ---------- life ---------- */
const spSpeed=sp=>sp.t==='jelly'||sp.t==='plastic'?4:sp.t==='shrimp'?8:sp.t==='conch'?.5:sp.t==='octopus'?6:clamp(sp.L*.45,8,170);
function habY(sp,x,z,f){const h=sp.h;
  if(h==='surf')return -6;if(h==='surfz')return -60-Math.random()*80;if(h==='sarg')return -15-Math.random()*60;
  if(h==='reef'||h==='kelp'||h==='grass')return Math.min(-40,f+40+Math.random()*Math.min(350,sp.L*4+120));
  if(h==='floor')return Math.min(-40,f+10+sp.L*.15);
  if(h==='deep')return f+80+Math.random()*300;
  return clamp(-150-Math.random()*1600,f+200,-80)}
export function spawnLife(){
  const p=$s.OP,lat=-p.z/UPD,lon=wrapLon(p.x/UPD),reg=regionAt(lat,lon),list=LIFE[reg].split(' '),d=depthAt(lat,lon),sd=sargDensity(lat,lon);let bio=biomeAt(lat,lon,d);
  let n=0;for(const e of OCN.ents)if(Math.hypot(e.x-p.x,e.z-p.z)<4200)n++;
  /* real seas are busy: reefs and seagrass teem, the shelf is lively, the open ocean has fewer but bigger animals */
  /* oil platforms and wind turbine foundations work as artificial reefs: fish crowd around them */
  if(bio!=='reef'&&nearChunks(p.x,p.z).some(c=>(c.rigs||[]).some(r=>Math.hypot(r[0]-p.x,r[1]-p.z)<3500)))bio='reef';
  const cap=bio==='reef'?34:bio==='kelp'||bio==='grass'?26:d<120?22:d<400?18:13;if(n>=cap)return;if(n<cap*.6&&!OCN.sp2){OCN.sp2=1;spawnLife();OCN.sp2=0}
  const ok=id=>{const s=SPECIES[id],h=s.h;if(h==='reef')return bio==='reef';if(h==='kelp')return bio==='kelp';if(h==='floor')return d<120&&bio!=='deep';if(h==='grass')return bio==='grass'||bio==='reef'||(d<40&&bio!=='deep');if(h==='sarg')return sd>0;if(h==='cold')return Math.abs(lat)>35;if(h==='deep')return d>800;return true};
  let pool=list.filter(ok);if(d>800&&Math.random()<.25)pool=DEEP_LIFE.slice();if(!pool.length)return;
  const food=pool.filter(id=>SPECIES[id].e||SPECIES[id].bad);
  const id=food.length&&Math.random()<.45?food[Math.floor(Math.random()*food.length)]:pool[Math.floor(Math.random()*pool.length)],sp=SPECIES[id];
  if(sp.bad&&Math.random()<.6)return;
  if((sp.t==='whale'||id==='whaleshark'||id==='basking')&&Math.random()<.7)return;
  /* big animals are rarer than small ones: other turtles, sunfish and big sharks turn up now and then, not in crowds */
  if((sp.t==='turtle'&&Math.random()<(id==='leatherA'?.75:.5))||(id==='mola'&&Math.random()<.6)||(sp.t==='shark'&&sp.L>250&&Math.random()<.4))return;
  if(sp.t==='turtle'&&OCN.ents.filter(o=>o.sp.t==='turtle').length>=3)return;
  const ang=p.yaw+(Math.random()-.5)*2.6,dist=(sp.e?1200:sp.L<40?900:2200)+Math.random()*(sp.L<40?1200:1400);let x=p.x+Math.cos(ang)*dist,z=p.z+Math.sin(ang)*dist;
  if(id==='clown'){const an=nearChunks(p.x,p.z).flatMap(c=>c.anem);if(an.length){const a=an[Math.floor(Math.random()*an.length)];x=a[0];z=a[2]}}
  const f=floorY(x,z);if(f>-90)return;const y=habY(sp,x,z,f);if(y<f+5)return;
  const e={id,sp,x,y,z,hx:x,hy:y,hz:z,range:homeRange(sp),bored:0,nCh:0,vx:0,vy:0,vz:0,yaw:Math.random()*TAU,pitch:0,ph:Math.random()*9,tt:0,cool:0,ty:y,mem:null,sc:.85+Math.random()*.3};
  if(sp.s){e.mem=[];const k=sp.s,R=sp.L*(1+Math.sqrt(k)*.5),a=e.yaw,v0=spSpeed(sp);for(let i=0;i<k;i++)e.mem.push({x:x+(Math.random()-.5)*R*1.6,y:y+(Math.random()-.5)*R*.5,z:z+(Math.random()-.5)*R,vx:Math.cos(a)*v0,vy:0,vz:Math.sin(a)*v0,ph:Math.random()*9,roll:0,yaw:a,pitch:0})}
  OCN.ents.push(e);
}
/* ---------- water temperature ---------- */
/* local depth (cm units, compressed below 3.2 m) -> real metres */
export function localToReal(y){const l=Math.max(0,-y)/100;return l<3.2?l:3.2+12*(Math.exp((l-3.2)/6.6)-1)}
/* sea-surface temperature: warm tropics, cold poles; cold eastern-boundary upwelling, warm western-boundary currents */
const SSTADJ=[[20,45,-130,-110,-4],[-45,-5,-85,-70,-5],[-3,2,-95,-85,-3],[-35,-15,5,18,-4],[15,35,-25,-10,-2],[25,42,-82,-60,2.5],[25,40,125,150,2.5],[12,30,32,44,2],[30,46,-5,36,1]];
export function seaSurfaceTemp(lat,lon){let t=28.5*Math.cos(lat*Math.PI/180)**2;for(const [a,b,c,d,k] of SSTADJ)if(lat>a&&lat<b&&lon>c&&lon<d)t+=k;return Math.max(-1.8,t)}
/* mixed layer ~35 m, then a thermocline down towards ~4 °C deep water */
export function waterTemp(lat,lon,y){const sst=seaSurfaceTemp(lat,lon),d=localToReal(y),deep=Math.min(sst,4);return d<35?sst:deep+(sst-deep)*Math.exp(-(d-35)/110)}

/* ---------- cleaning stations: the right cleaner for each ocean ---------- */
function cleanerFor(lat,lon){if(lat>27&&lat<40&&lon>-126&&lon<-112)return 'senoritaC';if(lat>15&&lat<25&&lon>-162&&lon<-150)return 'cleantang';if(lon>-100&&lon<30)return 'cleanergoby';return 'cleanerwrasse'}
export function stationsTick(dt){OCN.stT=(OCN.stT||0)-dt;if(OCN.stT>0)return;OCN.stT=1;const p=$s.OP;
  for(const ch of nearChunks(p.x,p.z))for(const st of ch.stations){if(Math.hypot(st.x-p.x,st.z-p.z)>3200)continue;if(st.ent&&OCN.ents.includes(st.ent))continue;
    const id=cleanerFor(-st.z/UPD,wrapLon(st.x/UPD)),sp=SPECIES[id];
    const e={id,sp,x:st.x,y:st.y,z:st.z,hx:st.x,hy:st.y,hz:st.z,range:160,bored:0,nCh:0,vx:0,vy:0,vz:0,yaw:Math.random()*TAU,pitch:0,ph:0,tt:0,cool:0,ty:st.y,mem:[],sc:1,station:st};
    for(let i=0;i<sp.s;i++)e.mem.push({x:st.x+(Math.random()-.5)*80,y:st.y+(Math.random()-.5)*40,z:st.z+(Math.random()-.5)*80,vx:0,vy:0,vz:0,ph:Math.random()*9,roll:0,yaw:Math.random()*TAU,pitch:0});
    OCN.ents.push(e);st.ent=e}}
export function nearestStation(x,y,z){let best=null,bd=1e9;for(const ch of nearChunks(x,z))for(const st of ch.stations){const d=Math.hypot(st.x-x,(st.y-y)*.6,st.z-z);if(d<bd){bd=d;best=st}}return best?{st:best,d:bd}:null}
/* cleaners swarm onto the turtle's shell while it holds still at their station */
function cleanerSwarm(e,dt){const p=$s.OP,M=e.mem,t=OCN.t;
  for(let i=0;i<M.length;i++){const m=M[i],a=i*2.39+t*.3,k=p.size;
    const tx=p.x+Math.cos(a)*k*.45+Math.cos(p.yaw)*k*(.1-(i%3)*.15),ty=p.y+k*.32+Math.sin(t*4+i)*k*.05,tz=p.z+Math.sin(a)*k*.35+Math.sin(p.yaw)*k*(.1-(i%3)*.15);
    const dx=tx-m.x,dy=ty-m.y,dz=tz-m.z,d=Math.hypot(dx,dy,dz)||1,v=Math.min(160,d*3),k2=Math.min(1,dt*5);
    m.vx+=(dx/d*v-m.vx)*k2;m.vy+=(dy/d*v-m.vy)*k2;m.vz+=(dz/d*v-m.vz)*k2;
    m.x+=m.vx*dt;m.y+=m.vy*dt;m.z+=m.vz*dt;m.yaw=Math.atan2(dz,dx);m.pitch=d<k*.4?-.5+Math.sin(t*9+i)*.3:Math.atan2(dy,Math.hypot(dx,dz))*.6;m.ph+=dt*14;
    if(d<k*.5&&Math.random()<dt*1.5)snd('peck',[m.x,m.y,m.z],{src:e.id})}
  e.x=e.cx=M[0].x;e.y=e.cy=M[0].y;e.z=e.cz=M[0].z}

/* ---------- point particles: bubbles (0), sand puffs (1), mud (2), detritus (3) ---------- */
export function ppEmit(k,x,y,z,n,o={}){OCN.pp=OCN.pp||[];
  for(let i=0;i<n;i++){const a=Math.random()*TAU,r=Math.random()*(o.r||4);
    OCN.pp.push({k,x:x+Math.cos(a)*r,y:y+(Math.random()-.5)*(o.r||4)*.5,z:z+Math.sin(a)*r,vx:(o.vx||0)+Math.cos(a)*(o.sp||20)*Math.random(),vy:(o.vy||0)+(k===0?rnd(10,30):rnd(4,(o.sp||20)*.8)),vz:(o.vz||0)+Math.sin(a)*(o.sp||20)*Math.random(),
      t:0,T:k===0?rnd(3,6):rnd(2.5,5),s:k===0?rnd(.5,1.6)*(o.s||1):rnd(2,5)*(o.s||1),g:k===0?0:rnd(1.6,3)*(o.s||1),a:k===0?.9:rnd(.35,.6),w:Math.random()});
    if(k===0){const q=OCN.pp[OCN.pp.length-1];q.s0=q.s;q.p0=1+localToReal(Math.min(0,q.y))/10;q.T=Math.min(16,Math.max(q.T,-q.y/(30+20*q.s)+.5))}}
  if(OCN.pp.length>1800)OCN.pp.splice(0,OCN.pp.length-1800)}
export function ppUpdate(dt){if(!OCN.pp)return;const [cu,cv]=currentAt(-$s.OP.z/UPD,wrapLon($s.OP.x/UPD));
  for(const q of OCN.pp){q.t+=dt;
    if(q.k===0){const vt=20+22*Math.min(2,q.s),wb=3+7*Math.min(2,q.s);q.vy+=(vt-q.vy)*Math.min(1,dt*2.5);q.x+=(q.vx+Math.sin(q.t*7+q.w*9)*wb)*dt;q.y+=q.vy*dt;q.z+=(q.vz+Math.cos(q.t*6+q.w*7)*wb)*dt;q.vx*=1-Math.min(1,dt*2);q.vz*=1-Math.min(1,dt*2);
      if(q.p0)q.s=q.s0*Math.cbrt(q.p0/(1+localToReal(Math.min(0,q.y))/10));if(q.y>-2)q.t=q.T}
    else{const dr=Math.exp(-dt*2.2);q.vx=q.vx*dr+cu*6*dt;q.vz=q.vz*dr-cv*6*dt;q.vy=q.vy*dr-3*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.s+=q.g*dt}}
  OCN.pp=OCN.pp.filter(q=>q.t<q.T)}

/* ---------- hydrophone: every sound heard underwater leaves a "ping" the Listen mode can show ---------- */
SND.onPing=(kind,pos,eq,x)=>{if(!OCN.active||!x||!x.src)return;
  (OCN.pings=OCN.pings||[]).push({x:pos[0],y:pos[1],z:pos[2],t:0,kind,src:x.src,eq});if(OCN.pings.length>60)OCN.pings.shift();
  if(eq>18&&OCN.onHeard)OCN.onHeard(x.src,kind)};
export function pingsTick(dt){if(OCN.pings){for(const q of OCN.pings)q.t+=dt;OCN.pings=OCN.pings.filter(q=>q.t<6)}
  /* snapping shrimp: thousands of tiny snaps from the reef floor; the hydrophone picks out the nearest */
  if(OCN.hydro&&$s.OP.y<-10){OCN.shT=(OCN.shT||0)-dt;if(OCN.shT<=0){OCN.shT=.35;const p=$s.OP,lat=-p.z/UPD,lon=wrapLon(p.x/UPD),d=depthAt(lat,lon),bio=biomeAt(lat,lon,d);
    if(d<120&&Math.abs(lat)<40&&(bio==='reef'||bio==='rock'||bio==='kelp'||bio==='grass')){const a=Math.random()*TAU,r=300+Math.random()*1500,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,y=floorY(x,z)+6;
      (OCN.pings=OCN.pings||[]).push({x,y,z,t:0,kind:'shrimp',src:'snapshrimp',eq:40});if(OCN.onHeard)OCN.onHeard('snapshrimp','shrimp')}}}}
/* home ranges: reef and bottom animals stay near home; morays never leave their crevice */
function homeRange(sp){if(sp.t==='eel')return 60;if(sp.t==='octopus'||sp.t==='conch')return 250;if(sp.h==='floor')return 900;if(sp.h==='reef'||sp.h==='kelp'||sp.h==='grass')return 1300;if(sp.h==='sarg')return 2200;return 1e9}
const reachOf=sp=>sp.t==='eel'?240:sp.h==='reef'||sp.h==='floor'||sp.h==='kelp'?650:1500;
const chaseMax=sp=>sp.t==='eel'?1.2:sp.h==='reef'||sp.h==='floor'||sp.h==='kelp'?3.5:6;
const isHunter=o=>!o.mem&&(o.sp.d||o.sp.t==='dolphin'||o.id==='ytuna'||o.id==='bftuna'||o.id==='mahi'||o.id==='gtrevally'||o.id==='barracuda');

/* ---------- surface behaviours: leaps, breaches, blows, glides ---------- */
const GR=981;
const AERIAL={
 dolphin:{k:'leap',h:[110,240],ev:[6,16],v:620,tip:'Bottlenose dolphins leap clear of the water to travel fast and to play.'},
 ipdolphin:{k:'leap',h:[110,240],ev:[6,16],v:600},
 spotdolphin:{k:'leap',h:[140,320],ev:[5,13],v:650,tip:'Atlantic spotted dolphins are acrobats: they often leap and bow-ride in groups.'},
 spinner:{k:'leap',h:[200,380],ev:[4,10],v:560,spin:1,tip:'A spinner dolphin! They can spin several times in a single leap before splashing back down.'},
 orca:{k:'leap',h:[240,420],ev:[28,60],v:700,tip:'An orca just breached. Orcas can leap their whole body out of the water.'},
 porpoise:{k:'roll',ev:[6,12]},
 humpback:{k:'whale',ev:[20,42]},humpbackP:{k:'whale',ev:[20,42]},humpbackS:{k:'whale',ev:[20,42]},
 manta:{k:'leap',h:[110,220],ev:[22,55],v:360,flat:1,tip:'Manta rays sometimes leap right out of the sea and slap back down. Nobody is sure why.'},
 eagleray:{k:'leap',h:[60,140],ev:[22,55],v:320,flat:1,tip:'Spotted eagle rays can leap clear of the water.'},
 mahi:{k:'leap',h:[50,130],ev:[9,22],v:720},
 sealion:{k:'leap',h:[40,90],ev:[5,12],v:600,tip:'Sea lions "porpoise", leaping as they swim fast at the surface.'},galsealion:{k:'leap',h:[40,90],ev:[5,12],v:600},
 adultgreen:{k:'breathe',ev:[16,36]},hawksbill:{k:'breathe',ev:[16,36]},adultlogger:{k:'breathe',ev:[16,36]},blackturtle:{k:'breathe',ev:[16,36]},dugong:{k:'breathe',ev:[14,30]},
 whaleshark:{k:'skim',ev:[18,40],tip:'A whale shark is feeding at the surface, filtering plankton with its huge mouth.'},basking:{k:'skim',ev:[18,40],tip:'A basking shark is cruising at the surface with its mouth wide open to filter plankton.'}};
const MEMJUMP={flyingfish:'glide',ytuna:'jump',bftuna:'jump',sardine:'skitter',herring:'skitter',mackerel:'skitter'};
export function fxPush(f){(OCN.fx=OCN.fx||[]).push(f);if(OCN.fx.length>520)OCN.fx.splice(0,OCN.fx.length-520)}
export function fxSplash(x,z,size,vx,vz){
  const n=clamp(Math.round(size/7),5,40),near=Math.hypot(x-$s.OP.x,z-$s.OP.z);if(near>6000)return;
  fxPush({k:'foam',x,y:0,z,t:0,T:1.2+size/220,s0:size*.25,s1:size*.95});
  for(let i=0;i<n;i++){const a=Math.random()*TAU,r=Math.random()*size*.4;fxPush({k:'drop',x:x+Math.cos(a)*r,y:2,z:z+Math.sin(a)*r,vx:(vx||0)*.15+Math.cos(a)*size*rnd(.4,1.6),vy:Math.sqrt(2*GR*size*rnd(.3,1.1)),vz:(vz||0)*.15+Math.sin(a)*size*rnd(.4,1.6),t:0,T:4,s:rnd(1.5,4)*Math.sqrt(size/40)})}
  for(let i=0;i<n*.8;i++)fxPush({k:'bub',x:x+rnd(-.5,.5)*size,y:-rnd(4,size*.9),z:z+rnd(-.5,.5)*size,vy:rnd(25,90),t:0,T:5,s:rnd(1,3.5)*Math.sqrt(size/40)});
  if(OCN.t-(OCN.splT||0)>.08){OCN.splT=OCN.t;snd('splash',[x,0,z],{size})}}
function fxBlow(x,z,big){snd(big?'hBlow':'porpBlow',[x,big?40:10,z]);const n=big?34:8;for(let i=0;i<n;i++)fxPush({k:'mist',x:x+rnd(-1,1)*(big?18:4),y:big?20:4,z:z+rnd(-1,1)*(big?18:4),vx:rnd(-30,30),vy:big?rnd(480,880):rnd(120,240),vz:rnd(-30,30),t:0,T:big?2.6:1,s:big?rnd(6,13):rnd(2,4)})}
export function fxUpdate(dt){if(!OCN.fx)return;
  for(const f of OCN.fx){f.t+=dt;
    if(f.k==='drop'){f.vy-=GR*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;if(f.y<0)f.t=f.T}
    else if(f.k==='mist'){f.vy=f.vy*Math.exp(-1.7*dt)-120*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt;f.s+=dt*9}
    else if(f.k==='bub'){f.y+=f.vy*dt;f.x+=Math.sin(f.t*6+f.s)*6*dt;if(f.y>-2)f.t=f.T}}
  OCN.fx=OCN.fx.filter(f=>f.t<f.T)}
function aerialTip(e,A){if(A.tip&&e.dist<3500)ocTip('air'+e.id,A.tip,4)}
/* returns true when this behaviour drives the animal this frame */
function aerialStep(e,A,dt){
  const sp=e.sp,L=sp.L,v0=Math.hypot(e.vx,e.vz);
  if(e.lt===undefined)e.lt=rnd(A.ev[0]*.3,A.ev[1]);
  if(!e.st){e.lt-=dt;if(e.roll)e.roll*=Math.exp(-dt*3);
    if(e.lt<=0&&e.dist<5200&&floorY(e.x,e.z)<-L*1.3-150&&(e.en===undefined||e.en>.5||A.k!=='leap')&&!(e.rec>0)){e.st='rise';e.at=0}else{if(e.lt<=0)e.lt=rnd(1,3);return false}}
  e.at+=dt;const ux=Math.cos(e.yaw),uz=Math.sin(e.yaw),k=Math.min(1,dt*2);
  switch(e.st){
    case 'rise':{const sv=A.v||Math.max(spSpeed(sp),150)*1.3,tgt=A.k==='whale'?-L*.55:A.k==='breathe'||A.k==='skim'||A.k==='roll'?-L*.1:-L*.5;
      /* build speed on the way up (a leap needs a run-up), climbing more steeply near the surface; this burns energy */
      const kr=Math.min(1,dt*(A.k==='leap'?.95:1.6)),climb=A.k==='leap'||A.k==='whale'?sv*(.35+.55*clamp(e.at/2.5,0,1)):180;
      e.vx+=(ux*sv-e.vx)*kr;e.vz+=(uz*sv-e.vz)*kr;e.vy+=(climb-e.vy)*kr;if(e.en!==undefined&&A.k==='leap')e.en=Math.max(0,e.en-dt*.06);
      e.pitchO=A.k==='leap'?Math.atan2(e.vy,Math.hypot(e.vx,e.vz)):.25;
      const hv0=Math.hypot(e.vx,e.vz);
      if(A.k==='leap'&&e.y>tgt&&hv0<sv*.72){if(e.at>7){e.st=0;e.lt=rnd(3,8);e.pitchO=undefined}else e.vy=Math.min(e.vy,40);return true}
      if(e.y>tgt||e.at>14){
        if(A.k==='leap'){const h=rnd(A.h[0],A.h[1])*(e.en!==undefined?.75+.4*e.en:1),vy=Math.sqrt(2*GR*(h+L*.35)),hv=Math.max(hv0,A.v*.85),hb=Math.hypot(e.vx,e.vz)||1;e.vx=e.vx/hb*hv;e.vz=e.vz/hb*hv;e.vy=Math.max(e.vy,vy);e.st='air';e.at=0;e.spinV=A.spin?rnd(13,19)*(Math.random()<.5?-1:1):0;if(e.en!==undefined)e.en=Math.max(0,e.en-.2);aerialTip(e,A)}
        else if(A.k==='whale'){if(Math.random()<.4){const vy=Math.sqrt(2*GR*L*.72);e.vx=ux*160;e.vz=uz*160;e.vy=vy;e.st='breach';e.at=0;e.T=2*vy/GR;e.side=Math.random()<.5?-1:1;
            if(e.dist<4500)ocTip('breach','A humpback whale is breaching! These 30-tonne whales can throw almost their whole body out of the sea.',4.5)}
          else{e.st='blow';e.at=0;e.blown=0}}
        else{e.st='hold';e.at=0}}
      return true}
    case 'air':case 'breach':{e.vy-=GR*dt*(e.y>0?1:.25);
      if(e.st==='air'){e.pitchO=Math.atan2(e.vy,Math.hypot(e.vx,e.vz))*(A.flat?.35:1);if(e.spinV)e.roll=(e.roll||0)+e.spinV*dt}
      else{const q=clamp(e.at/e.T,0,1);e.pitchO=1.45-1.3*q;e.roll=e.side*1.55*sstep(.2,.85,q)}
      if(!e.out&&e.y>0){e.out=1;fxSplash(e.x,e.z,L*(e.st==='breach'?.25:.18),e.vx,e.vz);if(sp.t==='dolphin')snd(sp.id==='orca'?'hBlow':'dBlow',[e.x,30,e.z],{vol:sp.id==='orca'?-10:0});if(sp.t==='sealion')snd('bark',[e.x,30,e.z],{air:1,under:false})}
      if(!e.out&&e.y<0&&e.vy<0){e.st=0;e.lt=rnd(A.ev[0],A.ev[1]);e.pitchO=undefined;e.roll=0;return true}
      if(e.out&&e.y<0&&e.vy<0){e.out=0;if(e.dist<3000)ppEmit(0,e.x,-sp.L*.15,e.z,Math.round(20+Math.min(60,sp.L*.12)),{r:sp.L*.3,s:.7+sp.L/500,vx:e.vx*.25,vz:e.vz*.25,vy:-60,sp:40});fxSplash(e.x+ux*L*.2,e.z+uz*L*.2,e.st==='breach'?L*.9:A.flat?L*.7:L*.45,e.vx,e.vz);e.wet=.45;e.pitchO=undefined;
        /* re-entry: with energy left, dolphins chain leaps (porpoising); otherwise they slow down and recover */
        const tired=e.en===undefined?.5:e.en;if(A.k==='leap'&&tired>.55&&Math.random()<.6){e.st='rise';e.at=1.6}else{e.st=0;e.lt=rnd(A.ev[0],A.ev[1])*(1.6-tired);e.rec=rnd(2,5)*(1.3-tired)}
        if(A.spin)e.roll=0}
      return true}
    case 'blow':{e.vy+=((-L*.1-e.y)*2-e.vy)*k;e.vx+=(ux*120-e.vx)*k;e.vz+=(uz*120-e.vz)*k;e.pitchO=.04;
      if(!e.blown&&e.at>.4){e.blown=1;fxBlow(e.x+ux*L*.28,e.z+uz*L*.28,true);fxPush({k:'foam',x:e.x,y:0,z:e.z,t:0,T:3,s0:L*.3,s1:L*.6});if(e.dist<4000)ocTip('blow','Whoosh! The whale is breathing out through its blowhole. The spray can shoot 3 metres high.',4)}
      if(e.at>4){e.st='fluke';e.at=0}return true}
    case 'fluke':{e.pitchO=-1.15*sstep(0,1.2,e.at);e.vx+=(ux*90-e.vx)*k;e.vz+=(uz*90-e.vz)*k;e.vy+=(-160*sstep(.5,1.5,e.at)-e.vy)*k;
      if(e.at>1.1&&!e.fk){e.fk=1;fxSplash(e.x-ux*L*.45,e.z-uz*L*.45,L*.2,0,0);if(e.dist<4000)ocTip('fluke','The whale lifts its tail flukes into the air as it dives. Every humpback has its own fluke pattern, like a fingerprint.',4)}
      if(e.at>4){e.st=0;e.fk=0;e.lt=rnd(A.ev[0],A.ev[1]);e.pitchO=undefined}return true}
    case 'hold':{const dur=A.k==='skim'?11:A.k==='roll'?1.2:3.2,ty=A.k==='skim'?-L*.07:A.k==='roll'?-L*.15:-L*.12,hs=A.k==='skim'?110:A.k==='roll'?220:60;
      e.vy+=((ty-e.y)*2.5-e.vy)*k;e.vx+=(ux*hs-e.vx)*k;e.vz+=(uz*hs-e.vz)*k;e.pitchO=A.k==='roll'?.35-.7*clamp(e.at/dur,0,1):.12;
      if(A.k==='skim'){aerialTip(e,A);e.fT=(e.fT||0)-dt;if(e.fT<=0){e.fT=.45;fxPush({k:'foam',x:e.x,y:0,z:e.z,t:0,T:2.2,s0:L*.05,s1:L*.16})}}
      if(e.at>.3&&!e.blown){e.blown=1;if(A.k==='roll'){fxBlow(e.x+ux*L*.3,e.z+uz*L*.3,false);fxPush({k:'foam',x:e.x,y:0,z:e.z,t:0,T:1.4,s0:L*.15,s1:L*.4})}
        else if(A.k==='breathe'){snd('tBreath',[e.x+ux*L*.45,10,e.z+uz*L*.45],{vol:sp.t==='dugong'?4:0});fxPush({k:'foam',x:e.x+ux*L*.45,y:0,z:e.z+uz*L*.45,t:0,T:1.8,s0:L*.08,s1:L*.4});if(e.dist<2500)ocTip('turtlebreath',`A ${sp.n.toLowerCase()} pokes its head up to breathe, just like you have to.`,3.5)}}
      if(e.at>dur){e.st=0;e.blown=0;e.lt=rnd(A.ev[0],A.ev[1]);e.pitchO=undefined;e.ty=-L*1.5}return true}
  }
  return false}
/* school members: flying-fish glides, tuna boils, baitfish skittering, dolphin pods leaping together.
   Each leap starts with a short run-up (speed and climb build underwater), costs energy, and tired animals swim slower afterwards */
function memberLaunch(e,m,kind){
  const hv=Math.hypot(m.vx,m.vz)||1,dx=m.vx/hv,dz=m.vz/hv;
  if(kind==='glide'){let ax=dx,az=dz;const qx=m.x-$s.OP.x,qz=m.z-$s.OP.z,qd=Math.hypot(qx,qz)||1;if(qd<1100){ax=ax*.4+qx/qd*.6;az=az*.4+qz/qd*.6;const n=Math.hypot(ax,az)||1;ax/=n;az/=n}
    m.vx=ax*rnd(1250,1650);m.vz=az*rnd(1250,1650);m.vy=Math.sqrt(2*GR*rnd(55,95));m.st='glide';m.gt=rnd(1.6,4.2);if(Math.hypot(m.x-$s.OP.x,m.z-$s.OP.z)<2500)ocTip('flyfish','Flying fish! They burst out of the water and glide on wing-like fins to escape predators, sometimes for over 50 metres.',4.5)}
  else if(kind==='pod'){const A=AERIAL[e.id],h=rnd(A.h[0],A.h[1])*(.75+.4*(m.en??1)),sp2=Math.max(hv,A.v*.85);m.vy=Math.sqrt(2*GR*Math.max(40,h-m.y));m.vx=dx*sp2;m.vz=dz*sp2;m.st='ball';m.spinV=A.spin?rnd(13,19)*(Math.random()<.5?-1:1):0;aerialTip(e,A)}
  else{const h=kind==='jump'?rnd(60,170):rnd(14,40);m.vy=Math.sqrt(2*GR*h);m.vx=dx*Math.max(hv,kind==='jump'?520:160);m.vz=dz*Math.max(hv,kind==='jump'?520:160);m.st='ball'}
  m.out=0;m.en=Math.max(0,(m.en??1)-(kind==='skitter'?.08:.22))}
function memberAir(e,m,kind,dt){
  if(m.en===undefined)m.en=.6+Math.random()*.4;
  if(!m.st){m.en=Math.min(1,m.en+dt*.05);const nearP=Math.hypot(m.x-$s.OP.x,m.z-$s.OP.z)<(kind==='glide'?1100:700);
    if(m.y<-70&&kind!=='pod')return false;
    if(kind==='pod'&&(!(e.surfT>0)||m.y<-e.sp.L*1.6))return false;
    if(m.en<(kind==='skitter'?.2:.45))return false;
    const go=kind==='pod'?Math.random()<dt*.45:kind==='glide'?(nearP||e.ball)&&Math.random()<dt*1.4:kind==='jump'?(e.prey||e.ball||nearP)&&Math.random()<dt*.18:e.ball&&Math.random()<dt*.5;
    if(!go)return false;
    if(kind==='skitter'){memberLaunch(e,m,kind);return true}
    m.st='pre';m.pt=kind==='glide'?rnd(.35,.6):rnd(.6,1.2);m.pk=kind}
  if(m.st==='pre'){const A=AERIAL[e.id],tv=kind==='pod'?A.v:kind==='glide'?1150:520,hv=Math.hypot(m.vx,m.vz)||1,dx=m.vx/hv,dz=m.vz/hv,k=Math.min(1,dt*2.4);
    m.vx+=(dx*tv-m.vx)*k;m.vz+=(dz*tv-m.vz)*k;m.vy+=(tv*.4-m.vy)*k;m.x+=m.vx*dt;m.y+=m.vy*dt;m.z+=m.vz*dt;m.ph+=dt*16;
    m.yaw+=angDiff(Math.atan2(m.vz,m.vx),m.yaw)*Math.min(1,dt*10);m.pitch+=(Math.atan2(m.vy,Math.hypot(m.vx,m.vz))-m.pitch)*Math.min(1,dt*10);m.pt-=dt;
    if(m.pt<=0||m.y>-e.sp.L*.15)memberLaunch(e,m,kind);return true}
  if(m.st==='glide'){m.gt-=dt;if(m.y>0&&m.gt>0){m.vy=m.vy>0?m.vy-GR*dt:Math.max(-22,m.vy-GR*.02*dt)}else m.vy-=GR*dt*(m.gt>0?1:.6);
    m.yaw+=angDiff(Math.atan2(m.vz,m.vx),m.yaw)*Math.min(1,dt*10);m.pitch+=(clamp(Math.atan2(m.vy,1400),-.3,.3)-m.pitch)*Math.min(1,dt*10);m.roll=Math.sin(m.gt*3)*.12}
  else{m.vy-=GR*dt;m.yaw+=angDiff(Math.atan2(m.vz,m.vx),m.yaw)*Math.min(1,dt*12);m.pitch+=(Math.atan2(m.vy,Math.hypot(m.vx,m.vz))-m.pitch)*Math.min(1,dt*12);if(m.spinV&&m.y>0)m.roll+=m.spinV*dt;else m.roll*=Math.exp(-dt*6);
    if(!m.out&&m.y<0&&m.vy<0){m.st=0;m.spinV=0;return true}}
  m.x+=m.vx*dt;m.y+=m.vy*dt;m.z+=m.vz*dt;m.ph+=dt*(m.st==='glide'?2:12);
  if(!m.out&&m.y>0){m.out=1;fxSplash(m.x,m.z,e.sp.L*.5,0,0);if(kind==='pod')snd('dBlow',[m.x,20,m.z])}
  if(m.out&&m.y<0&&m.vy<0){m.out=0;if(e.dist<3000)ppEmit(0,m.x,-e.sp.L*.15,m.z,kind==='pod'?24:6,{r:e.sp.L*.25,s:.5+e.sp.L/600,vx:m.vx*.25,vz:m.vz*.25,vy:-50,sp:30});fxSplash(m.x,m.z,e.sp.L*(kind==='jump'?.8:.45),m.vx,m.vz);
    if(m.st==='glide'&&Math.random()<.35&&m.en>.25){m.vy=Math.sqrt(2*GR*rnd(30,60));m.gt=rnd(1,2.5);m.y=1;m.en-=.06}
    else{m.st=0;m.spinV=0;m.wet=.45;m.rec=rnd(1.5,4)*(1.3-m.en)}}
  return true}

function schoolUpdate(e,dt){
  if(e.station&&OCN.cleaning&&OCN.cleaning.st===e.station){cleanerSwarm(e,dt);return}
  const sp=e.sp,L=sp.L,M=e.mem,n=M.length;if(!n){e.dead=1;return}
  const spd=spSpeed(sp),p=$s.OP;let cx=0,cy=0,cz=0;for(const m of M){cx+=m.x;cy+=m.y;cz+=m.z}cx/=n;cy/=n;cz/=n;e.cx=cx;e.cy=cy;e.cz=cz;
  let thr=null,td=1800;if(L<70&&sp.t!=='jelly')for(const o of OCN.ents){if(o===e||!isHunter(o)||o.sp.L<L*3)continue;const d=Math.hypot(o.x-cx,o.y-cy,o.z-cz);if(d<td){td=d;thr=o}}
  e.ball=!!thr;if(thr&&Math.hypot(p.x-cx,p.z-cz)<3200)ocTip('bait'+e.id,`The ${sp.n.toLowerCase()} are packing into a bait ball: a ${thr.sp.n.toLowerCase()} is hunting them!`,4);
  const Rb=L*(.8+Math.cbrt(n)*.5);
  if((e.solMT=(e.solMT||0)-dt)<=0){e.solMT=.5;e.solM=solidsNear(cx,cz,Rb+L*4+500)}
  const AP=AERIAL[e.id],MJ=MEMJUMP[e.id]||(AP&&AP.k==='leap'?'pod':null);
  if(AP&&MJ==='pod'){if(e.lt===undefined)e.lt=rnd(2,AP.ev[1]);e.lt-=dt;if(e.lt<=0&&e.dist<5200&&floorY(e.x,e.z)<-L*2-150){e.surfT=rnd(14,22);e.lt=e.surfT+rnd(AP.ev[0],AP.ev[1])}
    /* surfacing: the pod steers up to just under the surface, then members leap in turn */
    if(e.surfT>0){e.ty=-L*.45;e.upT=1;if(e.y>-L*1.4)e.surfT-=dt}else e.upT=0}
  for(let i=0;i<n;i++){const m=M[i];let ax=0,ay=0,az=0;
    if(MJ&&memberAir(e,m,MJ,dt))continue;
    if(e.ball){const rx=m.x-cx,ry=m.y-cy,rz=m.z-cz,r=Math.hypot(rx,ry,rz)||1,pull=(Rb-r)/r*4;ax+=rx*pull;ay+=ry*pull;az+=rz*pull;
      ax+=(-rz/r*spd*1.7-m.vx)*2.2;az+=(rx/r*spd*1.7-m.vz)*2.2;ay+=-m.vy*1.5+Math.sin(m.ph*.3)*spd*.4;
      const dx=m.x-thr.x,dy=m.y-thr.y,dz=m.z-thr.z,d=Math.hypot(dx,dy,dz)||1;if(d<thr.sp.L*1.3){const f=spd*9/d;ax+=dx*f;ay+=dy*f;az+=dz*f}}
    else{ax+=(e.x-m.x)*.9+(e.vx-m.vx)*1.5;ay+=(e.y-m.y)*.9+(e.vy-m.vy)*1.5;az+=(e.z-m.z)*.9+(e.vz-m.vz)*1.5}
    for(let j=1;j<=3;j++){const o=M[(i+j)%n],dx=m.x-o.x,dy=m.y-o.y,dz=m.z-o.z,d=Math.hypot(dx,dy,dz)||1;if(d<L*1.15){const f=(L*1.15-d)/d*7;ax+=dx*f;ay+=dy*f;az+=dz*f}}
    const qx=m.x-p.x,qy=m.y-p.y,qz=m.z-p.z,qd=Math.hypot(qx,qy,qz)||1,av=L*2.2+p.size*5;if(qd<av&&!sp.e){const f=(av-qd)/qd*5;ax+=qx*f;ay+=qy*f;az+=qz*f}
    const fl=floorY(m.x,m.z),flA=floorY(m.x+m.vx*.35,m.z+m.vz*.35);if(m.y<fl+L*1.5)ay+=spd*4;if(flA<-60&&m.y<flA+L*1.5){ay+=Math.min(spd*12,spd*4+(flA+L*1.5-m.y)*6);if(m.vy<0)ay-=m.vy*4}if(m.y>-L-4)ay-=spd*3;if(fl>-80){ax+=(e.x-m.x)*3;az+=(e.z-m.z)*3}
    for(const c of e.solM||[]){const dx=m.x-c[0],dy=m.y-c[1],dz=m.z-c[2],d=Math.hypot(dx,dy,dz)||1,rr=c[3]+L*2.5;if(d<rr){const f=(rr-d)/d*9;ax+=dx*f;ay+=dy*f*.5;az+=dz*f}}
    if(m.rec>0)m.rec-=dt;if(m.wet>0){m.wet-=dt;if(e.dist<2600&&Math.random()<dt*(L>100?14:5))ppEmit(0,m.x,m.y,m.z,1,{r:L*.12,s:.5+L/600});const w=Math.exp(-dt*3.2);m.vx*=w;m.vz*=w;m.vy*=Math.exp(-dt*5)}m.vx+=ax*dt;m.vy+=ay*dt;m.vz+=az*dt;const v=Math.hypot(m.vx,m.vy,m.vz)||1,vmax=spd*(e.ball?2.5:1.8)*(m.rec>0?.6:1),vmin=spd*.45,cl0=v>vmax?vmax/v:v<vmin?vmin/v:1,cl=1+(cl0-1)*Math.min(1,dt*(cl0<1?3.5:5));m.vx*=cl;m.vy*=cl;m.vz*=cl;
    const mox=m.x,moz=m.z;m.x+=m.vx*dt;m.y+=m.vy*dt;m.z+=m.vz*dt;keepOut(m,L,mox,moz,e.solM,dt);
    const ny=Math.atan2(m.vz,m.vx),dyaw=angDiff(ny,m.yaw)*Math.min(1,dt*9);m.yaw+=dyaw;m.roll+=(clamp(-dyaw/Math.max(dt,.001)*.12,-1,1)-m.roll)*Math.min(1,dt*5);m.pitch+=(Math.atan2(m.vy,Math.hypot(m.vx,m.vz))*.7-m.pitch)*Math.min(1,dt*8);m.ph+=dt*(5+v*.05)}
  if(e.ball){e.vx*=.92;e.vz*=.92;e.vy*=.92}
}
/* bubbles that belong to an animal: air carried down when an air-breather dives from the surface,
   and the bubble streams dolphins release from their blowholes (often while whistling) */
const AIRB={dolphin:1,whale:1,sealion:1,turtle:1,dugong:1};
function bubbleLife(e,sp,dt){if(e.dist>2600||!AIRB[sp.t])return;const top=e.y>-sp.L*.6;
  if(!e.mem&&e.wasTop&&!top&&e.vy<-40)ppEmit(0,e.x,e.y+sp.L*.1,e.z,Math.round(5+Math.min(18,sp.L*.03)),{r:sp.L*.2,s:.5+sp.L/700,vx:e.vx*.2,vz:e.vz*.2,sp:25});e.wasTop=top;
  if(sp.t==='dolphin'&&!e.st){if(!(e.bubT>0)&&Math.random()<dt*.04)e.bubT=rnd(.6,1.6);
    if(e.bubT>0){e.bubT-=dt;const b=e.mem&&e.mem.length?e.mem[(e.bubM??(e.bubM=Math.floor(Math.random()*99)))%e.mem.length]:e;if(b.st)return;if(Math.random()<dt*24){const L=sp.L,cp=Math.cos(b.pitch||0);ppEmit(0,b.x+Math.cos(b.yaw)*cp*L*.28,b.y+L*.08,b.z+Math.sin(b.yaw)*cp*L*.28,1,{r:3,s:rnd(.5,1.3),vx:b.vx*.15,vz:b.vz*.15})}}else e.bubM=undefined}}
/* ---------- movement: feel ahead, steer around what is solid, turn and accelerate like a real body ---------- */
/* solids near a point: rocks, coral heads, wreck hulls, platform legs, bridge piers (absolute [x,y,z,r]) */
export function solidsNear(x,z,R){const o=[];for(const ch of nearChunks(x,z))for(const c of ch.cols)if(Math.abs(c[0]-x)<R+c[3]&&Math.abs(c[2]-z)<R+c[3])o.push(c);return o}
/* adjust a desired direction so the animal goes around the seabed, the shore and solid objects; returns [ux,uy,uz,speedFactor] */
function avoid(e,ux,uy,uz,s,L){
  const look=Math.max(L*1.6,Math.abs(s)*1.15+60),clr=30+L*.3,yaw=Math.atan2(uz,ux);let slow=1;
  const fa=floorY(e.x+ux*look,e.z+uz*look),yAhead=e.y+uy*look;
  if(fa>-60||fa+clr>yAhead){
    const fl=floorY(e.x+Math.cos(yaw+.75)*look,e.z+Math.sin(yaw+.75)*look),fr=floorY(e.x+Math.cos(yaw-.75)*look,e.z+Math.sin(yaw-.75)*look);
    const climb=fa<=-60&&fa+clr<-L*.6-10;
    if(climb)uy=Math.max(uy,clamp((fa+clr-e.y)/look,0,.8)+.15);
    else{const side=fl<fr?1:-1,turn=fa>-60?1.4:1;const y2=yaw+side*turn;ux=Math.cos(y2);uz=Math.sin(y2);slow=.6}}
  const S=e.sol||(e.sol=solidsNear(e.x,e.z,look+400));
  for(const c of S){const cx=c[0]-e.x,cy=c[1]-e.y,cz=c[2]-e.z,t=cx*ux+cy*uy+cz*uz,rr=c[3]+L*.45;if(t<-rr||t>look+rr)continue;
    const px=cx-ux*t,py=cy-uy*t,pz=cz-uz*t,d=Math.hypot(px,py,pz);if(d>=rr)continue;
    const k=(1-Math.max(0,t)/(look+rr))*2.2,n=d>1?1/d:0,lx=d>1?-px*n:-uz,ly=d>1?-py*n:0,lz=d>1?-pz*n:ux;
    ux+=lx*k;uy+=ly*k*.6;uz+=lz*k;slow=Math.min(slow,.55+.45*Math.max(0,t)/(look+rr))}
  const m=Math.hypot(ux,uy,uz)||1;return [ux/m,uy/m,uz/m,slow]}
/* turn toward a direction at a rate set by body size, bank into the turn, and change speed with limited acceleration */
function steerTo(e,ux,uy,uz,s,dt,burst){
  if(e.stF!==OCN.fr-1){const hv=Math.hypot(e.vx,e.vz);if(hv+Math.abs(e.vy)>1){e.pv=Math.atan2(e.vy,hv);if(hv>1)e.yaw=Math.atan2(e.vz,e.vx)}}e.stF=OCN.fr;
  const L=e.sp.L,w=clamp(320/L,.5,3.4)*(burst?1.4:1),yD=Math.atan2(uz,ux),pD=clamp(Math.atan2(uy,Math.hypot(ux,uz)),-.95,.95);
  const dy=clamp(angDiff(yD,e.yaw),-w*dt,w*dt);e.yaw+=dy;e.pv=(e.pv||0)+clamp(pD-(e.pv||0),-w*.7*dt,w*.7*dt);
  const cur=Math.hypot(e.vx,e.vy,e.vz),acc=Math.max(60,spSpeed(e.sp)*(burst?2.4:1.1)),sp2=cur+clamp(s-cur,-acc*1.6*dt,acc*dt);
  const cp=Math.cos(e.pv);e.vx=Math.cos(e.yaw)*cp*sp2;e.vy=Math.sin(e.pv)*sp2;e.vz=Math.sin(e.yaw)*cp*sp2;
  e.roll=(e.roll||0)+(clamp(-dy/Math.max(dt,1e-3)*.22,-.8,.8)-(e.roll||0))*Math.min(1,dt*4)}
/* after moving: never inside the seabed, the shore or a solid object */
function keepOut(o,L,ox,oz,sol,dt){
  const mv=Math.hypot(o.vx,o.vy,o.vz)*(dt||1/60);
  /* shore: slide along the coast instead of bouncing */
  let f=floorY(o.x,o.z);if(f>-45){if(floorY(o.x,oz)<=-45){o.z=oz;o.vz*=.3}else if(floorY(ox,o.z)<=-45){o.x=ox;o.vx*=.3}else{o.x=ox;o.z=oz;o.vx*=.3;o.vz*=.3;return}f=floorY(o.x,o.z)}
  /* seabed: ease up over bumps, never more than a short step per frame */
  {const t=f+L*.12+4,g=t-o.y;if(g>0){o.y+=Math.min(g,Math.max(g*.3,mv*1.5+3));if(o.vy<g*3)o.vy=g*3}}
  /* solids: one combined push away from everything it touches, capped per frame, and no velocity into them */
  let px=0,py=0,pz=0,hit=0;
  for(const c of sol||[]){const dx=o.x-c[0],dy=o.y-c[1],dz=o.z-c[2],d=Math.hypot(dx,dy,dz),m=c[3]+L*.3;if(d<m&&d>.01){hit=1;const want=(m-d)*(d<m*.8?1:.5);px+=dx/d*want;py+=dy/d*want;pz+=dz/d*want;
    const vn=(o.vx*dx+o.vy*dy+o.vz*dz)/d;if(vn<0){o.vx-=vn*dx/d;o.vy-=vn*dy/d;o.vz-=vn*dz/d}}}
  o.ins=hit?(o.ins||0)+1:0;if(hit){const pl=Math.hypot(px,py,pz),cap=o.ins>6?pl:Math.max(4,L*.06,mv*1.6,pl*.25);if(pl>cap){const k=cap/pl;px*=k;py*=k;pz*=k}o.x+=px;o.y+=py;o.z+=pz}}
/* animals that rest: nurse, whitetip and leopard sharks and stingrays lie on the bottom by day and hunt at night;
   sea turtles sleep wedged under a ledge at night. Swim right up to one and it wakes and moves off */
const REST={nurse:'day',wtreef:'day',leopardsh:'day',stingray:'day',bluespot:'day',adultgreen:'night',hawksbill:'night',blackturtle:'night',juvgreen:'night',kempA:'night',flatback:'night'};
const REST_TIP={nurse:'A nurse shark is resting on the bottom. Nurse sharks lie still by day and hunt crabs and octopus at night.',wtreef:'A whitetip reef shark is resting on the sand. Unlike most sharks it can lie still and pump water over its gills, then it hunts at night.',
  leopardsh:'A leopard (zebra) shark is resting on the sand, facing into the current. It forages at night.',stingray:'A stingray lies half buried in the sand. Rays rest by day and dig for clams and worms at night.',bluespot:'A blue-spotted stingray is resting on the sand.',
  adultgreen:'A green turtle is asleep, wedged under a ledge. Turtles can sleep underwater for hours without breathing.',hawksbill:'A hawksbill is asleep under the reef, safe from sharks.',blackturtle:'A sea turtle is sleeping under a ledge.',juvgreen:'A young green turtle has tucked in under the reef to sleep.',kempA:"A Kemp's ridley is resting on the bottom.",flatback:'A flatback turtle is resting on the bottom.'};
function restingNow(e,dist){const w=REST[e.id];if(!w||e.mem||e.chasing||(e.wake>0))return false;const n=OCN.night||0;if(!(w==='night'?n>.5:n<.35))return false;if(floorY(e.x,e.z)>-120)return false;return true}
function restStep(e,dt,dist){const sp=e.sp,L=sp.L,p=$s.OP;
  if(dist<L*1.2+120&&Math.hypot(p.vx,p.vz)>60){e.wake=25;e.st=undefined;e.rs=null;return}
  if(!e.rs){let tx=e.x,tz=e.z;if(sp.t==='turtle'){let best=null,bd=1200;for(const c of solidsNear(e.x,e.z,1200))if(c[3]>35){const d=Math.hypot(c[0]-e.x,c[2]-e.z);if(d<bd){bd=d;best=c}}if(best){const a=Math.atan2(e.z-best[2],e.x-best[0]);tx=best[0]+Math.cos(a)*(best[3]+L*.45);tz=best[2]+Math.sin(a)*(best[3]+L*.45)}}e.rs=[tx,tz]}
  const [tx,tz]=e.rs,f=floorY(tx,tz),ty=f+L*(sp.t==='ray'?.04:sp.t==='turtle'?.18:.1),dx=tx-e.x,dz=tz-e.z,dh=Math.hypot(dx,dz);
  if(dh>40){const d=Math.hypot(dx,ty-e.y,dz)||1,a=avoid(e,dx/d,(ty-e.y)/d,dz/d,spSpeed(sp)*.5,L);steerTo(e,a[0],a[1],a[2],spSpeed(sp)*.5*a[3],dt,false);return}
  e.st='rest';e.vx*=Math.exp(-dt*2);e.vz*=Math.exp(-dt*2);e.vy=(ty-e.y)*1.5;e.pitch*=Math.exp(-dt*2);e.ph-=dt*(sp.t==='turtle'?4.8:4.3);
  if(dist<1300&&REST_TIP[e.id])ocTip('rest'+e.id,REST_TIP[e.id],5)}
export function updateLife(dt){
  OCN.fr=(OCN.fr||0)+1;
  const p=$s.OP,head=[p.x+Math.cos(p.pitch)*Math.cos(p.yaw)*p.size*.6,p.y+Math.sin(p.pitch)*p.size*.6,p.z+Math.cos(p.pitch)*Math.sin(p.yaw)*p.size*.6];
  for(const e of OCN.ents){
    if(e.frozen){e.ph+=dt*4;continue}
    const sp=e.sp,spd=sp.t==='eel'?18:spSpeed(sp);e.ph+=dt*(sp.t==='jelly'?2:5+spd*.03);if((e.solT=(e.solT||0)-dt)<=0){e.solT=.5;e.sol=null}const ox=e.x,oz=e.z;
    if(e.en===undefined)e.en=.6+Math.random()*.4;if(e.rec>0)e.rec-=dt;e.tt-=dt;e.cool=Math.max(0,e.cool-dt);e.bored=Math.max(0,(e.bored||0)-dt);
    const hdx=e.hx-e.x,hdy=e.hy-e.y,hdz=e.hz-e.z,fromHome=Math.hypot(hdx,hdy,hdz),pFromHome=Math.hypot(p.x-e.hx,p.y-e.hy,p.z-e.hz);
    const dx=p.x-e.x,dy=p.y-e.y,dz=p.z-e.z,dist=Math.hypot(dx,dy,dz);e.dist=dist;
    let tv=null;
    if(e.wake>0)e.wake-=dt;const resting=restingNow(e,dist);if(!resting&&e.st==='rest'){e.st=undefined;e.rs=null}
    if(sp.d&&!resting&&e.cool<=0&&e.bored<=0&&!p.hidden&&p.hp>0&&dist<(sp.t==='eel'?280:1500)&&pFromHome<e.range+reachOf(sp)&&p.size<sp.L*.6){tv=[dx/dist,dy/dist,dz/dist];if(!e.chasing){e.chasing=1;ocTip('chase'+e.id,`A ${sp.n.toLowerCase()} is hunting you! Dash away, or hide in seaweed or the reef.`,3)}
      if(dist<sp.L*.32+p.size){ocHurt(clamp(sp.L/10,12,35),`A ${sp.n.toLowerCase()} bit you!`,e);e.cool=6;e.chasing=0;if(++e.nCh>=2)e.bored=30}}
    else e.chasing=0;
    if(sp.t==='jelly'||sp.t==='plastic'||sp.t==='conch'){e.vx*=.98;e.vz*=.98;e.vy=Math.sin(e.ph*.5)*3;const [cu,cv]=currentAt(-e.z/UPD,e.x/UPD);e.x+=cu*10*dt;e.z-=cv*10*dt}
    else if(resting&&!tv)restStep(e,dt,dist);
    else if(AERIAL[e.id]&&!e.mem&&!tv&&aerialStep(e,AERIAL[e.id],dt)){}
    else{e.pitchO=undefined;
      if(e.wy===undefined)e.wy=e.yaw;if(e.tt<=0){e.tt=2+Math.random()*4;e.wy=e.yaw+(Math.random()-.5)*1.8;e.ty=e.sp.h==='surf'?-6:e.sp.h==='surfz'?-50-Math.random()*70:clamp(e.ty+(Math.random()-.5)*120,-2500,-30)}
      let ux=Math.cos(e.wy),uz=Math.sin(e.wy),uy=clamp((e.ty-e.y)*(e.upT?.02:.01),-.6,e.upT?1.2:.6),s=e.upT?spd*1.3:spd;
      if(isHunter(e)&&!tv){e.hT=(e.hT||0)-dt;if(e.hT<=0){e.hT=2;e.prey=null;let bd=3500;for(const o of OCN.ents.concat(OCN.res||[]))if(o.mem&&o.mem.length&&o.cx!==undefined&&o.sp.L<sp.L*.33&&o.sp.t!=='jelly'&&!(o.hide>.3)){const d=Math.hypot(o.cx-e.x,o.cy-e.y,o.cz-e.z);if(d<bd){bd=d;e.prey=o}}}
        const pr=e.prey;if(pr&&!pr.dead&&pr.mem.length&&fromHome<=e.range){const dx=pr.cx-e.x,dy=pr.cy-e.y,dz=pr.cz-e.z,d=Math.hypot(dx,dy,dz)||1;ux=dx/d;uy=dy/d;uz=dz/d;s=Math.min(spd*1.5,300);
          e.eatT=(e.eatT||0)-dt;if(e.eatT<=0&&!(pr.hide>.3))for(let i=0;i<pr.mem.length;i++){const m=pr.mem[i];if(Math.hypot(m.x-e.x,m.y-e.y,m.z-e.z)<sp.L*.45+pr.sp.L){pr.mem.splice(i,1);e.eatT=1.6;break}}}}
      if(tv){ux=tv[0];uy=tv[1];uz=tv[2];s=sp.t==='eel'?260:clamp(sp.L*1.6,170,420);e.chT=(e.chT||0)+dt;if(e.chT>chaseMax(sp)){e.cool=4;e.chT=0;e.chasing=0;if(++e.nCh>=2)e.bored=30}}
      else{e.chT=0;if(fromHome>e.range){ux=hdx/fromHome;uy=hdy/fromHome;uz=hdz/fromHome;s=Math.max(spd,60)*1.3;if(sp.t==='eel'&&fromHome<e.range*3)s=120}else if(sp.t==='eel'){s=0;uy=0}else if(e.cool>0){ux=-dx/dist;uz=-dz/dist}}
      if(e.y>-sp.L*.3-8&&sp.h!=='surf')uy=Math.min(uy,-.3);
      /* stamina: bursts (chasing, fleeing, hunting) tire an animal out; cruising lets it recover */
      const burst=s>spd*1.15;e.en=clamp(e.en+dt*(burst?-(s/spd-1)*.11:.045),0,1);
      if(e.en<.3)s=Math.min(s,spd*(.55+e.en));if(e.rec>0)s=Math.min(s,spd*.6);
      if(sp.t==='eel'&&s===0){e.vx*=.9;e.vy*=.9;e.vz*=.9}
      else{const a=avoid(e,ux,uy,uz,s,sp.L);steerTo(e,a[0],a[1],a[2],s*a[3],dt,burst)}
    }
    if(e.wet>0){e.wet-=dt;const w=Math.exp(-dt*3.2);e.vx*=w;e.vz*=w;e.vy*=Math.exp(-dt*5);if(e.dist<2600&&Math.random()<dt*30)ppEmit(0,e.x-Math.cos(e.yaw)*sp.L*.2,e.y,e.z-Math.sin(e.yaw)*sp.L*.2,2,{r:sp.L*.15,s:.6+sp.L/600})}
    bubbleLife(e,sp,dt);
    if(!e.st&&!e.mem&&e.roll)e.roll*=Math.exp(-dt*3);
    e.x+=e.vx*dt;e.y+=e.vy*dt;e.z+=e.vz*dt;voiceTick(e,dt);
    if(!(e.st==='air'||e.st==='breach')&&sp.t!=='jelly'&&sp.t!=='plastic'){if(!e.sol)e.sol=solidsNear(e.x,e.z,600);keepOut(e,sp.L,ox,oz,e.sol,dt)}
    if(Math.hypot(e.vx,e.vz)>1&&!(e.st==='air'||e.st==='breach'||e.st==='fluke')){const ny=Math.atan2(e.vz,e.vx);e.yaw+=angDiff(ny,e.yaw)*Math.min(1,dt*8);e.pitch+=(Math.atan2(e.vy,Math.hypot(e.vx,e.vz))*.7-e.pitch)*Math.min(1,dt*5)}
    if(e.pitchO!==undefined)e.pitch+=(e.pitchO-e.pitch)*Math.min(1,dt*(e.st==='air'||e.st==='breach'?12:3));
    if(e.mem)schoolUpdate(e,dt);
    if((sp.e||sp.bad)&&p.hp>0&&e.mem){for(let i=0;i<e.mem.length;i++){const m=e.mem[i];if(Math.hypot(head[0]-m.x,head[1]-m.y,head[2]-m.z)<p.size*(OCN.lunge>0?2:1.2)+sp.L*.6){e.mem.splice(i,1);eatReward(sp);break}}}
    else if((sp.e||sp.bad)&&p.hp>0){const hd=Math.hypot(head[0]-e.x,head[1]-e.y,head[2]-e.z);if(hd<p.size*(OCN.lunge>0?2:1.2)+sp.L*.6){e.dead=1;OCN.lunge=0;
      if(sp.bad){snd('pCrinkle','self');$s.OP.hp-=18;$s.OP.food=Math.min(100,$s.OP.food+5);OCN.flash=.4;ocTip('plastic','That was a plastic bag, not a jellyfish! Plastic in the ocean harms turtles. -18 health.',4.2)}
      else{const v=sp.t==='shrimp'?6:sp.L>40?28:18;$s.OP.food=Math.min(100,$s.OP.food+v);OCN.eaten=(OCN.eaten||0)+1;snd(sp.t==='jelly'?'pSquelch':'pCrunch','self');ocTip('ate'+e.id,`Yum, a ${sp.n.toLowerCase()}! +${v} food.`,2)}}}
    if(dist>5400)e.dead=1;
  }
  OCN.ents=OCN.ents.filter(e=>!e.dead);
}
