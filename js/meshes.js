/* First Tide - meshes.js
   Procedural models: hatchlings, crabs, beach mammals, birds, surf fish, logs, sargassum; ocean species (fish patterns, sharks, rays, jellies, eels, marine mammals, small life) and seafloor features (rock, wrecks, arches, vents; reefs and plants are in seafloor.js). */
import { $s } from './state.js';
import { CRABS, FSHAPE, HATCH, SPECIES, TAU, clamp, ihash, rnd, sstep, vnoise } from './config.js';
import { BOXR, G3, turtleDome, turtleHead, turtleEyeMesh, SPH0, SPHL, SPHQ, addTo, bake, batch, deform, lin, loft, mixc, node, normals, ring, rot3, smooth } from './engine-webgl.js';
import { OCN, floorY } from './world-ocean.js';
import { terrH } from './beach.js';
import { shade } from './beach-render.js';

export function mTurtle(H){H=H||HATCH[$s.B.species]||HATCH['Green turtle'];
  const bt=batch(),big=!!H.big,shell=lin(H.shell),rimc=lin(H.rim),plast=lin(H.plast),skin=lin(H.skin),pale=lin(H.pale),beak=lin(H.beak||'#7d766a'),sun=H.sun?lin(H.sun):null,blk=lin('#101214');
  addTo(bt,deform(turtleDome,(x,y,z)=>{
    const ang=Math.atan2(z,x);
    let sx=(big?10:9)*x,sz=(big?6.8:7.4)*z*(1-(big?.5:.22)*Math.max(0,-x)**2)*(1-.12*Math.max(0,x)**3);
    let sy=y>0?3.3*y*(1-.18*x*x):1.2*y;
    if(y>0)sy+=big?.55*Math.pow(Math.max(0,Math.cos(z*Math.PI*3.2)),8)*y:(.5*Math.exp(-z*z*45)+(H.ridged?.22:0)*Math.exp(-((Math.abs(z)-.45)**2)*70))*y;
    if(!big&&Math.abs(y)<.3){const saw=1+.032*Math.pow(Math.max(0,Math.sin(ang*11)),2)*Math.max(0,-Math.cos(ang)+.2);sx*=saw;sz*=saw}
    if(Math.abs(y)<.18){sx*=1.02;sz*=1.06}
    return [sx,sy,sz]}),{col:(x,y,z)=>{if(y<-.3)return H.mottle&&ihash(Math.floor(x*1.3+20),Math.floor(z*1.3+20))>.55?pale:plast;const r=Math.hypot(x/(big?10:9),z/7.4);
      if(big&&y>.2&&ihash(Math.floor(x*2.2+40),Math.floor(z*2.2+40))>.94)return mixc(shell,rimc,.6);
      if(sun){const a=Math.atan2(z,x),w=Math.sin(a*26+Math.sin(r*9)*2)*.5+.5;return r>.93?mixc(shell,sun,.4):mixc(shell,sun,w*w*.55*(.4+.6*r))}
      return r>.93&&!big?mixc(shell,rimc,.75):shell},mat:1});
  addTo(bt,loft([ring(6,-.4,0,2.1,2.7),ring(8.2,0,0,2.2,2.5),ring(9.3,.2,0,2.4,2.5)],12,false),{col:(x,y)=>y<-.6?pale:skin,mat:2});
  // Paint freckles directly on the head. Keep the original random draw count
  // so building a turtle does not change subsequent world generation.
  const freckles=[],ochre=lin('#cda867');
  if(sun)for(let i=0;i<14;i++)freckles.push([Math.sin(rnd(-1.2,1.2))*2.4,.9+rnd(-1.5,2),1.05+rnd(-.4,.6)]);
  const headTone=(x,y,z)=>{
    if(x>3.2)return beak;
    if(y<-1.1)return pale;
    let fleck=0;
    for(const [fz,fx,fy] of freckles)fleck=Math.max(fleck,1-((x-fx)**2+(y-fy)**2+(z-fz)**2)*.74);
    return mixc(skin,ochre,fleck*.47);
  };
  addTo(bt,deform(turtleHead,(x,y,z)=>{const f=Math.max(0,x),b=Math.max(0,x-.55);return [3.9*x+b*.6,(2.7-.75*f)*y-(y<0?.2*f:0)-b*b*.8,(3.2-1.3*f*f)*z]}),{t:[10.6,.55,0],col:headTone,mat:sun?2.1:2.4});
  for(const s of [-1,1]){
    // Recess the iris in a raised lid and seat the nares on the beak.
    const eye={...turtleEyeMesh,N:normals(turtleEyeMesh.P,turtleEyeMesh.I)},R=rot3(s*.39,-s*.28,0);
    addTo(bt,eye,{t:[11.96,1.34,s*2.5],R,s:[1.03,1.01,.48],col:mixc(skin,pale,.26),mat:0});
    addTo(bt,eye,{t:[12.04,1.4,s*2.62],R,s:[.86,.82,.47],col:lin('#392717'),mat:8});
    addTo(bt,eye,{t:[12.12,1.45,s*2.75],R,s:[.66,.64,.41],col:blk,mat:8});
    addTo(bt,SPHL,{t:[14.48,1.01,s*.42],s:[.145,.105,.095],col:blk,mat:0});
  }
  addTo(bt,loft([ring(-8.8,-.3,0,.9),ring(-10.8,-.6,0,.08)],8,false),{col:skin,mat:2});
  return bake(bt);
}
export function mFlipper(L,W,H){H=H||HATCH[$s.B.species]||HATCH['Green turtle'];
  const bt=batch(),skin=lin(H.skin),edge=lin(H.edge),big=!!H.big;
  const wAt=t=>W*(.69+.31*Math.sin(Math.PI*t))*(1-.34*t);
  addTo(bt,deform(SPH0,(x,y,z)=>{const t=(x+1)/2;return [t*L,y*.6*(1-.6*t)-t*t*.7,z*wAt(t)+t*t*W*.55]}),{col:(x,y,z)=>{const t=x/L,e=(z-t*t*W*.55)/(wAt(t)||1);return e<-.6?mixc(skin,edge,.85):H.sun&&ihash(Math.floor(x*1.5),Math.floor(z*1.5))>.6?mixc(skin,lin(H.sun),.5):skin},mat:H.sun?2.2:2.3});
  if(!big)for(const tt of [.32,.5]){const zz=wAt(tt)*Math.sqrt(4*tt*(1-tt))+tt*tt*W*.55;addTo(bt,loft([ring(tt*L,-tt*tt*.7,zz-.15,.22),ring(tt*L+.5,-tt*tt*.7-.05,zz+.27,.03)],5,false),{col:lin('#d9d2bd'),mat:0})}
  return bake(bt);
}
/* ---- ghost crab: carapace, eye stalks with horns, mouthparts; legs/claws drawn as jointed parts ---- */
export function mCrab(V){V=V||CRABS.quadL;
  const bt=batch(),body=lin(V.body),dorsal=lin(V.dorsal),under=lin(V.under),groove=lin(V.groove),dot=V.dots?lin(V.dots):null;
  const pw=v=>Math.sign(v)*Math.pow(Math.abs(v),.58);
  addTo(bt,deform(SPH0,(x,y,z)=>{let X=5.6*pw(x),Z=7*pw(z)*(1-.1*Math.max(0,x)),Y=(y>0?2.7:1.25)*pw(y)*(1-.12*x*x);if(x>.5)X-=.6*Math.exp(-z*z*6)*(x-.5)*2;return [X,Y,Z]}),
    {col:(x,y,z)=>{if(y<-.4)return under;let c=y>1.2?dorsal:body;if(Math.abs(Math.abs(z)-1.6)<.35&&x>-2&&x<2.5&&y>1.5)c=groove;if(Math.abs(x+.4)<.3&&Math.abs(z)<1.6&&y>1.8)c=groove;if(dot&&y>.6&&ihash(Math.floor(x*2.6+30),Math.floor(z*2.6+30))>.8)c=dot;if(!dot&&y>.8&&ihash(Math.floor(x*3+30),Math.floor(z*3+30))>.86)c=mixc(c,groove,.45);return c},mat:3});
  for(const s of [-1,1]){
    addTo(bt,deform(SPHQ(),(x,y,z)=>[x*1.3,y*.7,z*1.2]),{t:[4.6,1.6,s*2.9],col:groove,mat:3});
    addTo(bt,loft([ring(4.7,1.6,s*2.6,.55),ring(5.3,3.2,s*3.1,.5),ring(5.5,3.9,s*3.3,.5)],8,false),{col:body,mat:3});
    addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*(.95-.35*t),y*1.55,z*(.95-.35*t)]}),{t:[5.7,4.9,s*3.45],col:[.006,.006,.007],mat:8});
    if(V.horn)addTo(bt,loft([ring(5.6,6.5,s*3.5,.26),ring(5.3,9.4,s*3.7,.03)],6,false),{col:lin('#2a2620'),mat:0});
    for(let i=0;i<4;i++)addTo(bt,SPHL,{t:[2.6-i*2.1,-.2,s*6.1],s:[1.1,.9,1],col:body,mat:3});
  }
  addTo(bt,BOXR,{t:[5.4,-.3,0],R:rot3(0,0,-.3),s:[.8,1.1,2.2],col:mixc(groove,under,.4),mat:3});
  return bake(bt);
}
export function mClaw(V){V=V||CRABS.quadL;const bt=batch(),c=lin(V.claw),tip=mixc(lin(V.claw),[1,1,1],.4);
  addTo(bt,deform(SPH0,(x,y,z)=>[x*2.9+(x>0?x*x*.4:0),y*1.45*(1-.3*x),z*1.0*(1-.2*x)]),{col:(x,y)=>y>.6?mixc(c,lin(V.leg2),.5):c,mat:3});
  addTo(bt,loft([ring(2.3,-.5,0,.75,.6),ring(4.2,-.75,0,.45,.4),ring(5.6,-.6,0,.08)],8,false),{col:(x)=>x>4.6?tip:c,mat:3});
  for(let i=0;i<4;i++)addTo(bt,SPHL,{t:[2.8+i*.65,-.05,0],s:[.18,.22,.18],col:tip,mat:0});
  return bake(bt)}
export function mDactyl(V){V=V||CRABS.quadL;const bt=batch(),c=lin(V.claw),tip=mixc(lin(V.claw),[1,1,1],.5);addTo(bt,loft([ring(0,0,0,.65,.55),ring(1.8,.1,0,.45,.4),ring(3.4,-.25,0,.08)],8,false),{col:(x)=>x>2.6?tip:c,mat:3});return bake(bt)}

/* ---- mammals: raccoon, coyote, stray dog, coati ---- */
function mammalSpec(){
  const sp=$s.B.mammal,rac=sp==='Raccoon',coa=sp==='Coati',coy=sp==='Coyote',dog=sp==='Stray dog';
  const prof=rac?[[-13,1.8,5.6,5.4],[-10,2.8,7.6,7.4],[-4,1.8,8,7.8],[2,.8,7.6,7.2],[7,1,6.4,6],[10,2.4,4.8,4.8],[12.5,3.8,4.9,5.6],[15,4,5,6.1],[16.8,3.6,3.8,4.4],[18,3.2,2.4,2.5],[19,3.05,1.45,1.45],[19.7,3,.55,.55]]
    :coa?[[-13,1.5,4.6,4.4],[-9,2,6,5.8],[-2,1.6,6.4,6.2],[4,1.2,6,5.6],[8,1.8,4.6,4.4],[10.5,3,3.8,3.8],[13,3.4,3.8,3.9],[15.2,3,2.6,2.6],[18,2.6,1.6,1.5],[21,2.8,1,.9],[23.2,3.3,.7,.6],[24,3.4,.35,.35]]
    :[[-13,3.2,4.6,4.4],[-10,3.6,5.8,5.2],[-4,3,5.2,4.8],[2,2.4,6.6,5.2],[6.5,3,6.2,5],[9.5,5.4,3.8,3.6],[11.8,7.6,3.6,3.6],[14,8.2,3.8,4.1],[16.2,7.6,2.7,2.9],[18.6,6.9,1.8,1.9],[20.8,6.5,1.2,1.25],[21.8,6.5,.5,.6]];
  if(dog)for(const r of prof){r[2]*=1.08;r[3]*=1.08}
  return {rac,coa,coy,dog,prof,
    ground:rac?14:coa?12:19,
    /* field-guide colours: Florida raccoon grizzled grey-buff; white-nosed coati reddish-brown with yellow grizzle, black feet;
       Mexican coyote grizzled grey-buff with tawny legs, ears and muzzle; local street dogs */
    base:lin(rac?'#8c8577':coa?'#86603a':coy?'#a08a68':($s.B.fauna&&$s.B.fauna.dog?$s.B.fauna.dog[0]:'#b8925f')),back:lin(rac?'#57524a':coa?'#5c3c22':coy?'#6a5f52':shade($s.B.fauna&&$s.B.fauna.dog?$s.B.fauna.dog[0]:'#8a6a44',-30)),
    belly:lin(rac?'#c2baa8':coa?'#d8c8a4':coy?'#e8dcc2':'#eddcbc'),leg:lin(rac?'#26241f':coa?'#2a1c12':coy?'#b47c48':($s.B.fauna&&$s.B.fauna.dog?$s.B.fauna.dog[1]:'#a8845a')),
    tawny:lin('#b5804c'),grizzle:lin(rac?'#d8d0bc':coa?'#c9a860':'#d8ccb4')};
}
export function mMammal(){
  const M=mammalSpec(),{rac,coa,coy,dog,prof}=M,bt=batch(),black=lin('#1b1a19'),white=lin('#efece4');
  const at=x=>{for(let i=1;i<prof.length;i++)if(x<=prof[i][0]){const a=prof[i-1],b=prof[i],t=(x-a[0])/(b[0]-a[0]);return [a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]}const l=prof[prof.length-1];return [l[1],l[2]]};
  const hx=prof[7][0],mx=prof[8][0];
  addTo(bt,loft(smooth(prof.map(r=>ring(r[0],r[1],0,r[2],r[3])),4),22,true,(ri,u)=>1+.05*Math.sin(u*11+ri*3)+.03*Math.sin(u*23+ri*7)),{col:(x,y,z)=>{
    const [cy,ry]=at(x),rel=(y-cy)/ry,az=Math.abs(z);let c=mixc(M.base,M.back,sstep(.25,.9,rel));
    if(rel<-.35)c=mixc(c,M.belly,sstep(-.35,-.75,rel));
    c=mixc(c,Math.random()<.5?M.back:M.belly,.12);if((rac||coa||coy)&&rel>-.2&&Math.random()<.22)c=mixc(c,M.grizzle,.45);
    if(rac){if(x>mx+.8&&rel<.55)c=white;
      if(x>hx-.3&&x<mx+1.4&&rel>-.35&&rel<.7&&az>.9)c=black;
      if(x>hx-1.6&&x<mx+.2&&rel>=.7)c=white;
      if(az<.8&&x>hx-1&&rel>.45)c=mixc(c,black,.7);
      if(x>prof[10][0])c=black;}
    if(coy||dog){if(x>8&&rel<-.15)c=M.belly;if(x>mx&&rel<.3)c=mixc(c,M.belly,.5);if(coy&&x>mx-.5&&rel>.2)c=mixc(c,M.tawny,.6);if(coy&&x>hx-1&&rel>.75)c=mixc(c,M.tawny,.4);if(x>prof[10][0]+.4)c=black}
    if(coa){const ex=hx;
      if(x>ex-.8&&x<prof[9][0]&&az>1&&rel>-.35&&rel<.45)c=lin('#2a1d14');            /* dark facial band */
      if(Math.abs(x-ex)<.9&&rel>.55&&rel<.95&&az>.7)c=white;                          /* spot above eye */
      if(Math.abs(x-ex-.3)<.8&&rel<-.05&&rel>-.45&&az>1)c=white;                       /* spot below eye */
      if(Math.abs(x-ex+1.6)<.9&&rel<-.25&&az>1.2)c=white;                              /* cheek spot */
      if(x>prof[9][0]-.6&&x<prof[10][0]+.2&&rel>-.6)c=white;                           /* white band near the nose tip */
      if(x>ex-2&&rel<-.55)c=mixc(c,white,.7);                                          /* pale throat */
      if(x>prof[10][0]+.2)c=black}
    return c},mat:4});
  const head=prof[7];
  for(const s of [-1,1]){
    if(rac)addTo(bt,deform(SPHQ(),(x,y,z)=>[x*.45,y*2,z*1.55]),{t:[head[0]-1.4,head[1]+head[2]+.6,s*3.1],R:rot3(0,s*.35,0),col:(x,y,z)=>y>1.4||Math.abs(z)>1.2?white:M.back,mat:4});
    else if(coa)addTo(bt,deform(SPHQ(),(x,y,z)=>[x*.4,y*1.1,z*1.1]),{t:[head[0]-1,head[1]+head[2]+.2,s*2.6],col:M.back,mat:4});
    else{const eh=dog?3.6:5.4;addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*.55*(1-t*.85)+(x>0?0:-.2),t*eh,z*1.9*(1-t*.92)]}),{t:[head[0]-1.6,head[1]+head[2]-.4,s*2.3],R:rot3(s*-.25,s*(dog?.5:.22),.1),col:(x,y,z)=>x>.15&&Math.abs(z)<1.3&&y<eh*.8?M.belly:coy?M.tawny:M.back,mat:4})}
    const ey=rac?[hx+.9,head[1]+1.2,2.6]:coa?[hx,head[1]+1.2,2.2]:[hx+.6,head[1]+1.3,2.25];
    addTo(bt,SPHL,{t:[ey[0],ey[1],s*ey[2]],s:[.75,.72,.7],col:[.03,.02,.01],mat:13});
    if(rac||coa)for(let w=0;w<4;w++)addTo(bt,loft([ring(prof[9][0]+.3,prof[9][1]-.2+w*.25,s*1.6,.05),ring(prof[9][0]+2.5,prof[9][1]-.6+w*.6,s*(5+w*.4),.01)],3,false),{col:white,mat:0});
  }
  const tip=prof[prof.length-1];addTo(bt,SPHL,{t:[tip[0]-.2,tip[1]+.1,0],s:[.8,.65,.9],col:[.01,.01,.01],mat:8});
  /* tail */
  const tb=batch(),Lt=coa?22:rac?14:coy?14:11,rr=rac?2.8:coy?2.4:dog?1.5:1.3,rs=[];
  for(let i=0;i<=10;i++){const t=i/10;rs.push(ring(-t*Lt,coa?t*t*14:-t*t*(coy?7:dog?2:3),0,(rr*(1-.6*t)+.3)*(rac||coy?Math.sin(Math.min(1,t*1.8+.25)*Math.PI*.5+.4):1),(rr*(1-.6*t)+.3)))}
  addTo(tb,loft(smooth(rs,3),14,true,(ri,u)=>1+(rac||coy?.1:.04)*Math.sin(u*9+ri*2)),{col:(x)=>{const t=-x/Lt;if(rac)return t>.9?black:Math.floor(t*12)%2?black:M.base;if(coa)return Math.floor(t*14)%2?mixc(M.back,black,.65):mixc(M.base,M.grizzle,.2);if(coy)return t>.85?black:mixc(M.base,M.back,.4);return M.base},mat:4});
  G3.tail=bake(tb);
  /* paws */
  const pb=batch();
  if(rac){addTo(pb,deform(SPHQ(),(x,y,z)=>[x*2,y*.7,z*1.6]),{col:black,mat:2});for(let f=0;f<5;f++){const a=(f-2)*.35;addTo(pb,loft([ring(1.4,-.2,Math.sin(a)*1.2,.42),ring(1.4+Math.cos(a)*2.4,-.5,Math.sin(a)*2.6,.18)],6,true),{col:black,mat:2})}}
  else{addTo(pb,deform(SPHQ(),(x,y,z)=>[x*1.9,y*.9,z*1.5]),{col:M.leg,mat:4});for(let f=0;f<4;f++)addTo(pb,SPHL,{t:[1.6,-.3,(f-1.5)*.95],s:[.7,.55,.55],col:mixc(M.leg,black,.5),mat:4})}
  G3.paw=bake(pb);
  G3.mspec=M;
  return bake(bt);
}
/* surf predators: crevalle jack (blue-green back, silvery-yellow sides, yellow tail and anal fin, black gill-cover spot);
   grey (mangrove) snapper (grey-green back, coppery-red flanks, dark eye bar); blacktip reef shark (tan-grey, white belly, black fin tips) */
export function mFish(big){
  const bt=batch(),snap=$s.B.fish==='Snapper',top=lin(big?'#8e8676':snap?'#545a4c':'#3c5e66'),bot=lin(big?'#f0efea':snap?'#c79a84':'#e8e2bc'),fin=lin(big?'#8a8272':snap?'#8a5444':'#d6b436'),blk=lin('#0e0e10');
  const S=big?2.5:1;
  const R=[[-12,0,.35,.25],[-9,.1,1.7,1.1],[-4,.2,4,2.5],[2,.2,4.6,2.8],[7,.1,3.4,2.3],[10.6,-.1,1.9,1.5],[12.4,-.3,.4,.4]];
  addTo(bt,loft(smooth(R.map(r=>ring(r[0]*S,r[1]*S,0,r[2]*S*(big?.8:1),r[3]*S*(big?1.1:1))),4),16,true),{col:(x,y,z)=>{let c=mixc(bot,top,clamp((y/S+1.2)/2.6,0,1));if(!big&&!snap&&x>6*S&&x<7.4*S&&y>-.2*S&&y<1.4*S)c=blk;if(snap&&x>8.4*S&&x<9.6*S&&y>.2*S)c=mixc(c,blk,.55);if(!big&&!snap&&y<-1.6&&x>-6&&x<4)c=mixc(c,lin('#e8d070'),.5);return c},mat:12});
  addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*(big?4:3.5)*(1-.7*t)-t*(big?3:2),t*(big?9:3.6),z*.15]}),{t:[(big?0:-1)*S,(big?1.6:2)*S,0],s:[S,S,S],col:(x,y)=>big&&y>7?blk:big&&y>5.6?lin('#f2f2ee'):!big&&!snap?top:fin,mat:0});
  for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(z+1)/2;return [x*(big?3.4:1.8)*(1-.6*t)-t*(big?3:1.2),y*.15-t*(big?1.5:.4),t*(big?8:3)]}),{t:[(big?3:5)*S,-1.2*S,s*1.8*S],s:[S,S,s*S],col:fin,mat:0});
  addTo(bt,SPHL,{t:[9.3*S,.9*S,1.2*S*(big?.7:1)],s:[.7*S*(big?.5:1),.7*S*(big?.5:1),.4],col:[.005,.005,.005],mat:8});
  addTo(bt,SPHL,{t:[9.3*S,.9*S,-1.2*S*(big?.7:1)],s:[.7*S*(big?.5:1),.7*S*(big?.5:1),.4],col:[.005,.005,.005],mat:8});
  const tb=batch();addTo(tb,deform(SPHQ(),(x,y,z)=>{const t=(x+1)/2;const fork=1-.55*Math.exp(-y*y*9)*t;return [-t*(big?7:6),y*(1.2+t*(big?6:4.6))*fork,z*.14]}),{s:[S,S,S],col:(x)=>big&&x<-5*S?blk:fin,mat:0});
  return {body:bake(bt),tail:bake(tb)};
}
/* Birds, from field guides: laughing gull in breeding plumage (black hood, dark grey mantle, white eye crescents, dark red bill, black wingtips);
   black vulture (black, bare wrinkled grey head, silvery-white primary bases, short square tail);
   frigatebirds at Raine: males all black with a red throat pouch, great frigatebird females white throat and breast,
   lesser frigatebird females black-hooded with a white breast that spurs into the armpits. */
export function mBird(kind){
  kind=kind||($s.B.bird==='Frigatebird'?'frigM':$s.B.bird==='Black vulture'?'vul':'gull');
  const frig=kind.startsWith('frig'),vul=kind==='vul',gull=kind==='gull';
  const blk=lin('#141416'),white=lin('#f4f4f0'),mantle=lin('#5c636b'),red=lin('#c42420');
  const body=gull?white:blk,head=gull?lin('#17181a'):vul?lin('#4a4846'):blk,beak=lin(gull?'#6e1416':frig?'#8a8c92':'#d8d2c2');
  const bt=batch();
  addTo(bt,loft(smooth([ring(-11,0,0,.4,1.2),ring(-7,0,0,2.4,2.8),ring(0,0,0,3.8,4.2),ring(6,.5,0,3.2,3.4),ring(9,1.4,0,2.2,2.2)],4),14,true),{col:(x,y,z)=>{
    if(gull)return y>1.4&&x<7?mantle:white;
    if(kind==='frigGF'&&y<.6&&x>-2)return white;
    if(kind==='frigLF'&&y<.2&&x>-1&&x<7.5)return white;
    if(kind==='frigLF'&&y<1.2&&x>-1&&x<3&&Math.abs(z)>2.6)return white;
    if(kind==='frigM'&&x>6.5&&y<-.2)return red;
    if(frig&&y>1.5&&Math.abs(z)<2)return mixc(blk,lin('#24402e'),.35);
    return blk},mat:7});
  addTo(bt,SPHQ(),{t:[11,2.2,0],s:[3.2,2.6,2.5],col:(x,y,z)=>{if(vul)return mixc(head,lin('#2a2928'),ihash(Math.floor(x*3+9),Math.floor(z*3+9))*.6);if(kind==='frigGF'&&y<-.3)return white;return head},mat:vul?2:7});
  if(gull)for(const s of [-1,1]){addTo(bt,SPHL,{t:[12.2,3.2,s*1.85],s:[.55,.16,.4],col:white,mat:0});addTo(bt,SPHL,{t:[12.2,2.3,s*1.85],s:[.5,.14,.4],col:white,mat:0})}
  if(kind==='frigM')addTo(bt,deform(SPHQ(),(x,y,z)=>[x*1.6,y*1.4,z*1.3]),{t:[9.4,.2,0],col:red,mat:2});
  if(kind==='frigGF')for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>[x*.6,y*.6,z*.2]),{t:[12.4,2.9,s*2],col:lin('#d0506a'),mat:0});
  addTo(bt,loft([ring(13.6,2,0,.9,.8),ring(frig?19:17,frig?1.2:1.6,0,.2)],8,false),{col:beak,mat:0});
  if(frig)addTo(bt,loft([ring(18.6,1.3,0,.22),ring(19.3,.6,0,.08)],6,false),{col:beak,mat:0});
  for(const s of [-1,1])addTo(bt,SPHL,{t:[12.4,2.9,s*1.9],s:[.5,.5,.5],col:[.01,.01,.01],mat:8});
  if(vul||gull)for(const s of [-1,1])addTo(bt,loft([ring(-3,-3.2,s*1.4,.35),ring(-6,-3.6,s*1.4,.25)],5,false),{col:lin(vul?'#c8c4ba':'#3a2a2a'),mat:0});
  const tl=frig?14:vul?4:6;addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(x+1)/2;const fk=frig?1-.8*Math.exp(-z*z*8)*t:1;return [-10-t*tl*fk,y*.2,z*(2+t*(frig?2:vul?2.4:4))]}),{col:gull?white:blk,mat:7});
  const Wd=frig?36:vul?32:26;
  const wb=batch();
  addTo(wb,deform(SPHQ(),(x,y,z)=>{const t=(z+1)/2;const ch=(frig?4.5:vul?7:5.5)*(1-.55*t*t)*(vul&&t>.8?1.15:1);return [x*ch-t*t*(frig?7:3),y*.35*(1-.6*t)+Math.sin(t*Math.PI)*.8,t*Wd]}),{col:(x,y,z)=>{
    const t=z/Wd;if(gull){if(t>.8)return ihash(Math.floor(x*2),Math.floor(z))>.85?white:lin('#0d0d0e');return x<-2.2?white:mantle}
    if(vul){if(t>.68&&y<0)return lin('#cfcdc6');if(t>.68)return lin('#8e8c86');return blk}
    if(frig&&kind==='frigM'&&y>0&&t>.15&&t<.5&&x>0)return mixc(blk,lin('#6a6a66'),.5);
    return blk},mat:7});
  return {body:bake(bt),wing:bake(wb),span:Wd};
}
export function birdKinds(){return $s.B.bird==='Frigatebird'?['frigM','frigGF','frigLF']:$s.B.bird==='Black vulture'?['vul']:['gull']}
export function mLog(g){
  const bt=batch(),dx=g.x2-g.x1,dy=g.y2-g.y1,Lg=Math.hypot(dx,dy),r=g.r,rs=[];
  for(let i=0;i<=8;i++){const t=i/8;rs.push(ring(-Lg/2+t*Lg,Math.sin(t*Math.PI)*r*.25,Math.sin(t*5+g.r)*r*.2,r*(.9+.15*Math.sin(t*9+g.x1)),r*(.95+.12*Math.cos(t*7+g.y1))))}
  const wood=lin('#97876c'),endc=lin('#bcae90');
  addTo(bt,loft(rs,14,true),{col:(x)=>Math.abs(x)>Lg/2-.3?endc:wood,mat:5});
  addTo(bt,loft([ring(-Lg*.15,r*.6,r*.3,r*.35),ring(-Lg*.15+r*.6,r*1.9,r*1.4,r*.12)],8,true),{col:wood,mat:5});
  if(Lg>70)addTo(bt,loft([ring(Lg*.25,r*.5,-r*.4,r*.3),ring(Lg*.25+r*1.6,r*.9,-r*1.9,r*.1)],8,true),{col:wood,mat:5});
  const h1=terrH(g.x1,g.y1),h2=terrH(g.x2,g.y2);
  return {m:bake(bt),n:node((g.x1+g.x2)/2,(h1+h2)/2+r*.55,(g.y1+g.y2)/2,-Math.atan2(dy,dx),0,Math.atan2(h2-h1,Lg)),cx:(g.x1+g.x2)/2,cz:(g.y1+g.y2)/2};
}
export function mSarg(){const bt=batch(),cols=[lin('#b8892e'),lin('#9c7426'),lin('#cfa043'),lin('#7d6020')];
  for(let i=0;i<48;i++){const a=rnd(0,TAU),d=Math.sqrt(Math.random()),x=Math.cos(a)*d,z=Math.sin(a)*d;
    if(i%3)addTo(bt,SPHL,{t:[x,rnd(-.03,.05),z],s:[rnd(.04,.07),rnd(.04,.07),rnd(.04,.07)],col:cols[i%4],mat:10});
    else addTo(bt,SPHL,{t:[x,.02,z],R:rot3(rnd(0,TAU),rnd(-.3,.3),0),s:[rnd(.12,.2),.012,.045],col:cols[(i+1)%4],mat:10})}
  return bake(bt)}
/* Fish colouring from field guides. u: 0 tail -> 1 snout, v: -1 belly -> +1 back */
function fishColor(sp,u,v){
  const c=sp.c.map(h=>lin(h)),top=c[0],bel=c[1],acc=c[2],dk=lin('#141414'),wh=lin('#f4f2ea'),fr=x=>x-Math.floor(x),H=(a,b)=>ihash(Math.floor(a),Math.floor(b));
  let col=mixc(bel,top,sstep(-.5,.6,v));
  switch(sp.p){
    case 'bars':col=mixc(bel,top,sstep(-.15,.45,v));if(u>.14&&u<.86&&fr(u*5.4)<.24-(v<0?.08*(-v):0)&&v>-.7)col=dk;break;
    case 'angel':col=mixc(acc,top,sstep(.35,.95,Math.abs(v)));if(fr(u*26)<.2||fr(v*7)<.15)col=mixc(col,lin('#2f9a8a'),.35);
      if(Math.abs(v)>.88)col=lin('#2a5ad8');{const dc=Math.hypot(u-.86,(v-.62)*.6);if(dc<.035)col=lin('#141a2a');else if(dc<.05)col=lin('#3a8af0')}
      if(u>.9&&Math.abs(v)<.3)col=mixc(col,lin('#3a6ad8'),.5);break;
    case 'tang':col=mixc(top,lin('#1a3a98'),fr(v*9+u*.6)<.25?.45:0);if(u>.055&&u<.11&&Math.abs(v)<.16)col=acc;if(Math.abs(v)>.86)col=lin('#14287a');break;
    case 'parrot':col=mixc(bel,top,sstep(-.4,.3,v));if(fr(u*22)<.16||fr(v*5.5)<.14)col=mixc(col,lin('#0f5a48'),.4);
      if(u>.85&&fr((u+v*.6)*10)<.3)col=mixc(col,lin('#e8708a'),.7);if(u>.72&&u<.79&&v>.2&&v<.48)col=lin('#f2d23a');if(u<.09)col=lin('#f0c23a');break;
    case 'hstripes':{const st=v>.05?v*5.2:v*5.2+u*2.4;if(fr(st)<.24)col=lin('#a8d0ec');if(u>.9&&v<-.2)col=mixc(col,lin('#e85a2a'),.25);break}
    case 'ysnap':if(Math.abs(v-.05)<.12&&u<.92)col=acc;if(v>.28&&H(u*26,v*7)>.62)col=mixc(col,acc,.85);if(u<.2&&v>-.2)col=mixc(col,acc,sstep(.2,0,u));break;
    case 'ystripe':if(Math.abs(v-.08)<.11&&u<.96)col=acc;if(u>.82&&v>.2&&Math.abs(v-.4-(u-.82)*2)<.08)col=mixc(col,dk,.6);break;
    case 'barra':if(v>.15&&fr(u*9)<.22)col=mixc(col,dk,.5);if(v<0&&u<.45&&H(u*20,v*6)>.82)col=dk;break;
    case 'mack':if(v>.1&&Math.sin(u*42+v*9+Math.sin(u*90)*1.2)>.45)col=mixc(col,dk,.75);if(v<.1&&v>-.15)col=mixc(col,lin('#9ab8c0'),.3);break;
    case 'tuna':col=mixc(bel,top,sstep(-.05,.35,v));if(v>.02&&v<.2)col=mixc(col,lin('#f2c63a'),.55);if(v>.55)col=mixc(col,lin('#0b1530'),.5);
      if(v<-.12&&fr(u*38)<.2&&H(u*38,v*14)>.35)col=mixc(col,wh,.6);break;
    case 'clown2':col=v>.25&&u>.2&&u<.75?mixc(top,lin('#4a2412'),.7):top;if(Math.abs(u-.8)<.05||Math.abs(u-.5)<.06)col=wh;if(u<.12)col=acc;break;
    case 'mottle':col=mixc(col,H(u*9,v*5)>.5?acc:bel,.35);if(H(u*31,v*13)>.86)col=mixc(col,bel,.5);break;
    case 'sarg':col=mixc(col,H(u*7,v*4)>.5?acc:bel,.45);if(H(u*28,v*12)>.88)col=wh;if(H(u*14,v*6)>.82)col=mixc(col,lin('#5a3a14'),.6);break;
    case 'blotch':col=mixc(bel,top,sstep(-.7,.2,v));{const b=H(u*7+Math.sin(v*6)*.6,v*3+Math.sin(u*9)*.4);if(b>.62&&v>-.5)col=mixc(col,lin('#c0a884'),.55)}if(v<-.55)col=mixc(col,lin('#c8a860'),.4);break;
    case 'cod':col=mixc(col,H(u*16,v*7)>.55?acc:bel,.25);if(Math.abs(v-.12+Math.sin(u*3)*.05)<.035)col=lin('#ece6d0');break;
    case 'scales':col=top;if(fr(u*18+fr(v*5)*.5)<.16||fr(v*5)<.14)col=mixc(col,lin('#7a90b8'),.35);break;
    case 'clown':for(const b of [.82,.52,.2])if(Math.abs(u-b)<.075)col=Math.abs(u-b)>.06?dk:wh;if(u<.09)col=mixc(col,dk,.6);break;
    case 'idol':col=mixc(top,acc,sstep(.0,.3,u-.3));if((u>.56&&u<.7)||(u>.18&&u<.3))col=dk;if(u>.93)col=lin('#e8902a');if(Math.abs(u-.57)<.012||Math.abs(u-.69)<.012)col=wh;break;
    case 'lion':{const k=fr(u*13+v*(u>.75?1.8:.4));col=k<.42?top:k<.5?wh:k<.85?mixc(top,lin('#6a1a14'),.35):wh;if(v<-.6)col=mixc(col,wh,.5);break}
    case 'mahi':col=mixc(acc,top,sstep(-.6,.5,v));if(H(u*24,v*8)>.88)col=lin('#3a7ad0');if(v<-.55)col=mixc(col,lin('#f4ecb0'),.6);break;
    case 'regal':{const k=fr(u*10);col=k<.33&&u>.15&&u<.9?bel:top;if(u>.15&&u<.9&&(k<.035||(k>.3&&k<.335)))col=lin('#141a3a');if(u<.15&&v<.2)col=mixc(col,lin('#3a4a9a'),.5);break}
    case 'kingangel':if(H(u*40,v*14)>.85)col=mixc(col,lin('#8ab8f0'),.7);if(u>.76&&u<.81)col=wh;if(u<.1)col=acc;if(u>.88&&v<.3)col=mixc(col,lin('#e8902a'),.25);break;
    case 'humu':if(v<-.1&&u<.5&&u>.15)col=dk;if(u>.75&&Math.abs(v)<.15)col=lin('#3a6ad0');if(v>.4)col=mixc(col,dk,.5);if(u>.88&&Math.abs(v+.1)<.07)col=lin('#e8502a');break;
    case 'spots':if(v>0&&H(u*30,v*10)>.8)col=dk;if(u<.12&&H(u*30,v*10)>.7)col=dk;break;
    case 'wrasse':if(fr(u*30)<.12)col=mixc(col,lin('#1a4a6a'),.4);if(u>.74&&Math.sin(v*30+u*22)>.55)col=mixc(col,lin('#e8a03a'),.45);if(u>.68&&v>.35)col=mixc(col,lin('#1a6a6a'),.3);break;
    case 'bump':if(u>.86)col=mixc(col,lin('#c8d8b8'),.65);if(fr(u*24)<.12)col=mixc(col,dk,.15);break;
    case 'anthias':if(u>.7&&Math.abs(v-(.9-u)*3.2+.1)<.07)col=lin('#b07ae0');if(fr(u*24)<.12)col=mixc(col,lin('#d86a2a'),.4);break;
    case 'sardine':if(Math.abs(v-.2)<.07&&fr(u*11)<.28&&u>.25&&u<.8)col=mixc(col,dk,.8);break;
    case 'lantern':if(v<-.25&&fr(u*13)<.3&&fr(v*4)<.5)col=lin('#9ef4ff');break;
    case 'ytang':if(u>.055&&u<.1&&Math.abs(v)<.14)col=wh;break;
    case 'cleaner':col=v>.05?mixc(top,bel,sstep(.95,.3,u)*.6):bel;if(Math.abs(v-.02)<.08+.22*(1-u)*(1-u))col=dk;if(Math.abs(v-.02)>.08+.22*(1-u)*(1-u)&&Math.abs(v-.02)<.13+.22*(1-u)*(1-u))col=mixc(col,lin('#5aa0f0'),.6);break;
    case 'neongoby':col=top;if(Math.abs(v-.35)<.09&&u>.05)col=lin('#3ad6ff');if(v<-.4)col=mixc(col,lin('#c8ccd0'),.4);break;
    case 'bicolor':col=mixc(bel,top,sstep(.38,.5,u));if(v>.55&&u<.4)col=mixc(col,top,.4);break;
    case 'dotty':col=top;if(H(u*28,v*11)>.82&&u>.25)col=lin('#3ab0ff');break;
    case 'basslet':col=mixc(acc,top,sstep(.42,.56,u));if(u>.8&&Math.abs(v-.3)<.08)col=mixc(col,dk,.6);break;
    case 'squirrel':if(fr(v*5+.1)<.22)col=mixc(col,wh,.55);if(v<-.5)col=mixc(col,wh,.4);break;
    case 'humbug':col=bel;for(const b of [.86,.52,.2])if(Math.abs(u-b)<(b>.8?.08:.07))col=top;break;
    case 'cardinal':col=u>.6?mixc(top,bel,.2):u>.45?lin('#3a2a24'):bel;if(u<.45&&H(u*22,v*8)>.72)col=acc;if(u>.6&&H(u*22,v*8)>.8)col=lin('#e8803a');break;
    case 'goby':if(H(u*13,v*4)>.6)col=mixc(col,acc,.55);if(H(u*40,v*12)>.85)col=mixc(col,lin('#5ab0e0'),.6);break;
    case 'jaw':col=mixc(bel,acc,sstep(.62,.82,u));break;
    case 'puffer':if(v>-.3&&(fr(u*13+v*1.5)<.16||fr(v*5.5)<.14))col=mixc(col,acc,.75);if(v<-.4)col=bel;break;
    case 'flying':col=mixc(bel,top,sstep(-.1,.3,v));if(Math.abs(v-.12)<.05)col=mixc(col,lin('#8ab8e8'),.6);break;
  }
  /* gill-cover edge and faint lateral line for most fish */
  if(sp.p!=='lion'&&Math.abs(u-.78-.035*v*v)<.009&&Math.abs(v)<.8)col=mixc(col,dk,.28);
  if(Math.abs(v-.32+.18*u*u)<.012&&u>.15&&u<.76)col=mixc(col,wh,.12);
  return col;
}
function mFishSp(sp){
  const F=FSHAPE[sp.sh],L=sp.L,H=L*F.hr,Wd=H*F.wr,bt=batch(),tb=batch(),fin=lin(sp.fc||sp.c[2]),bel0=lin(sp.c[1]);
  const rings=F.prof.map(([t,h,w])=>ring((t-.5)*L,(sp.sh==='mahi'&&t>.8?h*.08*H:0),0,Math.max(.02*L,h*H/2),Math.max(.02*L,w*Wd/2)));
  addTo(bt,loft(smooth(rings,3),14,true),{col:(x,y)=>fishColor(sp,x/L+.5,y/(H/2)),mat:12});
  const dT=F.dors,dh=dT==='tall'?H*.35:dT==='sail'?H*.55:dT==='lion'?H*.9:dT==='spiny'?H*.25:H*.22;
  addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*L*(dT==='sail'?.4:.22)*(1-t*.6)-t*L*.06,t*dh,z*.012*L]}),{t:[dT==='sail'?.05*L:-.02*L,H*.42,0],col:dT==='lion'?(x,y)=>Math.floor(y*.5)%2?lin('#f4f2ea'):fin:fin,mat:0});
  addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*L*.14*(1-t*.6)-t*L*.05,-t*dh*.7,z*.012*L]}),{t:[-.18*L,-H*.4,0],col:fin,mat:0});
  if(dT==='filament')addTo(bt,loft([ring(0,H*.5,0,.02*L),ring(-.35*L,H*1.2,0,.004*L)],5,false),{col:lin('#f4f2ea'),mat:0});
  const pw=F.wings?.55:dT==='lion'?.45:.14;
  for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(z+1)/2;return [x*L*.08*(1-.5*t)-t*L*pw*.3,y*.01*L-t*L*pw*.05,t*L*pw]}),{t:[.18*L,-H*.08,s*Wd*.35],s:[1,1,s],col:F.wings?lin('#7a9ad0'):fin,mat:0});
  const iris=lin(sp.iris||(sp.p==='tuna'||sp.p==='solid'||sp.p==='sardine'||sp.p==='mack'||sp.p==='flying'||sp.p==='barra'?'#c8ccd0':sp.p==='lantern'||sp.p==='angler'?'#3a4050':'#d8b860'));
  for(const s2 of [-1,1]){addTo(bt,SPHL,{t:[.36*L,H*.12,s2*Wd*.34],s:[.05*L,.05*L,.022*L],col:iris,mat:8});addTo(bt,SPHL,{t:[.365*L,H*.12,s2*Wd*.37],s:[.028*L,.028*L,.012*L],col:[.01,.01,.01],mat:8})}
  if(sp.finlets)for(let i=0;i<7;i++)for(const sg of [1,-1])addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(y+1)/2;return [x*L*.012-t*L*.012,t*H*.09*sg,z*.004*L]}),{t:[(-.12-i*.045)*L,sg*H*(.28-i*.022),0],col:lin(sp.finlets),mat:0});
  if(sp.barbel)addTo(bt,loft([ring(.42*L,-H*.38,0,.008*L),ring(.44*L,-H*.55,0,.002*L)],4,false),{col:bel0,mat:0});
  const tl=F.tail;addTo(tb,deform(SPHQ(),(x,y,z)=>{const t=(x+1)/2;const fork=tl==='fork'?1-.6*Math.exp(-y*y*10)*t:1;return [-t*L*.2,y*(H*.18+t*H*(tl==='round'?.3:.48))*fork,z*.01*L]}),{col:(x,y)=>{if(sp.tl)return lin(sp.tl);if(sp.p==='spots'&&ihash(Math.floor(x*.3),Math.floor(y*.3))>.7)return lin('#141414');if(sp.p==='lion'&&ihash(Math.floor(x*.6),Math.floor(y*.6))>.6)return lin('#7a2a20');return fin},mat:0});
  return {body:bake(bt),tail:bake(tb),tailX:-L*.5};
}
function mSharkSp(sp){
  const L=sp.L,H=L*(sp.k==='whale'?.16:.15),Wd=H*(sp.k==='whale'||sp.k==='nurse'?1.3:.95),top=lin(sp.c[0]),bel=lin(sp.c[1]),bt=batch(),tb=batch(),k=sp.k;
  const prof=[[0,.06,.06],[.12,.25,.22],[.4,.85,.8],[.62,1,1],[.85,.75,.85],[.95,.45,.6],[1,.15,.3]];
  const col=(x,y,z)=>{const u=x/L+.5,v=y/(H/2);let c=mixc(bel,top,sstep(-.3,-.05,v));
    c=mixc(c,mixc(top,lin('#000'),.25),(ihash(Math.floor(u*60),Math.floor(z*40/L+v*4))*.5)*sstep(-.1,.4,v)*.35);
    if(k==='blue'&&v>-.3&&v<.25)c=mixc(c,lin('#3a7ae0'),.55);
    if(k==='whale'&&v>-.1){if(ihash(Math.floor(u*40),Math.floor((z+L)*.12))>.72)c=lin('#e8ecef');else if((u*22)%1<.07&&u<.75)c=mixc(c,lin('#d8dde2'),.7)}
    if(k==='whale'&&u>.85&&v>-.2&&ihash(Math.floor(u*90),Math.floor((z+L)*.3))>.6)c=lin('#e8ecef');
    if(k==='basking'&&ihash(Math.floor(u*20),Math.floor(v*3+z*.02))>.75)c=mixc(c,lin('#8a8e92'),.5);
    if(k==='hammer'||k==='reef'||k==='oceanic')c=mixc(c,lin('#8a7a60'),.12);
    if(k==='tiger'&&v>0&&(u*22)%1<.22&&u<.75)c=mixc(c,lin('#2a2820'),.6);
    if(k==='leopard'&&v>-.2&&ihash(Math.floor(u*26),Math.floor(v*4+z*.05))>.75)c=lin('#2a2620');
    return c};
  addTo(bt,loft(smooth(prof.map(([t,h,w])=>ring((t-.5)*L,0,0,Math.max(.01*L,h*H/2),Math.max(.01*L,w*Wd/2))),4),16,true),{col,mat:24});
  const tipc=k==='blacktip'?lin('#111'):k==='whitetip'||k==='oceanic'?lin('#f2f2ee'):top,big=k==='oceanic'?1.5:1;
  const fin=(t,y,h,len,c,sz)=>addTo(bt,deform(SPHQ(),(x,yy,z)=>{const q=(yy+1)/2;return [x*len*(1-q*.75)-q*len*.55,q*h,z*.012*L]}),{t:[t,y,0],s:[sz||1,sz||1,1],col:(x,yy)=>yy>h*.75?tipc:c,mat:24});
  fin(.06*L,H*.42,H*.75*big,L*.12*big,top);fin(-.28*L,H*.3,H*.2,L*.05,top);
  for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(z+1)/2;return [x*L*.07*(1-.6*t)-t*L*.09*big,y*.01*L-t*H*.15,t*L*(k==='blue'?.24:.15)*big]}),{t:[.12*L,-H*.25,s*Wd*.4],s:[1,1,s],col:(x,y,z)=>Math.abs(z)>L*.12*big?tipc:top,mat:24});
  if(k==='hammer')addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.05,y*H*.12,z*L*.15]),{t:[.47*L,0,0],col:top,mat:24});
  if(k==='nurse')for(const s of [-1,1])addTo(bt,loft([ring(.48*L,-H*.15,s*H*.08,.006*L),ring(.5*L,-H*.3,s*H*.1,.002*L)],4,false),{col:top,mat:0});
  for(let g=0;g<5;g++)for(const s of [-1,1])addTo(bt,BOXR,{t:[(.3-g*.03)*L,0,s*Wd*.47],s:[.004*L,H*(k==='basking'?.75:.32),.004*L],col:lin('#2a2c2e'),mat:0});
  for(const s of [-1,1])addTo(bt,SPHL,{t:[.43*L,H*.08,s*Wd*.32*(k==='hammer'?1:1)],s:[.012*L,.012*L,.008*L],col:[.01,.01,.01],mat:8});
  addTo(tb,deform(SPHQ(),(x,y,z)=>{const t=(x+1)/2,up=y>0;return [-t*L*.22,y*(H*.18+t*H*(up?(k==='whale'?.9:1.05):.5)),z*.012*L]}),{col:top,mat:24});
  return {body:bake(bt),tail:bake(tb),tailX:-L*.5};
}
function mRaySp(sp){
  const W=sp.L,Lb=W*(sp.k==='manta'?.45:sp.k==='sting'||sp.k==='bluespot'?.85:.6),top=lin(sp.c[0]),bel=lin(sp.c[1]),bt=batch(),wb=batch();
  const col=(x,y,z)=>{if(y<0){if(sp.k==='manta'&&ihash(Math.floor(x*.06),Math.floor(z*.06))>.86)return lin('#2a2e34');return bel}let c=top;
    if(sp.k==='manta'&&x>Lb*.05&&Math.abs(z)>W*.06&&Math.abs(z)<W*.2&&x<Lb*.45-Math.abs(z)*.4)c=mixc(lin('#e8e8e4'),top,sstep(W*.12,W*.2,Math.abs(z)));
    if(sp.k==='eagle'&&ihash(Math.floor(x*.25),Math.floor(z*.25))>.7)c=lin('#f2f2ee');
    if(sp.k==='sting')c=mixc(c,lin('#4a4234'),ihash(Math.floor(x*.1),Math.floor(z*.1))*.25);if(sp.k==='bluespot'&&ihash(Math.floor(x*.6),Math.floor(z*.6))>.8)c=lin('#3a7ad0');return c};
  addTo(bt,deform(SPHQ(),(x,y,z)=>[x*Lb*.5,y*W*.06*(1-x*x*.5),z*W*.14]),{col,mat:24});
  addTo(bt,loft([ring(-Lb*.45,0,0,W*.015),ring(-Lb*.45-W*(sp.k==='manta'?.15:sp.k==='eagle'?1.1:.7),0,0,W*.003)],5,false),{col:top,mat:0});
  if(sp.k==='manta')for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>[x*W*.07,y*W*.015,z*W*.025]),{t:[Lb*.5,0,s*W*.1],col:top,mat:24});
  for(const s of [-1,1])for(const sd of [-1,1])addTo(bt,SPHL,{t:[Lb*.35,W*.03,sd*W*.08],s:[W*.012,W*.012,W*.012],col:[.01,.01,.01],mat:8});
  addTo(wb,deform(SPHQ(),(x,y,z)=>{const t=(z+1)/2;const ch=Lb*.5*(1-t*.85);return [x*ch-t*t*Lb*(sp.k==='manta'?.35:.15),y*W*.025*(1-t),t*W*.4]}),{col:(x,y,z)=>col(x,y,z+W*.14),mat:24});
  return {body:bake(bt),wing:bake(wb)};
}
function mJellySp(sp){
  const L=sp.L,c=lin(sp.c[0]),bt=batch(),k=sp.k;
  if(k==='mow'){addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.5,Math.max(y,-.2)*L*.18,z*L*.22]),{col:lin('#a8b8f8'),mat:0});addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.4,Math.max(0,y)*L*.22+L*.06,z*.01*L]),{col:lin('#e070c8'),mat:0});
    for(let i=0;i<7;i++)addTo(bt,loft(Array.from({length:6},(_,j)=>ring(rnd(-.3,.3)*L+Math.sin(j)*L*.05,-j*L*.9,(i-3)*L*.04,L*.012*(1-j/7))),4,false),{col:lin('#3a4ad0'),mat:0});return {body:bake(bt)}}
  if(k==='salp'){for(let i=0;i<8;i++)addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.08,y*L*.05,z*L*.05]),{t:[i*L*.14-L*.5,Math.sin(i)*L*.05,0],col:c,mat:0});return {body:bake(bt)}}
  const box=k==='box';
  addTo(bt,deform(SPHQ(),(x,y,z)=>{const yy=Math.max(y,-.15);const sq=box?Math.max(Math.abs(x),Math.abs(z))||1:1;return [x*L*.5/(box?Math.pow(sq,.3):1),yy*L*(box?.45:k==='comb'?.6:.28),z*L*.5/(box?Math.pow(sq,.3):1)]}),{col:c,mat:0});
  if(k==='moon')for(let i=0;i<4;i++){const a=i/4*TAU+.4;addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.05,y*L*.04,z*L*.05]),{t:[Math.cos(a)*L*.15,L*.08,Math.sin(a)*L*.15],col:lin('#d888c8'),mat:0})}
  const nT=k==='lion'?36:k==='comb'?0:16,tl=k==='lion'?4:k==='box'?2.5:.6;
  for(let i=0;i<nT;i++){const a=i/nT*TAU,r=L*.46;addTo(bt,loft(Array.from({length:5},(_,j)=>ring(Math.cos(a)*r*(1-j*.05)+Math.sin(j*1.7+i)*L*.03,-j*L*tl/4,Math.sin(a)*r*(1-j*.05),L*.006)),3,false),{col:c,mat:0})}
  if(k!=='box'&&k!=='comb')for(let i=0;i<4;i++){const a=i/4*TAU;addTo(bt,loft(Array.from({length:4},(_,j)=>ring(Math.cos(a)*L*.08,-j*L*.3,Math.sin(a)*L*.08,L*.04*(1-j*.2))),5,false),{col:c,mat:0})}
  return {body:bake(bt)};
}
function mEelSp(sp){const L=sp.L,c=lin(sp.c[0]),c2=lin(sp.c[1]),bt=batch();const rs=[];for(let i=0;i<=16;i++){const t=i/16;rs.push(ring((t-.5)*L,0,Math.sin(t*TAU*1.2)*L*.06,L*.035*(t>.9?(1-t)*8+.2:Math.min(1,t*6+.2)),L*.03*(t>.9?(1-t)*8+.2:Math.min(1,t*6+.2))))}
  addTo(bt,loft(rs,10,true),{col:(x)=>sp.k==='krait'?((x/L+.5)*18%1<.5?c:c2):mixc(c,c2,ihash(Math.floor(x*.3),3)),mat:sp.k==='krait'?24:2});
  for(const s of [-1,1])addTo(bt,SPHL,{t:[L*.46,L*.02,s*L*.025],s:[L*.006,L*.006,L*.006],col:[.01,.01,.01],mat:8});
  return {body:bake(bt)}}
/* Marine mammals built from field-guide proportions.
   Dolphins: short beak clearly set off from a rounded melon, falcate dorsal fin about mid-back, tapered flippers,
   horizontal flukes spanning ~20% of body length, laterally flattened tail stock.
   Humpback: head ~30% of length with flattened rostrum and tubercles, flippers ~1/3 of body length with scalloped
   leading edge, small dorsal hump ~2/3 back, throat grooves, broad notched flukes with ragged trailing edge.
   Orca: blunt head, tall erect dorsal, paddle flippers, eye patch, saddle, white flank lobe.
   Profiles: [u (0 tail -> 1 snout), top, bottom, half-width] as fractions of length. */
const MAM={
 bottle:{prof:[[.03,.01,-.01,.01],[.1,.022,-.02,.012],[.18,.036,-.033,.018],[.28,.056,-.05,.032],[.38,.078,-.07,.055],[.5,.094,-.085,.078],[.62,.1,-.092,.088],[.74,.096,-.088,.085],[.82,.088,-.075,.075],[.87,.078,-.062,.062],[.905,.066,-.05,.05],[.93,.05,-.04,.04],[.945,.03,-.033,.03],[.957,.022,-.029,.024],[.98,.016,-.021,.018],[1,.006,-.01,.008]],
   dor:{u:.5,h:.095,c:.13,sw:.075,falc:1},fl:{u:.77,len:.15,w:.045},fk:{span:.115,ch:.07},eye:.876,beak:.945,uT:.3,rate:1},
 slim:{prof:[[.03,.009,-.009,.009],[.1,.02,-.018,.011],[.2,.032,-.03,.016],[.3,.05,-.045,.028],[.42,.07,-.064,.05],[.54,.082,-.076,.068],[.66,.085,-.08,.074],[.76,.08,-.074,.07],[.84,.068,-.06,.058],[.88,.056,-.047,.046],[.905,.04,-.035,.034],[.92,.024,-.027,.022],[.96,.014,-.018,.014],[1,.004,-.008,.006]],
   dor:{u:.52,h:.085,c:.12,sw:.03,falc:.35},fl:{u:.77,len:.13,w:.035},fk:{span:.1,ch:.06},eye:.865,beak:.92,uT:.3,rate:1.15},
 orca:{prof:[[.03,.012,-.012,.012],[.1,.03,-.028,.016],[.18,.05,-.048,.026],[.3,.085,-.08,.06],[.42,.11,-.1,.095],[.55,.12,-.11,.11],[.68,.118,-.108,.108],[.8,.1,-.095,.095],[.88,.078,-.075,.075],[.94,.05,-.053,.05],[.975,.028,-.032,.028],[1,.008,-.014,.008]],
   dor:{u:.52,h:.2,c:.1,sw:.012,falc:.15},fl:{u:.77,len:.13,w:.065,paddle:1},fk:{span:.13,ch:.07},eye:.9,beak:0,uT:.3,rate:.65},
 porp:{prof:[[.03,.012,-.012,.012],[.12,.03,-.028,.016],[.22,.055,-.05,.03],[.35,.09,-.082,.07],[.5,.112,-.1,.1],[.62,.116,-.105,.106],[.74,.108,-.098,.1],[.84,.088,-.08,.08],[.92,.06,-.056,.055],[.97,.035,-.035,.032],[1,.01,-.014,.01]],
   dor:{u:.47,h:.07,c:.12,sw:.03,falc:0},fl:{u:.78,len:.1,w:.035},fk:{span:.1,ch:.06},eye:.92,beak:0,uT:.32,rate:1.2},
 hump:{prof:[[.03,.01,-.01,.012],[.08,.022,-.02,.018],[.15,.04,-.038,.03],[.25,.07,-.075,.06],[.38,.1,-.12,.1],[.5,.115,-.14,.12],[.6,.115,-.15,.125],[.7,.105,-.15,.12],[.78,.085,-.14,.105],[.86,.06,-.12,.085],[.93,.035,-.09,.06],[.975,.018,-.05,.035],[1,.006,-.02,.012]],
   dor:{u:.33,h:.035,c:.08,sw:.02,falc:.3,hump:1},fl:{u:.68,len:.32,w:.055,scallop:1},fk:{span:.17,ch:.075,rag:1},eye:.73,beak:0,uT:.3,rate:.35,tub:1,grooves:1},
 sealion:{prof:[[.04,.015,-.015,.02],[.12,.035,-.03,.035],[.24,.065,-.06,.068],[.38,.092,-.088,.098],[.52,.1,-.095,.105],[.65,.09,-.085,.09],[.74,.072,-.067,.068],[.8,.058,-.052,.052],[.85,.062,-.05,.056],[.9,.058,-.046,.05],[.94,.038,-.036,.032],[.975,.024,-.026,.02],[1,.008,-.013,.008]],
   dor:null,fl:{u:.66,len:.24,w:.07,fore:1},fk:null,eye:.905,beak:0,uT:.08,rate:.8,ears:1,whisk:1},
 dugong:{prof:[[.03,.02,-.02,.03],[.12,.04,-.04,.05],[.25,.08,-.075,.09],[.45,.12,-.11,.13],[.62,.12,-.11,.13],[.76,.1,-.095,.11],[.85,.075,-.077,.08],[.92,.06,-.075,.06],[.97,.05,-.08,.05],[1,.03,-.08,.04]],
   dor:null,fl:{u:.78,len:.12,w:.045,paddle:1},fk:{span:.15,ch:.08},eye:.93,beak:0,uT:.3,rate:.5,whisk:1}};
function mamType(sp){return sp.t==='whale'?'hump':sp.t==='sealion'?'sealion':sp.t==='dugong'?'dugong':sp.k==='orca'?'orca':sp.k==='spinner'||sp.k==='spotted'?'slim':sp.id==='porpoise'||sp.n.includes('porpoise')?'porp':'bottle'}
function mMamSp(sp){
  const T=MAM[mamType(sp)],L=sp.L,P=T.prof,top=lin(sp.c[0]),bel=lin(sp.c[1]),k=sp.k,blk=lin('#101214'),wht=lin('#f2f2ee'),bt=batch(),tb=batch(),fb=batch();
  const at=u=>{if(u<=P[0][0])return P[0];for(let i=1;i<P.length;i++)if(u<=P[i][0]){const a=P[i-1],b=P[i],f=(u-a[0])/(b[0]-a[0]);return [u,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f,a[3]+(b[3]-a[3])*f]}return P[P.length-1]};
  const pid=Math.floor(Math.random()*1e5);
  /* colour pattern by species, from u (0 tail .. 1 snout), v (-1 belly .. +1 back), w (-1..1 across) */
  const pat=(u,v,w)=>{let c=mixc(bel,top,sstep(-.35,.25,v));
    switch(k){
      case 'bottle':case 'spotbelly':if(v>.5&&u>.3&&u<.86)c=mixc(c,lin('#4a545e'),.45);if(u>.86&&u<.95&&Math.abs(v+.05-(u-.86)*1.5)<.06)c=mixc(c,lin('#5a646e'),.5);
        if(k==='spotbelly'&&v<-.2&&u>.35&&ihash(Math.floor(u*90),Math.floor(w*12))>.8)c=lin('#4a525a');break;
      case 'spotted':{const s2=ihash(Math.floor(u*80),Math.floor(w*14+v*7));if(v<-.05&&s2>.7)c=lin('#3a424c');if(v>.05&&s2>.78)c=mixc(c,lin('#d0d4d8'),.8);if(v>.6)c=mixc(c,lin('#3a424c'),.4);break}
      case 'spinner':c=v>.35?top:v>-.3?lin('#8d959c'):bel;if(u>.84&&u<.92&&Math.abs(v+.1)<.12)c=lin('#3a4248');if(u>.92&&v>0)c=top;break;
      case 'orca':c=top;if(v<-.25&&u>.3)c=wht;if(u>.2&&u<.42&&v<.32*(1-Math.abs(u-.31)/.11))c=wht;
        {const ex=(u-.855)/.05,ey=(v-.3)/.18;if(ex*ex+ey*ey<1)c=wht}if(u>.93&&v<-.1)c=wht;if(u>.4&&u<.5&&v>.72)c=lin('#8c8e92');break;
      case 'humpN':case 'humpP':case 'humpS':c=mixc(bel,top,k==='humpS'?sstep(-.15,.35,v):k==='humpP'?sstep(-.8,-.4,v):sstep(-.5,-.1,v));
        if(k==='humpP'&&v<-.35&&ihash(Math.floor(u*30),Math.floor(w*6))>.6)c=mixc(c,bel,.6);
        if(T.grooves&&v<-.35&&u>.45&&u<.97&&((w*26+40)%1)<.28)c=mixc(c,blk,.45);break;
      default:if(sp.t==='sealion'){c=mixc(c,lin('#2a1e14'),u>.97?.5:0);if(ihash(Math.floor(u*60),Math.floor(w*10))>.85)c=mixc(c,lin('#3a2a1c'),.3)}
        if(sp.t==='dugong'&&ihash(Math.floor(u*50),Math.floor(w*8+v*4))>.88)c=mixc(c,lin('#6a645a'),.4);
        if(mamType(sp)==='porp'&&u>.8&&v<-.1&&Math.abs(w)>.5)c=mixc(c,top,.5)}
    if(T.beak&&u>T.beak&&v>-.15)c=mixc(c,top,.35);
    if(T.beak&&u>T.beak-.035&&u<1&&Math.abs(v+.25)<.07&&Math.abs(w)>.35)c=mixc(c,lin('#1e2226'),.7);
    return c};
  const colAt=(x,y,z)=>{const u=x/L+.5,q=at(clamp(u,0,1)),v=y>0?y/(q[1]*L):-y/(q[2]*L),w=z/(q[3]*L||1);return pat(u,clamp(v,-1,1),clamp(w,-1,1))};
  const rings=(lo,hi,dx)=>smooth(P.filter(r=>r[0]>=lo-1e-6&&r[0]<=hi+1e-6).map(([u,t,b,w])=>ring((u-.5)*L+dx,(t+b)/2*L,0,Math.max(.004*L,(t-b)/2*L),Math.max(.004*L,w*L))),4);
  const uT=T.uT,px=(uT-.5)*L;
  /* body and tail stock (tail hinges at uT for the up-and-down fluke stroke) */
  const bodyR=P.filter(r=>r[0]>=uT+.01);bodyR.unshift(at(uT-.025));
  addTo(bt,loft(smooth(bodyR.map(([u,t,b,w])=>ring((u-.5)*L,(t+b)/2*L,0,Math.max(.004*L,(t-b)/2*L),Math.max(.004*L,w*L))),4),18,true),{col:colAt,mat:24});
  const tailR=P.filter(r=>r[0]<=uT+.001);tailR.push(at(uT+.035));
  addTo(tb,loft(smooth(tailR.map(([u,t,b,w])=>ring((u-.5)*L-px,(t+b)/2*L,0,Math.max(.004*L,(t-b)/2*L),Math.max(.004*L,w*L*.985))),4),18,true),{col:(x,y,z)=>colAt(x+px,y,z),mat:24});
  /* dorsal fin: falcate (swept tip, concave trailing edge) */
  if(T.dor){const D=T.dor,q0=at(D.u),by=q0[1]*L*.92;
    addTo(bt,deform(SPHQ(),(x,y,z)=>{const q=(y+1)/2,ch=D.c*L*Math.pow(1-q,.7)*(D.hump?1.2:1)+.012*L,xc=(D.u-.5)*L-D.sw*L*Math.pow(q,1.3)-D.falc*D.c*L*.35*Math.pow(q,3),tr=x<0?-D.falc*.25*ch*Math.sin(q*Math.PI):0;
      return [xc+x*ch/2+tr,by+q*D.h*L,z*L*.011*(1-q*.75)]}),{col:(x,y,z)=>k==='orca'||sp.t==='whale'?top:mixc(top,blk,.25),mat:24});
    if(D.hump)addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.07+(D.u-.5)*L,Math.max(0,y)*L*.03+q0[1]*L*.85,z*L*.035]),{col:top,mat:24})}
  /* pectoral flippers */
  if(T.fl){const F=T.fl,q0=at(F.u),bx=(F.u-.5)*L,by=q0[2]*L*.45,bz=q0[3]*L*.8;
    const fl=(B2,mir)=>addTo(B2,deform(SPHQ(),(x,y,z)=>{const q=(z+1)/2,ch=F.w*L*(F.paddle?(1-q*q*.55):(1-q*.78))+.006*L;let X=x*ch/2-q*F.len*L*(F.fore?.55:.42);
        if(F.scallop&&x>.2)X+=Math.max(0,Math.sin(q*38))*.012*L*q;return [X,y*.012*L*(1-q*.6)-q*F.len*L*(F.fore?.3:.38),q*F.len*L*(F.fore?.75:.72)]}),
      {t:[F.fore?0:bx,F.fore?0:by,F.fore?0:mir*bz],s:[1,1,mir],col:(x,y)=>sp.t==='whale'?(k==='humpP'&&y>-L*.02?top:k==='humpS'&&y>0?mixc(top,wht,.3):wht):k==='orca'?top:mixc(top,blk,.2),mat:24});
    if(F.fore){fl(fb,1);/* sea lion fore flippers flap: drawn separately */}else for(const s of [-1,1])fl(bt,s)}
  /* flukes: horizontal, swept, centre notch */
  if(T.fk){const K=T.fk,rx=(0.035-uT)*L;
    for(const s of [-1,1])addTo(tb,deform(SPHQ(),(x,y,z)=>{const q=(z+1)/2,ch=K.ch*L*(1-Math.pow(q,1.5)*.72)+.008*L,xc=-Math.pow(q,1.25)*K.span*L*.42;let X=xc+x*ch/2;
        if(x<0&&q<.14)X+=(1-q/.14)*ch*.32;if(K.rag&&x<-.3)X+=Math.sin(q*42+pid)*.007*L;return [rx+X,y*.009*L*(1-q*.5),s*q*K.span*L]}),
      {col:(x,y,z)=>{if(sp.t==='whale'&&y<0){const n=ihash(Math.floor(z*.05+pid),Math.floor(x*.05));return n>.45?wht:blk}return top},mat:24})}
  /* sea lion hind flippers */
  if(sp.t==='sealion')for(const s of [-1,1])addTo(tb,deform(SPHQ(),(x,y,z)=>{const q=(x+1)/2;return [-q*L*.13-.01*L,y*.008*L,s*(.012*L+q*L*.04)+z*L*.03*(.4+q)]}),{t:[(0.06-uT)*L,0,0],col:mixc(top,blk,.3),mat:24});
  /* eyes, blowhole, mouth details, tubercles, ears, whiskers */
  {const q=at(T.eye),ex=(T.eye-.5)*L,ey=sp.t==='sealion'?q[1]*L*.35:sp.t==='whale'?q[2]*L*.25:(q[1]+q[2])/2*L+.004*L,ez=q[3]*L*(sp.t==='sealion'?.78:.96),er=sp.t==='sealion'?.016*L:sp.t==='whale'?.006*L:.008*L;
    for(const s of [-1,1])addTo(bt,SPHL,{t:[ex,ey,s*ez],s:[er,er*.8,er*.6],col:[.01,.01,.01],mat:8})}
  if(sp.t==='dolphin'||sp.t==='whale'){const ub=sp.t==='whale'?.8:T.eye-.035,q=at(ub);for(const s of (sp.t==='whale'?[-1,1]:[0]))addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.006,y*L*.002,z*L*.009]),{t:[(ub-.5)*L,q[1]*L*.99,s*L*.008],col:blk,mat:0})}
  if(T.tub){for(let i=0;i<26;i++){const u=rnd(.8,.995),q=at(u),side=(i%3)-1;addTo(bt,SPHL,{t:[(u-.5)*L,q[1]*L*.97,side*q[3]*L*.35+rnd(-.006,.006)*L],s:[.006*L,.005*L,.006*L],col:top,mat:24})}
    for(let i=0;i<10;i++){const u=rnd(.88,.99),q=at(u);addTo(bt,SPHL,{t:[(u-.5)*L,q[2]*L*.97,rnd(-.4,.4)*q[3]*L],s:[.006*L,.005*L,.006*L],col:top,mat:24})}}
  if(T.ears)for(const s of [-1,1])addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.012,y*L*.006+L*.004,z*L*.004]),{t:[.37*L,at(.87)[1]*L*.6,s*at(.87)[3]*L*.95],col:mixc(top,blk,.3),mat:4});
  if(T.whisk)for(const s of [-1,1])for(let i=0;i<5;i++){const q=at(.975);addTo(bt,loft([ring(.475*L,q[2]*L*.2+i*.003*L,s*q[3]*L*.9,.0012*L),ring(.47*L+rnd(-.01,.01)*L,q[2]*L*.1+i*.005*L,s*(q[3]*L+.04*L),.0004*L)],3,false),{col:lin(sp.t==='dugong'?'#6a645a':'#e8e0cc'),mat:0})}
  const m={body:bake(bt),tail:bake(tb),tailX:px,flukes:1,mam:1,rate:T.rate};
  if(T.fl&&T.fl.fore){const F=T.fl,q0=at(F.u);m.ff=bake(fb);m.ffX=(F.u-.5)*L;m.ffY=q0[2]*L*.4;m.ffZ=q0[3]*L*.8}
  return m;
}
function mSmallSp(sp){const bt=batch(),L=sp.L,c=lin(sp.c[0]);
  if(sp.t==='shrimp'){addTo(bt,loft(smooth([ring(-L*.5,0,0,L*.05),ring(-L*.2,L*.05,0,L*.12),ring(L*.2,L*.08,0,L*.14),ring(L*.5,.0,0,L*.06)],2),8,true),{col:c,mat:0});for(let i=0;i<2;i++)addTo(bt,loft([ring(L*.5,0,0,L*.015),ring(L*1.3,L*.3,(i-.5)*L*.4,L*.005)],3,false),{col:c,mat:0})}
  else if(sp.t==='plastic'){addTo(bt,deform(SPHQ(),(x,y,z)=>{const n=1+.25*Math.sin(x*7+z*5)*Math.cos(y*6);return [x*L*.35*n,y*L*.5*n,z*L*.25*n]}),{col:c,mat:0});for(const s of [-1,1])addTo(bt,loft([ring(0,L*.5,s*L*.1,L*.03),ring(0,L*.75,s*L*.05,L*.03),ring(0,L*.5,0,L*.03)],5,false),{col:c,mat:0})}
  else if(sp.t==='conch'){addTo(bt,deform(SPHQ(),(x,y,z)=>{const t=(x+1)/2;return [x*L*.5,y*L*.25*(1-t*.6)+(y>0?Math.max(0,Math.sin(t*14))*L*.04:0),z*L*.22*(1-t*.5)]}),{col:(x,y)=>y<0?lin('#f0b0a0'):lin('#c8a878'),mat:0})}
  else if(sp.t==='lobster'){const c2=lin(sp.c[1]),band=(x)=>Math.sin(x/L*40)>.6?c2:c;
    addTo(bt,loft(smooth([ring(L*.48,L*.03,0,L*.05),ring(L*.38,L*.06,0,L*.11,L*.1),ring(L*.18,L*.07,0,L*.13,L*.12),ring(L*.02,L*.05,0,L*.12,L*.11)],2),10,true),{col:(x,y)=>y>L*.1?mixc(c,c2,.25):c,mat:3});
    addTo(bt,loft([0,1,2,3,4,5].map(i=>ring(-i*L*.08,L*.04-i*L*.004,0,L*(.1-i*.008),L*(.11-i*.01))),10,true),{col:(x)=>band(x),mat:3});
    addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.08,y*L*.015,z*L*.12]),{t:[-L*.47,L*.02,0],col:c2,mat:3});
    for(const sd of [-1,1]){addTo(bt,loft(smooth([ring(L*.46,L*.08,sd*L*.04,L*.025),ring(L*.75,L*.2,sd*L*.14,L*.015),ring(L*1.1,L*.22,sd*L*.3,L*.008),ring(L*1.45,L*.12,sd*L*.42,L*.004)],2),4,false),{col:(x)=>band(x*2),mat:3});
      for(let k=0;k<5;k++){const x0=L*(.32-k*.07);addTo(bt,loft([ring(x0,0,sd*L*.09,L*.012),ring(x0+L*.02,-L*.03,sd*L*.2,L*.01),ring(x0+L*.04,-L*.09,sd*L*.25,L*.006)],3,false),{col:c,mat:3})}
      addTo(bt,SPHL,{t:[L*.47,L*.1,sd*L*.05],s:[L*.018,L*.018,L*.018],col:[.02,.02,.02],mat:8})}}
  else if(sp.t==='seahorse'){const P=[[.06,.44,.07],[-.02,.36,.08],[.02,.22,.1],[.06,.08,.11],[.02,-.08,.08],[-.02,-.22,.05],[.03,-.34,.035],[.1,-.42,.025],[.13,-.48,.018],[.09,-.52,.012],[.05,-.48,.008]];
    addTo(bt,loft(P.map(([x,y,r])=>ring(x*L,y*L,0,r*L,r*L*.8)),8,true,(ri,u)=>1+.12*Math.max(0,Math.sin(ri*5+u))),{col:(x,y)=>mixc(c,lin('#f4e0a0'),.3*Math.max(0,Math.sin(y/L*30))),mat:3});
    addTo(bt,loft([ring(.08*L,.44*L,0,.04*L),ring(.3*L,.42*L,0,.022*L),ring(.32*L,.42*L,0,.025*L)],6,true),{col:c,mat:3});
    addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.08,y*L*.06,z*L*.01]),{t:[-.06*L,.12*L,0],col:mixc(c,[1,1,1],.4),mat:0});
    for(const sd of [-1,1])addTo(bt,SPHL,{t:[.1*L,.45*L,sd*.05*L],s:[.022*L,.022*L,.012*L],col:[.02,.02,.02],mat:8});addTo(bt,loft([ring(.02*L,.5*L,0,.04*L),ring(0,.56*L,0,.012*L)],5,false),{col:c,mat:3})}
  else if(sp.t==='flat'){const c2=lin(sp.c[1]);addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.5,y*L*(y>0?.06:.02),z*L*.3]),{col:(x,y,z)=>ihash(Math.floor(x/L*16+5),Math.floor(z/L*12+5))>.82&&y>0?c2:ihash(Math.floor(x/L*7+3),Math.floor(z/L*5+3))>.6?mixc(c,lin('#8a7a5a'),.5):c,mat:3});
    addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.55,y*L*.008,z*L*.36]),{col:mixc(c,lin('#8a7a5a'),.3),mat:0});
    for(const sd of [-1,1])addTo(bt,SPHL,{t:[L*.3,L*.05,sd*L*.04+L*.03],s:[L*.03,L*.03,L*.03],col:[.05,.05,.04],mat:8})}
  else if(sp.t==='octopus'){addTo(bt,deform(SPHQ(),(x,y,z)=>[x*L*.18,y*L*.22+L*.12,z*L*.16]),{col:c,mat:2});for(let i=0;i<8;i++){const a=i/8*TAU;addTo(bt,loft(Array.from({length:6},(_,j)=>ring(Math.cos(a)*(L*.06+j*L*.1),Math.sin(j*.9)*L*.04,Math.sin(a)*(L*.06+j*L*.1),L*.04*(1-j/6.5))),6,false),{col:c,mat:2})}}
  return {body:bake(bt)}}
export function speciesMesh(id){
  OCN.meshes=OCN.meshes||{};if(OCN.meshes[id])return OCN.meshes[id];
  const sp=SPECIES[id];sp.id=id;let m;
  if(sp.t==='fish')m=mFishSp(sp);else if(sp.t==='shark')m=mSharkSp(sp);else if(sp.t==='ray')m=mRaySp(sp);else if(sp.t==='jelly')m=mJellySp(sp);else if(sp.t==='eel')m=mEelSp(sp);
  else if(sp.t==='dolphin'||sp.t==='whale'||sp.t==='sealion'||sp.t==='dugong')m=mMamSp(sp);else if(sp.t==='turtle')m={body:mTurtle(sp.H),ff:mFlipper(8.5,2.5,sp.H),fr:mFlipper(4.6,1.8,sp.H),turtle:1};else m=mSmallSp(sp);
  return OCN.meshes[id]=m;
}
export function rock(bt,R,x,y,z,r,cols,col){const s=R()*99,c0=col||lin(['#7a7060','#8a7e68','#6a6458'][Math.floor(R()*3)]);addTo(bt,deform(SPHQ(),(px,py,pz)=>{const k=1+.45*(vnoise(px*1.6+s,pz*1.6+py*1.3)-.5)+.22*(vnoise(px*4+s,py*4+pz*3)-.5)+.08*(vnoise(px*9,pz*9+s)-.5);return [px*k,Math.max(py,-.4)*k*.7,pz*k]}),{t:[x,y+r*.2,z],R:rot3(R()*TAU,(R()-.5)*.3,(R()-.5)*.3),s:[r,r*(.6+R()*.6),r*(.7+R()*.5)],col:(px,py)=>py>r*.2?mixc(c0,lin('#5a6a3a'),.35):c0,mat:20});if(cols)cols.push([x,y+r*.35,z,r*.85])}
function branch(bt,R,x,y,z,yaw,pitch,len,rad,depth,col){
  const ex=x+Math.cos(pitch)*Math.cos(yaw)*len,ey=y+Math.sin(pitch)*len,ez=z+Math.cos(pitch)*Math.sin(yaw)*len;
  addTo(bt,loft([ring(x,y,z,rad),ring((x+ex)/2,(y+ey)/2,(z+ez)/2,rad*.85),ring(ex,ey,ez,rad*.7)],6,false),{col,mat:25});
  if(depth<=0){addTo(bt,SPHL,{t:[ex,ey,ez],s:[rad*.75,rad*.75,rad*.75],col:mixc(col,[1,1,1],.35),mat:25});return}
  const nb=2+(R()<.4?1:0);for(let i=0;i<nb;i++)branch(bt,R,ex,ey,ez,yaw+(R()-.5)*2.2,Math.max(.25,pitch+(R()-.5)*1.1),len*(.65+R()*.2),rad*.72,depth-1,col);
}
const CORAL_COLS=['#e85a9a','#9a5ad8','#f2c23a','#3ac08a','#e8702a','#4aa8e8','#d84848','#f0e0b0','#8a9a3a','#b86ad0','#c98a5a','#e0b070','#5ad0c0','#f28ab0','#7a5ae0'];
function hullGeo(L,W,Hh,s0,s1){const P=[],I=[],ns=10,nt=9;
  for(let i=0;i<=ns;i++){const s=s0+(s1-s0)*i/ns,w=W*(s<.85?1:1-(s-.85)/.15*.92)*(s<.08?.75+3*s:1),h=Hh*(s>.9?.8:1);
    for(let j=0;j<=nt;j++){const th=j/nt*Math.PI;P.push(s*L-L/2,-h*Math.pow(Math.sin(th),.7),w*Math.cos(th))}}
  for(let i=0;i<ns;i++)for(let j=0;j<nt;j++){const a=i*(nt+1)+j,b=a+nt+1;I.push(a,b,a+1,b,b+1,a+1)}
  return {P,I,N:normals(P,I)}}
export function wreck(bt,R,x,y,z,cols){
  const L=900+R()*900,W=L*.17,Hh=L*.12,yaw=R()*TAU,brk=.45+R()*.2,wood=lin('#4f4234'),dark=lin('#2e2620');
  const pieces=[[0,brk,0,0,.12],[brk,1,90+R()*80,.35*(R()-.5),-.25]];
  for(const [s0,s1,gap,dyaw,roll] of pieces){
    const ya=yaw+dyaw,ox=x+Math.cos(yaw)*gap,oz=z+Math.sin(yaw)*gap,base=floorY(ox,oz)-y;
    addTo(bt,hullGeo(L,W,Hh,s0,s1),{t:[ox,y+base+Hh*.55,oz],R:rot3(-ya,roll,(R()-.5)*.08),col:(px,py)=>py<-Hh*.6?dark:wood,mat:21});
    for(let i=0;i<4;i++){const s=s0+(s1-s0)*(i+.5)/4,cx=ox+Math.cos(ya)*(s*L-L/2),cz=oz+Math.sin(ya)*(s*L-L/2);cols.push([cx,y+base+Hh*.3,cz,W*.95])}
    const bs=s0===0?brk:s0;for(let k=-3;k<=3;k++){const lz=k/3*W*.85,bx=ox+Math.cos(ya)*(bs*L-L/2)-Math.sin(ya)*lz,bz=oz+Math.sin(ya)*(bs*L-L/2)+Math.cos(ya)*lz;addTo(bt,loft([ring(bx,y+base,bz,5),ring(bx,y+base+Hh*(.6+R()*.5),bz,3)],5,false),{col:dark,mat:21})}
  }
  const mx=x+(R()-.5)*L*.6,mz=z+(R()-.5)*L*.6,ma=R()*TAU,ml=L*.6;addTo(bt,loft([ring(mx,floorY(mx,mz)+12,mz,12),ring(mx+Math.cos(ma)*ml,floorY(mx+Math.cos(ma)*ml,mz+Math.sin(ma)*ml)+8,mz+Math.sin(ma)*ml,7)],8,true),{col:wood,mat:21});
  for(let i=0;i<7;i++){const bx=x+(R()-.5)*L*.8,bz=z+(R()-.5)*L*.8,by=floorY(bx,bz);if(i%2)addTo(bt,loft([ring(bx,by+22,bz,18,20),ring(bx,by+22,bz+18,22),ring(bx,by+22,bz+36,18)].map(r=>({...r,c:[r.c[0],r.c[1],r.c[2]]})),10,true),{col:lin('#5a4a38'),mat:21});else addTo(bt,BOXR,{t:[bx,by+18,bz],R:rot3(R()*3,0,(R()-.5)*.4),s:[40,36,40],col:lin('#5a4a36'),mat:21})}
  const ax=x+Math.cos(yaw)*L*.62,az=z+Math.sin(yaw)*L*.62,ay=floorY(ax,az);addTo(bt,loft([ring(ax,ay+6,az,5),ring(ax+80,ay+6,az,4)],6,true),{col:lin('#5a3a2a'),mat:21});for(const s of [-1,1])addTo(bt,loft([ring(ax+80,ay+6,az,4),ring(ax+95,ay+6,az+s*40,3),ring(ax+75,ay+6,az+s*55,2)],6,false),{col:lin('#5a3a2a'),mat:21});
  for(let i=0;i<10;i++){const s=R(),lz=(R()-.5)*W,bx=x+Math.cos(yaw)*(s*L-L/2)-Math.sin(yaw)*lz,bz=z+Math.sin(yaw)*(s*L-L/2)+Math.cos(yaw)*lz,by=floorY(bx,bz)+Hh*.9;const h=40+R()*60,a=R()*TAU;addTo(bt,deform(SPHQ(),(px,py,pz)=>[px*h*.45,(py+1)*h*.5,pz*1.5]),{t:[bx,by,bz],R:rot3(a,0,0),col:lin(['#8a4aa8','#c8a03a','#d86a3a'][i%3]),mat:18})}
}
export function arch(bt,R,x,y,z,cols){const span=380+R()*300,hgt=260+R()*220,a=R()*TAU,r=70+R()*50,rs=[];
  for(let i=0;i<=12;i++){const t=i/12,th=t*Math.PI,px=x+Math.cos(a)*(Math.cos(th)*span/2),pz=z+Math.sin(a)*(Math.cos(th)*span/2),py=floorY(px,pz)*(1-Math.sin(th))+(y+hgt)*Math.sin(th);rs.push(ring(px,py,pz,r*(1+.25*Math.sin(i*2.3)),r*(1.1+.2*Math.cos(i*1.7))));cols.push([px,py,pz,r])}
  addTo(bt,loft(rs,12,true,(ri,u)=>1+.18*(vnoise(ri*1.3,u*2)-.5)),{col:lin('#6a6256'),mat:20});
  for(let i=0;i<6;i++){const t=R(),th=t*Math.PI,px=x+Math.cos(a)*(Math.cos(th)*span/2)+(R()-.5)*60,pz=z+Math.sin(a)*(Math.cos(th)*span/2)+(R()-.5)*60;branch(bt,R,px,floorY(px,pz)*(1-Math.sin(th))+(y+hgt)*Math.sin(th)+r*.8,pz,R()*TAU,1.2,25,5,1,lin(CORAL_COLS[i%9]))}}
export function vent(bt,R,x,y,z,cols,big){const rb=big?900:450,h=big?600:280,rs=[];for(const [t,rr] of [[0,1],[.4,.62],[.85,.3],[1,.24],[.9,.16],[.7,.1]])rs.push(ring(x,y+h*t,z,rb*rr));
  addTo(bt,loft(rs,18,false,(ri,u)=>1+.12*(vnoise(ri*3,u*3)-.5)),{col:lin('#2e2a28'),mat:20});for(let i=0;i<6;i++){const t=i/6;cols.push([x,y+h*t*.9,z,rb*(1-t*.75)*.9])}
  for(let i=0;i<8;i++){const a=R()*TAU,d=rb*(.6+R()*.6);rock(bt,R,x+Math.cos(a)*d,floorY(x+Math.cos(a)*d,z+Math.sin(a)*d),z+Math.sin(a)*d,60+R()*80,cols,lin('#2a2624'))}
  return [x,y+h*.75,z]}
