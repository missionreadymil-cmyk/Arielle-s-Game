/* First Tide - rescue.js
   The rescue cut scene, shown when the turtle runs out of health and still has rescues left:
     1. at sea: a rescue boat finds the weak turtle floating at the surface and a volunteer lifts it in a sling
     2. the sea turtle hospital: vets examine and clean it on the treatment table, then it recovers in a rehab tank
     3. back where it was found: a volunteer lowers it over the side and it swims away
   Real stranding networks work this way: injured, sick or cold-stunned turtles are collected, treated and released. */
import { $s } from './state.js';
import { TAU, UPD, clamp, esc, rnd, rngS, wrapLon } from './config.js';
import { modelFor } from './gltf.js';
import { vetFace, BOXR, G3, SPHL, addTo, bake, batch, child, deform, gl, lin, loft, node, part, prims, ring, rot3, SPHQ, useProg } from './engine-webgl.js';
import { OCN, floorY, fxSplash, ppEmit } from './world-ocean.js';
import { snd } from './audio-vox.js';

const RC = h => lin(h);
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const T1 = 7.6, T2 = 16.2, TEND = 25.2; /* shot boundaries in seconds */
const HOSP_Y = 4200; /* the hospital set is built high above the sea, so its closed room hides the ocean */
let CUT = null;

/* ---------- people: posable figures with real proportions (forward +x, up +y, 1 unit = 1 cm, about 170 cm tall) ---------- */
const PEOPLE = {};
let PEOPLE_TINT; /* indoor light on people (the hospital is lit by its ceiling panels, not the open sun) */
const bp = (m, n, lx, ly, lz, ry, rx, rz) => part(m, n, lx || 0, ly || 0, lz || 0, ry || 0, rx || 0, rz || 0, 1, 1, 1, PEOPLE_TINT);
const SKIN = 30, CLOTH = 31, STEEL = 32, RUBBER = 33, HAIR = 37, GLASS = 38;
function sphere(b, t, sc, c, mat, R) { addTo(b, SPHQ(), { t, s: sc, col: c, mat, R }); }
function tube(b, pts, c, mat, seg = 10, caps = true) { addTo(b, loft(pts.map(p => ring(p[0], p[1], p[2], p[4] ?? p[3], p[3])), seg, caps), { col: c, mat }); }
/* a 5 x 7 pixel font, enough for name badges */
const FONT = { D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'], R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'], E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'], L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'], ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'] };
/* badge text on a card facing +x, centred at (x, y, z): reads left to right for someone looking at the wearer */
function badgeText(b, text, x, y, z, px, col) {
  const cw = 6 * px, w0 = text.length * cw - px;
  for (let k = 0; k < text.length; k++) { const g = FONT[text[k]] || FONT[' '];
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r][c] === '1') addTo(b, BOXR, { t: [x, y + (3 - r) * px, z + w0 / 2 - k * cw - c * px - px / 2], s: [.12, px * 1.02, px * 1.02], col, mat: CLOTH }); }
}
/* the head, facing +x, sculpted as one smooth surface: a head-shaped ellipsoid displaced by the forehead and brow, eye sockets,
   cheekbones, nose, lips, a jaw that narrows to the chin. Hair is a second shell that covers only the scalp. */
function unitSphere(nLat = 30, nLon = 32) { const rs = []; for (let i = 0; i <= nLat; i++) { const a = -Math.PI / 2 + i / nLat * Math.PI, r = Math.max(.001, Math.cos(a)); rs.push(ring(0, Math.sin(a), 0, r, r)); } return loft(rs, nLon, false); }
/* Horizontal skull sections in centimetres, from chin to crown.
   Columns give height, half width, facial plane and back of skull. */
const headSections=[
  [-10.4,.04,5.65,5.6],[-10,2.35,6.93,2.4],[-9.2,3.8,7.65,-.9],
  [-8,4.95,7.88,-3.35],[-6.9,5.65,7.7,-5.6],[-5.4,6.06,8.04,-7.4],
  [-3.6,6.48,8.23,-8.53],[-1.7,6.89,8.13,-9.15],[0,6.91,8.03,-9.55],
  [1.8,6.82,8.43,-9.8],[3.6,6.93,8.39,-9.8],[5.65,7.01,8.01,-9.4],
  [7.65,6.63,6.96,-8.42],[9.43,5.61,5.23,-6.98],[10.95,3.78,3.1,-4.94],
  [11.85,1.92,1.04,-3.16],[12.12,.02,-1,-1.04]
];
function headRow(y){
  const rows=headSections,last=rows.length-1;
  let i=0;
  while(i<last-1&&y>rows[i+1][0])i++;
  const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(i+2,last)];
  const t=clamp((y-b[0])/(c[0]-b[0]),0,1);
  return [1,2,3].map(j=>b[j]+.5*t*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j]))));
}
function buildHead(b,L,C,skin,hair){

  const arielle=L.id==='arielle',male=!L.female,tech=L.id==='tech',crew=!!L.sunhat,st=L.hairStyle||'short';
  const bell=(x,w)=>Math.exp(-x*x/(w*w));
  const profile=y=>{
    const [w,x,back]=headRow(y);
    const jaw=1-sm(-7,-1,y);
    if(arielle){
      const width=.981+.026*bell(y+1.84,3.4)-.044*(1-sm(-8,-3,y));
      return [w*width,x-.37*jaw-.26*bell(y+8.22,1.47)+.16*bell(y+6.48,.81),back];
    }
    return [w*(male?1.06+.105*jaw:tech?1.012-.045*jaw:crew?1.075+.05*jaw:.985),x,back];
  };
  function surface(y,z,row=profile(y)){
    const [w,x,back]=row,mid=(x+back)*.5;
    const k=Math.abs(z)/w,front=Math.sqrt(Math.max(0,1-k*k));
    const a=Math.abs(z),eye=a-(arielle?vetFace.eye:3.14);
    const base=mid+(x-mid)*Math.pow(front,1-.38*sm(-10,-5,y)*(1-sm(4,10,y)));
    if(arielle){
      const F=vetFace,ey=y-F.eyeY,ny=y-F.noseY;
      // Set both eyes into the face with matching horizontal axes. Blend the
      // convex cornea into the lids without inheriting the slope of the cheek.
      const orbit=base-.58*bell(eye,1.83)*bell(ey,1.16)
        +.26*bell(eye,2.12)*bell(ey-1.46,.62)
        +.63*bell(a-4.07,2.11)*bell(ey+2.28,2.04);
      const aperture=1-(eye/F.eyeHalf)**2;
      const rim=ey-.09*eye/F.eyeHalf;
      const lid=sm(-.43,.4,aperture)*sm(-.55,.04,aperture*.63-Math.abs(rim-.06));
      const globe=7.56-.19*eye*eye-.27*ey*ey-.155*eye;
      const fold=.101*bell(rim-.68*aperture,.145)+.073*bell(rim+.48*aperture,.17);
      const socket=lerp(orbit,globe,lid)+fold*sm(0,.45,aperture);
      const bridge=1.06*bell(z,.82)*bell(ny-1.95,2.34);
      const tip=1.17*bell(z,.88)*bell(ny-.65,.76);
      const wings=.66*bell(a-1.04,.56)*bell(ny-.22,.48)
        -.16*bell(a-F.noseHalf,.39)*bell(ny,.15);
      const philtrum=(.085*bell(a-.35,.22)-.069*bell(z,.18))*bell(ny+.99,.56);
      const u=a/F.lipHalf,edge=Math.max(0,1-u*u);
      const seam=F.lipY+F.smile*u*u-F.bow*Math.cos(7*u);
      const mouth=edge*(.39*bell(y-seam,1.07)+.33*bell(y-seam-.25,.34)
        +.36*bell(y-seam+.32,.39)-.084*bell(y-seam,.105))
        -.115*bell(a-F.lipHalf,.3)*bell(y-seam,.29);
      return socket+sm(.08,.7,front)*(bridge+tip+wings+philtrum+mouth);
    }
    const bridge=(male?1.61:tech?.77:crew?.86:1.12)*bell(z,.91)*bell(y+1.36,2.48);
    const tip=(crew?1.21:1.34)*bell(z,crew?1.16:1.01)*bell(y+2.78,1.03);
    const ala=.84*bell(a-1.07,.52)*bell(y+3.18,.53)-.21*bell(y+3.71,.19)*bell(a-.82,.6);
    const socket=-.69*bell(eye,1.95)*bell(y-.34,1.15)+.59*bell(eye,1.21)*bell(y-.06,.69);
    const brow=(male?.66:tech?.31:.38)*bell(eye,2.28)*bell(y-1.61,.58);
    const cheek=(tech?.97:crew?.94:male?.45:.68)*bell(a-3.94,1.93)*bell(y+1.98,1.67);
    const mouth=.31*bell(z,2.2)*bell(y+5.34,1.1)+.26*bell(z,1.75)*(bell(y+5.31,.27)+bell(y+5.91,.32))-.12*bell(z,.31)*bell(y+4.45,.52)
      -.14*bell(a-2.42,.41)*bell(y+5.4,.64)-.19*bell(z,1.52)*bell(y+6.64,.42);
    return base+sm(.04,.6,front)*(bridge+tip+ala+socket+brow+cheek+mouth);
  }
  const blush=C(L.blush||'#b36a55');
  addTo(b,deform(unitSphere(arielle?132:84,arielle?140:100),(x,v,z)=>{
    // Increase mesh density around the features and keep the back smooth.
    const t=Math.asin(clamp(v,-1,1))/Math.PI+.5;
    const y=lerp(-10.4,12.12,arielle?t-.069*Math.sin(Math.PI*t):t);
    const row=profile(y),[w,face,back]=row,ang=Math.atan2(z,x);
    const a=ang-.42*Math.sin(ang),side=w*Math.sin(a);
    return [Math.cos(a)>0?surface(y,side,row):(face+back)*.5+(face-back)*.5*Math.cos(a),y,side];
  }),{mat:male?65:crew?64:tech?63:61,col:(x,y,z)=>{
    const front=sm(2,6,x),a=Math.abs(z);
    const rosy=front*((arielle?.42:.39)*bell(a-4.38,arielle?2.3:1.79)*bell(y+2.53,1.82)+.19*bell(z,1.5)*bell(y+3,.92));
    const shade=1-front*((arielle?.21:.29)*bell(a-(arielle?vetFace.eye:3.14),1.85)*bell(y-.6,1.18)+.24*bell(y+(arielle?3.85:3.76),.36)*bell(z,1.56)
      +.12*bell(y+(arielle?6.86:6.61),.48)*bell(z,1.56))-.15*sm(4.6,7,y);
    const beard=male?sm(2.55,5.2,a)*sm(1,5,-y)*.44+sm(5.82,8.52,-y)*.52:0;
    return skin.map((v,i)=>lerp(v,blush[i],rosy)*shade*(1-beard*.77));
  }});
  for(const sd of [-1,1]){
    const ear=skin.map((v,i)=>v*[.91,.73,.69][i]);
    sphere(b,[-.92,-1.1,sd*6.88],[1.53,2.94,.92],ear,SKIN,rot3(0,0,.16));
    sphere(b,[-.86,-.93,sd*7.49],[.92,1.94,.34],ear.map(v=>v*.56),SKIN);
    tube(b,Array.from({length:14},(_,j)=>{
      const a=j*.33-.6;
      return [-.86+Math.cos(a)*1.09,-.84+Math.sin(a)*2.21,sd*7.64,.22-.07*j/13];
    }),skin,SKIN,8);
    sphere(b,[-.19,-1.3,sd*7.71],[.48,.68,.31],skin,SKIN);
    if(!male)sphere(b,[-.41,-3.15,sd*7.41],[.29,.27,.26],C('#dfbd88'),STEEL);
  }
  // A swept, asymmetric part. Each lock is rooted in the same scalp mesh.
  const parting=arielle?-.49:tech?.46:crew?-.21:-.39;
  const scalp=(a,t,lift=0)=>{
    const c=Math.cos(a),front=sm(-.25,.92,c);
    const hairline=arielle
      ? lerp(-5.6,1.4,sm(-.84,.09,c))+front*(4.71+.63*bell(a-parting,.55)-.45*Math.sin(2.8*a))
      : lerp(-5.47,1.7,sm(-.81,.1,c))+front*(4.75+.55*Math.sin(3*a+.65)+.4*bell(a-parting,.13));
    const h=lerp(hairline,12.12,Math.sin(t*Math.PI*.5));
    const row=profile(h),z=row[0]*Math.sin(a);
    const x=c>0?surface(h,z,row):(row[1]+row[2])*.5+(row[1]-row[2])*.5*c;
    const loose=st==='short'?.45:1;
    const vol=arielle?1.01+.125*Math.sin(4*a+t*4)+.045*Math.cos(a*18+t*9)-.46*bell(a-parting,.083):loose*(1.12+.37*Math.sin(a*3+.5)+.11*Math.cos(a*21+t*4)-.46*bell(a-parting,.052));
    const r=(lerp(-.22,vol,sm(0,arielle?.24:.095,t))+lift)*Math.cos(t*Math.PI*.5);
    return [x+c*r-.55*t,h+1.13*t+lift*t,z+Math.sin(a)*r];
  };
  addTo(b,deform(unitSphere(arielle?40:29,arielle?112:88),(x,y,z)=>scalp(Math.atan2(z,x),Math.asin(clamp(y,-1,1))/Math.PI+.5)),{col:hair,mat:arielle?67:HAIR});
  for(const sd of [-1,1]){
    if(arielle)continue;
    for(let j=0;j<(male?4:11);j++){
      const start=parting+sd*(.024+j*.097);
      const color=hair.map(v=>v*(.77+.61*Math.cos(j*4.31)**2));
      tube(b,Array.from({length:19},(_,k)=>{
        const t=k/18,a=lerp(start,sd*(1.95+j*.032),t);
        const h=.022+(.35-j*.018)*Math.sin(Math.PI*t)+t*.048;
        const pos=scalp(a,h,.009);
        return [...pos,.022+.073*Math.sin(Math.PI*t),.039+.16*Math.sin(Math.PI*t)];
      }),color,HAIR,6);
    }
    for(let j=0;j<3;j++){
      const s=sd*((crew||male?6.82:6.39)+j*.14);
      tube(b,[[3.1,5.6,s-.9*sd,.39],[2.5,3.8,s,.43],[1.7,1.9,s+.36*sd,.38],
        [1.08,.45,s+.47*sd,.23],[1.33,-1.36+j*.42,s+.31*sd,.035]],hair,HAIR,9);
    }
  }
  if(arielle){
    // Part on one side, with one temple swept behind the ear. The other
    // side has a soft face-framing lock that clears the collar when she nods.
    // Keep the cross-section horizontal through the curve to avoid twisting.
    const lock=(curve,color)=>{
      const rings=curve.map((p,i)=>ring(0,-i,0,p[3],p[4]));
      addTo(b,deform(loft(rings,14,true),(x,y,z)=>{
        const p=curve[Math.round(-y)];
        return [p[0]+x,p[1],p[2]+z];
      }),{col:color,mat:66});
    };
    const swept=[[3.14,9.36,-2.69,.29,.26],[4.37,8.7,-3.56,1.09,.89],[5.47,7.81,-4.17,1.46,1.06],
      [5.92,6.41,-4.91,1.49,1.01],[5.66,5.04,-5.61,1.53,1.0],
      [5.02,3.6,-6.12,1.61,.97],[4.59,2.04,-6.47,1.55,.94],
      [4.25,.16,-6.75,1.47,.83],[4.29,-1.92,-6.94,1.31,.72],
      [4.51,-3.94,-7.05,1.06,.58],[4.6,-5.87,-6.93,.77,.44],
      [4.49,-7.48,-6.51,.49,.31],[4.17,-9.16,-6.03,.27,.15],
      [3.81,-10.25,-5.78,.044,.033]];
    // Layer the temple back into the gathered hair.
    lock([[3.84,8.71,-3.8,.65,.66],[4.45,7.7,-4.85,1.52,1.26],
      [4.36,6.12,-5.81,2.14,1.28],[3.47,4.41,-6.28,2.38,1.46],
      [2.59,2.34,-6.74,2.52,1.36],[2.27,.18,-7.08,2.31,1.12],
      [2.6,-2.26,-7.14,1.89,.84],[2.82,-4.1,-6.98,1.41,.72],
      [3.02,-6.24,-6.66,.85,.5],[3.43,-8.32,-6.31,.46,.31],
      [3.92,-9.67,-6.14,.057,.048]],hair);
    lock(swept,hair);
    for(let j=0;j<6;j++){
      const a=-1.7+.33*j;
      lock(swept.map(([x,y,z,rx,rz],i)=>{
        const k=i/(swept.length-1),theta=a+.21*Math.sin(k*5+j*.5);
        const w=.026+.038*Math.sin(k*Math.PI);
        return [x+rx*Math.cos(theta),y+k*k*(j%3-.5),z+rz*Math.sin(theta),w,w*.7];
      }),hair.map(v=>v*(j%3===0?1.87:j%3===1?.68:1.27)));
    }
    lock([[3.8,5.9,5.5,1.1,.62],[3.06,4.3,6.43,1.19,.78],[2.2,2.7,6.94,.98,.58],
      [1.27,1.4,7.25,.57,.36],[1.39,-.22,7.14,.27,.16],[1.73,-1.85,6.94,.044,.043]],hair);
    for(const sd of [-1,1]){
      lock([[-3,4,sd*6.2,2,.91],[-3.11,2,sd*6.7,1.61,.96],[-3.4,-.5,sd*6.9,1.21,.83],
        [-3.8,-3,sd*6.86,1.05,.68],[-4.1,-5,sd*6.4,.83,.54],[-4.1,-7.7,sd*5.78,.43,.31],
        [-3.78,-9.6,sd*5.56,.08,.045]],hair);
    }
  }
  if (st === 'long') {
    addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 12, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 2.3 + Math.cos(a) * .7 * Math.cos(y * TAU), Math.sin(y * TAU) * .7, Math.sin(a) * 2.3 + Math.sin(a) * .7 * Math.cos(y * TAU)]; }), { t: [-9.6, -4.6, 0], R: rot3(0, 0, Math.PI / 2 - .5), col: C('#1c1a1a'), mat: RUBBER }); /* hair tie */
    sphere(b, [-9.2, -3.4, 0], [2.6, 3.6, 3.4], hair, HAIR);
  }
  if (st === 'bun') { sphere(b, [-10.4, 5.5, 0], [4.4, 4.6, 4.6], hair, HAIR); sphere(b, [-9, 5.2, 0], [2.2, 3.2, 3.6], hair, HAIR); }
  if(st==='pony'){
    sphere(b,[-10,-1.4,0],[2.34,2.72,2.9],hair,HAIR);
    tube(b,[[-11.27,-1.75,0,2.34],[-11.89,-4,0,3.02],[-12.8,-10,0,2.79],[-12.22,-16,0,1.3],[-11.85,-17,0,.36]],hair,HAIR,18);
  }
  if (L.cap) { const c = C(L.cap); tube(b,[[-1,5.96,0,8.7,10.5],[-1,8,0,8.9,10.4],[-1,11,0,7.8,8.9],[-1,13,0,5.85,6.9],[-1,14.2,0,2,2]],c,CLOTH,30); addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .06, z]), { t: [9.8, 6, 0], s: [9, 9, 7.6], col: c, mat: CLOTH }); }
  if (L.surg) sphere(b, [-1, 5.5, 0], [10.9, 9, 9], C(L.surg), CLOTH);
  if (L.sunhat) { const c = C(L.sunhat);
    tube(b,[[-1,6.12,0,8.75,10.54],[-1,7,0,9.15,10.72],[-1,12,0,8.53,9.5],[-1,14,0,7.12,8.05],[-1,14.6,0,5,6]],c,CLOTH,36);
    tube(b,[[-1,6.87,0,9.24,10.87],[-1,8.54,0,9.15,10.58]],C('#4e4238'),CLOTH,36); addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .05, z]), { t: [-.5, 6.6, 0], s: [19, 19, 19], col: c, mat: CLOTH }); }
  if(L.glasses){
    const frame=C('#292325');
    for(const sd of [-1,1]){
      const R=rot3(-sd*.26,0,0);
      addTo(b,SPHQ(),{t:[8.99,.21,sd*3.33],s:[.48,1.97,2.91],R,col:frame,mat:CLOTH});
      addTo(b,SPHQ(),{t:[9.14,.21,sd*3.36],s:[.45,1.82,2.71],R,col:C('#183042'),mat:STEEL});
      tube(b,[[8.45,1.09,sd*5.84,.22],[7.78,1.09,sd*6.64,.21],
        [.42,1.03,sd*7.71,.19],[-1.72,.56,sd*7.63,.21]],frame,CLOTH);
    }
    tube(b,[[9.76,.61,-1.01,.17],[9.85,.89,0,.18],[9.76,.61,1.01,.17]],frame,CLOTH);
  }

}
function personMeshes(L) {
  const key = JSON.stringify(L); if (PEOPLE[key]) return PEOPLE[key];
  if (!BOXR) prims();
  const C = c => RC(c), skin = C(L.skin), shirt = C(L.shirt), pants = C(L.pants), hair = C(L.hair), hand = L.gloves ? C(L.gloves) : skin, shoe = C(L.boots || L.shoes || '#2a2a2c'), F = !!L.female;
  const mk = f => { const b = batch(); f(b); const m = bake(b); G3.perm.push(...m); return m; };
  const M = {skin};
  /* torso from hips (y 0) to the base of the neck (y 63): [x, y, z, half-width, half-depth] */
  const TOR = F ? [[0, -2, 0, 16.2, 10.6], [0, 6, 0, 17.4, 11.4], [.5, 16, 0, 15.35, 10.25], [1, 25, 0, 15.25, 10.2], [1.6, 34, 0, 15.2, 11.2], [2.2, 42, 0, 16.2, 12.6], [1.5, 50, 0, 17, 11.2], [0, 56, 0, 17.25, 9.2], [0, 60.5, 0, 9.3, 7], [0, 62.5, 0, 5.4, 5]]
    : [[0, -2, 0, 16.5, 11], [0, 6, 0, 17.5, 11.8], [0, 16, 0, 15.5, 10.5], [.5, 24, 0, 14.8, 10.2], [1, 34, 0, 16.2, 11], [1.5, 44, 0, 18, 12], [1, 52, 0, 19.5, 11], [0, 58, 0, 18.5, 9.5], [0, 62, 0, 10, 7.5], [0, 64, 0, 6.5, 6]];
  M.sw = F ? 15.6 : 18.1; /* shoulder joint offset */
  M.torso = mk(b => {
    // Fit the collar, pocket and stitching to the cloth instead of mounting
    // them on flat cards in front of the chest.
    const dark=shirt.map(v=>v*.58),trim=shirt.map(v=>v*1.23);
    const crossSection=y=>{
      const i=Math.max(1,TOR.findIndex(r=>r[1]>=y)),a=TOR[i-1],d=TOR[i];
      return a.map((v,k)=>lerp(v,d[k],clamp((y-a[1])/(d[1]-a[1]),0,1)));
    };
    const fold=(y,z)=>.31*Math.sin(y*.71+z*.2)*sm(10,20,y)*(1-sm(27,35,y))
      +.19*Math.sin(z*1.27+y*.34)*sm(7,14,Math.abs(z))+.13*Math.sin(.72*z+.11*y);
    const chest=(y,z)=>{
      const [x,,,w,d]=crossSection(y);
      return x+d*Math.sqrt(Math.max(0,1-z*z/(w*w)))+fold(y,z);
    };
    const rows=Array.from({length:68},(_,i)=>{
      const [,y,z,w,d]=crossSection(lerp(-2,TOR[TOR.length-1][1],i/67));
      return ring(0,y,z,d,w);
    });
    addTo(b,deform(loft(rows,88,true),(x,y,z)=>[x+crossSection(y)[0]+fold(y,z),y,z]),{
      mat:L.vneck?62:CLOTH,col:(x,y,z)=>{
        return shirt.map(v=>v*(1-.22*sm(10,16,Math.abs(z))*sm(36,48,y)));
      }});
    if(L.vneck){
      for(const sd of [-1,1]){
        const band=Array.from({length:18},(_,i)=>{
          const y=50.8+i*.655,z=sd*Math.min(6.18,(y-50.8)/1.64);
          return [chest(y,z)+.1,y,z,.87,.64];
        });
        tube(b,band,sd>0?trim:shirt,CLOTH,12);
        tube(b,band.map(([x,y,z])=>[x+.51,y,z+sd*.6,.078]),dark,CLOTH,6);
      }
      const seam=Array.from({length:29},(_,i)=>{
        const y=30+i*.34;
        return ring(0,y,0,1);
      });
      if(L.pocket){
        addTo(b,deform(loft(seam,32,false),(x,y,z)=>{
          const p=-7.4+z*4.65;
          return [chest(y,p)+.24+x*.12,y,p];
        }),{col:shirt.map(v=>v*.88),mat:CLOTH});
        for(const y of [30,38.9,39.55])tube(b,Array.from({length:18},(_,j)=>{
          const z=-12.05+j*.55;
          return [chest(y,z)+.34,y,z,y===39.55?.23:.086];
        }),y===39.55?trim:dark,CLOTH,7);
        for(const z of [-12,-2.82])tube(b,seam.map(({c:[,y]})=>[chest(y,z)+.31,y,z,.082]),dark,CLOTH,6);
      }
    }
    if (L.pfd) { /* buoyancy vest: foam panels, buckles and reflective tape */
      const v = C(L.pfd); tube(b, [[0, 17, 0, 17.4, 12.4], [.8, 26, 0, 16.6, 12.4], [1.4, 36, 0, 18, 13.4], [1.8, 46, 0, 19.6, 14.2], [1.2, 54, 0, 20.4, 12.8], [0, 58, 0, 17, 10.8]], v, RUBBER, 16);
      for (const y of [24, 34, 44]) addTo(b, BOXR, { t: [13.6 + (y - 24) * .04, y, 0], s: [1.6, 2.2, 6.5], col: C('#1c1c1e'), mat: RUBBER });
      for (const y of [30, 40]) tube(b, [[0, y, 0, 17.8 + (y - 30) * .1, 13.2], [0, y + 2.5, 0, 17.9 + (y - 30) * .1, 13.3]], C('#d8dcd8'), STEEL, 16, false);
    }
    if (L.badge) { /* clip-on name badge: a white card with dark lettering on a steel clip */
      const bx = F ? 14.06 : 13.1, by = 47.5;
      addTo(b, BOXR, { t: [bx - .2, by, -7], s: [.5, 3.6, 11], col: C('#f8f8f4'), mat: CLOTH });
      addTo(b, BOXR, { t: [bx - .3, by + 2.6, -7], s: [.7, 1.8, 1.4], col: C('#c8ccd0'), mat: STEEL });
      if(L.id==='arielle'){
        // Small gold heart on the clip above the name card.
        const gold=C('#edbd6f');
        for(const side of [-1,1])sphere(b,[bx+.17,by+2.79,-7+side*.31],[.19,.51,.48],gold,STEEL);
        tube(b,[[bx+.17,by+2.65,-7,.73,.18],[bx+.17,by+1.99,-7,.055,.04]],gold,STEEL,12);
      }
      if (typeof L.badge === 'string') badgeText(b, L.badge, bx + .12, by - .1, -7, .16, C('#1c2430'));
    }
    if (L.steth) { /* stethoscope around the neck */
      const pts = []; for (let k = 0; k <= 14; k++) { const a = -1.4 + k / 14 * 2.8; pts.push([Math.cos(a) * 9.5 + 2, 60 - Math.abs(Math.sin(a)) * 3, Math.sin(a) * 8.5, .55]); }
      tube(b, pts, C('#2a2a30'), RUBBER, 6, true);
      tube(b, [[10.5, 58, 6.5, .55], [12.6, 46, 5, .55], [13.2, 38, 2, .55]], C('#2a2a30'), RUBBER, 6, true); sphere(b, [13.4, 37, 1.6], [1.4, 2, 2], C('#c8ccd0'), STEEL);
    }
  });
  const thR = F ? .94 : 1;
  M.hip = mk(b => sphere(b, [0, 0, 0], [8.4 * thR, 8.4 * thR, 8.4 * thR], pants, CLOTH));
  M.thigh = mk(b => { tube(b, [[0, 0, 0, 8.2 * thR, 7.8 * thR], [.8, -20, 0, 7.1 * thR, 6.9 * thR], [0, -42, 0, 5.6 * thR, 5.6 * thR]], pants, CLOTH, 12); sphere(b, [0, -43, 0], [5.7 * thR, 5.7 * thR, 5.7 * thR], pants, CLOTH);
    if (L.cargo) addTo(b, BOXR, { t: [5.2, -22, 0], s: [1.2, 12, 9], col: C(L.pants), mat: CLOTH }); });
  M.shin = mk(b => {
    tube(b, [[0, 0, 0, 5.6 * thR], [-.8, -14, 0, 5.3 * thR, 5.5 * thR], [0, -38, 0, 4 * thR]], pants, CLOTH, 12);
    if (L.boots) tube(b, [[0, -16, 0, 6.2], [0, -40, 0, 5.6]], shoe, RUBBER, 12);
    sphere(b, [1, -40, 0], [4.6, 5.1, 4.4], shoe, RUBBER);
    sphere(b, [5, -44.5, 0], [12.2 * thR, 4.4, 5 * thR], shoe, RUBBER); addTo(b, BOXR, { t: [5, -48, 0], s: [24.5 * thR, 1.8, 9.2 * thR], col: C('#ecebe6'), mat: RUBBER });
  });
  const aR = F ? .87 : 1;
  M.upper=mk(b=>{
    const sleeve=L.long?[[0,1,0,6.12],[0,-9,0,5.74],[0,-16,0,5.08],
      [.42,-20,0,5.27],[0,-23,0,4.65],[0,-28,0,4.51]]:
      [[0,1.4,0,6.15],[0,-3,0,6.63],[0,-7,0,6.24],[0,-12.2,0,5.71],[0,-13.1,0,5.98],[0,-14,0,5.76]];
    sleeve.unshift([0,5.93,0,.34],[0,5.42,0,2.76],[0,4.12,0,4.63],[0,2.66,0,5.74]);
    tube(b,sleeve.map(([x,y,z,r])=>[x,y,z,r*aR]),shirt,CLOTH,22);
    if(!L.long){
      tube(b,[[0,-13,0,6.02*aR],[0,-13.38,0,6.01*aR]],shirt.map(v=>v*.73),CLOTH,22);
      tube(b,[[0,-12,0,4.8*aR],[.25,-17,0,4.94*aR],[.38,-21,0,4.56*aR],[0,-27.7,0,3.95*aR]],skin,SKIN,20);
    }
    sphere(b,[0,-29,0],[4.14*aR,4.18*aR,4.02*aR],L.long?shirt:skin,L.long?CLOTH:SKIN);
  });
  M.fore=mk(b=>{
    tube(b,[[0,0,0,4*aR,3.76*aR],[.14,-4,0,4.26*aR,4.18*aR],
      [.34,-8,0,4.48*aR,4.2*aR],[.32,-12,0,4.03*aR,3.86*aR],
      [0,-18,0,3.29*aR,3.14*aR],[0,-24,0,2.9*aR,2.47*aR]],L.long?shirt:skin,L.long?CLOTH:SKIN,20);
    if (L.long) tube(b, [[0, -22, 0, 3.1, 2.6], [0, -25, 0, 2.8, 2.4]], skin, SKIN, 10);
    if (L.gloves) tube(b, [[0,-17,0,3.95*aR,3.8*aR],[0,-18,0,4*aR,3.86*aR],[0,-23,0,3.24*aR,3.1*aR],[0,-25,0,3*aR,2.83*aR]],hand,CLOTH,16);

    sphere(b,[0,-24,0],[3.3*aR,3.5*aR,3.1*aR],hand,L.gloves?CLOTH:SKIN);
  });
  if(L.watch)M.watch=mk(b=>{
    tube(b,[[0,-20.5,0,3.04,2.91],[0,-22.8,0,3.01,2.83]],C('#1e2227'),CLOTH,18);
    sphere(b,[2.83,-21.66,0],[.47,1.66,1.66],C('#cbad76'),STEEL);
    sphere(b,[3.13,-21.66,0],[.25,1.37,1.37],C('#213a46'),GLASS);
  });
  if(L.gloves)M.pad=mk(b=>{
    sphere(b,[1.45,0,0],[5.7,1.27,4.8],C('#fff2d1'),CLOTH);
    sphere(b,[1.45,.72,0],[5.2,.9,4.4],C('#52b9bc'),CLOTH);
  });
  if(L.gloves)M.swab=mk(b=>{
    tube(b,[[0,0,0,.24],[13,-5.7,-6,.22]],C('#c7e6dc'),CLOTH,10);
    sphere(b,[13,-5.7,-6],[1.02,.73,.86],C('#fff3d9'),CLOTH);
  });
  const makeHand=grip=>mk(b=>{
    const hm=L.gloves?CLOTH:SKIN,hs=F?.89:1;
    tube(b,[[0,-24,0,2.2*hs,2.88*hs],[0,-28,0,2*hs,3.6*hs],
      [0,-31,0,1.77*hs,3.93*hs],[0,-33,0,1.18*hs,3.52*hs]],hand,hm,14);
    for(let j=0;j<4;j++){
      const x=(j-1.5)*1.71*hs,tip=-38+[1.42,.38,0,.86][j];
      if(grip){
        tube(b,[[x,-31.6,0,.94*hs],[x,-33.6,-.65,.91*hs],[x,-34.1,-2.21,.87*hs],
          [x,-33.25,-3.64,.77*hs],[x,-31.78,-4.31,.49*hs]],hand,hm,10);
        continue;
      }
      tube(b,[[x,-31.6,0,.94*hs],[x,-34,-.08,.89*hs],
        [x*1.04,tip+.64,-.58,.77*hs],[x*1.04,tip,-.78,.47*hs],
        [x*1.04,tip-.14,-.84,.18*hs]],hand,hm,10);
    }
    tube(b,[[2*hs,-26.4,0,1.22*hs],[3.66*hs,-29,-.34,1.12*hs],
      [4.45*hs,-31.3,-1.07,.85*hs],[4.47*hs,-32,-1.32,.28*hs]],hand,hm,10);
  });
  M.hand=makeHand(false);
  if(L.gloves||L.sunhat)M.grip=makeHand(true);
  if (L.hold) M.item = mk(b => {
    if (L.hold === 'clip') { addTo(b, BOXR, { t: [4.5, -33, 3.5], s: [23, 31, .8], R: rot3(0, .25, .35), col: C('#7a5a3a'), mat: CLOTH }); addTo(b, BOXR, { t: [4.6, -34, 4.1], s: [21, 27, .3], R: rot3(0, .25, .35), col: C('#f6f4ee'), mat: CLOTH });
      addTo(b, BOXR, { t: [4.3, -19.8, 3.4], s: [6, 2.4, 1.6], R: rot3(0, .25, .35), col: C('#b8bcc0'), mat: STEEL });
      for (let k = 0; k < 6; k++) addTo(b, BOXR, { t: [4.7, -24 - k * 3.6, 4.3], s: [14 - (k % 3) * 2.5, .5, .2], R: rot3(0, .25, .35), col: C('#3a4a6a'), mat: CLOTH }); }
    if (L.hold === 'fish') { sphere(b, [4, -38, 0], [9, 2.6, 1.4], C('#a8b4bc'), STEEL, rot3(0, 0, 1.2)); tube(b, [[2.5, -30, 0, .5], [5.5, -38, 0, .4]], C('#c8ccd0'), STEEL, 6); }
  });
  if (L.pen) M.pen = mk(b => tube(b, [[2.4, -31, .8, .45], [5.5, -41, 2.2, .4]], C('#1c2a4a'), RUBBER, 6));
  M.neck=mk(b=>tube(b,[[0,-3,0,5.6,5.7],[.28,1,0,4.91,5.17],
    [.61,4,0,4.6,4.94],[.3,8,0,4.93,5.57],[0,11,0,5.22,6.12]],
    skin.map(v=>v*.81),SKIN,24,false));
  M.head = mk(b => buildHead(b, L, C, skin, hair));
  if (L.hairStyle === 'long') { M.ponySeg = mk(b => addTo(b, loft([ring(-.5, 0, 0, .7), ring(-.3, 0, 0, .95), ring(0, 0, 0, 1), ring(.3, 0, 0, .95), ring(.5, 0, 0, .7)], 12, true), { col: hair, mat: 40 }));
    M.ponySegL = mk(b => addTo(b, loft([ring(-.5, 0, 0, .7), ring(-.3, 0, 0, .95), ring(0, 0, 0, 1), ring(.3, 0, 0, .95), ring(.5, 0, 0, .7)], 12, true), { col: [hair[0] * 1.35, hair[1] * 1.3, hair[2] * 1.22], mat: 40 })); }
  return PEOPLE[key] = M;
}
/* ---------- the ponytail: a chain of hair segments simulated with gravity and inertia, so it trails after head turns and steps ---------- */
const PONY_CLUMPS = (() => { const r = rngS(77), C = []; for (let k = 0; k < 6; k++) C.push({ a: r() * TAU, rho: k === 0 ? 0 : .28 + r() * .32, w: k === 0 ? .93 : .49 + r() * .22, ph: r() * 6, len: 11 - (k > 4 ? 2 + Math.floor(r() * 3) : k > 2 ? Math.floor(r() * 2) : 0), light: r() < .35 }); for (let k = 0; k < 5; k++) C.push({ a: r() * TAU, rho: .75 + r() * .3, w: .08, ph: r() * 6, len: 4 + Math.floor(r() * 7), light: r() < .5 }); return C; })();
const PONY_N = 11, PONY_SEG = 3.35, PONY_R = [2.9, 2.95, 2.85, 2.7, 2.5, 2.3, 2.05, 1.8, 1.5, 1.2, .85];
let CAM_E = [0, 0, 0];
function ponytail(M, look, head, tor) {
  const id = look.id || 'p', H = (CUT && (CUT.hair = CUT.hair || {}))[id] || (CUT && (CUT.hair[id] = { p: [], o: [], t: -1 }));
  if (!H) return;
  const E = CAM_E, w = v => [v[0] + E[0], v[1] + E[1], v[2] + E[2]];
  const a = w(child(head, -9.6, -5.2, 0).t), back = child(head, -1, 0, 0).t, hc = w(head.t), bk = [back[0] + E[0] - hc[0], back[1] + E[1] - hc[1], back[2] + E[2] - hc[2]];
  const dt = clamp(OCN.t - H.t, 0, .05), reset = !H.p.length || Math.hypot(a[0] - H.p[0][0], a[1] - H.p[0][1], a[2] - H.p[0][2]) > 60;
  H.t = OCN.t;
  if (reset) { H.p = []; H.o = []; for (let i = 0; i < PONY_N + 1; i++) { const q = [a[0] + bk[0] * i * 1.2, a[1] - i * PONY_SEG, a[2] + bk[2] * i * 1.2]; H.p.push(q); H.o.push(q.slice()); } }
  else if (dt > 0) {
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i], o = H.o[i], d = .985; for (let k = 0; k < 3; k++) { const v = (p[k] - o[k]) * d; o[k] = p[k]; p[k] += v; } p[1] -= 981 * dt * dt; }
  }
  /* constraints: fixed at the hair tie, fixed segment lengths, a little stiffness near the tie, and kept off the head and back */
  const tR = tor.R, tT = w(tor.t), toL = q => { const r = [q[0] - tT[0], q[1] - tT[1], q[2] - tT[2]]; return [tR[0] * r[0] + tR[3] * r[1] + tR[6] * r[2], tR[1] * r[0] + tR[4] * r[1] + tR[7] * r[2], tR[2] * r[0] + tR[5] * r[1] + tR[8] * r[2]]; };
  const toW = l => [tT[0] + tR[0] * l[0] + tR[1] * l[1] + tR[2] * l[2], tT[1] + tR[3] * l[0] + tR[4] * l[1] + tR[5] * l[2], tT[2] + tR[6] * l[0] + tR[7] * l[1] + tR[8] * l[2]];
  for (let it = 0; it < 6; it++) {
    H.p[0] = a.slice();
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i], q = H.p[i - 1]; let dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2]; const l = Math.hypot(dx, dy, dz) || 1, k = (l - PONY_SEG) / l;
      if (i > 1) { p[0] -= dx * k * .5; p[1] -= dy * k * .5; p[2] -= dz * k * .5; q[0] += dx * k * .5; q[1] += dy * k * .5; q[2] += dz * k * .5; } else { p[0] -= dx * k; p[1] -= dy * k; p[2] -= dz * k; }
      if (i <= 2) { const s = .05 / i; p[0] += bk[0] * s * 4; p[2] += bk[2] * s * 4; } }
    for (let i = 1; i <= PONY_N; i++) { const p = H.p[i];
      const dh = Math.hypot(p[0] - hc[0], p[1] - hc[1], p[2] - hc[2]), mh = 10.6; if (dh < mh) { const s = mh / dh; for (let k = 0; k < 3; k++) p[k] = hc[k] + (p[k] - hc[k]) * s; }
      const l = toL(p); if (l[1] < 60 && l[1] > -5) { const bx = -(l[1] > 40 ? 10.2 : 9.6) - PONY_R[Math.min(i, PONY_N - 1)] * .55; if (l[0] > bx) { l[0] = bx; const q = toW(l); p[0] = q[0]; p[1] = q[1]; p[2] = q[2]; } } }
  }
  /* drawn as strand clumps: a gathered bundle at the tie that fans out a little toward uneven, wispy ends */
  const root = node(0, 0, 0), CL = PONY_CLUMPS;
  for (let i = 0; i < PONY_N; i++) { const p = H.p[i], q = H.p[i + 1], tx = q[0] - p[0], ty = q[1] - p[1], tz = q[2] - p[2], tl = Math.hypot(tx, ty, tz) || 1, t = [tx / tl, ty / tl, tz / tl];
    let sx = t[2], sz = -t[0]; const sl = Math.hypot(sx, sz) || 1; sx /= sl; sz /= sl; const u = [t[1] * sz, t[2] * sx - t[0] * sz, -t[1] * sx];
    const r = PONY_R[i], sp0 = 1, sp1 = 1;
    for (const c of CL) { if (i >= c.len) continue; const w0 = Math.sin(i * .8 + c.ph) * .22, w1 = Math.sin((i + 1) * .8 + c.ph) * .22;
      const o0 = [ (sx * Math.cos(c.a + w0) + u[0] * Math.sin(c.a + w0)) * c.rho * r * sp0, u[1] * Math.sin(c.a + w0) * c.rho * r * sp0, (sz * Math.cos(c.a + w0) + u[2] * Math.sin(c.a + w0)) * c.rho * r * sp0 ];
      const o1 = [ (sx * Math.cos(c.a + w1) + u[0] * Math.sin(c.a + w1)) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1, u[1] * Math.sin(c.a + w1) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1, (sz * Math.cos(c.a + w1) + u[2] * Math.sin(c.a + w1)) * c.rho * PONY_R[Math.min(i + 1, PONY_N - 1)] * sp1 ];
      const a0 = [p[0] + o0[0], p[1] + o0[1], p[2] + o0[2]], a1 = [q[0] + o1[0], q[1] + o1[1], q[2] + o1[2]], dx = a1[0] - a0[0], dy = a1[1] - a0[1], dz = a1[2] - a0[2], L = Math.hypot(dx, dy, dz) || 1;
      const tip = i >= c.len - 2 ? (c.len - i) / 2.6 : 1, rr = r * c.w * Math.max(.25, tip);
      part(c.light ? M.ponySegL : M.ponySeg, root, (a0[0] + a1[0]) / 2 - E[0], (a0[1] + a1[1]) / 2 - E[1], (a0[2] + a1[2]) / 2 - E[2], -Math.atan2(dz, dx), 0, Math.atan2(dy, Math.hypot(dx, dz)), L + rr * 1.95, rr, rr * .8, PEOPLE_TINT); } }
}

/* Solve in the person's local space. The elbow pole keeps left and right
   elbows outside the ribs while both hands follow a moving contact point. */
function rescueReach(M,base,tor,sd,goal) {
  const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b,k)=>a.map((v,i)=>v+k*b[i]);
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
  const cross3=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const shoulder=child(tor,0,53,sd*M.sw).t;
  const target=child(base,...goal.point).t;
  const forward=sub(child(base,1,0,0).t,base.t);
  const side=sub(child(base,0,0,1).t,base.t);
  const fingers=unit(add(forward,[0,1,0],goal.tilt??-.22));
  const wrist=add(target,fingers,-5.5),delta=sub(wrist,shoulder),axis=unit(delta);
  const d=clamp(Math.hypot(...delta),5.1,52.98),along=(29*29-24*24+d*d)/(2*d);
  const pole=add(add([0,-1,0],side,sd*.88),forward,-.61);
  const out=unit(add(pole,axis,-dot(pole,axis)));
  const elbow=add(add(shoulder,axis,along),out,Math.sqrt(Math.max(0,29*29-along*along)));
  const end=add(shoulder,axis,d);
  function frame(t,dir,hint){
    const y=dir.map(v=>-v),x=unit(cross3(y,hint)),z=cross3(x,y);
    return {t,R:[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]};
  }
  const upper=frame(shoulder,unit(sub(elbow,shoulder)),side);
  bp(M.upper,upper);
  const fore=frame(elbow,unit(sub(end,elbow)),side);
  bp(M.fore,fore);
  if(M.watch&&sd<0)bp(M.watch,fore);
  const palm=frame(end,fingers,[0,1,0]);
  part(goal.grip||goal.swab?M.grip:M.hand,palm,0,24,0,0,0,0,sd,1,1,PEOPLE_TINT);
  if(goal.swab)bp(M.swab,base,...goal.point);
  if(goal.pad)bp(M.pad,base,...add(goal.point,[0,1,0],-2.35));
}

/* A shallow rescue sling with a pair of webbing handles. Both the volunteer
   and the turtle use the same eased hoist position, including boat heave. */
function slingPose(t,size){
  const rescue=t<T1, lift=rescue?sm(5.12,6.98,t):1-sm(T2+.48,18.72,t);
  const carry=sm(.77,1,lift),span=clamp(size*.42,13,27);
  const z=lerp(144+Math.min(size*.1,7),118,carry);
  const y=lerp(-6-size*.067,73,lift);
  return {lift,z,y,span,grip:y+36,near:z-13};
}
let SLING;
function drawSling(parent,s){
  if(!SLING){
    const b=batch();
    const panel=(t,sc,c)=>addTo(b,BOXR,{t,s:sc,col:RC(c),mat:CLOTH});
    panel([0,0,0],[2.48,2.4,37],'#276677');
    panel([0,1.4,0],[2.34,.86,35],'#96cbd0');
    for(const sd of [-1,1]){
      panel([sd,1,0],[.16,2.8,37.3],'#f6ad42');
      for(const z of [-16,-10])panel([sd,18,z],[.11,36,1.25],'#ed9436');
      panel([sd,36,-13],[.16,2.8,9],'#344458');
    }
    SLING=bake(b);G3.perm.push(...SLING);
  }
  part(SLING,parent,66,s.y,s.z,0,0,0,s.span,1,1);
}
/* pose: bend (forward lean), turn, look, nod, arms [shoulder swing forward, elbow bend, spread], legs 'stand' | 'kneel' | 'sit', step, bob */
function drawPerson(R, base, look, pose, t) {
  const M = personMeshes(look), P = pose || {}, legs = P.legs || 'stand', br = Math.sin((t || OCN.t) * 1.7 + (look.ph || 0)) * .012;
  const hipY = (legs === 'stand' ? (look.female ? 90 : 93) : legs === 'kneel' ? 50 : 46) + (P.bob || 0);
  const hip = child(base, 0, hipY, 0);
  for (const sd of [-1, 1]) {
    const z = sd * (look.female ? 9 : 9.5); bp(M.hip, hip, 0, 0, z);
    if (legs === 'stand') { const sw = (P.step || 0) * sd; bp(M.thigh, hip, 0, 0, z, 0, 0, sw); const k = child(hip, 0, 0, z, 0, 0, sw); bp(M.shin, k, 0, -44, 0, 0, 0, Math.max(0, -sw) * .7); }
    else if (legs === 'kneel') { const fw = sd > 0; bp(M.thigh, hip, 0, 0, z, 0, 0, fw ? 1.45 : 0); if (fw) bp(M.shin, hip, 44, 0, z, 0, 0, 0); else bp(M.shin, hip, 0, -44, z, 0, 0, -1.5); }
    else { bp(M.thigh, hip, 0, 0, z, 0, 0, 1.52); bp(M.shin, hip, 44, 0, z, 0, 0, .05); }
  }
  const tor = child(hip, 0, 0, 0, P.turn || 0, 0, -(P.bend || 0) + br);
  if(look.vneck)gl.uniform4f(G3.obj.u.uFace,...M.skin,0);
  bp(M.torso, tor, 0, 0, 0);
  const nk = child(tor, .5, look.female ? 60.5 : 62, 0, P.look || 0, 0, (P.bend || 0) * .45 + (P.nod || 0) - br);
  bp(M.neck, nk, 0, 0, 0); const head = child(nk, 1.32, look.female ? 14.1 : 15.1, 0);
  /* a sculpted head from models/ (see docs/character-models.md) replaces the built-in one when it has loaded */
  const HM = look.id && modelFor(look.id, 'head');
  if (HM) bp(HM.meshes, head, 0, 0, 0);
  else {
    const clock=t||OCN.t,phase=(clock+look.ph*1.9+1.68)%3.74;
    const blink=sm(0,.074,phase)*(1-sm(.074,.205,phase));
    const glanceDown=look.id==='arielle'?sm(8.24,8.32,clock)*(1-sm(8.32,8.44,clock)):0;
    const open=1-Math.max(blink,glanceDown);
    if(look.id==='arielle'){
      // Project one point of attention into the head's rotating frame.
      // The fourth component is the inward offset for near convergence.
      const mix=P.attention??0;
      const d=(P.target||head.t).map((x,i)=>x-head.t[i]);
      const local=j=>head.R[j]*d[0]+head.R[j+3]*d[1]+head.R[j+6]*d[2];
      const forward=Math.max(9,local(0)-7.8);
      const distance=Math.hypot(forward,local(1),local(2));
      const horizontal=clamp(1.17*local(2)/distance,-.42,.42);
      const vertical=clamp(1.17*(local(1)-vetFace.eyeY)/distance,-.39,.26);
      const down=sm(.04,.4,-vertical)*mix;
      gl.uniform4f(G3.obj.u.uFace,open*(.965-.12*down),
        lerp(0,horizontal,mix),lerp(0,vertical,mix),mix*1.17*vetFace.eye/distance);
    }else{
      gl.uniform4f(G3.obj.u.uFace,open*.93,.054*Math.sin(clock*2.1+look.ph),
        -.018,.045*Math.sin(clock*1.74+look.ph));
    }
    bp(M.head,head);
  }
  for (const sd of [-1, 1]) {
    if(P.hands){rescueReach(M,base,tor,sd,P.hands(sd));continue;}
    const A = (sd < 0 ? P.armL : P.armR) || [.04, .18, 0], sh = child(tor, 0, look.female ? 53 : 54.5, sd * M.sw, 0, -sd * ((A[2] || 0) + .06), A[0]);
    bp(M.upper, sh, 0, -1, 0);
    const el = child(sh, 0, -29, 0, 0, 0, A[1]); bp(M.fore, el, 0, 0, 0);
    bp(M.hand,el);
    if (sd < 0 && M.item && look.itemLeft) bp(M.item, el, 0, 0, 0); else if (sd > 0 && M.item && !look.itemLeft) bp(M.item, el, 0, 0, 0);
    if (sd > 0 && M.pen) bp(M.pen, el, 0, 0, 0);
  }
  if (M.ponySeg && !(HM && HM.opt.ponytail === 'model')) ponytail(M, look, head, tor);
}
const CREW = { /* volunteer rescue crew and hospital staff */
  driver: { skin: '#c8946a', shirt: '#eceae2', pants: '#2e3a4a', hair: '#3a2a1e', cap: '#24507a', pfd: '#e2521c', glasses: 1, long: 1, ph: 1.1 },
  rescuer: { skin: '#8a5a3c', shirt: '#2a8792', pants: '#3a3e46', hair: '#1e1a18', hairStyle: 'pony', sunhat: '#d8cfb4', pfd: '#d8441a', long: 1, ph: 2.3, lips: '#7a4a3a', female: 1 },
  /* Dr. Arielle, the hospital vet: fair skin, brown eyes, long brown hair in a low ponytail, teal scrubs and a name badge */
  arielle: { id: 'arielle', female: 1, skin: '#d69b83', blush: '#d6766c', eyes: '#432820', hair: '#4a3329', hairStyle: 'long', shirt: '#2c7a76', pants: '#2c7a76', vneck: 1, pocket: 1, cargo: 1,
    badge: 'DR. ARIELLE', gloves: '#5b8fe2', shoes: '#5a5e64', lips: '#a95b54', ph: .4 },
  /* her colleague: navy scrubs, dark hair in a bun, clipboard and pen, a watch */
  get techClip() { return { ...CREW.tech, hold: 'clip', itemLeft: 1, pen: 1 }; }, get techFish() { return { ...CREW.tech, hold: 'fish' }; },
  tech: { id: 'tech', female: 1, skin: '#b48262', blush: '#ac7058', eyes: '#3a2818', hair: '#2a1c14', hairStyle: 'bun', shirt: '#242e52', pants: '#242e52', vneck: 1, pocket: 1, cargo: 1, watch: 1, gloves: null, shoes: '#3a3c40', ph: 3.1 },
};
/* ---------- the rescue boat: a 6.8 m rigid-hull inflatable (RIB), the workhorse of coastal rescue teams ---------- */
let RIB = null;
const DECK = 12, HW = 110; /* deck height above the waterline, hull half-beam */
function rib() {
  if (RIB) return RIB; if (!BOXR) prims();
  const b = batch(), C = c => RC(c), box = (x, y, z, sx, sy, sz, c, mat, R) => addTo(b, BOXR, { t: [x, y, z], s: [sx, sy, sz], col: C(c), mat, R });
  const hw = x => x < 170 ? HW : HW * Math.sqrt(Math.max(0, 1 - Math.pow((x - 170) / 200, 2))) + 2, dep = x => 52 - Math.max(0, x - 120) * .12;
  /* deep-V hull: white gelcoat topsides, a red boot stripe and antifouling below the waterline, keel rising toward the bow */
  const rs = []; for (let x = -320; x <= 368; x += 16) rs.push(ring(x, DECK, 0, dep(x), hw(x)));
  addTo(b, deform(loft(rs, 20, true), (x, y, z) => { if (y >= DECK) return [x, DECK, z]; const w = hw(x), d = dep(x), q = 1 - Math.min(1, Math.abs(z) / w), rise = Math.pow(Math.max(0, (x - 120) / 250), 2) * 46; return [x, DECK - d * Math.pow(q, 1.1) + rise * (1 - (1 - q) * .4), z]; }),
    { col: (px, py) => py < -3 ? RC('#27384a') : py < 1 ? RC('#d8402a') : RC('#f2f2ec'), mat: 8 });
  box(-322, -12, 0, 6, 46, 2 * HW - 8, '#f0f0ea', 8);
  /* inflatable collar: tubes along the sides and around the bow, cones at the stern, a grey rub strake and a grab line */
  const tp = [], R0 = HW - 24; for (let x = -338; x <= 170; x += 24) tp.push([x, 38 + Math.max(0, x - 100) * .05, R0]);
  for (let k = 1; k < 14; k++) { const a = k / 14 * Math.PI; tp.push([170 + Math.sin(a) * 175, 38 + 3.5 + Math.sin(a) * 12, Math.cos(a) * R0]); }
  for (let x = 170; x >= -338; x -= 24) tp.push([x, 38 + Math.max(0, x - 100) * .05, -R0]);
  addTo(b, loft(tp.map(p => ring(p[0], p[1], p[2], 27)), 16, true), { col: RC('#e4561c'), mat: RUBBER });
  for (const sd of [-1, 1]) addTo(b, loft([ring(-338, 38, sd * R0, 27), ring(-356, 38, sd * R0, 13), ring(-362, 38, sd * R0, 4)], 16, true), { col: RC('#e4561c'), mat: RUBBER });
  addTo(b, loft(tp.map(p => ring(p[0], p[1] - 10, p[2] * (1 + 24 / R0), 5.5)), 8, true), { col: RC('#4a4e54'), mat: RUBBER });
  addTo(b, loft(tp.map((p, k) => ring(p[0], p[1] + 25 - (k % 3 === 1 ? 4 : 0), p[2] * (1 + 9 / R0), .9)), 5, true), { col: RC('#2a2e34'), mat: CLOTH });
  /* non-skid deck */
  const dk = []; for (let x = -318; x <= 300; x += 20) dk.push(ring(x, DECK - 1, 0, 1, Math.max(4, Math.min(hw(x), R0) - 8))); addTo(b, deform(loft(dk, 14, true), (x, y, z) => [x, Math.max(y, DECK - 1), z]), { col: RC('#b4b8b4'), mat: 34 });
  /* centre console: rounded gelcoat body, tinted windshield, dash screen, wheel and throttle */
  box(-28, DECK + 46, 0, 66, 92, 72, '#f2f2ec', 8); box(10, DECK + 64, 0, 30, 56, 72, '#f2f2ec', 8, rot3(0, 0, .35)); box(-20, DECK + 94, 0, 76, 6, 74, '#e6e6e0', 8);
  box(-20, DECK + 4, 0, 82, 8, 74, '#e8e8e2', 8);
  box(10, DECK + 118, 0, 3, 34, 70, '#6e8ea0', GLASS, rot3(0, 0, .45));
  box(-50, DECK + 96, 0, 12, 18, 46, '#22262c', RUBBER, rot3(0, 0, -.5)); box(-55, DECK + 100, 8, 3, 10, 16, '#3aa6d0', 39, rot3(0, 0, -.5));
  addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 16, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 17 + Math.cos(a) * 1.6 * Math.cos(y * TAU), Math.sin(y * TAU) * 1.6, Math.sin(a) * 17 + Math.sin(a) * 1.6 * Math.cos(y * TAU)]; }), { t: [-64, DECK + 92, -6], R: rot3(0, 0, Math.PI / 2 - .45), col: RC('#1e2024'), mat: RUBBER });
  tube(b, [[-52, DECK + 96, 24, 1.2], [-62, DECK + 112, 24, 1.1]], RC('#c8ccd0'), STEEL, 6); sphere(b, [-63, DECK + 114, 24], [3, 3, 3], RC('#1e2024'), RUBBER);
  /* leaning post with a cushion, and the T-top: stainless frame, navy canvas, light bar, antenna and radar dome */
  for (const z of [-26, 26]) tube(b, [[-110, DECK, z, 2.2], [-110, DECK + 70, z, 2.2], [-98, DECK + 96, z, 2.2]], RC('#c8ccd0'), STEEL, 8, false);
  box(-104, DECK + 72, 0, 26, 12, 64, '#1e2c44', CLOTH); box(-112, DECK + 98, 0, 8, 30, 60, '#1e2c44', CLOTH);
  for (const [x, z] of [[-110, -46], [-110, 46], [22, -46], [22, 46]]) tube(b, [[x, DECK + 2, z, 2.6], [x, DECK + 228, z * .94, 2.6]], RC('#ccd0d4'), STEEL, 8);
  box(-44, DECK + 232, 0, 172, 7, 108, '#1e2c44', CLOTH);
  box(-10, DECK + 238, 0, 18, 8, 60, '#d8dce0', STEEL); for (const [z, c] of [[-18, '#2a5ae8'], [18, '#e83a2a'], [0, '#2a5ae8']]) box(-10, DECK + 239, z, 19, 6, 12, c, 39);
  tube(b, [[-100, DECK + 236, 30, 1.4], [-112, DECK + 380, 34, .8]], RC('#f4f4f0'), RUBBER, 6);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, Math.max(-.2, y) * .45, z]), { t: [-70, DECK + 240, -20], s: [24, 24, 24], col: RC('#f4f4f0'), mat: 8 });
  /* life ring on the console, a turtle stretcher on deck */
  addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 18, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 24 + Math.cos(a) * 6 * Math.cos(y * TAU), Math.sin(y * TAU) * 6, Math.sin(a) * 24 + Math.sin(a) * 6 * Math.cos(y * TAU)]; }), { t: [-20, DECK + 58, 40], R: rot3(0, Math.PI / 2, 0), col: RC('#f0601e'), mat: RUBBER });
  for (const z of [-30, 30]) tube(b, [[40, DECK + 4, z, 1.6], [190, DECK + 4, z, 1.6]], RC('#c8ccd0'), STEEL, 6); box(115, DECK + 4, 0, 140, 1.2, 56, '#3a6a8a', CLOTH);
  /* outboard: bracket, cowling, midsection, lower unit with cavitation plate and a three-blade propeller */
  box(-330, DECK + 18, 0, 22, 26, 34, '#2a2c30', RUBBER);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, y < 0 ? y * .6 : y, z]), { t: [-352, DECK + 58, 0], s: [36, 34, 25], col: RC('#1c1d20'), mat: 8 });
  box(-350, DECK + 30, 0, 26, 26, 22, '#202226', 8); box(-348, DECK - 12, 0, 18, 60, 14, '#25272b', 8); box(-344, -32, 0, 40, 2.5, 26, '#25272b', 8);
  sphere(b, [-340, -48, 0], [26, 9, 7], RC('#25272b'), 8); box(-344, -60, 0, 10, 16, 4, '#25272b', 8);
  for (let k = 0; k < 3; k++) box(-368, -48, 0, 2, 18, 7, '#9aa0a6', STEEL, rot3(0, k / 3 * TAU, 0));
  /* bow: navigation light post */
  tube(b, [[330, 70, 0, 1.6], [330, 108, 0, 1.4]], RC('#ccd0d4'), STEEL, 6); box(330, 110, 0, 6, 5, 8, '#e83a2a', 39);
  RIB = bake(b); G3.perm.push(...RIB); return RIB;
}
let HOSP = null;
function hospitalMeshes() {
  if (HOSP) return HOSP; if (!BOXR) prims();
  const b = batch(), w = batch(), tb = batch(), C = c => RC(c);
  const box = (bt, x, y, z, sx, sy, sz, c, mat = 28, R) => addTo(bt, BOXR, { t: [x, y + sy / 2, z], s: [sx, sy, sz], col: typeof c === 'string' ? C(c) : c, mat, R });
  const cylr = (bt, x, y0, z, y1, r, c, mat, seg = 14) => addTo(bt, loft([ring(x, y0, z, r), ring(x, y1, z, r)], seg, true), { col: C(c), mat });
  /* the room: 12 x 9 m, 3.6 m ceiling. Glossy epoxy floor with drains, glazed tile to 1.4 m, painted walls above, a window and a door */
  box(b, 0, -10, 0, 1240, 10, 940, '#9fb4b8', 36);
  for (const [x, z] of [[-80, 160], [300, 60], [-420, -200]]) addTo(b, deform(SPHQ(), (x2, y2, z2) => [x2, y2 * .02, z2]), { t: [x, .3, z], s: [10, 1, 10], col: C('#3a4448'), mat: STEEL });
  const wall = (x, z, sx, sz) => { box(b, x, 0, z, sx, 10, sz, '#3e5a5c', 33); box(b, x, 10, z, sx, 130, sz, '#cfe4e0', 35); box(b, x, 140, z, sx, 220, sz, '#eef0ea', 28); };
  wall(0, 460, 1240, 20); wall(-610, 0, 20, 940); wall(610, -260, 20, 420); wall(610, 340, 20, 260);
  /* back wall with a window: sky and sea beyond the glass */
  box(b, -350, 0, -460, 540, 10, 20, '#3e5a5c', 33); box(b, -350, 10, -460, 540, 130, 20, '#cfe4e0', 35); box(b, -350, 140, -460, 540, 220, 20, '#eef0ea', 28);
  box(b, 400, 0, -460, 440, 10, 20, '#3e5a5c', 33); box(b, 400, 10, -460, 440, 130, 20, '#cfe4e0', 35); box(b, 400, 290, -460, 440, 70, 20, '#eef0ea', 28);
  box(b, 230, 140, -460, 100, 150, 20, '#eef0ea', 28); box(b, 570, 140, -460, 100, 150, 20, '#eef0ea', 28);
  for (const x of [280, 400, 520]) box(b, x, 140, -455, 5, 150, 8, '#b8bec4', 32); box(b, 400, 137, -455, 245, 5, 12, '#b8bec4', 32); box(b, 400, 288, -455, 245, 5, 8, '#b8bec4', 32);
  /* door with a vision panel */
  box(b, 610, 0, 70, 24, 225, 110, '#d8dcd6', 28); box(b, 605, 0, 70, 10, 212, 96, '#6a8a9a', 28); box(b, 600, 120, 70, 4, 60, 30, '#a4c4d4', GLASS); box(b, 598, 100, 40, 6, 4, 16, '#c8ccd0', STEEL);
  box(b, 0, 360, 0, 1240, 12, 940, '#f4f4f0', 28);
  /* ceiling light panels */
  for (const [x, z] of [[-330, -180], [-330, 180], [20, -180], [20, 180], [330, -180], [330, 180]]) { box(b, x, 352, z, 128, 6, 66, '#d8dcd8', 32); box(w, x, 350, z, 118, 4, 56, '#fffdf2', 39); }
  /* treatment table: stainless top with a raised lip, central pedestal and base, blue vinyl pad */
  box(b, -250, 0, 0, 90, 4, 60, '#b8bec4', 32); cylr(b, -250, 4, 0, 80, 9, '#c4c8cc', STEEL);
  box(b, -250, 80, 0, 190, 4, 110, '#d0d4d8', 32); for (const [x, z, sx, sz] of [[-250, -55, 190, 3], [-250, 55, 190, 3], [-345, 0, 3, 110], [-155, 0, 3, 110]]) box(b, x, 84, z, sx, 5, sz, '#d0d4d8', 32);
  box(b, -250, 84, 0, 170, 6, 94, '#2f6e9e', 33);
  /* a folded towel under the turtle, one edge hanging over the table */
  addTo(b, deform(BOXR, (x, y, z) => [x, y + Math.sin(x * 9) * Math.cos(z * 7) * .06, z]), { t: [-250, 92, 4], s: [118, 2.6, 86], col: C('#97adba'), mat: CLOTH });
  addTo(b, deform(BOXR, (x, y, z) => [x + Math.sin(y * 6) * .02, y, z]), { t: [-250, 80, 48], s: [96, 24, 1.6], col: C('#90a6b4'), mat: CLOTH });
  /* articulated exam light over the table */
  cylr(b, -250, 350, 0, 360, 12, '#e8eaec', 32); tube(b, [[-250, 350, 0, 2.4], [-250, 300, 0, 2.4], [-200, 270, -30, 2.2], [-235, 230, -10, 2]], C('#e8eaec'), STEEL, 8, false);
  addTo(b, deform(SPHQ(), (x, y, z) => [x, Math.max(y, 0) * .5, z]), { t: [-240, 215, -5], s: [34, 34, 34], R: rot3(0, 0, Math.PI), col: C('#eef0f2'), mat: 32 });
  addTo(w, deform(SPHQ(), (x, y, z) => [x, y * .02, z]), { t: [-240, 214, -5], s: [26, 1, 26], col: C('#fff8e8'), mat: 39 });
  /* instrument stand, IV pole, scale */
  cylr(b, -390, 0, -120, 92, 2, '#c8ccd0', STEEL, 8); box(b, -390, 92, -120, 60, 3, 40, '#d0d4d8', 32); for (let k = 0; k < 5; k++) tube(b, [[-405 + k * 7, 96, -130, .7], [-402 + k * 7, 96, -112, .5]], C('#9aa0a6'), STEEL, 6);
  cylr(b, -120, 0, -110, 190, 1.6, '#c8ccd0', STEEL, 8); for (let k = 0; k < 4; k++) addTo(b, BOXR, { t: [-120 + Math.cos(k * TAU / 4) * 14, 1, -110 + Math.sin(k * TAU / 4) * 14], s: [30, 2, 3], R: rot3(k * TAU / 4, 0, 0), col: C('#c8ccd0'), mat: STEEL });
  addTo(b, deform(SPHQ(), (x, y, z) => [x * .45, y, z * .2]), { t: [-120, 172, -100], s: [14, 16, 14], col: C('#e6eef0'), mat: GLASS }); tube(b, [[-120, 156, -100, .4], [-160, 100, -40, .4], [-230, 96, -20, .4]], C('#e8eef0'), GLASS, 5, false);
  box(b, -470, 0, 150, 90, 10, 70, '#4a5a62', 33); box(b, -470, 10, 115, 30, 70, 6, '#c8ccd0', 32); box(b, -470, 80, 112, 26, 12, 4, '#2a3a40', 39);
  /* back counter: base cabinets, stainless worktop, sink and gooseneck tap, wall cabinets and supplies */
  for (let k = 0; k < 4; k++) { box(b, -520 + k * 92, 0, -420, 88, 86, 56, '#e8ebe6', 28); box(b, -520 + k * 92, 44, -391, 50, 3, 2, '#9aa0a6', 32); }
  box(b, -382, 86, -420, 380, 4, 62, '#c8ccd0', 32); box(b, -300, 72, -420, 60, 16, 40, '#59646a', 32);
  tube(b, [[-300, 90, -440, 1.4], [-300, 125, -440, 1.3], [-300, 133, -428, 1.2], [-300, 118, -418, 1]], C('#d8dcdf'), STEEL, 8, false);
  for (let k = 0; k < 3; k++) { box(b, -510 + k * 120, 170, -440, 112, 80, 36, '#e8ebe6', 28); box(b, -510 + k * 120, 172, -421, 2, 76, 1, '#c8ccd0', 32); }
  for (let k = 0; k < 5; k++) box(b, -540 + k * 26, 90, -430, 20, 14, 12, ['#7a5ac8', '#4a8ad0', '#7a5ac8', '#e8e8e4', '#4a8ad0'][k], 31);
  for (let k = 0; k < 3; k++) cylr(b, -420 + k * 14, 90, -400, 112, 3.4, ['#e8e8e4', '#3aa0d8', '#e86a3a'][k], 33, 8);
  cylr(b, -370, 90, -440, 117, 6, '#f6f6f2', CLOTH, 10);
  /* whiteboard with a patient chart */
  box(b, -598, 120, -60, 4, 110, 200, '#f8f8f6', GLASS); box(b, -598, 117, -60, 6, 4, 204, '#b8bec4', 32);
  for (let k = 0; k < 7; k++) box(b, -595, 210 - k * 12, -130 + (k % 2) * 6, 1, 2.2, 60 + ((k * 37) % 70), ['#2a4aa8', '#2a4aa8', '#c83a2a', '#2a4aa8', '#2a8a4a', '#2a4aa8', '#c83a2a'][k], CLOTH);
  /* hose reel, buckets and a fish cooler by the tanks */
  for (let k = 0; k < 6; k++) addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 16, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * 26 + Math.cos(a) * 2 * Math.cos(y * TAU), Math.sin(y * TAU) * 2, Math.sin(a) * 26 + Math.sin(a) * 2 * Math.cos(y * TAU)]; }), { t: [596, 150 + (k - 2.5) * 4.2, -160], R: rot3(0, 0, Math.PI / 2), col: C('#2e8a3e'), mat: RUBBER });
  cylr(b, 140, 0, 330, 38, 15, '#e8762a', RUBBER, 12); cylr(b, 180, 0, 345, 38, 15, '#f2f2ee', RUBBER, 12);
  box(b, 60, 0, 360, 80, 46, 50, '#2a6ab8', 33); box(b, 60, 46, 360, 84, 6, 54, '#f2f2ee', 33);
  /* rehab tanks: fibreglass with a white rim, plumbing for the filtered sea-water supply, and a filter skid */
  const tank = [300, 0, 60], tr = 200, th = 120;
  const tankAt = (cx, cz, r, h) => { addTo(b, loft([ring(cx, 0, cz, r), ring(cx, h, cz, r)], 32, false), { col: C('#5fa8bc'), mat: 33 });
    addTo(b, deform(loft([ring(0, 0, 0, 1), ring(0, 1, 0, 1)], 40, false), (x, y, z) => { const a = Math.atan2(z, x); return [Math.cos(a) * (r + 1) + Math.cos(a) * 5.5 * Math.cos(y * TAU), Math.sin(y * TAU) * 4, Math.sin(a) * (r + 1) + Math.sin(a) * 5.5 * Math.cos(y * TAU)]; }), { t: [cx, h + 1, cz], col: C('#eef2f2'), mat: 33 });
    addTo(b, loft([ring(cx, h, cz, r - 4), ring(cx, 3, cz, r - 4)], 32, false), { col: C('#b4e2ea'), mat: 33 });
    addTo(b, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [cx, 3, cz], s: [r - 4, 1, r - 4], col: C('#c8eef4'), mat: 33 }); };
  tankAt(tank[0], tank[2], tr, th); tankAt(450, -330, 110, 100);
  tube(b, [[tank[0] + 150, 0, tank[2] - 150, 3.6], [tank[0] + 150, th + 30, tank[2] - 150, 3.6], [tank[0] + 125, th + 34, tank[2] - 125, 3.4], [tank[0] + 112, th - 6, tank[2] - 112, 3.2]], C('#eeeeea'), RUBBER, 10, false);
  cylr(b, tank[0], 3, tank[2], th - 18, 5, '#eeeeea', RUBBER, 10);
  box(b, 545, 0, 180, 90, 70, 70, '#8a9498', 33); cylr(b, 545, 70, 160, 110, 14, '#2a5ab8', 33, 12); tube(b, [[545, 40, 145, 3], [520, 40, 120, 3], [470, 20, 120, 3], [420, 20, 100, 3]], C('#eeeeea'), RUBBER, 8, false);
  box(b, 520, 0, -60, 46, 34, 40, '#e8ebe6', 28); box(b, 520, 34, -60, 50, 4, 44, '#4a5a62', 34);
  addTo(tb, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [tank[0], th - 14, tank[2]], s: [tr - 5, 1, tr - 5], col: C('#1f8eaa'), mat: RUBBER });
  addTo(tb, deform(SPHQ(), (x, y, z) => [x, y * .01, z]), { t: [450, 86, -330], s: [105, 1, 105], col: C('#1f8eaa'), mat: RUBBER });
  const shadow=batch();
  sphere(shadow,[0,0,0],[1,1,1],C('#617c8b'),CLOTH);
  HOSP = { shadow:bake(shadow),room: bake(b), lights: bake(w), water: bake(tb), tank, tr, th };
  G3.perm.push(...HOSP.shadow,...HOSP.room, ...HOSP.lights, ...HOSP.water);
  return HOSP;
}
/* ---------- overlay: letterbox, captions, fades, skip ---------- */
function overlay() {
  let o = document.getElementById('cut'); if (o) return o;
  o = document.createElement('div'); o.id = 'cut'; o.className = 'hidden';
  o.innerHTML = '<div class="cbar top"></div><div class="cbar bot"></div><div id="cutFade"></div><div id="cutCap" aria-live="polite"></div><button class="hb" id="cutSkip">Skip</button>';
  document.body.appendChild(o);
  o.querySelector('#cutSkip').onclick = () => { if (CUT && CUT.t < TEND - 1) { CUT.skipped = 1; rescueEnd(); } };
  return o;
}
function caption(html) { const c = document.getElementById('cutCap'); if (c && c.dataset.h !== html) { c.dataset.h = html; c.innerHTML = html; c.classList.remove('show'); void c.offsetWidth; if (html) c.classList.add('show'); } }

/* ---------- start / update / camera / draw ---------- */
export function rescueStart(info) {
  const P = $s.OP; overlay();
  const yaw0 = P.yaw, side = yaw0 + Math.PI / 2;
  CUT = { t: 0, info, x0: P.x, z0: P.z, yaw0, side, eyes: $s.eyes, cam: $s.OCAM, splash: 0, lift: 0, sndT: 0, boatY: 0,
    hosp: { x: P.x, y: HOSP_Y, z: P.z } };
  /* the boat stops broadside to the turtle, which floats beside its rescue side (boat-local +z) */
  const B = CUT.boat = { yaw: side, x: P.x, z: P.z, fx: Math.cos(side), fz: Math.sin(side) }, w = boatLocal(B, 0, 0, 158), ox = w[0] - P.x, oz = w[2] - P.z, ol = Math.hypot(ox, oz) || 1;
  const start=slingPose(0,P.size);
  B.x=P.x-B.fx*66+Math.sin(side)*start.z;
  B.z=P.z-B.fz*66-Math.cos(side)*start.z;
  CUT.bx0=B.x;CUT.bz0=B.z; CUT.toT = [ox / ol, oz / ol];
  $s.eyes = 'human'; $s.OCAM = 'chase'; $s.phase = 'orescue'; document.body.classList.add('cutting');
  const o = document.getElementById('cut'); o.classList.remove('hidden'); document.getElementById('cutFade').style.opacity = 1;
  OCN.cutCam = rescueCam; OCN.cutDraw = rescueDraw;
  Object.assign(P, { vx: 0, vy: 0, vz: 0, pitch: 0, roll: .35, y: -4, sleep: false });
}
function boatNode(B, yOff) { return node(B.x, B.y || 0, B.z, -B.yaw, Math.sin(OCN.t * 1.7) * .025, Math.sin(OCN.t * 1.1) * .02 + (B.pitch || 0)); }
function boatLocal(B, lx, ly, lz) { return child(boatNode(B), lx, ly, lz).t; }

export function rescueSeek(T) { if (!CUT) return; CUT.freeze = 0; while (CUT && CUT.t < T) rescueUpdate(.05); if (CUT) CUT.freeze = 1; }
export function rescueUpdate(dt) {
  if (!CUT || (CUT.freeze && dt > 0 && !CUT.skipped)) return; const C = CUT, P = $s.OP; C.t += dt; OCN.t += dt; const t = C.t, B = C.boat;
  const fade = document.getElementById('cutFade');
  /* fades between shots */
  const fo = Math.max(1 - sm(0, .9, t), sm(T1 - .6, T1, t) * (1 - sm(T1, T1 + .6, t)), sm(11.6, 12.0, t) * (1 - sm(12.0, 12.5, t)), sm(T2 - .6, T2, t) * (1 - sm(T2, T2 + .6, t)), sm(TEND - .8, TEND, t));
  fade.style.opacity = fo.toFixed(3);
  const left = C.info.left;
  // Presentation only. Do not change saved health, fouling or movement stats.
  OCN.cutRest=sm(4.55,5.18,t)*(1-sm(11.78,12,t))+sm(T2-.25,T2,t)*(1-sm(18.28,18.93,t));
  OCN.cutClean=.54*(1-sm(9.67,11.68,t));
  if (t < T1) {
    /* shot 1: the boat motors in, slows, and the volunteer lifts the turtle aboard */
    const a = sm(0, 4.4, t), dist = (1 - a) * 2400;
    B.x = C.bx0 - B.fx * dist; B.z = C.bz0 - B.fz * dist; B.pitch = (1 - a) * .06;
    C.sndT -= dt; if (C.sndT <= 0 && t < 4.6) { C.sndT = 1.1; snd('outboard', [B.x, 20, B.z], { vol: -4 }); }
    if (t > 4.2 && t < 4.4 && !C.w1) { C.w1 = 1; fxSplash(B.x + B.fx * 300, B.z + B.fz * 300, 60, B.fx * 100, B.fz * 100); }
    const s=slingPose(t,P.size),grip=sm(4.48,5.13,t);
    const w=boatLocal(B,66,s.y+1.9+P.size*.067,s.z);
    if(s.lift>0&&!C.liftS){C.liftS=1;fxSplash(w[0],w[2],32,0,0);}
    P.x=lerp(C.x0,w[0],grip);P.z=lerp(C.z0,w[2],grip);
    P.y=lerp(-4+Math.sin(t*1.4)*1.5,w[1],grip);
    P.yaw=C.yaw0+Math.PI*.5*sm(4.32,5.36,t);P.roll=.35*(1-grip);P.pitch=0;
    P.stroke=(P.stroke||0)+dt*.55*(1-grip);
    caption(t < 4.4 ? `A rescue crew in <b>${esc(/^the /i.test(C.info.place) ? C.info.place : 'the ' + C.info.place)}</b> spots you drifting.` : 'A volunteer steadies the sling and lifts you clear of the waves.');
  } else if (t < T2) {
    /* shot 2: the sea turtle hospital */
    const H = hospitalMeshes(), O = C.hosp, onTable = t < 12.0;
    if (onTable) { P.x = O.x - 250; P.y = O.y + 93.6 + P.size * .067; P.z = O.z; P.yaw = 0; P.pitch = 0; P.roll = 0; }
    else { const a = .31+(t - 12) * .53, r = 109-54*sm(75,160,P.size); P.x = O.x + H.tank[0] + Math.cos(a) * r; P.z = O.z + H.tank[2] + Math.sin(a) * r; P.y = O.y + H.th - 14 - P.size * .12; P.yaw = a + Math.PI / 2; P.pitch = 0; P.roll = -.12+.05*Math.sin(t*3.7); P.stroke = (P.stroke || 0) + dt * (2.8+1.4*sm(12,15,t)); }
    const hp = Math.round(lerp(15, 100, sm(T1 + .5, T2 - .8, t)));
    caption(t < 9.3 ? `<b>Dr. Arielle</b> checks you over.<span class="hbar"><i style="width:${hp}%"></i></span>` : onTable ? `She gently cleans your shell.<span class="hbar"><i style="width:${hp}%"></i></span>`
      : `Each lap feels a little easier.<span class="hbar"><i style="width:${hp}%"></i></span>`);
  } else {
    /* shot 3: release where it was found */
    if (!C.rel) { C.rel = 1; B.x = C.bx0; B.z = C.bz0; B.pitch = 0; Object.assign(P, { hp: 100 }); }
    if(t<18.8){
      const s=slingPose(t,P.size),w=boatLocal(B,66,s.y+1.9+P.size*.067,s.z);
      P.x=w[0];P.z=w[2];P.y=lerp(w[1],-6,sm(18.43,18.8,t));
      P.yaw=B.yaw+Math.PI/2;P.pitch=-.25*sm(18.45,18.8,t);P.roll=0;
      P.stroke=(P.stroke||0)+dt*3.6*sm(18.05,18.85,t);
    }
    else {
      if (!C.splash) { C.splash = 1; fxSplash(P.x, P.z, 70, Math.cos(P.yaw) * 80, Math.sin(P.yaw) * 80); ppEmit(0, P.x, -14, P.z, 40, { r: 35, s: 1.2, vy: -40 }); C.vs = 80; }
      C.vs = Math.min(260, C.vs + dt * 110); const ty = Math.max(floorY(P.x, P.z) + P.size * 2, -420);
      P.pitch += ((P.y > ty + 40 ? -.38 : 0) - P.pitch) * Math.min(1, dt * 2); P.x += Math.cos(P.yaw) * Math.cos(P.pitch) * C.vs * dt; P.z += Math.sin(P.yaw) * Math.cos(P.pitch) * C.vs * dt; P.y = Math.min(-6, P.y + Math.sin(P.pitch) * C.vs * dt);
      P.stroke = (P.stroke || 0) + dt * 5; if (Math.random() < dt * 6) ppEmit(0, P.x, P.y + P.size * .2, P.z, 1, { r: 6, s: .7 });
    }
    caption(t<19.3?'Time to go home.':left>0?`Back in the open ocean. <b>${left} rescue${left===1?'':'s'} left.</b>`:'Swim safely. That was your last rescue.');
  }
  if (t >= TEND) rescueEnd();
}
function rescueEnd() {
  const C = CUT, P = $s.OP; if (!C) return;
  if (C.skipped || P.y > -6) { /* skipped: put the turtle in the water beside the release spot, swimming */ if (!C.rel) { C.boat.x = C.bx0 ?? C.boat.x; C.boat.z = C.bz0 ?? C.boat.z; } const w = boatLocal(C.boat, 0, 0, 100 + 260); P.x = w[0]; P.z = w[2]; P.y = Math.max(-90, Math.min(-30, floorY(P.x, P.z) + P.size * 2)); P.yaw = C.boat.yaw + Math.PI / 2; P.pitch = -.2; }
  Object.assign(P, { hp: 100, roll: 0, vx: Math.cos(P.yaw) * 150, vz: Math.sin(P.yaw) * 150, vy: -20, u: 150, inv: 4 });
  /* the boat heads home for a while after the cut */
  OCN.cutBoat = { x: C.boat.x, z: C.boat.z, yaw: C.boat.yaw, fx: C.boat.fx, fz: C.boat.fz, life: 18, v: 0 };
  $s.eyes = C.eyes; $s.OCAM = C.cam; OCN.cutCam = null; OCN.cutRest=OCN.cutClean=0; OCN.cutWater=null; document.body.classList.remove('cutting');
  document.getElementById('cut').classList.add('hidden'); caption('');
  CUT = null; $s.phase = 'ocean'; $s.last = performance.now();
  if (C.info.onDone) C.info.onDone();
}
/* the boat leaving after the release, drawn and driven while normal play goes on */
export function rescueTick(dt) {
  const b = OCN.cutBoat; if (!b) return; b.life -= dt; if (b.life <= 0) { OCN.cutBoat = null; if (!CUT) OCN.cutDraw = null; return; }
  b.v = Math.min(650, b.v + dt * 180); b.yaw += dt * .08; b.fx = Math.cos(b.yaw); b.fz = Math.sin(b.yaw); b.x += b.fx * b.v * dt; b.z += b.fz * b.v * dt;
  b.sndT = (b.sndT || 0) - dt; if (b.sndT <= 0) { b.sndT = 1.2; snd('outboard', [b.x, 20, b.z], { vol: -6 }); }
  if (Math.random() < dt * 8) ppEmit(0, b.x - b.fx * 400, -30, b.z - b.fz * 400, 3, { r: 40, s: 1.1 });
}

function look(E, T) { const d = [T[0] - E[0], T[1] - E[1], T[2] - E[2]], l = Math.hypot(...d) || 1; return { E, f: d.map(v => v / l) }; }
export function rescueDebugCam(fn) { if (CUT) CUT.dbg = fn; }
function rescueCam() {
  const C = CUT; if (!C) return null; const t = C.t, P = $s.OP, B = C.boat;
  if (C.dbg) { const r = C.dbg({ P, B, O: C.hosp, s: C.toT }); if (r) return look(r[0], r[1]); }
  const sx = C.toT[0], sz = C.toT[1];
  if (t < T1) {
    if (t < 4.4) { const d = lerp(720, 600, sm(0, 4.4, t)); return look([C.x0 + sx * d - B.fx * 260, 80, C.z0 + sz * d - B.fz * 260], [lerp(B.x, C.x0, sm(.5, 3.8, t)), 40, lerp(B.z, C.z0, sm(.5, 3.8, t))]); }
    const k=sm(4.4,T1,t),s=slingPose(t,P.size);
    return look(boatLocal(B,188-25*k,103+48*k,254-24*k),boatLocal(B,66,17+s.lift*64,s.z-12));
  }
  if(t<T2){
    const O=C.hosp, at=(x,y,z)=>[O.x+x,O.y+y,O.z+z];
    if(t<9.32){
      const wide=sm(42,145,P.size);
      const push=sm(8.08,9.32,t), dist=wide*66;
      return look(at(-239+28*push+dist,156+29*push+wide*87,-10+102*push+wide*92),
                  at(-250,156-48*push,-51+36*push));
    }
    if(t<12){
      const k=sm(9.32,12,t),d=19+P.size*1.32;
      return look(at(-250+d*(.74-.24*k),94+d*.81,d*(.62+.13*k)),at(-250,92+P.size*.12,0));
    }
    const k=sm(12,T2,t),d=20+P.size*1.33;
    return look([P.x+d*(.54-k*.85),P.y+d*.81,P.z-d*.73],[P.x,P.y-3,P.z]);
  }
  const k = sm(18.6, 21.5, t);
  const cameraHeight=136+Math.sin(OCN.t)*1.5;
  // Orbit around the departing turtle without crossing through its shell.
  const a=B.yaw+lerp(.87,-1.12,k),radius=lerp(202,Math.max(68,P.size*3.3),k);
  const E=[P.x+Math.cos(a)*radius,lerp(cameraHeight,P.y+radius*.24,k),P.z+Math.sin(a)*radius];
  return look(E,[P.x,P.y+(1-k)*14,P.z]);
}
function rescueDraw(R, E, under) {
  CAM_E = E; OCN.cutWater=null;
  const C = CUT, t = C ? C.t : 0;
  if (!C) { const b = OCN.cutBoat; if (b) { const n = node(...R(b.x, 0, b.z), -b.yaw, Math.sin(OCN.t * 3) * .03, .06); part(rib(), n, 0, 0, 0, 0, 0, 0, 1, 1, 1); drawCrew(R, b, 1, 0); } return; }
  if (t >= T1 && t < T2) { /* hospital */
    // Keep exam lighting consistent even when the rescue began at night.
    const U=G3.obj.u;
    gl.uniform3fv(U.uL,[.31,.78,.54]);gl.uniform3fv(U.uLC,[.82,.79,.71]);
    gl.uniform3fv(U.uSky,[.43,.51,.56]);gl.uniform3fv(U.uGnd,[.2,.24,.26]);
    gl.uniform1f(U.uExp,1.08);
    const H = hospitalMeshes(), O = C.hosp, n = node(...R(O.x, O.y, O.z));
    part(H.room, n, 0, 0, 0, 0, 0, 0, 1, 1, 1); part(H.lights, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 1);
    PEOPLE_TINT = [.92, .89, .87];
    if (t < 12) {
      // Soft contact under the belly, scaled independently of the table.
      const radius=Math.min(54,$s.OP.size*.51);
      part(H.shadow,n,-250,93.43,0,0,0,0,radius,.23,radius*.74);
      const reach=sm(8.05,9.57,t),settle=sm(8.76,9.73,t),ease=sm(11.43,12,t);
      const size=$s.OP.size,small=size<19,arc=sm(9.65,11.46,t)*Math.PI*3;
      const center=70+sm(87,160,size)*12,spread=clamp(size*.26,11,19);
      let contact;
      const hands=sd=>{
        const wiping=sd===1,offset=wiping?size*.115*Math.sin(arc):0;
        const x=wiping?size*.09+offset:-spread;
        const z=wiping?Math.min(size,62)*(.025+.12*Math.cos(arc))-sm(72,160,size)*25:-size*.12;
        const top=93.6+size*(.067+.182*Math.sqrt(Math.max(.05,1-(x/(size*.5))**2-(z/(size*.41))**2)));
        if(wiping)contact=[center+z,top,x];
        if(small&&wiping)return {point:[lerp(29,center+z-13,reach),lerp(124,top+6.4+ease*7,settle),lerp(14,x+6,reach)],tilt:-.44,swab:true};
        return {point:[lerp(31,center+z,reach),lerp(126,Math.max(96,top+(wiping?3.7:2))+ease*7,settle),lerp(sd*14,x,reach)],tilt:-.14,pad:wiping};
      };
      const base=child(n,-250,0,-center,-Math.PI/2);
      const right=hands(1),left=hands(-1);
      const target=child(base,...contact).t;
      drawPerson(R,base,CREW.arielle,{
        target,attention:sm(8.06,8.46,t),
        bend:.17+(.49-.18*sm(78,155,size))*reach-.12*ease,turn:.04*Math.sin(arc),hands:sd=>sd>0?right:left,
        nod:-.095-.49*sm(8.14,9.22,t)+.025*Math.sin(arc),look:-.08*(1-reach)-.13*reach-.07*Math.sin(arc)
      },t);
      drawPerson(R,child(n,-370,0,-18,-.08),CREW.tech,{
        bend:.21,nod:-.31-.10*reach,look:.03+.10*reach,
        hands:sd=>({point:[27,91,sd*17],tilt:-.22})
      },t);
    } else {
      // The cut to the tank finds Arielle already at its rim, watching the swim.
      const follow=sm(12.2,15.9,t);
      drawPerson(R,child(n,300,0,284,Math.PI/2),CREW.arielle,{
        target:R($s.OP.x,$s.OP.y,$s.OP.z),attention:1,
        bend:.22+.11*follow,nod:-.36-.13*follow,look:lerp(.45,-.38,follow),
        hands:sd=>({point:[28,124,sd*20],tilt:-.25})
      },t);
    }
    PEOPLE_TINT = undefined;
    // Draw the water after the swimmer so submerged flippers are tinted.
    if(t<12)return;
    OCN.cutWater=()=>{
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      part(H.water, n, 0, 0, 0, 0, 0, 0, 1, 1, 1, [1, 1, 1], 0, .38); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    return;
  }
  const B = C.boat, bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  part(rib(), rn, 0, 0, 0, 0, 0, 0, 1, 1, 1);
  drawCrew(R, B, 0, t);
}
function drawCrew(R, B, leaving, t) {
  const bn = boatNode(B), rn = node(...R(...bn.t)); rn.R = bn.R;
  /* the driver stands at the console with both hands on the wheel */
  drawPerson(R, child(rn, -92, DECK, -4), CREW.driver, { bend: .12, armL: [.95, .75, .05], armR: [.85, .9, .05], look: leaving ? 0 : .45, nod: .05 }, t);
  if (leaving) { drawPerson(R, child(rn, 70, DECK, 10, -Math.PI / 2), CREW.rescuer, { armR: [2.7 + Math.sin(OCN.t * 6) * .25, .3, .3], armL: [.1, .2, 0], look: -.4 }, t); return; } /* waving goodbye */
  const s=slingPose(t,$s.OP.size);
  const reach=sm(3.22,4.39,t),after=sm(18.74,20.45,t),release=t>=T2;
  const active=release?1-after:reach;
  // The rescuer is braced at the rail before the camera moves in.
  const bend=lerp(.24,1.36-1.1*s.lift,active);
  const hands=sd=>{
    const wave=sd>0?sm(19.6,20.8,t):0;
    return {grip:active>.9,point:[lerp(35,s.near-52,active),lerp(75+57*wave,s.grip-DECK,active),
      sd*lerp(19+wave*(9+6*Math.sin(t*5)),s.span,active)],tilt:lerp(-.65+wave*2,-.52,active)};
  };
  drawPerson(R,child(rn,66,DECK,52,-Math.PI/2),CREW.rescuer,{
    legs:'kneel',bend,hands,nod:-.28+.19*bend,look:.09*Math.sin(t*1.3)
  },t);
  if(t>=4.4&&t<21.4){
    const drop=sm(18.66,19.35,t);
    drawSling(rn,{...s,y:s.y-drop*44});
  }
}
export const rescuing = () => !!CUT;
