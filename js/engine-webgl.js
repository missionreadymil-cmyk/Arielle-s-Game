/* First Tide - engine-webgl.js
   G3 WebGL renderer: canvases, shaders (beach + ocean programs), shadow-map FBO, procedural mesh toolkit (sphRaw, normals, deform, loft, smooth, batch, addTo, bake), transforms, part()/limb() drawing and matrices. */
import { $s } from './state.js';
import { $, K, SHORE, TAU, clamp, hex3 } from './config.js';

export const cv=$('c'),ctx=cv.getContext('2d'),glc=$('gl');

/* =================== TURTLE'S EYE VIEW (WebGL) =================== */
export const G3={ok:false,depth:false,owned:[]};export let gl=null;
export const lin=(h,m)=>hex3(h).map(v=>Math.pow(v,2.2)*(m===undefined?1:m));
export const mixc=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const ID3=[1,0,0,0,1,0,0,0,1],WHITE=[1,1,1];

/* ---------- geometry toolkit ---------- */
function sphRaw(r,c){const P=[],I=[];for(let i=0;i<=r;i++){const v=i/r*Math.PI;for(let j=0;j<=c;j++){const u=j/c*TAU;P.push(Math.sin(v)*Math.cos(u),Math.cos(v),Math.sin(v)*Math.sin(u))}}for(let i=0;i<r;i++)for(let j=0;j<c;j++){const a=i*(c+1)+j,b=a+c+1;I.push(a,b,a+1,b,b+1,a+1)}return {P,I}}
export function normals(P,I,weld){
  const n=P.length/3,N=new Float64Array(P.length);
  for(let i=0;i<I.length;i+=3){const a=I[i]*3,b=I[i+1]*3,c=I[i+2]*3;const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],vx=P[c]-P[a],vy=P[c+1]-P[a+1],vz=P[c+2]-P[a+2];const nx=-(uy*vz-uz*vy),ny=-(uz*vx-ux*vz),nz=-(ux*vy-uy*vx);for(const k of [a,b,c]){N[k]+=nx;N[k+1]+=ny;N[k+2]+=nz}}
  if(weld!==false){const map=new Map(),key=i=>Math.round(P[i*3]*500)+','+Math.round(P[i*3+1]*500)+','+Math.round(P[i*3+2]*500);
    for(let i=0;i<n;i++){const k=key(i);let e=map.get(k);if(!e){e=[0,0,0];map.set(k,e)}e[0]+=N[i*3];e[1]+=N[i*3+1];e[2]+=N[i*3+2]}
    for(let i=0;i<n;i++){const e=map.get(key(i));N[i*3]=e[0];N[i*3+1]=e[1];N[i*3+2]=e[2]}}
  const out=new Array(P.length);for(let i=0;i<n;i++){const l=Math.hypot(N[i*3],N[i*3+1],N[i*3+2])||1;out[i*3]=N[i*3]/l;out[i*3+1]=N[i*3+1]/l;out[i*3+2]=N[i*3+2]/l}return out;
}
export const turtleDome=sphRaw(20,40),turtleHead=sphRaw(16,28),turtleEyeMesh=sphRaw(8,12);
export const SPH0=sphRaw(12,20),SPHL0=sphRaw(5,8);
export function deform(src,fn,weld){const P=[];for(let i=0;i<src.P.length;i+=3)P.push(...fn(src.P[i],src.P[i+1],src.P[i+2]));return {P,N:normals(P,src.I,weld),I:src.I}}
export const ring=(x,y,z,ry,rz)=>({c:[x,y,z],ry,rz:rz===undefined?ry:rz});
export function loft(rings,seg,caps,jit){
  const P=[],I=[],n=rings.length,fr=[];
  for(let r=0;r<n;r++){const c=rings[r].c,a=rings[Math.max(0,r-1)].c,b=rings[Math.min(n-1,r+1)].c;let T=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...T)||1;T=T.map(v=>v/l);
    const U=Math.abs(T[1])>.9?[1,0,0]:[0,1,0];let Sd=cross(T,U);l=Math.hypot(...Sd);Sd=Sd.map(v=>v/l);const V=cross(Sd,T);fr.push([Sd,V]);
    for(let j=0;j<=seg;j++){const u=j/seg*TAU,cu=Math.cos(u),su=Math.sin(u),jf=jit&&r>0&&r<n-1?jit(r,j===seg?0:u):1;for(let k=0;k<3;k++)P.push(c[k]+(Sd[k]*cu*rings[r].rz+V[k]*su*rings[r].ry)*jf)}}
  for(let r=0;r<n-1;r++)for(let j=0;j<seg;j++){const a=r*(seg+1)+j,b=a+seg+1;I.push(a,a+1,b,b,a+1,b+1)}
  if(caps){for(const [r,end] of [[0,0],[n-1,1]]){const c=rings[r].c,base=P.length/3;P.push(...c);const [Sd,V]=fr[r];
    for(let j=0;j<=seg;j++){const u=j/seg*TAU;for(let k=0;k<3;k++)P.push(c[k]+Sd[k]*Math.cos(u)*rings[r].rz+V[k]*Math.sin(u)*rings[r].ry)}
    for(let j=0;j<seg;j++)end?I.push(base,base+1+j,base+2+j):I.push(base,base+2+j,base+1+j)}}
  return {P,N:normals(P,I),I};
}
export function smooth(rings,sub){const o=[],n=rings.length,cr=(a,b,c,d,t)=>.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
  for(let i=0;i<n-1;i++){const a=rings[Math.max(0,i-1)],b=rings[i],c=rings[i+1],d=rings[Math.min(n-1,i+2)];
    for(let k=0;k<sub;k++){const t=k/sub;o.push({c:[0,1,2].map(j=>cr(a.c[j],b.c[j],c.c[j],d.c[j],t)),ry:Math.max(.02,cr(a.ry,b.ry,c.ry,d.ry,t)),rz:Math.max(.02,cr(a.rz,b.rz,c.rz,d.rz,t))})}}
  o.push(rings[n-1]);return o}
const gNew=()=>({P:[],N:[],C:[],M:[],I:[]});
export const batch=()=>({gs:[gNew()]});
export function addTo(bt,src,T){
  let g=bt.gs[bt.gs.length-1];const nv=src.P.length/3;if(g.P.length/3+nv>60000){g=gNew();bt.gs.push(g)}
  const base=g.P.length/3,R=T.R||ID3,t=T.t||[0,0,0],s=T.s||[1,1,1],mat=T.mat||0;
  for(let i=0;i<nv;i++){
    const x=src.P[i*3]*s[0],y=src.P[i*3+1]*s[1],z=src.P[i*3+2]*s[2],p=ap3(R,[x,y,z]);g.P.push(p[0]+t[0],p[1]+t[1],p[2]+t[2]);
    const nn=ap3(R,[src.N[i*3]/s[0],src.N[i*3+1]/s[1],src.N[i*3+2]/s[2]]),l=Math.hypot(...nn)||1;g.N.push(nn[0]/l,nn[1]/l,nn[2]/l);
    const c=typeof T.col==='function'?T.col(x,y,z):(T.col||WHITE);g.C.push(c[0],c[1],c[2]);g.M.push(typeof mat==='function'?mat(x,y,z):mat);
  }
  for(const k of src.I)g.I.push(k+base);
}
const TR=(x,y,z,ry,rx,rz,sx,sy,sz,col,mat)=>({t:[x,y,z],R:rot3(ry||0,rx||0,rz||0),s:[sx,sy===undefined?sx:sy,sz===undefined?sx:sz],col,mat});
export function bake(bt){return bt.gs.filter(g=>g.I.length).map(g=>G3.mk(g.P,g.N,g.I,g.C,g.M))}
export function rot3(ry,rx,rz){const cy=Math.cos(ry),sy=Math.sin(ry),cx=Math.cos(rx),sx=Math.sin(rx),cz=Math.cos(rz),sz=Math.sin(rz);return mul3(mul3([cy,0,sy,0,1,0,-sy,0,cy],[1,0,0,0,cx,-sx,0,sx,cx]),[cz,-sz,0,sz,cz,0,0,0,1])}
function mul3(A,Bm){const o=new Array(9);for(let r=0;r<3;r++)for(let c=0;c<3;c++)o[r*3+c]=A[r*3]*Bm[c]+A[r*3+1]*Bm[3+c]+A[r*3+2]*Bm[6+c];return o}
const ap3=(R,v)=>[R[0]*v[0]+R[1]*v[1]+R[2]*v[2],R[3]*v[0]+R[4]*v[1]+R[5]*v[2],R[6]*v[0]+R[7]*v[1]+R[8]*v[2]];
export const node=(x,y,z,ry,rx,rz)=>({R:rot3(ry||0,rx||0,rz||0),t:[x,y,z]});
export function child(P,lx,ly,lz,ry,rx,rz){const o=ap3(P.R,[lx,ly,lz]);return {R:mul3(P.R,rot3(ry||0,rx||0,rz||0)),t:[P.t[0]+o[0],P.t[1]+o[1],P.t[2]+o[2]]}}
export const ROOT=node(0,0,0);

// Shared local landmarks for the sculpt and fragment shader, in centimetres.
export const vetFace = Object.freeze({
  eye:3.06, eyeHalf:1.46, eyeY:.12, noseY:-3.59, noseHalf:.87,
  lipY:-5.92, lipHalf:2.69, smile:.22, bow:.033
});

/* ---------- shaders ---------- */
export function glInit(){
  try{gl=glc.getContext('webgl',{antialias:true,alpha:false,powerPreference:'high-performance'})}catch(e){gl=null}
  if(!gl)return;
  try{
  const HP='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n';
  const COMMON=`uniform float uExp;uniform vec4 uTV;
  float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
  vec2 hash2(vec2 p){vec3 p3=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));p3+=dot(p3,p3.yzx+33.33);return fract((p3.xx+p3.yz)*p3.zy);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}
  vec3 voronoi(vec2 x){vec2 n=floor(x),f=fract(x),mg=vec2(0.),mr=vec2(0.);float md=8.;
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),o=hash2(n+g)*.8+.1,r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}
    float ed=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 g=mg+vec2(float(i),float(j)),o=hash2(n+g)*.8+.1,r=g+o-f;if(dot(mr-r,mr-r)>.00001)ed=min(ed,dot(.5*(mr+r),normalize(r-mr)));}
    return vec3(sqrt(md),ed,hash(n+mg));}
  /* how a sea turtle sees (uTV: x on/off, y dim-light vision, z long-wave loss, w short-wave cut)
     daylight: cones at ~440/502/562 nm behind coloured oil droplets, overall peak ~580 nm and weak below 500 nm,
     so yellow-greens read brighter, deep blues darker, and hues are more distinct;
     dim light: hatchlings are most sensitive at 360-480 nm and see light far dimmer than a moonless beach, with little colour */
  vec3 turtleEye(vec3 c){if(uTV.x<.01)return c;vec3 o=c;o.r*=1.-uTV.z;o.b*=1.-uTV.w;
    const vec3 HL=vec3(.2126,.7152,.0722);float Lh=dot(o,HL),Lt=dot(o,vec3(.36,.56,.08));
    vec3 p=o*clamp(Lt/max(Lh,1e-5),.62,1.45);float Lp=dot(p,HL);p=max(mix(vec3(Lp),p,1.22),0.);
    float Ls=dot(o,vec3(.03,.42,.75));vec3 sc=mix(vec3(Ls)*vec3(.7,.93,1.22),p,.38)*(1.18-uTV.z*.9);
    return mix(c,mix(p,sc,uTV.y),uTV.x);}
  vec3 tonemap(vec3 c){c=turtleEye(c);c*=uExp;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}`;
  const LIGHT=`uniform vec3 uL,uLC,uSky,uGnd,uFog,uEye;uniform float uFogD,uShOn,uUnder,uSurf;uniform sampler2D uShadow;uniform mat4 uLVP;
  float unpack(vec4 v){return dot(v,vec4(1.,1./255.,1./65025.,1./16581375.));}
  float shadowAt(vec3 w){if(uShOn<.5)return 1.;vec4 lp=uLVP*vec4(w,1.);vec3 p=lp.xyz/lp.w*.5+.5;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
    vec2 tc=p.xy*1024.-.5,f=fract(tc),b=(floor(tc)+.5)/1024.;float z=p.z-.0018;
    float s00=step(z,unpack(texture2D(uShadow,b))),s10=step(z,unpack(texture2D(uShadow,b+vec2(1.,0.)/1024.))),s01=step(z,unpack(texture2D(uShadow,b+vec2(0.,1.)/1024.))),s11=step(z,unpack(texture2D(uShadow,b+vec2(1.,1.)/1024.)));
    float s=mix(mix(s00,s10,f.x),mix(s01,s11,f.x),f.y);float e=smoothstep(0.,.08,min(min(p.x,1.-p.x),min(p.y,1.-p.y)));return mix(1.,s,e);}
  vec3 shade(vec3 alb,vec3 n,float spec,float rough,float sss,float sh){vec3 v=normalize(uEye-vW);float nl=dot(n,uL),d=max(nl,0.)*sh;
    vec3 amb=mix(uGnd,uSky,n.y*.5+.5);float wrap=max((nl+.6)/1.6,0.)*sss*.6*(.35+.65*sh);
    vec3 h=normalize(uL+v);float sp=pow(max(dot(n,h),0.),rough)*spec*sh*(rough+8.)/40.;float fr=pow(1.-max(dot(n,v),0.),4.);
    return alb*(amb+uLC*(d+wrap))+uLC*sp+fr*uSky*(.3+spec*.5);}
  vec3 fogIt(vec3 c){vec3 v=normalize(vW-uEye);float f=1.-exp(-uFogD*length(uEye-vW));vec3 fc=uFog+uLC*pow(max(dot(v,uL),0.),16.)*.06;if(uUnder>.5)fc*=exp(-(max(uSurf-vW.y,0.)-max(uSurf,0.))*.00035);return mix(c,fc,f);}`;
  const TERR=`float terr(vec2 p){return (${SHORE}.-p.y)*${K}+smoothstep(150.,30.,p.y)*9.;}`;
  function sh(t,src){const s=gl.createShader(t);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s}
  function prog(vs,fs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.bindAttribLocation(p,0,'aP');gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}
    return {p,u,aP:gl.getAttribLocation(p,'aP'),aN:gl.getAttribLocation(p,'aN'),aC:gl.getAttribLocation(p,'aC'),aM:gl.getAttribLocation(p,'aM'),aUV:gl.getAttribLocation(p,'aUV')}}
  G3.obj=prog(`attribute vec3 aP,aN,aC;attribute float aM;attribute vec2 aUV;uniform mat4 uVP,uM;uniform mat3 uNM;uniform float uTv;uniform vec2 uOffv;varying vec3 vW,vN,vO,vC;varying float vM;varying vec2 vUV;
    void main(){vec4 w=uM*vec4(aP,1.);float amp=0.;if(aM>18.5&&aM<19.95)amp=(aM-19.)*66.;else if(aM>43.5&&aM<60.){float f=aM-floor(aM+.5);if(f>.002)amp=pow(f/.45,1.5)*200.;}if(amp>0.){vec2 q=w.xz+uOffv;float ph=dot(q,vec2(.0021,.0013)),s1=sin(uTv*.82-ph*6.2832),s2=sin(uTv*1.97+q.x*.011+q.y*.007),s3=cos(uTv*1.31+q.y*.009-q.x*.004);vec2 D=vec2(.8,.6),Dp=vec2(-.6,.8);vec2 d=amp*(D*(.78*s1+.22)+Dp*.3*s3)+amp*.16*vec2(s2,-s2*.6);w.xz+=d;w.y-=dot(d,d)/(8.*amp+20.);}vW=w.xyz;vN=uNM*aN;vO=aP;vC=aC;vM=aM;vUV=aUV;gl_Position=uVP*w;}`,
    HP+`varying vec3 vW,vN,vO,vC;varying float vM;varying vec2 vUV;uniform sampler2D uTex;uniform float uUseTex;uniform vec3 uTint,uAbs;uniform float uEm,uA,uSpecies,uNight,uCost,uTf,uTurb,uFog2,uCamD,uBarn,uAlg;uniform vec4 uPat,uFace;uniform vec3 uPatC;uniform vec2 uOff;${COMMON}${LIGHT}
    /* player shell designs: x pattern, y strength, z shell shade */
    vec3 cellv(vec2 x){vec2 n=floor(x),f=fract(x),mr=vec2(8.);float h=0.,md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j)),o=hash2(n+g)*.7+.15,r=g+o-f;float d=dot(r,r);if(d<md){md=d;mr=r;h=hash(n+g);}}return vec3(mr,h);}
    float dot2(vec2 v){return dot(v,v);}
    float heartD(vec2 p){p.x=abs(p.x);if(p.y+p.x>1.)return sqrt(dot2(p-vec2(.25,.75)))-.3536;return sqrt(min(dot2(p-vec2(0.,1.)),dot2(p-.5*max(p.x+p.y,0.))))*sign(p.x-p.y);}
    float shellPat(vec3 o){float k=uPat.x,m=0.;vec2 q=o.xz;
      if(k<.5)return 0.;
      if(k<1.5){vec3 c=cellv(q*.42+1.3);float a=atan(c.y,c.x);m=smoothstep(.55,.85,sin(a*9.+c.z*6.)*.5+.5)*smoothstep(.08,.4,length(c.xy));}
      else if(k<2.5){vec3 v=voronoi(q*2.1);m=smoothstep(.24,.12,v.x)*step(.42,v.z);}
      else if(k<3.5){vec3 c=cellv(q*.42+1.3);m=smoothstep(.3,.08,abs(fract(length(c.xy)*6.5)-.5)*2.)*smoothstep(.05,.2,length(c.xy));}
      else if(k<4.5){m=smoothstep(1.45,1.05,abs(o.z))+smoothstep(.5,.2,abs(abs(o.z)-4.3))*.8;}
      else if(k<5.5){float f=fbm(q*.33+3.7);m=1.-smoothstep(.0,.12,abs(sin(f*16.+o.x*.35)));}
      else if(k<6.5){vec3 v=voronoi(q*1.35+.7);m=step(.68,v.z)*smoothstep(.17,.05,v.x);}
      else if(k<7.5){m=smoothstep(.56,.74,sin(o.x*1.5+fbm(q*.5)*2.5)*.5+.5);}
      else{vec2 g=q*.34,c=fract(g+vec2(.5,.25*mod(floor(g.x),2.)))-.5;m=smoothstep(.03,-.03,heartD(vec2(c.y,c.x+.02)*3.2+vec2(0.,.42)));}
      return clamp(m,0.,1.);}
    /* local ocean depth (cm units, compressed below 3.2 m) -> real metres */
    float realD(float l){l=max(l,0.)/100.;return l<3.2?l:3.2+12.*(exp((l-3.2)/6.6)-1.);}
    // Five central plates, staggered costals and a continuous marginal band.
    // Return the local growth origin so the keratin grain follows each plate.
    float scute(vec3 o,out float cid,out vec2 grain){
      vec2 p=o.xz/vec2(9.,7.4);
      p.y/=1.-.22*pow(max(-p.x,0.),2.)-.12*pow(max(p.x,0.),3.);
      float r=length(p),z=abs(p.y),x=p.x;
      if(r>.84){
        float a=atan(p.y,p.x)*3.819719, t=fract(a);
        cid=floor(a)+40.;grain=vec2((t-.5)*.24,r-.84);
        return min(r-.84,min(t,1.-t)*r*.2618);
      }
      float t=(x+.84)/.336,cell=min(4.,floor(t)),local=t-cell;
      float width=(.29-.11*x*x)*(.68+.32*(1.-abs(local*2.-1.)));
      float d=min(.84-r,abs(z-width));
      if(z<width){
        cid=cell;grain=vec2((local-.24)*.336,p.y);
        return min(d,min(local,1.-local)*.336);
      }
      float count=max(4.,uCost),w=1.68/count;
      float k=(x+.84-.19*(z-.22))/w,idx=clamp(floor(k),0.,count-1.);
      cid=10.+idx+step(0.,p.y)*10.;grain=vec2((k-idx-.24)*w,z-.29);
      if(idx>0.)d=min(d,(k-idx)*w);
      if(idx<count-1.)d=min(d,(idx+1.-k)*w);
      return d;
    }
    void main(){vec3 v=normalize(uEye-vW),n=length(vN)>1e-4?normalize(vN):vec3(0.,1.,0.);if(dot(n,v)<0.)n=-n;
      vec3 col=vC*uTint;float spec=.12,rough=20.,sss=0.,em=uEm,m=vM;vec3 o=vO;
      if(uUseTex>.5){vec4 tx=texture2D(uTex,vUV);if(tx.a<.4)discard;col*=pow(tx.rgb,vec3(2.2));}
      if(m>.5&&m<1.5){float cid;vec2 grain;float d=scute(o,cid,grain);
        if(o.y>-.4){
          float seam=smoothstep(.002,.015,d),id=hash(vec2(cid,7.));
          float cloud=noise(o.xz*1.4+id),rad=length(grain);
          vec2 ray=grain/sqrt(.007+rad*rad);
          float amber=noise(ray*5.+rad*3.+cloud*1.42+id*13.);
          float rings=sin(d*185.+cloud*3.);
          col*=(.72+.45*id+.24*cloud)*(.94+.06*rings)*mix(.34,1.,seam);
          col*=mix(vec3(.68,.71,.73),vec3(1.72,1.42,1.07),smoothstep(.23,.84,amber));
          float lip=smoothstep(.005,.016,d)*(1.-smoothstep(.016,.033,d));
          col+=lip*(col*.42+vec3(.018,.014,.008));
          if(uPat.x>.5||abs(uPat.z-1.)>.01){col*=uPat.z>0.?uPat.z:1.;float pm=shellPat(o)*uPat.y;col=mix(col,uPatC*(.82+.36*noise(o.xz*4.)),pm);}
          /* filamentous algae: soft green-brown tufts that thicken as uAlg grows */
          if(uAlg>.01){float fil=noise(vec2(o.x*1.1+noise(o.xz*.7)*2.,o.z*9.)),pat=fbm(o.xz*.32+5.3);float ag=smoothstep(1.02-uAlg*1.05,1.12-uAlg*1.05,pat+fil*.18);
            col=mix(col,mix(vec3(.07,.15,.04),vec3(.26,.34,.1),fil),ag*.92);seam=mix(seam,1.,ag);}
          /* barnacles: pale ridged cones with dark openings, clustered on the rear scutes */
          if(uBarn>.01){vec3 vb=voronoi(o.xz*1.25+vec2(3.1,7.7));float dens=uBarn*(1.15-o.x/18.);float on=step(1.-dens*.9,vb.z);
            float cone=on*smoothstep(.43,.3,vb.x),hole=on*smoothstep(.13,.07,vb.x),rib=.85+.15*sin(atan(vb.x,.1)*20.+vb.z*30.);
            col=mix(col,vec3(.74,.72,.66)*rib*(.8+.3*noise(o.xz*8.)),cone);col=mix(col,vec3(.1,.09,.08),hole);
            n=normalize(n+vec3(.0,.35,.0)*cone);}
        }
        else{float ax=o.x/9.,az=o.z/7.4;float d2=min(abs(az),min(fract((ax+.8)/.3),1.-fract((ax+.8)/.3))*.3);col*=mix(.7,1.,smoothstep(0.,.02,d2));}
        if(uSpecies>.5){float rz=abs(fract(o.z*.47+.5)-.5),ridge=smoothstep(.1,0.,rz)*step(-.2,o.y),dt=smoothstep(.28,.1,abs(fract(o.x*.75)-.5));col=mix(vC*uTint*(.85+.3*noise(o.xz*3.)),vec3(.8,.79,.75),ridge*(.45+.55*dt));}
        spec=.135*(1.-uAlg*.7);rough=32.;}
      else if(m>2.05&&m<2.45){
        // Dedicated turtle skin. Coordinates stay attached to each moving part.
        bool head=m<2.15||m>2.35;
        vec2 uv=head?vec2(o.x*.91,atan(abs(o.z),o.y-.55)*2.65):o.xz*vec2(1.18,1.48);
        vec3 scale=voronoi(uv);
        float net=1.-smoothstep(.012,.087,scale.y);
        float mask=head?(1.-smoothstep(12.76,13.89,o.x))*smoothstep(-1.1,.1,o.y):1.;
        float strength=m>2.25?.13:1.;
        col*=mix(1.,.56+.71*scale.z+.21*scale.x,mask);
        col=mix(col,vec3(.73,.64,.45)*uTint,net*mask*strength*(.41+.32*scale.z));
        if(head){
          float bill=smoothstep(12.52,13.75,o.x);
          float jaw=.02+.23*smoothstep(12.4,13.82,o.x)-.31*smoothstep(13.82,14.84,o.x);
          col*=1.-.84*(1.-smoothstep(.024,.079,abs(o.y-jaw)))*smoothstep(12.21,12.95,o.x);
          col*=mix(vec3(1.),vec3(1.14,1.,.77),bill);
        }
        spec=.075+.06*scale.z;rough=32.;
      }
      else if(m<2.5){vec3 vr=voronoi(o.xz*1.7+o.y*.9);col*=mix(.6,1.,smoothstep(0.,.14,vr.y))*(.86+.28*vr.z);spec=.22;rough=26.;}
      else if(m<3.5){float s=noise(o.xz*2.2)*.5+noise(o.xz*7.)*.3+noise(o.xy*11.)*.2;col*=.74+.45*s;spec=.4;rough=30.;sss=.7;}
      else if(m<4.5){float f=noise(vec2(o.x*1.5,(o.y+o.z)*16.))*.55+noise(vec2(o.x*6.,(o.y-o.z)*40.))*.45;col*=.62+.65*f;spec=.07;rough=8.;sss=.3;}
      else if(m<5.5){float g=noise(vec2(o.x*.35,(o.y+o.z)*7.))*.6+noise(o.xy*2.)*.4;float gr=noise(vec2(o.x*.08,atan(o.z,o.y)*9.));col*=(.7+.45*g)*(.85+.3*gr);spec=.1;rough=12.;}
      else if(m<6.5){col*=.72+.55*noise(o.xz*.9+o.y*.7);sss=1.;spec=.35;rough=26.;}
      else if(m<7.5){col*=.78+.32*smoothstep(.3,.7,fract(o.z*.45+noise(o.xz*.5)*.3));spec=.15;}
      else if(m<8.5){spec=3.;rough=180.;}
      else if(m<9.5){vec2 u=vec2(abs(n.z)>.5?o.x:o.z,o.y);vec2 cl=floor(u*vec2(.16,.2)),f=fract(u*vec2(.16,.2));float w=step(.2,f.x)*step(f.x,.8)*step(.25,f.y)*step(f.y,.8)*(abs(n.y)<.5?1.:0.);float lit=step(.45,hash(cl+vec2(floor(o.z*.02),floor(o.x*.02))));
        col=mix(col,vec3(.01),w);col=mix(col,vec3(1.,.55,.2)*5.,w*lit);em=max(em,w*lit);}
      else if(m<10.5){col*=.6+.65*noise(o.xz*2.5+o.y*1.5);spec=1.;rough=60.;sss=.35;}
      else if(m<11.5){float r=fract(o.y*.3+noise(o.xz*.3)*.2);col*=.66+.4*smoothstep(0.,.25,r)*smoothstep(1.,.6,r)+.12*noise(vec2(atan(o.z,o.x)*8.,o.y*2.));}
      else if(m<12.5){vec3 vr=voronoi(vec2(o.x*1.3,o.y*2.2+o.z*1.1));float edge=1.-smoothstep(.01,.11,vr.y);
        float sheen=pow(1.-clamp(dot(n,v),0.,1.),2.);
        col*=1.-.22*edge+.15*(vr.z-.5);
        col+=vec3(.035,.085,.11)*sheen*(.45+vr.z)*(1.-edge);
        spec=.52+.65*vr.z;rough=62.;}
      else if(m>15.5&&m<16.5){col*=.86+.26*noise(o.xz*.05)+.07*sin(o.x*.12+noise(o.xz*.01)*6.);spec=.05;}
      else if(m>16.5&&m<17.5){float g=sin((o.x+o.z)*.25+noise(o.xz*.05+o.y*.05)*7.);col*=.62+.5*smoothstep(-.3,.3,g);col=mix(col,col.brg,smoothstep(.6,.9,noise(o.xz*.03))*.3);spec=.15;}
      else if(m>17.5&&m<18.5){if(step(.6,fract((o.x+o.z)*.42+noise(o.xy*.1)*.6))+step(.6,fract(o.y*.42))<.5)discard;sss=.6;}
      else if(m>18.5&&m<19.95){col*=.78+.4*noise(o.xy*.05+o.z*.05);sss=1.;spec=.25;}
      else if(m>19.95&&m<20.5){col*=.55+.6*noise(o.xz*.02+o.y*.03)+.15*noise(o.xz*.2+o.y*.2);spec=.08;}
      else if(m>20.5&&m<21.5){float pl=smoothstep(0.,.08,abs(fract(o.y*.05)-.5)-.42);col*=.7+.4*noise(o.xz*.03)-.25*(1.-pl);col=mix(col,vec3(.08,.12,.05),smoothstep(.55,.75,noise(o.xz*.02+o.y*.02))*.6);spec=.06;}
      else if(m>23.5&&m<24.5){col*=.9+.15*noise(o.xz*.3+o.y*.3);spec=.5;rough=40.;}
      else if(m>24.5&&m<25.5){float nn=noise(o.xz*.4+o.y*.4);col*=.7+.45*nn;col=mix(col,col.gbr*.9+.1,smoothstep(.75,.95,noise(o.xz*.07+o.y*.05))*.35);sss=.5;spec=.25;}
      else if(m>13.5&&m<14.5){col*=.8+.3*noise(o.xy*2.5+o.z*2.)+.08*noise(o.yz*9.);spec=.06;rough=8.;sss=.3;}
      /* human-made: 26 ship hull steel (plate seams, slime band at the waterline), 27 netting, 28 paint/concrete, 29 rig steel under marine growth */
      else if(m>25.5&&m<26.5){float sx=abs(fract(o.x*.001)-.5),sy=abs(fract(o.y*.0035)-.5);col*=1.-.16*smoothstep(.485,.5,max(sx,sy));float wl=vW.y-uSurf;
        col=mix(col,vec3(.13,.2,.08),smoothstep(-30.,-200.,wl)*smoothstep(-1400.,-400.,wl)*.6*noise(o.xz*.01+o.y*.02));col*=.86+.24*noise(o.xz*.004+o.y*.01);spec=.55;rough=35.;}
      else if(m>26.5&&m<27.5){vec2 q=vec2(o.x+o.z,o.x-o.z+o.y)*.05;vec2 f=abs(fract(q)-.5);if(min(f.x,f.y)>.06)discard;spec=.1;rough=8.;}
      else if(m>27.5&&m<28.5){col*=.86+.24*noise(o.xz*.02+o.y*.02);float g=smoothstep(uSurf+40.,uSurf-220.,vW.y);col=mix(col,vec3(.2,.25,.18)*(.7+.6*noise(o.xz*.08+o.y*.08)),g*.6);spec=.35;rough=30.;}
      else if(m>28.5&&m<29.5){float g=smoothstep(uSurf+30.,uSurf-160.,vW.y);vec3 v=voronoi(vec2(o.x+o.z,o.y)*.06);
        vec3 grow=mix(vec3(.07,.08,.11),vec3(.86,.78,.66),step(.72,v.z))*(.55+.7*smoothstep(0.,.35,v.x));grow=mix(grow,vec3(.92,.46,.24),step(.9,v.z)*.85);grow=mix(grow,vec3(.55,.3,.6),step(.82,v.z)*step(v.z,.86));
        col=mix(col*(.85+.2*noise(o.xz*.05)),grow,g);n=normalize(n+vec3(.0,.25,.0)*g*smoothstep(.3,0.,v.x));spec=mix(.6,.15,g);rough=mix(40.,10.,g);}
      /* people and facilities: 30 skin, 31 woven fabric, 32 brushed stainless, 33 rubber / inflatable, 34 non-skid deck, 35 glazed tile, 36 wet epoxy floor, 37 hair, 38 glass, 39 light panel */
      else if(m>29.5&&m<30.5){col*=.93+.12*noise(o.xz*.9+o.y*.7)+.04*noise(o.xy*4.);sss=.65;spec=.11;rough=21.;}
      else if(m>30.5&&m<31.5){float wv=.5+.5*sin(o.x*9.+o.z*9.)*sin(o.y*9.);col*=(.88+.1*wv)*(.9+.16*noise(o.xz*.35+o.y*.35));spec=.05;rough=5.;sss=.25;}
      else if(m>31.5&&m<32.5){col*=.88+.14*noise(vec2((o.x+o.z)*.08,o.y*3.));spec=2.4;rough=95.;}
      else if(m>32.5&&m<33.5){col*=.92+.1*noise(o.xz*.25+o.y*.25);spec=.7;rough=38.;}
      else if(m>33.5&&m<34.5){col*=.82+.28*noise(o.xz*3.5);spec=.12;rough=10.;}
      else if(m>34.5&&m<35.5){vec2 tq=abs(fract(vec2(o.x+o.z,o.y)/15.)-.5);float gr=smoothstep(.46,.49,max(tq.x,tq.y));col*=mix(.94+.08*noise(floor(vec2(o.x+o.z,o.y)/15.)*3.1),.62,gr);spec=mix(1.4,.1,gr);rough=mix(90.,8.,gr);}
      else if(m>35.5&&m<36.5){col*=.9+.12*noise(o.xz*.03)+.05*noise(o.xz*.4);spec=1.5;rough=120.;}
      /* 40: hair strands running along the segment's length (ponytail clumps): fine strands around the clump, tone variation and a sheen */
      /* 41-43: imported character models (their texture carries the detail): 41 skin, 42 hair cards, 43 anything else */
      else if(m>40.5&&m<41.5){sss=.9;spec=.26;rough=18.;}
      else if(m>41.5&&m<42.5){spec=.45;rough=40.;}
      else if(m>42.5&&m<43.5){spec=.18;rough=24.;}
      /* 44-53: reef and seabed life (a fraction above the code = how far it sways) */
      else if(m>43.5&&m<44.5){
        vec2 p=vec2(o.x+.48*o.y,o.z-.73*o.y);
        vec3 cup=voronoi(p*.7);
        float rim=smoothstep(.08,.21,cup.x)*(1.-smoothstep(.21,.33,cup.x));
        col*=(.56+.48*smoothstep(.04,.23,cup.x)+.27*rim)*(.82+.33*noise(p*.08));
        col+=vec3(.035,.029,.019)*rim;spec=.18;rough=26.;sss=.25;}
      else if(m>44.5&&m<45.5){
        vec2 p=vec2(o.x+.62*o.y,o.z-.72*o.y);
        float w=fbm(p*.09)*9.+fbm(p*.03+3.1)*6.;
        float g=sin((p.x*.6+p.y*.8)*2.4+w);
        float ridge=smoothstep(-.53,.64,g),groove=smoothstep(.82,1.,g);
        float septa=sin(dot(p,vec2(-6.4,4.8))+w);
        col*=.49+.78*ridge-.22*groove+.1*septa*ridge;
        col+=vec3(.053,.043,.022)*ridge*(1.-groove);spec=.16;rough=20.;}
      else if(m>45.5&&m<46.5){vec3 an=abs(n);vec2 p=an.y>max(an.x,an.z)?o.xz:an.x>an.z?vec2(o.z,o.y):vec2(o.x,o.y);vec3 v=voronoi(p*.55);col*=mix(.56,1.06,smoothstep(.06,.33,v.x))*(.85+.25*noise(o.xz*.06+o.y*.05));spec=.12;}
      else if(m>46.5&&m<47.5){float a=noise(o.xz*1.7+o.y*1.4),b=noise(o.xy*4.3+o.z*3.1);col*=.72+.42*a;col=mix(col,col*1.45+.03,step(.7,b)*.6);sss=.85;spec=.1;rough=10.;}
      else if(m>47.5&&m<48.5){vec2 u=abs(n.x)>abs(n.z)?vec2(o.z,o.y):vec2(o.x,o.y);vec3 v=voronoi(u*.42);if(v.y>.075)discard;col*=.8+.3*noise(u*.3);sss=.8;spec=.1;}
      else if(m>48.5&&m<49.5){vec3 an=abs(n);vec2 p=an.y>max(an.x,an.z)?o.xz:an.x>an.z?vec2(o.z,o.y):vec2(o.x,o.y);vec3 v=voronoi(p*.5);col*=(.72+.4*noise(o.xz*.3+o.y*.3))*mix(.45,1.,smoothstep(.05,.16,v.x));spec=.08;sss=.3;}
      else if(m>49.5&&m<50.5){col*=.78+.36*noise(o.xy*.12+o.z*.12);sss=1.;spec=.3;rough=30.;}
      else if(m>50.5&&m<51.5){float e=noise(vec2(o.x+o.z,o.y*.35)*.9);col*=.84+.22*noise(vec2(o.x*3.+o.z*3.,o.y*.25));col=mix(col,vec3(.42,.38,.26),smoothstep(.72,.9,e)*.45);sss=1.;spec=.45;rough=40.;}
      else if(m>51.5&&m<52.5){col*=(.74+.36*noise(o.xz*.12+o.y*.1))*(.9+.14*sin(o.y*.9+o.x*.4));sss=.95;spec=.7;rough=50.;}
      else if(m>52.5&&m<53.5){col*=.82+.25*noise(o.xz*.6+o.y*.6);float gl=noise(o.xz*2.2+o.y*1.7);col=mix(col,col*1.6+.05,smoothstep(.7,.85,gl)*.5);spec=.9;rough=60.;}
      else if(m>66.5&&m<67.5){
        // Curved strand coordinates follow the side part over the crown.
        float phi=atan(o.z,o.x+1.);
        float sweep=length(vec2(o.x*.91,o.z))+.4*sin(phi*3.);
        float v=o.y+.17*sweep+.81*sin(2.*phi-.62);
        vec2 strand=vec2(v+.23*noise(vec2(v*.65,phi*2.)),phi);
        float locks=noise(strand*vec2(.86,1.9));
        float fibre=noise(strand*vec2(9.,4.));
        float light=pow(smoothstep(.25,.98,locks),2.);
        col*=vec3(.64+.9*locks+.48*light)*(.72+.53*fibre);
        col+=vec3(.022,.014,.008)*light;
        spec=.054+.086*fibre;rough=37.;
      }
      else if(m>65.5&&m<66.5){
        vec2 p=vec2(o.z+.67*o.x+.13*sin(o.y*.62),o.y);
        float fibres=noise(p*vec2(15.,.41));
        col*=(.68+.5*noise(p*vec2(3.1,.15)))*(.74+.53*fibres);
        spec=.043+.105*fibres;rough=29.;
      }
      else if(m>61.5&&m<62.5){
        // The scrub collar meets the neck along a continuous V.
        float neck=step(0.,o.x)*smoothstep(-.09,.09,o.y-50.8-abs(o.z)*1.64)*(1.-smoothstep(5.65,6.19,abs(o.z)));
        col=mix(col*(.93+.08*noise(o.zy*2.)),uFace.rgb*.79,neck);
        spec=.046;rough=12.;sss=.22;
      }
      else if(m>60.5&&m<65.5){
        // Face-local areas stay aligned as the head turns. The lids move over
        // a fixed iris, so blinking doesn't make the pupil change size.
        sss=.35;spec=.052;rough=24.;
        float a=abs(o.z),y=o.y;
        if(o.x>3.6){
          float driver=step(64.5,m),crew=1.-step(.4,abs(m-64.)),tech=1.-step(.4,abs(m-63.));
          float arielle=1.-step(61.5,m);
          float center=mix(3.14+.18*crew-.12*tech,${vetFace.eye},arielle);
          float eyeY=y-arielle*${vetFace.eyeY};
          float t=(a-center)/mix(1.52+.08*crew-.09*tech,${vetFace.eyeHalf},arielle),q=max(0.,1.-t*t),inside=1.-smoothstep(.94,1.05,abs(t));
          float base=.015+(.08+.106*tech-.04*crew+.01*arielle)*t+arielle*${vetFace.eyeY};
          float lower=base-(.38+.115*arielle)*q;
          float upper=lower+uFace.x*(.97+.245*arielle)*q*(1.-.105*t);
          lower+=arielle*.073*(1.-uFace.x)*q;
          upper=max(lower,upper);
          float crease=upper+.32*q+.06;
          col*=1.-.21*inside*(1.-smoothstep(.012,.104,abs(y-crease)));
          col*=1.-.12*inside*(1.-smoothstep(.01,.18,abs(y-lower+.22)));
          float lid=inside*(1.-smoothstep(.04,.53,abs(y-upper)));
          col*=1.-.19*arielle*lid;
          float white=inside*smoothstep(lower-.035,lower+.052,y)*(1.-smoothstep(upper-.072,upper+.012,y));
          vec2 gaze=vec2(a-center+mix(.04,uFace.w,arielle)-sign(o.z)*uFace.y,eyeY-.085-uFace.z);
          float rad=length(gaze)*(1.-.017*arielle);
          vec3 eye=vec3(.48,.42,.38)*(1.-.17*arielle)*(.52+.48*smoothstep(0.,.4,upper-y));
          vec3 iris=mix(vec3(.038,.014,.007),vec3(.24,.105,.038),smoothstep(.17,.54,rad));
          iris*=mix(vec3(1.),vec3(.53,.47,.58),arielle);
          iris*=.54+.44*smoothstep(-.25,.41,-gaze.y)+.13*sin(atan(gaze.y,gaze.x+.0001)*28.);
          iris*=1.-.66*smoothstep(.48,.63,rad);
          iris=mix(vec3(.006,.004,.004),iris,smoothstep(.25+.043*arielle,.295+.043*arielle,rad));
          eye=mix(iris,eye,smoothstep(.585,.64,rad));
          eye+=vec3(1.5)*(1.-smoothstep(.055,.13,length(gaze-vec2(-.18*sign(o.z),.19))));
          col=mix(col,eye,white);
          col*=1.-.23*arielle*inside*(1.-smoothstep(.04,.37,abs(y-upper)));
          float lash=inside*(1.-smoothstep(.018,.107,abs(y-upper)));
          col=mix(col,vec3(.027,.011,.008),lash*.93);
          float b=(a-3.45)/2.21,arch=1.91+.17*arielle+.15*tech-.15*crew+(.31+.12*tech)*cos(b*2.32)-.12*b+.08*b*arielle+mix(uFace.w,.095*uFace.x,arielle);
          float width=.054+.082*driver+(.223-.051*arielle)*max(0.,1.-b*b)*(.9-.45*b);
          float brow=(1.-smoothstep(.84,1.04,abs(b)))*(1.-smoothstep(width*.51,width+.064,abs(y-arch)));
          col=mix(col,vec3(.039,.017,.009),brow*(.65+.29*noise(o.zy*8.)));
          float wing=a-mix(.83,${vetFace.noseHalf},arielle);
          float nostril=length(vec2(wing*2.74,(y-mix(-3.46,${vetFace.noseY},arielle)-wing*.18)*7.6));
          col*=.19+.81*smoothstep(.35,1.28,nostril);
          float u=a/mix(2.46+.24*driver+.16*crew-.19*tech,${vetFace.lipHalf},arielle),lip=max(0.,1.-u*u);
          float seam=mix(-5.58+(.36-.2*driver+.08*tech)*u*u-.044*cos(u*7.),
                         ${vetFace.lipY}+${vetFace.smile}*u*u-${vetFace.bow}*cos(u*7.),arielle);
          float top=seam+lip*(.39+.083*arielle+(.14+.023*arielle)*exp(-pow(abs(u-.29)*6.,2.)));
          float bottom=seam-lip*(.52+.175*arielle);
          float mask=smoothstep(bottom-.06,bottom+.08,y)*(1.-smoothstep(top-.08,top+.06,y))*(1.-smoothstep(.92,1.03,u));
          col*=mix(vec3(1.),mix(vec3(.96,.54,.55),vec3(.67,.32,.35),smoothstep(seam-.18,seam+.16,y)),mask*(1.-.57*driver));
          col*=mix(vec3(1.),vec3(.68,.49,.64),mask*arielle);
          col*=1.-.69*(1.-smoothstep(.016,.079,abs(y-seam)))*(1.-smoothstep(.91,1.04,u));
          vec2 blush=(vec2(a,y)-vec2(3.93,-2.12))*vec2(.41,.55);
          float cheek=exp(-dot(blush,blush));
          col+=vec3(.013,.006,.004)*cheek*arielle;
          col*=.97+.056*noise(o.zy*11.6);
        }
      }
      else if(m>39.5&&m<40.5){float a=atan(o.z,o.y);float s1=noise(vec2(a*6.+o.x*.7,o.x*1.2)),s2=noise(vec2(a*38.+s1*3.,o.x*2.2)),s3=noise(vec2(a*90.,o.x*4.));
        col*=(.58+.5*s1)*(.8+.3*s2)*(.9+.14*s3);spec=.09+.27*s2*s2;rough=34.;}
      else if(m>36.5&&m<37.5){float c1=noise(vec2(o.z*2.4+o.y*1.4,o.x*.3)),c2=noise(vec2(o.z*13.+o.y*8.+c1*2.,o.x*.55)),c3=noise(vec2(o.z*34.+o.y*21.,o.x*1.4));col*=(.66+.44*c1)*(.8+.28*c2)*(.9+.14*c3);spec=.065+.2*c2*c2;rough=31.;}
      else if(m>37.5&&m<38.5){spec=3.2;rough=220.;}
      else if(m>38.5&&m<39.5){em=1.;}
      else{em=uNight*.9;col=mix(col,vec3(.8,1.,.45)*3.,uNight);spec=2.;rough=120.;}
      float sh=shadowAt(vW);vec3 c=shade(col,n,spec,rough,sss,sh);
      if(uUnder>.5){float dpL=max(uSurf-vW.y,0.),dR=realD(dpL);
        if(dR<40.){vec2 sp=(vW.xz+uOff)+uL.xz/max(uL.y,.25)*dpL;
          // Bend the two light fields together to break up straight cell edges.
          sp+=vec2(sin(sp.y*.046+uTf*.72)+sin(sp.x*.065-uTf*.51),
                   sin(sp.x*.053+uTf*.61)+cos(sp.y*.039-uTf*.73))*6.5;
          vec2 q1=sp*.0105+vec2(uTf*.055,uTf*.034),q2=sp*.0152+vec2(-uTf*.047,uTf*.061);
          float c1=1.-smoothstep(0.,.17,voronoi(q1).y),c2=1.-smoothstep(0.,.13,voronoi(q2).y);
          float ca=(c1*c1+c2*c2)*.55+c1*c2*1.9;
          c+=col*uLC*ca*(max(n.y,0.)*.85+.15)*exp(-dR/8.)*1.7*sh;}}
      c=mix(c,col,em);
      vec3 oc;
      if(uUnder>.5){float dp=max(uSurf-vW.y,0.),ds=length(vW-uEye),dR=realD(dp);vec3 k=uAbs*uTurb;
        /* Beer-Lambert: sunlight loses red, then green, on the way down; the reflected light loses more on its way to the eye.
           The eye (like a camera's white balance) adapts to the light at its own depth. */
        vec3 wb=min(exp(k*uCamD*.7),vec3(3.2));
        vec3 obj=c*exp(-k*dR)*wb;
        vec3 Tt=exp(-k*ds/100.)*exp(-pow(uFog2*ds,2.));
        vec3 vd=normalize(vW-uEye),F=uFog*exp(-dp*.00025)*mix(.1,1.2,smoothstep(-.85,.7,vd.y));oc=obj*Tt+F*(1.-Tt);}
      else oc=fogIt(c);
      gl_FragColor=vec4(tonemap(oc),uA);}`);
  G3.dep=prog(`attribute vec3 aP;uniform mat4 uLVP,uM;void main(){gl_Position=uLVP*uM*vec4(aP,1.);}`,
    HP+`void main(){vec4 e=fract(vec4(1.,255.,65025.,16581375.)*gl_FragCoord.z);e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}`);
  G3.ter=prog(`attribute vec3 aP,aN,aC;uniform mat4 uVP;varying vec3 vW,vN,vC;void main(){vW=aP;vN=aN;vC=aC;gl_Position=uVP*vec4(aP,1.);}`,
    HP+`varying vec3 vW,vN,vC;uniform sampler2D uTex;uniform float uWl,uWetHi,uDryT;${COMMON}${LIGHT}
    void main(){vec3 v=normalize(uEye-vW);float dd=length(uEye-vW);vec3 c=vC;vec2 uv=vec2((vW.x+380.)/1120.,(vW.z+120.)/1600.);
      if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){vec3 tx=pow(texture2D(uTex,uv).rgb,vec3(2.2));c=mix(c,tx,smoothstep(105.,130.,vW.z));}
      float g=noise(vW.xz*6.)*.45+noise(vW.xz*1.7)*.35+noise(vW.xz*.25)*.2;c*=mix(.72+.5*g,1.,smoothstep(10.,140.,dd));
      float wet=smoothstep(uWl+1.4,uWl+.1,vW.y);
      /* swash zone: sand the last wave reached stays dark and glassy, then dries as the water drains into it */
      float damp=smoothstep(uWetHi+1.2,uWetHi-.3,vW.y)*(1.-wet),glaze=damp*exp(-uDryT*.55);
      c*=1.-.5*wet-.32*damp*(.4+.6*exp(-uDryT*.12));
      vec3 n=normalize(vN);
      if(damp+wet>.01&&dd<220.){float k=(damp+wet)*(1.-smoothstep(60.,220.,dd));float sp2=vW.z*.9+noise(vW.xz*.3)*4.;
        n=normalize(n+vec3(noise(vW.xz*2.1)-.5,0.,cos(sp2)*.35+noise(vW.xz*1.3+3.)-.5)*.16*k);}float dry=(1.-wet)*smoothstep(130.,160.,vW.z)*(1.-smoothstep(40.,180.,dd));
      float ph=dot(vW.xz,vec2(.55,.83))*1.25+noise(vW.xz*.08)*7.;n=normalize(n+vec3(.55,0.,.83)*cos(ph)*.12*dry);
      float sh=shadowAt(vW);vec3 col=shade(c,n,.08+wet*1.8,10.+wet*120.,0.,sh);
      {vec3 Hh=normalize(uL+v);col+=uLC*pow(max(dot(n,Hh),0.),64.)*(glaze*1.6+wet*.25)*sh;}
      vec3 r=reflect(-v,n);vec2 gq=vW.xz*28.;float glint=step(.988,hash(floor(gq)))*smoothstep(.3,.05,length(fract(gq)-.5))*pow(max(dot(r,uL),0.),30.)*sh*(1.-smoothstep(6.,35.,dd));col+=uLC*glint*3.;
      gl_FragColor=vec4(tonemap(fogIt(col)),1.);}`);
  G3.wat=prog(`attribute vec3 aP;uniform mat4 uVP;uniform float uT,uWl;varying vec3 vW,vN;varying float vCrest;
    float H(vec2 p){float d=clamp((p.y-1180.)/260.,0.,1.);return (sin(p.y*.045+uT*2.2)*1.1*(.25+.75*d)+sin(p.y*.11-p.x*.03+uT*3.)*.3+sin(p.x*.07+p.y*.05+uT*1.6)*.25)*(.15+.85*smoothstep(1120.,1300.,p.y));}
    void main(){vec2 p=aP.xz;float h=H(p);vec3 w=vec3(p.x,uWl+h,p.y);vW=w;vN=normalize(vec3(-(H(p+vec2(1.,0.))-h),1.,-(H(p+vec2(0.,1.))-h)));
      vCrest=smoothstep(.55,1.,sin(p.y*.045+uT*2.2))*smoothstep(1230.,1330.,p.y)*(1.-smoothstep(1450.,1650.,p.y));gl_Position=uVP*vec4(w,1.);}`,
    HP+`varying vec3 vW,vN;varying float vCrest;uniform vec3 uShal,uDeep,uSkyTop;uniform float uTf;${COMMON}${LIGHT}${TERR}
    void main(){vec3 v=normalize(uEye-vW);float dd=length(uEye-vW);vec2 p=vW.xz;float t=uTf;vec2 dn=vec2(0.);
      dn+=vec2(0.,1.)*cos(p.y*.21+t*2.6)*.22;dn+=vec2(.6,.8)*cos(dot(p,vec2(.6,.8))*.47+t*3.1)*.14;dn+=vec2(-.7,.7)*cos(dot(p,vec2(-.7,.7))*.9+t*3.9)*.09;dn+=vec2(.9,-.3)*cos(dot(p,vec2(.9,-.3))*1.7+t*5.)*.06;dn+=vec2(.2,.98)*cos(dot(p,vec2(.2,.98))*3.1+t*6.3)*.04;
      vec3 n=normalize(vN+vec3(-dn.x,0.,-dn.y)*(1.-smoothstep(60.,600.,dd)));
      float dep=vW.y-terr(p);vec3 water=mix(uShal,uDeep,1.-exp(-max(dep,0.)*.2));
      vec3 r=reflect(-v,n);float fr=.02+.98*pow(1.-max(dot(n,v),0.),5.);vec3 sky=mix(uFog,uSkyTop,clamp(r.y*2.,0.,1.));
      vec3 c=mix(water*(uSky*1.6+uLC*.35*max(uL.y,0.)),sky,fr);
      c+=uLC*(pow(max(dot(r,uL),0.),500.)*14.+pow(max(dot(r,uL),0.),40.)*.3);
      float lace=noise(p*.55+vec2(t*.3,-t*.6))*.6+noise(p*1.8-t*.4)*.4;
      float foam=clamp(smoothstep(1.1,0.,dep)*smoothstep(.22,.6,lace)+vCrest*smoothstep(.3,.7,lace),0.,1.);
      c=mix(c,uSky*2.2+uLC*1.1,foam*.9);float a=mix(.3,.96,1.-exp(-max(dep,0.)*.55));a=max(a,foam);
      float f=1.-exp(-uFogD*dd);c=mix(c,uFog,f);gl_FragColor=vec4(tonemap(c),mix(a,1.,f));}`);
  G3.sky=prog(`attribute vec3 aP;varying vec2 vP;void main(){vP=aP.xy;gl_Position=vec4(aP.xy,.9999,1.);}`,
    HP+`varying vec2 vP;uniform vec3 uR,uU,uF,uTop,uHor,uMoon,uGlow,uLC;uniform vec2 uTan;uniform float uNight,uGlowAmt,uTf,uUnderS,uDim;${COMMON}
    void main(){vec3 d=normalize(uF+vP.x*uTan.x*uR+vP.y*uTan.y*uU);if(uUnderS>.5){vec3 cc=uHor*mix(.1,1.2,smoothstep(-.85,.7,d.y))*uDim*exp(-max(0.,-d.y)*6000.*.00025);gl_FragColor=vec4(tonemap(cc),1.);return;}float t=clamp(d.y,0.,1.);vec3 c=mix(uHor,uTop,pow(t,.5));float m=dot(d,uMoon);
      if(uNight>.5){vec2 sp=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)))*110.;vec2 cl=floor(sp);vec2 h=hash2(cl);float st=smoothstep(.1,0.,length(fract(sp)-h))*step(.8,hash(cl+3.1))*(.25+.75*hash(cl+9.));
        vec3 mwN=normalize(vec3(.35,.25,-.9));float band=exp(-pow(dot(d,mwN),2.)*16.);float mw=band*fbm(vec2(atan(d.z,d.x)*3.,d.y*6.));
        float hz=smoothstep(0.,.2,d.y);c+=(vec3(.85,.9,1.)*st*1.2+vec3(.05,.055,.08)*mw)*hz;
        vec3 mr=normalize(cross(uMoon,vec3(0.,1.,0.))),mu=cross(mr,uMoon);vec2 mp=vec2(dot(d,mr),dot(d,mu))/.02;float md=length(mp);
        float crat=fbm(mp*1.6+4.);c=mix(c,vec3(1.,.96,.88)*1.6*(.55+.6*crat),smoothstep(1.,.93,md)*step(0.,m));
        c+=uLC*(pow(max(m,0.),400.)*.6+pow(max(m,0.),14.)*.12);}
      else{c+=vec3(1.,.95,.85)*smoothstep(.9992,.9996,m)*30.+vec3(1.,.85,.6)*pow(max(m,0.),30.)*.8+vec3(1.,.9,.7)*pow(max(m,0.),4.)*.12;}
      if(d.y>0.){vec2 cp=d.xz/(d.y+.12)*1.1+vec2(uTf*.008,0.);float cl=fbm(cp*.5);float cov=smoothstep(.5,.78,cl)*smoothstep(0.,.12,d.y);
        vec3 cc=uNight>.5?mix(vec3(.004,.006,.012),uLC*.12,smoothstep(.55,.95,cl))+uLC*pow(max(m,0.),5.)*.25:mix(vec3(.55,.6,.68),vec3(1.4,1.35,1.25),smoothstep(.5,.9,cl));c=mix(c,cc,cov*.85);}
      c+=uGlow*pow(max(dot(d,normalize(vec3(0.,.04,-1.))),0.),5.)*uGlowAmt*(1.-t);if(d.y<0.)c=uHor;gl_FragColor=vec4(tonemap(c),1.);}`);
  G3.mk=(P,N,I,C,M,UV)=>{const m={n:I.length};const buf=(d,T)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new T(d),gl.STATIC_DRAW);return b};
    m.vb=buf(P,Float32Array);if(N)m.nb=buf(N,Float32Array);if(C)m.cb=buf(C,Float32Array);if(M)m.mb=buf(M,Float32Array);if(UV)m.ub=buf(UV,Float32Array);
    m.ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW);G3.owned.push(m);return m};
  /* permanent meshes */
  {const P=[0,0,0],N=[0,1,0],I=[],s=24;for(let j=0;j<=s;j++){const u=j/s*TAU;P.push(Math.cos(u)*.82,0,Math.sin(u)*.82,Math.cos(u),0,Math.sin(u));N.push(0,1,0,0,1,0)}for(let j=0;j<s;j++){const a=1+j*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}G3.ring=G3.mk(P,N,I)}
  {const P=[],I=[],nx=110,nz=150,X0=-1000,X1=1360,Z0=1000,Z1=3400;for(let j=0;j<=nz;j++){const z=Z0+(Z1-Z0)*Math.pow(j/nz,1.6);for(let i=0;i<=nx;i++)P.push(X0+(X1-X0)*i/nx,0,z)}
   for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+nx+1;I.push(a,b,a+1,b,b+1,a+1)}G3.water=G3.mk(P,null,I)}
  G3.perm=G3.owned.slice();
  G3.skyb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G3.skyb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),gl.STATIC_DRAW);
  G3.tex=gl.createTexture();
  /* shadow map */
  G3.SZ=1024;G3.stex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,G3.stex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,G3.SZ,G3.SZ,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.NEAREST],[gl.TEXTURE_MAG_FILTER,gl.NEAREST],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  G3.sfb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,G3.sfb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,G3.stex,0);
  const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,G3.SZ,G3.SZ);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
  G3.shadow=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  G3.M=new Float32Array(16);G3.NM=new Float32Array(9);G3.ok=true;G3.prog=prog;G3.HP=HP;G3.COMMON=COMMON;
  }catch(e){console.warn('3D view unavailable',e);G3.ok=false}
}

/* ---------- models (rebuilt per beach so species, colours and props match) ---------- */
export let TUBE=null,SPHL=null,LEAF=null,BOXR=null;
export function prims(){
  SPHL={P:SPHL0.P,I:SPHL0.I,N:normals(SPHL0.P,SPHL0.I)};
  TUBE=loft([ring(-.5,0,0,1),ring(.5,0,0,.7)],8,true);
  {const P=[0,.15,0],I=[];for(let j=0;j<7;j++){const u=j/6*TAU;P.push(Math.cos(u),0,Math.sin(u)*.75)}for(let j=0;j<6;j++)I.push(0,1+j,2+j);LEAF={P,I,N:normals(P,I)}}
  {const P=[],I=[];const F=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];for(const f of F){const b=P.length/3,a=f.findIndex(v=>v!==0),u=(a+1)%3,w=(a+2)%3;for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const v=[0,0,0];v[a]=f[a]*.5;v[u]=s*.5;v[w]=t*.5;P.push(...v)}I.push(b,b+2,b+1,b,b+3,b+2)}BOXR={P,I,N:normals(P,I,false)}}
}
export const SPHQ=()=>({P:SPH0.P,I:SPH0.I,N:normals(SPH0.P,SPH0.I)});

/* ---------- drawing ---------- */
/* curMesh, curProg -> state.js ($s) */
export function useProg(P){if($s.curProg===P)return;$s.curProg=P;$s.curMesh=null;if($s.uvOn!==undefined&&$s.uvOn>=0){gl.disableVertexAttribArray($s.uvOn);$s.uvOn=undefined}gl.useProgram(P.p)}
export function bindMesh(m){
  if($s.curMesh===m)return;$s.curMesh=m;const P=$s.curProg;
  gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);gl.enableVertexAttribArray(P.aP);gl.vertexAttribPointer(P.aP,3,gl.FLOAT,false,0,0);
  if(P.aN>=0){if(m.nb){gl.bindBuffer(gl.ARRAY_BUFFER,m.nb);gl.enableVertexAttribArray(P.aN);gl.vertexAttribPointer(P.aN,3,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(P.aN);gl.vertexAttrib3f(P.aN,0,1,0)}}
  if(P.aC>=0){if(m.cb){gl.bindBuffer(gl.ARRAY_BUFFER,m.cb);gl.enableVertexAttribArray(P.aC);gl.vertexAttribPointer(P.aC,3,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(P.aC);gl.vertexAttrib3f(P.aC,1,1,1)}}
  if(P.aM>=0){if(m.mb){gl.bindBuffer(gl.ARRAY_BUFFER,m.mb);gl.enableVertexAttribArray(P.aM);gl.vertexAttribPointer(P.aM,1,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(P.aM);gl.vertexAttrib1f(P.aM,0)}}
  if(P.aUV>=0){if(m.ub){$s.uvOn=P.aUV;gl.bindBuffer(gl.ARRAY_BUFFER,m.ub);gl.enableVertexAttribArray(P.aUV);gl.vertexAttribPointer(P.aUV,2,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(P.aUV);gl.vertexAttrib2f(P.aUV,0,0)}}
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.ib);
}
/* ---------- turtle-eye defocus: sea turtles' rigid, nearly round lens makes them strongly short-sighted in air (sharp underwater) ---------- */
export function postInit(){if(G3.post!==undefined)return G3.post;G3.post=null;
  const ext=gl.getExtension('WEBGL_depth_texture');if(!ext)return null;
  const VS='attribute vec3 aP;varying vec2 vU;void main(){vU=aP.xy*.5+.5;gl_Position=vec4(aP.xy,0.,1.);}';
  const LIN='uniform sampler2D uD;uniform vec2 uNF,uFoc;float dist(vec2 u){float z=texture2D(uD,u).r*2.-1.;return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-z*(uNF.y-uNF.x));}float coc(vec2 u){return smoothstep(uFoc.x,uFoc.y,dist(u));}';
  const blur=G3.prog(VS,G3.HP+`varying vec2 vU;uniform sampler2D uC;uniform vec2 uStep;${LIN}
    void main(){vec3 s=vec3(0.);float W=0.;for(int i=-4;i<=4;i++){vec2 u=vU+uStep*float(i);float w=exp(-float(i*i)/8.)*(coc(u)+.02);s+=texture2D(uC,u).rgb*w;W+=w;}gl_FragColor=vec4(s/W,1.);}`);
  const comp=G3.prog(VS,G3.HP+`varying vec2 vU;uniform sampler2D uC,uB;${LIN}
    void main(){float k=coc(vU);vec3 a=texture2D(uC,vU).rgb,b=texture2D(uB,vU).rgb;gl_FragColor=vec4(mix(a,b,min(1.,k*1.15)),1.);}`);
  const tex=(f,t)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,f);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);return x};
  G3.post={blur,comp,c:tex(gl.LINEAR),d:tex(gl.NEAREST),a:tex(gl.LINEAR),b:tex(gl.LINEAR),fb:gl.createFramebuffer(),fa:gl.createFramebuffer(),fbb:gl.createFramebuffer(),w:0,h:0};return G3.post}
function postSize(P,W,H){if(P.w===W&&P.h===H)return true;P.w=W;P.h=H;const hw=Math.max(1,W>>1),hh=Math.max(1,H>>1);
  gl.bindTexture(gl.TEXTURE_2D,P.c);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,W,H,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.bindTexture(gl.TEXTURE_2D,P.d);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT,W,H,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const t of [P.a,P.b]){gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,hw,hh,0,gl.RGBA,gl.UNSIGNED_BYTE,null)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,P.fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.c,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,P.d,0);
  P.ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER,P.fa);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.a,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,P.fbb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,P.b,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,null);return P.ok}
/* call before drawing the scene: returns true if the frame now renders off-screen */
export function postBegin(W,H){if($s.eyes==='human')return false;const P=postInit();if(!P||!postSize(P,W,H)){if(P)P.ok=false;return false}gl.bindFramebuffer(gl.FRAMEBUFFER,P.fb);gl.viewport(0,0,W,H);return true}
/* blur by distance from the eye and draw to the screen. near/far: the projection; f0..f1: distance from sharp to fully blurred; px: blur radius (screen px) */
export function postEnd(near,far,f0,f1,px){const P=G3.post,W=P.w,H=P.h,hw=Math.max(1,W>>1),hh=Math.max(1,H>>1);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.depthMask(false);
  const quad=prog=>{useProg(prog);gl.bindBuffer(gl.ARRAY_BUFFER,G3.skyb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);$s.curMesh=null;
    gl.uniform2f(prog.u.uNF,near,far);gl.uniform2f(prog.u.uFoc,f0,f1);gl.uniform1i(prog.u.uD,1);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,P.d);gl.activeTexture(gl.TEXTURE0)};
  const st=px/4/2;
  quad(P.blur);gl.bindFramebuffer(gl.FRAMEBUFFER,P.fa);gl.viewport(0,0,hw,hh);gl.bindTexture(gl.TEXTURE_2D,P.c);gl.uniform1i(P.blur.u.uC,0);gl.uniform2f(P.blur.u.uStep,st/hw*2,0);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.bindFramebuffer(gl.FRAMEBUFFER,P.fbb);gl.bindTexture(gl.TEXTURE_2D,P.a);gl.uniform2f(P.blur.u.uStep,0,st/hh*2);gl.drawArrays(gl.TRIANGLES,0,3);
  quad(P.comp);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.uniform1i(P.comp.u.uC,0);gl.uniform1i(P.comp.u.uB,2);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,P.b);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,P.c);gl.drawArrays(gl.TRIANGLES,0,3);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,G3.stex);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,null);gl.activeTexture(gl.TEXTURE0);
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true)}
/* turtle vision settings for the frame: on, dim-light amount, and the species' filters */
export function turtleVision(on,dim){if($s.eyes==='human')on=false;const sp=$s.B&&$s.B.species;G3.tv=on?[1,clamp(dim,0,1),sp==='Leatherback'?.28:0,sp==='Green turtle'?0:.22]:[0,0,0,0];return G3.tv}
export function part(m,Pn,lx,ly,lz,ry,rx,rz,sx,sy,sz,tint,em,a){
  const n=child(Pn,lx,ly,lz,ry,rx,rz),R=n.R,M=G3.M,NM=G3.NM,s=[sx,sy,sz];
  for(let c=0;c<3;c++){for(let r=0;r<3;r++){M[c*4+r]=R[r*3+c]*s[c];NM[c*3+r]=R[r*3+c]/s[c]}M[c*4+3]=0}
  M[12]=n.t[0];M[13]=n.t[1];M[14]=n.t[2];M[15]=1;
  const list=Array.isArray(m)?m:[m];
  if(G3.depth){gl.uniformMatrix4fv(G3.dep.u.uM,false,M);for(const mm of list){bindMesh(mm);gl.drawElements(gl.TRIANGLES,mm.n,gl.UNSIGNED_SHORT,0)}return}
  const u=G3.obj.u;gl.uniformMatrix4fv(u.uM,false,M);gl.uniformMatrix3fv(u.uNM,false,NM);
  gl.uniform3fv(u.uTint,tint||WHITE);gl.uniform1f(u.uEm,em||0);gl.uniform1f(u.uA,a===undefined?1:a);
  for(const mm of list){bindMesh(mm);const tx=mm.tex||null;if(tx!==G3.curTex){G3.curTex=tx;if(tx){gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tx);gl.uniform1i(u.uTex,3)}gl.uniform1f(u.uUseTex,tx?1:0)}gl.drawElements(gl.TRIANGLES,mm.n,gl.UNSIGNED_SHORT,0)}
  if(G3.curTex){G3.curTex=null;gl.uniform1f(u.uUseTex,0)}
}
function limb(Pn,p1,p2,r,tint,mesh){const dx=p2[0]-p1[0],dy=p2[1]-p1[1],dz=p2[2]-p1[2],L=Math.hypot(dx,dy,dz);part(mesh,Pn,(p1[0]+p2[0])/2,(p1[1]+p2[1])/2,(p1[2]+p2[2])/2,-Math.atan2(dz,dx),0,Math.atan2(dy,Math.hypot(dx,dz)),L,r,r,tint)}
export function mat4mul(a,b){const o=new Float32Array(16);for(let i=0;i<4;i++)for(let j=0;j<4;j++){let s=0;for(let k=0;k<4;k++)s+=a[k*4+j]*b[i*4+k];o[i*4+j]=s}return o}
export function persp(fy,as,n,f){const t=1/Math.tan(fy/2),m=new Float32Array(16);m[0]=t/as;m[5]=t;m[10]=(f+n)/(n-f);m[11]=-1;m[14]=2*f*n/(n-f);return m}
export function ortho(l,r,b,t,n,f){const m=new Float32Array(16);m[0]=2/(r-l);m[5]=2/(t-b);m[10]=-2/(f-n);m[12]=-(r+l)/(r-l);m[13]=-(t+b)/(t-b);m[14]=-(f+n)/(f-n);m[15]=1;return m}
export function lookAt(e,c,up){let z=[e[0]-c[0],e[1]-c[1],e[2]-c[2]];let l=Math.hypot(...z);z=z.map(v=>v/l);let x=cross(up,z);l=Math.hypot(...x);x=x.map(v=>v/l);const y=cross(z,x);
  return {m:new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-(x[0]*e[0]+x[1]*e[1]+x[2]*e[2]),-(y[0]*e[0]+y[1]*e[1]+y[2]*e[2]),-(z[0]*e[0]+z[1]*e[1]+z[2]*e[2]),1]),x,y,z}}

/* ---------- underwater rendering ---------- */
export function ocInitGL(){
  if(G3.osurf)return;
  const HP=G3.HP,COMMON=G3.COMMON;
  G3.osurf=G3.prog(`attribute vec3 aP;uniform mat4 uVP;uniform vec2 uOffv;uniform float uTv,uY;varying vec3 vW,vN;
    float H(vec2 p){return sin(p.x*.011+uTv*1.3)*4.+sin(p.y*.017-uTv*1.7)*3.+sin((p.x+p.y)*.031+uTv*2.3)*1.5;}
    void main(){vec2 p=aP.xz,q=p+uOffv;float h=H(q);vW=vec3(p.x,uY+h,p.y);vN=normalize(vec3(-(H(q+vec2(2.,0.))-h)*.5,1.,-(H(q+vec2(0.,2.))-h)*.5));gl_Position=uVP*vec4(vW,1.);}`,
    HP+`varying vec3 vW,vN;uniform float uUnder,uFogD,uFog2,uTf;uniform vec3 uFog,uSkyC,uSun,uWater,uL;uniform vec2 uOff;${COMMON}
    void main(){vec3 v=normalize(vW),n=normalize(vN);float d=length(vW);vec2 q=(vW.xz+uOff)*.02;float rip=noise(q+uTf*.4)*.5+noise(q*2.3-uTf*.5)*.5;n=normalize(n+vec3(rip-.5,0.,.5-rip)*.3);vec3 c;float a=1.;
      if(uUnder>.5){float cw=v.y+dot(n.xz,v.xz)*.7+(rip-.5)*.05;float win=smoothstep(.63,.67,cw),tr=smoothstep(.64,1.,cw);vec3 rv=normalize(v+vec3(n.x,0.,n.z)*.6);
        vec3 sky=uSkyC*(.5+1.7*tr)+uSun*(pow(max(dot(rv,uL),0.),70.)*9.+pow(max(dot(rv,uL),0.),8.)*.6);vec3 outside=uWater*.3+uFog*.2;
        c=mix(outside,sky,win)+vec3(.7,.95,.95)*exp(-pow((cw-.65)*45.,2.))*.3;c=mix(c,uFog,(1.-exp(-pow(uFog2*d,2.)))*.85);a=1.-win*.42*exp(-pow(uFog2*d*1.2,2.));}
      else{vec3 r=reflect(v,n);float fr=.02+.98*pow(1.-max(dot(-v,n),0.),5.);vec3 sky=mix(uFog,uSkyC,clamp(r.y*2.,0.,1.));c=mix(uWater,sky,fr)+uSun*pow(max(dot(r,uL),0.),300.)*8.;a=mix(.8,1.,fr);c=mix(c,uFog,1.-exp(-.00022*d));}
      gl_FragColor=vec4(tonemap(c),a);}`);
  /* marine snow; in the dark deep some of it is bioluminescent plankton that flashes blue-green */
  G3.pts=G3.prog(`attribute vec3 aP;uniform mat4 uVP;uniform vec3 uCam;uniform float uLit,uBio,uTf;varying float vA,vG;void main(){vec3 p=mod(aP-uCam,800.)-400.;gl_Position=uVP*vec4(p,1.);
      float sd=fract(sin(dot(aP,vec3(12.9898,78.233,37.719)))*43758.5453),fl=pow(max(sin(uTf*(.7+sd*1.6)+sd*60.),0.),24.)*step(.55,sd);vG=fl*uBio;
      gl_PointSize=clamp(260./max(gl_Position.w,1.),1.,5.)*(1.+vG*1.5);vA=(1.-smoothstep(150.,400.,length(p)))*.5;}`,
    `precision mediump float;varying float vA,vG;uniform float uLit;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;float a=(1.-d*2.);
      gl_FragColor=vec4(mix(vec3(.85,.92,.9)*uLit,vec3(.35,1.,.9),min(1.,vG*2.)),min(1.,vA*a*(uLit+vG*3.)));}`);
  {const P=[],I=[],N=72;for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){const u=i/N*2-1,v=j/N*2-1;P.push(Math.sign(u)*u*u*24000,0,Math.sign(v)*v*v*24000)}for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=j*(N+1)+i,b=a+N+1;I.push(a,b,a+1,b,b+1,a+1)}G3.osm=G3.mk(P,null,I);G3.perm.push(G3.osm)}
  {const P=[];for(let i=0;i<500;i++)P.push(Math.random()*800,Math.random()*800,Math.random()*800);G3.ptb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,G3.ptb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW)}
  {const b=batch();addTo(b,BOXR||(prims(),BOXR),{col:WHITE,mat:0});G3.rayM=bake(b);G3.perm.push(...G3.rayM)}
  {const b=batch();addTo(b,SPHL,{col:WHITE,mat:0});G3.bubM=bake(b);G3.perm.push(...G3.bubM)}
  /* volumetric light shafts: streaks radiating from the refracted sun (and converging below), seen through the water column */
  G3.rays=G3.prog(`attribute vec3 aP;varying vec2 vP;void main(){vP=aP.xy;gl_Position=vec4(aP.xy,0.,1.);}`,
    HP+`varying vec2 vP;uniform vec3 uR,uU,uF,uS,uLC;uniform vec2 uTan;uniform float uTf,uAmt;${COMMON}
    void main(){vec3 d=normalize(uF+vP.x*uTan.x*uR+vP.y*uTan.y*uU),s=uS;
      vec3 a=normalize(cross(s,vec3(0.,0.,1.))),b=cross(s,a),q=d-dot(d,s)*s;float th=atan(dot(q,b),dot(q,a));vec2 cs=vec2(cos(th),sin(th));
      float sh=noise(cs*5.3+vec2(uTf*.09,-uTf*.06))*.6+noise(cs*13.1+vec2(-uTf*.13,uTf*.1)+7.)*.4;sh=smoothstep(.48,.92,sh);
      float toward=max(dot(d,-s),0.),away=max(dot(d,s),0.);float spread=smoothstep(.0,.35,length(q));
      float I=sh*(.18+1.5*pow(toward,3.)+.35*pow(away,6.))*mix(.5,1.,spread)*smoothstep(-.6,.3,d.y)*uAmt;
      gl_FragColor=vec4(uLC*vec3(.55,.86,.95)*I,1.);}`);
  /* point particles: bubbles, silt and detritus */
  G3.pp=G3.prog(`attribute vec3 aP;attribute vec4 aD;uniform mat4 uVP;uniform float uPx,uFog2;varying vec4 vD;varying float vF;
    void main(){gl_Position=uVP*vec4(aP,1.);gl_PointSize=clamp(aD.x*uPx/max(gl_Position.w,.5),1.,56.);vD=aD;vF=exp(-pow(uFog2*length(aP),2.));}`,
    `precision mediump float;varying vec4 vD;varying float vF;
    void main(){vec2 c=gl_PointCoord*2.-1.;float r=dot(c,c);if(r>1.)discard;float k=vD.z;vec4 o;
      if(k<.5){float rim=smoothstep(.5,.95,r),hl=smoothstep(.3,0.,length(c+vec2(.38,.38)));o=vec4(vec3(.86,.97,1.)*(.55+rim*.6+hl*1.2),(.1+rim*.75+hl)*vD.y);}
      else if(k<1.5)o=vec4(vec3(.78,.72,.6)*(.85+.3*vD.w),exp(-r*2.4)*vD.y);
      else if(k<2.5)o=vec4(vec3(.38,.33,.26)*(.85+.3*vD.w),exp(-r*2.4)*vD.y);
      else o=vec4(vec3(.55,.6,.42)*(.85+.3*vD.w),exp(-r*3.)*vD.y);
      gl_FragColor=vec4(o.rgb,o.a*vF);}`);
  G3.ppB=gl.createBuffer();G3.ppData=new Float32Array(1800*7);
  /* hydrophone wavefront ring (unit torus in the xy plane) */
  {const P=[],N=[],I=[],S=48,T=6,r=.028;for(let i=0;i<=S;i++){const a=i/S*TAU;for(let j=0;j<=T;j++){const b=j/T*TAU,cx=Math.cos(a),cy=Math.sin(a);P.push((1+r*Math.cos(b))*cx,(1+r*Math.cos(b))*cy,r*Math.sin(b));N.push(Math.cos(b)*cx,Math.cos(b)*cy,Math.sin(b))}}
    for(let i=0;i<S;i++)for(let j=0;j<T;j++){const a=i*(T+1)+j,b=a+T+1;I.push(a,b,a+1,b,b+1,a+1)}const bt=batch();addTo(bt,{P,I,N},{col:WHITE,mat:0});G3.ringM=bake(bt);G3.perm.push(...G3.ringM)}
}
