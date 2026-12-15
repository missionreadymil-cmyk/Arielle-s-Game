/* First Tide - config.js
   Constants, shared helpers, nesting beaches, turtle species colours, local fauna, world geography (coastlines, banks, shelves, ridges, trenches, hotspots, named sites), regions and the species/life tables. */


export const $=i=>document.getElementById(i);
export const WW=360,XMIN=-360,XMAX=720,NEST=80,SHORE=1170,SURF=1300,FIN=2080,TAU=Math.PI*2,WAVE=5.5,K=.022;
export const rnd=(a,b)=>a+Math.random()*(b-a);
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const sstep=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export const angDiff=(a,b)=>((a-b+Math.PI)%TAU+TAU)%TAU-Math.PI;
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const hex3=(h,m)=>{const n=parseInt(h.slice(1),16);m=m||1;return [(n>>16)/255*m,(n>>8&255)/255*m,(n&255)/255*m]};

export const BEACHES=[
{id:'tortuguero',name:'Tortuguero',place:'Caribbean coast, Costa Rica',species:'Green turtle',season:'June to October',when:'Night',night:true,dark:.6,sand:'#55524c',sand2:'#3e3b37',D:{sky:['#7fb0cf','#d9e4e2'],sea:'#4d8a86'},hills:{h:300,col:'#1d3d22',col2:'#2f5a2a'},look:'Grey-black volcanic sand, heavy Caribbean surf, coconut palms and sea grape, rainforest wall behind.',veg:'#17351f',shell:'#252d28',lights:0,palms:1,crabs:8,birdEvery:8,bird:'Black vulture',birdCol:'#1b1b1b',mammal:'Coati',mamCol:'#86603a',mammals:1,fish:'Jack',fishN:5,shark:0,sib:12,wrack:9,logs:7,diff:1,sky:['#0b1d33','#1f4d63'],sea:'#1d5d6e',
 fact:'One of the most important green turtle nesting beaches in the Western Hemisphere. Its dark volcanic sand makes hatchlings harder to spot.',tip:'Dark sand hides you well. Keep moving toward the moonlit sea.'},
{id:'archie',name:'Archie Carr Refuge',place:'Atlantic coast, Florida, USA',species:'Loggerhead',season:'May to October',when:'Night',night:true,dark:.55,sand:'#dcc79c',sand2:'#c4aa7c',D:{sky:['#5da4d8','#d2e6ef'],sea:'#3f8f9c'},hills:{h:38,col:'#4b5e34',col2:'#7c7a46'},look:'Tan shelly barrier-island sand, sea-oat dunes, saw palmetto and sea grape scrub, condos behind the dunes.',veg:'#2b4a2a',shell:'#4a3424',lights:1,palms:0,crabs:9,birdEvery:9,bird:'Laughing gull',birdCol:'#e9e9e4',mammal:'Raccoon',mamCol:'#8c8577',mammals:2,fish:'Snapper',fishN:6,shark:0,sib:14,wrack:8,logs:5,diff:2,sky:['#121b33','#2a4c6b'],sea:'#1f5a72',
 fact:'One of the densest loggerhead nesting beaches on Earth. Bright coastal lights can lure hatchlings away from the sea, so nearby towns dim them during nesting season.',tip:'The warm lights behind you are a trap. The sea is the soft glow ahead.'},
{id:'raine',name:'Raine Island',place:'Great Barrier Reef, Australia',species:'Green turtle',season:'November to March',when:'Night',night:true,dark:.5,sand:'#f2ead8',sand2:'#ddd2ba',D:{sky:['#3a95d6','#c6e6f2'],sea:'#2fb6c2'},hills:{h:75,col:'#8f8673',col2:'#7d8f4a',rock:1},beachrock:1,look:'Bright white coral sand, beachrock slabs at the waterline, a low coral-limestone ledge with low herbs on top. No trees.',veg:'#5b6b3a',shell:'#22302a',lights:0,palms:0,crabs:11,birdEvery:5.5,bird:'Frigatebird',birdCol:'#151515',mammal:null,mamCol:'#000000',mammals:0,fish:'Reef shark',fishN:6,shark:1,sib:16,wrack:6,logs:4,diff:3,sky:['#0c1c36','#2b6a83'],sea:'#2a7a8c',
 fact:'The largest green turtle rookery in the world. Frigatebirds patrol the sky and reef sharks wait in the shallows.',tip:'Watch the sand for shadows. When one grows, change direction.'},
{id:'ostional',name:'Ostional',place:'Pacific coast, Costa Rica',species:'Olive ridley',season:'All year, busiest August to November',when:'Night',night:true,dark:.58,sand:'#615a52',sand2:'#4b453f',D:{sky:['#5aa2d6','#d6e6e8'],sea:'#2f86a6'},hills:{h:190,col:'#34482a',col2:'#6d6a3a'},head:{h:120,ext:260},look:'Long dark-grey Pacific beach, dry tropical forest hills behind, a rocky point at the end.',veg:'#24401f',shell:'#3a3a32',lights:0,palms:1,crabs:9,birdEvery:6.5,bird:'Black vulture',birdCol:'#1b1b1b',mammal:'Stray dog',mamCol:'#c39c66',mammals:1,fish:'Jack',fishN:6,shark:0,sib:24,wrack:7,logs:8,diff:2,sky:['#0d1a30','#2e4f5e'],sea:'#21566a',
 fact:'Famous for arribadas, when tens of thousands of olive ridleys come ashore over a few nights. Hatching all at once is the strategy: predators cannot catch everyone.',tip:'Stay close to your siblings. There is safety in numbers.'},
{id:'rancho',name:'Rancho Nuevo',place:'Gulf coast, Tamaulipas, Mexico',species:"Kemp's ridley",season:'April to July',when:'Morning',night:false,dark:0,sand:'#e6d2a4',sand2:'#d2bb88',N:{sky:['#0e1a30','#2c4a5e'],sea:'#1f5266',dark:.55},hills:{h:46,col:'#5d6b38',col2:'#8a8450'},look:'Pale wind-blown sand, low scrub-covered dunes, almost no buildings.',veg:'#6b7a3e',shell:'#4b4a3e',lights:0,palms:0,crabs:8,birdEvery:4.8,bird:'Laughing gull',birdCol:'#f2f2ee',mammal:'Coyote',mamCol:'#a08a68',mammals:1,fish:'Snapper',fishN:5,shark:0,sib:12,wrack:10,logs:5,diff:3,sky:['#6fb3d6','#cfe7ee'],sea:'#3aa6b0',
 fact:"The main nesting beach of the Kemp's ridley, the most endangered sea turtle. Adults nest in daylight, so everything on the beach can see you.",tip:'In daylight, seaweed is your best friend. Hop from cover to cover.'},
{id:'grande',name:'Grande Riviere',place:'North coast, Trinidad',species:'Leatherback',season:'March to August',when:'Night',night:true,dark:.6,sand:'#8c7c66',sand2:'#73654f',D:{sky:['#69a8d2','#d2e3e2'],sea:'#3d8a8c'},hills:{h:430,col:'#1a3b20',col2:'#2c5626'},head:{h:260,ext:430},look:'Steep grey-brown beach in a bay, forested headlands at each end, the Northern Range rainforest rising behind.',veg:'#173a22',shell:'#1d2226',lights:0,palms:1,crabs:8,birdEvery:8,bird:'Black vulture',birdCol:'#1b1b1b',mammal:'Stray dog',mamCol:'#6e4a30',mammals:2,fish:'Jack',fishN:5,shark:0,sib:12,wrack:7,logs:9,diff:2,big:1,sky:['#0b1b30','#244d55'],sea:'#1e5560',
 fact:'One of the densest leatherback nesting beaches in the world. Leatherbacks are the largest turtles alive, and their hatchlings are the biggest too.',tip:'You are bigger and stronger than other hatchlings, but easier to spot.'}
];

/* Hatchling colours by species: greens black above, white below with white margins; loggerheads brown;
   Kemp's ridleys jet black; olive ridleys dark grey; leatherbacks black with white ridges and mottled plastron. */
export const HATCH={
 'Green turtle':{shell:'#221d1b',rim:'#eeede6',plast:'#f4f3ee',skin:'#26211f',pale:'#f0efe9',edge:'#f3f2ec',mosaic:1},
 'Loggerhead':{shell:'#5a3d2a',rim:'#7a5a40',plast:'#b49872',skin:'#4a382b',pale:'#a88c68',edge:'#9a8064',ridged:1},
 'Olive ridley':{shell:'#2b2c2a',rim:'#4e4f4a',plast:'#55564f',skin:'#2c2d2b',pale:'#5e5f58',edge:'#74756c',ridged:1},
 "Kemp's ridley":{shell:'#1a1b1c',rim:'#3a3b3c',plast:'#2f3031',skin:'#1c1d1e',pale:'#3c3d3e',edge:'#5a5b5c',ridged:1},
 'Leatherback':{shell:'#141618',rim:'#e8e6de',plast:'#1a1c1e',skin:'#17191b',pale:'#d8d6ce',edge:'#e6e4dc',big:1,mottle:1}};
/* Local wildlife looks, per beach (field guides): crab species, surf fish, dogs */
export const CRABS={
 quadL:{n:'Atlantic ghost crab',body:'#e2d3aa',dorsal:'#d4c496',under:'#f2ead4',groove:'#b9a982',leg:'#e6d6a8',leg2:'#d0bc8c',claw:'#f6f1e2',horn:0},
 quadD:{n:'Atlantic ghost crab',body:'#a7a196',dorsal:'#97918a',under:'#dcd6c8',groove:'#77736a',leg:'#cbb994',leg2:'#b2a27e',claw:'#eee8d8',horn:0},
 painted:{n:'Painted ghost crab',body:'#d0562c',dorsal:'#bf4824',under:'#f2cfa8',groove:'#8e3418',leg:'#e27e3e',leg2:'#c9662e',claw:'#f4dcc0',horn:1,dots:'#ecc890'},
 gulf:{n:'Gulf ghost crab',body:'#a99c82',dorsal:'#988b72',under:'#e8decb',groove:'#776b56',leg:'#cfbb94',leg2:'#b8a47e',claw:'#f0e8d6',horn:0},
 horned:{n:'Horned ghost crab',body:'#d6cda6',dorsal:'#c4bb90',under:'#f2ecd6',groove:'#9e9470',leg:'#e2d6ae',leg2:'#ccc096',claw:'#f6f0de',horn:1}};
/* Juvenile colours once a turtle outgrows the hatchling stage (~20 cm): greens turn brown-tan with radiating streaks and a cream plastron,
   loggerheads reddish-brown, ridleys olive-grey, leatherbacks stay black with white spots */
export const JUV={
 'Green turtle':{shell:'#4a3a24',sun:'#b08a4a',rim:'#5a4a30',plast:'#ece2c0',skin:'#4a4234',pale:'#e6dcc0',edge:'#d8ccaa'},
 'Loggerhead':{shell:'#6e4224',sun:'#9a6030',rim:'#7e5030',plast:'#e0c07a',skin:'#7a5232',pale:'#dcc08a',edge:'#c8a474',ridged:1},
 'Olive ridley':{shell:'#4e5240',sun:'#6a6e54',rim:'#5a5e4a',plast:'#e4dcbc',skin:'#585c4c',pale:'#dcd6bc',edge:'#bcb8a0',ridged:1},
 "Kemp's ridley":{shell:'#545a50',sun:'#70766a',rim:'#60665a',plast:'#eee8d4',skin:'#5a5e56',pale:'#e6e0cc',edge:'#c6c2b0',ridged:1},
 'Leatherback':null};
export const FAUNA={tortuguero:{crabs:['quadD']},archie:{crabs:['quadL']},raine:{crabs:['horned'],frig:1},ostional:{crabs:['painted','gulf'],dog:['#c39c66','#8a6440']},
 rancho:{crabs:['quadL']},grande:{crabs:['quadD'],dog:['#6e4a30','#c08a52']}};

/* =================== CHAPTER 2: THE OPEN OCEAN =================== */
/* Scale: 1 local metre stands for 1 km of real ocean; 1 local unit = 1 cm. Depth is compressed logarithmically. */
export const UPD=11120;
export const ihash=(x,y)=>{let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967296};
export function vnoise(x,y){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),a=ihash(xi,yi),b=ihash(xi+1,yi),c=ihash(xi,yi+1),d=ihash(xi+1,yi+1);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
export function fbm2(x,y,o){let s=0,a=.5,f=1;for(let i=0;i<(o||4);i++){s+=a*vnoise(x*f+i*17,y*f-i*9);f*=2.03;a*=.5}return s/(1-Math.pow(.5,o||4))}
export function rngS(seed){let s=(seed>>>0)||1;return ()=>{s^=s<<13;s^=s>>>17;s^=s<<5;return (s>>>0)/4294967296}}
export const wrapLon=l=>((l+180)%360+360)%360-180;

/* simplified real coastlines (lon,lat pairs) */
export const LANDP=[
[-168,66,-163,70,-156,71.3,-141,69.6,-128,70,-110,68,-95,70,-85,69,-80,63,-77,60,-64,60,-61,56,-56,52,-60,47,-64,45,-66,44,-70,43,-70,41.6,-74,40.5,-76,38.5,-76,36.8,-75.5,35.2,-77.5,34.3,-79,33,-81,31.5,-81.2,29.5,-80.1,26.5,-80.4,25.1,-81.2,25.2,-82.7,27.8,-82.8,29.3,-84.3,30,-86.5,30.4,-89.6,30.2,-89.4,29,-91,29.3,-94,29.6,-97.2,27.8,-97.6,25.9,-97.7,22.5,-97.2,20.7,-96.1,19.2,-94.5,18.2,-92,18.6,-90.7,19.4,-90.4,21,-87.6,21.5,-86.8,20.5,-87.5,18.5,-88.3,16,-86.5,15.8,-84,15.8,-83.2,15,-83.6,11.5,-83.7,10.9,-83,10,-81.5,9,-79.5,9.6,-77.4,8.7,-77.9,7.2,-79.8,7.3,-80.5,8.2,-82,8.3,-83.6,9.2,-84.9,9.8,-85.7,10,-85.8,11,-86.9,12.5,-87.6,13.2,-91.4,13.9,-93.8,15.9,-96.5,15.7,-98.5,16.3,-101,17.3,-103.5,18.5,-105.6,20.4,-105.2,21.9,-106.4,23.5,-108.8,25.4,-111,27.9,-112.8,31.4,-114.7,31.8,-114.4,30.2,-112.5,27.5,-110.3,24,-109.5,23.2,-110.3,23.4,-112.1,24.8,-114.3,27.9,-115.4,30,-117.1,32.5,-118.5,34,-120.6,34.6,-122.5,37.5,-123.8,39.5,-124.3,42,-124,46,-124.7,48.4,-123,49,-127,50.5,-130.5,54.5,-133,57.5,-137,59,-141,60,-146,60.8,-151,59.5,-154,57.5,-158,56.6,-164,54.7,-161.5,58.5,-165.4,60.7,-164.8,63,-168,66],
[-77.4,8.7,-75.5,10.6,-71.6,12.4,-71.8,11,-70,12.2,-67.5,10.6,-64,10.7,-61.9,10.7,-60,8.5,-57,6,-52,5,-50,1.8,-49.5,-.2,-44.5,-2.3,-40,-2.8,-35.2,-5.4,-34.8,-7.5,-35.5,-9.5,-37.2,-11.4,-39,-13.5,-39.2,-17.7,-40.5,-21,-42,-23,-44.5,-23.3,-48.6,-26.5,-48.6,-28.5,-50.8,-31,-53.4,-33.7,-55,-35,-57.2,-35.3,-56.7,-36.5,-58,-38.6,-62.3,-38.8,-62.4,-41,-65,-41.1,-63.8,-42.3,-65.3,-45,-67.5,-46.5,-65.8,-47.8,-69,-51.3,-68.4,-52.4,-70,-53,-72,-54.5,-74.5,-52.5,-75.5,-48,-74,-44,-73.5,-40,-73.4,-37,-71.5,-32.5,-71.5,-28,-70.4,-23.5,-70.2,-18.5,-71.4,-17.6,-75.2,-15.3,-76.4,-13.3,-77.8,-11,-79.5,-7.5,-81.2,-5.9,-81,-4.3,-80,-2.5,-80.9,-1.4,-80,.8,-78.7,1.8,-77.4,4,-77.3,6.5,-77.9,7.2],
[-61.92,10.05,-61.5,10.07,-60.95,10.15,-61,10.72,-61.6,10.8,-61.9,10.7],
[-84.9,21.9,-82,23.1,-80,23,-77,21.7,-74.1,20.2,-77.7,19.8,-78.5,21.4,-81,21.7],[-74.4,18.4,-72.8,19.9,-69.9,19.6,-68.3,18.6,-70,18.2,-72.8,18.1],[-78.3,18.4,-76.2,18.2,-76.8,17.8,-78.2,18.2],[-67.2,18.5,-65.6,18.3,-65.8,18,-67.2,18],
[-73,78,-60,82,-30,83.5,-18,81,-20,75,-22,70,-27,68.5,-34,66,-40,65,-43,60,-48,61,-51,64,-53,67,-55,70.5,-58,75.5,-66,76.5],
[-24,65.5,-22,66.4,-16,66.5,-13.5,65.2,-15,64.3,-18.8,63.4,-22.5,63.8],
[-9.5,37,-8.9,38.7,-9.4,39.4,-8.8,42,-9.3,43,-7.7,43.7,-1.5,43.4,-1.2,46,-2.2,47.2,-4.5,48.4,-1.6,48.7,-1.2,49.4,1.5,50.1,1.6,50.9,4.2,51.4,4.7,52.9,7,53.5,8.6,53.9,8.6,55.5,8.1,56.9,10.5,57.6,10.5,59,5.5,58.5,5,61,7,62.8,10.5,64.5,14,67.5,17,69,20,70,25,71,31,70,33,69,41,67,44,68.5,53,68.5,59,69.5,68,73,73,72,80,73,87,75,97,76,104,77.5,113,74,128,73,140,72.5,152,71,160,69.7,170,70,180,68.5,180,65,178,64.5,172,61,163,60,162,57.5,160,53,156.7,51,155,55,156,59,151,59.3,143,59.3,137,54,141,52,140.5,48,135,43.3,130,42.5,129.4,40.5,129.4,35.5,126.4,34.5,126.6,37.5,125,39.6,121.5,39,121,37.6,122.5,37,119,35,120.9,32,121.9,30,120.4,27.1,117.5,23.5,113.5,22.2,110.5,21.2,108.4,21.6,105.8,19,106.7,17.3,108.9,15.3,109.2,11.6,106.8,10.3,104.8,8.7,105,10.5,103.5,10.6,101,12.6,100,13.5,99.2,10.3,100.4,7.3,101.5,6.9,103.4,4.8,104.2,1.4,103.4,1.3,101.3,2.8,100.4,5.3,98.4,7.9,98.6,10,98.2,13.2,97.6,16.5,95.3,15.8,94.3,16,94.2,18.7,92.4,20.7,91.9,22.5,89.8,21.8,86.9,21,85,19.4,82.3,16.6,80.3,15.8,80.2,13.2,79.9,10.3,77.6,8.1,76.4,9.5,75,12.5,73.4,16,72.8,19,72.7,21.1,70,22.4,68.8,23.7,66.7,25.3,61.5,25.2,57.3,25.8,56.3,27.2,56.4,24.9,58.8,23.5,59.8,22.4,57.8,19,55.4,17.6,52.2,15.6,48.7,13.9,45,12.8,43.3,12.7,42.7,15.7,40.9,19.5,38.5,23.6,35.2,28,34.9,29.5,34.2,31.3,35,33,35.9,35.5,36.2,36.6,32,36.2,30,36.2,28,36.7,26.5,38.4,26.3,40,28.9,41,26,40.8,23.8,40.6,22.9,40.3,23.5,38,22.2,36.5,21.1,37.8,20.2,39.6,19.4,41.8,16,43.5,13.6,45.6,12.3,45.3,13.7,43.6,16,41.4,18.5,40.1,16.5,39,15.6,38,15.9,40,14,40.8,12.4,41.8,10.5,42.9,8.7,44.4,6.5,43.1,4.5,43.5,3.1,43,3.2,41.9,.9,41,-.3,39.5,.2,38.7,-.7,37.6,-2.1,36.7,-4.4,36.7,-5.6,36,-6.3,36.8,-7.4,37.2,-8.9,37],
[-5.7,50,-3,50.6,1.4,51.2,1.7,52.7,.2,53.5,-1.3,54.9,-1.8,57.6,-3.1,58.6,-5,58.6,-6.2,56.8,-5.6,55.3,-3,54.8,-3,53.5,-4.6,52.8,-5.3,51.7,-3.2,51.4],[-10,51.6,-6,52.2,-6,53.9,-5.6,55,-7.6,55.3,-10,54.2],
[32.5,29.9,33.5,27.5,35.5,24,37.2,21,38.5,18,39.7,15.3,41.7,13.3,43.3,11.9,44.8,10.4,47.5,11.1,51.2,11.8,51.1,10.4,50.8,9.3,49,6,47.9,4.5,46,2,44,-1,41.5,-2,40.1,-3.3,39.2,-5,39.2,-7.6,39.7,-10,40.5,-11,40.6,-15,39,-17,36.8,-18.8,35.3,-21,35.5,-24,32.9,-25.9,32.6,-28.6,31,-29.9,29.3,-31.6,27.5,-33.2,25.6,-33.9,23,-34,20,-34.8,18.4,-34.1,18.3,-32.6,17.2,-29,15.2,-27,14.5,-23,13.5,-20.9,11.8,-17.8,11.7,-16,12.4,-13.2,13.6,-11.5,12.3,-6.1,9.2,-.8,8.8,1.5,9.7,3.8,8.7,4.6,9.4,6.4,9.9,3.8,8.5,4.5,5.9,4.3,4.5,6.3,3,6.3,1.1,5.9,-1.9,4.8,-4,5.2,-7.5,4.4,-9,5,-11,6.8,-12.9,7.8,-13.3,9.5,-15,10.8,-16.7,12.3,-17.2,14.8,-16.5,16.2,-16.3,19.5,-17,21,-16,23.5,-14.6,25.8,-13.2,27.6,-10,29.7,-9.7,31.5,-8.3,33.4,-6.8,34.1,-5.9,35.8,-2.2,35.1,1,36.5,5,36.9,8.6,37,10.3,37.3,11,36.9,10.4,35.7,11.1,35.1,10.1,34.2,11.5,33.1,15.3,32.3,15.7,31.5,19.1,30.3,20.1,31,20,32.4,23,32.5,25,31.6,29,30.9,31.3,31.5,32.3,31.3],
[44,-25,47.1,-25,49.6,-15.5,49.3,-12,47.9,-13.5,44.3,-16.8,43.3,-22.2],[79.8,6.2,81.9,7.3,80.3,9.8,79.7,8],
[130,31.2,131.4,31.4,132,33.8,135,33.5,136.9,34.3,138.8,34.6,140.9,35.7,141,38.3,141.5,40.5,141.4,43,145.3,43.3,144.4,44.1,141.9,45.5,141.3,43.2,140,42,140,40.5,139.7,38.5,136.9,37.1,133,35.5,130.9,34.3,129.7,33.2],
[120.2,22.6,121,22,121.9,25,121.3,25.2,120.1,23.8],[120.6,18.5,122.3,18.4,122,16.9,124.2,13.9,123.5,12.6,125.6,11.2,126.6,7.3,125.4,5.6,123.5,7.8,122,6.9,121.9,7.6,123.3,9.7,122.4,10.8,121.9,13,120.6,14.5,119.8,16.4],
[109.5,1.8,110.4,-1.6,111.9,-3.5,114.5,-3.6,116.4,-3,116,-1.5,118,1,119,5,117.2,7,115.4,5.1,113.9,4.6,111.4,2.3],[95.3,5.6,97.5,5.2,100.4,2.2,103.6,-1.3,106,-3,105.9,-5.8,104.5,-5.9,102.3,-4,101,-2.5,99,.3,97,2.9],
[105.2,-6.8,108.3,-6.2,111,-6.4,114.4,-7.7,114.5,-8.7,111,-8.2,106.4,-7.4],[119.5,-5.5,120.5,-2.9,121,-1,123.3,-.9,125,1.5,124.4,.5,120.5,.5,119.6,-1,118.8,-3.1],
[131,-1.2,135,-3.3,138,-1.6,141,-2.6,145.8,-4.9,147.5,-6,148.5,-8.7,150.6,-10.6,147,-10.1,144,-7.6,143.3,-9.2,141,-9.1,138.9,-8.3,137.7,-5.2,134.2,-3.9,132.5,-2.6],
[113.4,-22,114,-26,115,-29.5,115,-33.6,117.9,-35.1,123.6,-33.9,129,-31.7,134.2,-32.5,137.8,-35.6,140,-37.4,143.5,-38.8,146.4,-39.1,150,-37.5,150.2,-35.7,153.2,-30.6,153.6,-28.2,153,-25.2,150.8,-22.6,149.2,-21.1,146.3,-19,145.4,-16,145.2,-14.8,143.5,-12.9,142.5,-10.7,141.6,-12.8,141.5,-16.4,140.7,-17.5,139.3,-17.4,135.9,-15,136.8,-12.2,132.6,-11.5,130.1,-12.9,129,-14.9,126.1,-14.2,124.4,-16.4,122.2,-18.2,119,-20,116.7,-20.6],
[144.6,-40.7,148.3,-40.9,148,-43.2,146,-43.6,145,-42],
[172.7,-34.4,174.5,-36,175.8,-36.8,178.5,-37.7,177,-39.3,174.6,-41.3,174.9,-39,173.8,-39.2,174.6,-37],[172.7,-40.5,174.3,-41.5,173,-43.8,171.2,-44.5,169,-46.6,166.5,-46,168.3,-44,170.8,-42.7],
[-180,-78,-160,-78,-130,-74,-100,-73,-75,-71,-65,-66,-57,-63,-58,-64.5,-60,-74,-30,-75,0,-70,30,-69.5,50,-66,70,-68,90,-66.5,110,-66,140,-66.5,165,-71,160,-77,180,-78,180,-90,-180,-90],
[-155.9,20.2,-155,19.7,-154.8,19.5,-155.6,18.9,-155.9,19.1],[-156.7,21,-156,20.95,-156,20.6,-156.6,20.6],[-158.3,21.6,-157.7,21.5,-157.7,21.25,-158.2,21.3],
[-91.6,.1,-90.8,-.2,-90.9,-1,-91.4,-.9],[-90.55,-.5,-90.2,-.6,-90.3,-.8,-90.5,-.75],[-64.9,32.4,-64.65,32.38,-64.7,32.25,-64.88,32.27]
];
/* shallow banks (capped very shallow) and wide continental shelves */
export const BANKS=[[-79.3,25.8,-77.8,25.5,-76,23.8,-75.3,22,-77.8,22.2,-79.5,23.4,-79.2,24.6],[-79,27.2,-77.2,26.9,-77.6,26.4,-79,26.6],[-82.9,24.4,-80.2,25,-80.6,25.6,-81.8,25.8,-82.9,25.1],
 [142.6,-10.6,144.4,-10.6,145.6,-14,147,-16.6,148.7,-18.5,150.7,-20.2,152.7,-21.5,153.4,-24,151.8,-24.1,149.5,-22.3,147.5,-20.4,146.2,-18.8,145.3,-16.4,145,-14.5,143.4,-12.6],
 [-88.4,15.9,-87.6,16.3,-87.4,18.5,-86.8,21.3,-87.4,21.5,-88.3,18.5],[72.5,7.2,73.8,7.2,73.6,-.8,72.8,-.8],[-83.5,16,-79.5,16,-78,14.5,-82,12.5,-83.5,12.5]];
export const SHELVES=[[99,7,105,10,109,11,111,3,117,-3,114,-5,106,-6,104,-3,103,1],[-65,-38,-56,-38,-58,-46,-60,-52,-66,-55,-68,-52,-66,-46],[-3,56,8,57.5,9,54,4,51.5,1,51,-2,54],[-53,47,-49,44,-50,42.5,-54,44],
 [119,40,126,37,128,32,124,28,121,28,120,32],[130,-9,141,-9,141,-11,136,-12,130,-11],[-92,22,-87,22,-87,20,-90.5,21],[-84.5,30,-83,30,-81.5,26,-83.5,25.5,-85.5,28.5],[-98,26,-94,29,-89,29.5,-91,28,-97,25]];
export const RIDGES=[[[-15,-55],[-13,-40],[-14,-25],[-13,-10],[-17,0],[-25,8],[-37,10],[-45,15],[-45,24],[-40,32],[-31,38],[-28,45],[-29,52],[-33,57],[-25,63]],
 [[-115,-50],[-112,-30],[-110,-15],[-104,0],[-107,10],[-108,20]],[[30,-45],[57,-35],[65,-25],[68,-10],[60,5],[52,13]],[[78,-45],[100,-48],[130,-52],[150,-58],[180,-62]],[[-180,-62],[-150,-60],[-120,-55],[-115,-50]]];
export const TRENCHES=[[[142,11],[145,13],[147,17],[146.5,22]],[[-68,19.7],[-62,19.5]],[[-82,-5],[-78,-10],[-73,-20],[-72,-30],[-74,-40]],[[143,34],[144.5,39],[147,43],[154,47]],[[-180,51],[-170,51.5],[-160,53],[-150,56]],
 [[-174,-15],[-175,-23],[-177,-32]],[[95,2],[102,-7],[110,-10],[118,-11]],[[-105,17],[-92,13.5],[-86,11]]];
export const HOTSPOTS=[[-155.3,19.4,3],[-157,21,2.5],[-161,22.5,2],[-166,24,2],[-170,26,2],[-91,-.5,3],[-28,38.5,2.5],[-16,28.3,2.5],[-24,15.5,2],[-64.8,32.3,1.5],[-149.5,-17.6,2.5],[55.5,-21.1,2],[-130,45.9,1.5],[-61.6,12.3,1],[-18,64,3],[-80,-33.6,1.5],[-109.4,-27.1,1.5]];
export const NAMED=[
 {n:'SS Yongala wreck',t:'wreck',lat:-19.30,lon:147.62,f:'Sank in a 1911 cyclone; now one of the richest wreck reefs in the world, visited by turtles and sea snakes.'},
 {n:'Atocha wreck site',t:'wreck',lat:24.53,lon:-82.33,f:'A Spanish treasure galleon lost in a 1622 hurricane near the Florida Keys.'},
 {n:'RMS Rhone wreck',t:'wreck',lat:18.37,lon:-64.54,f:'A mail ship wrecked in an 1867 hurricane in the British Virgin Islands.'},
 {n:'SS Thistlegorm wreck',t:'wreck',lat:27.81,lon:33.92,f:'A British cargo ship sunk in 1941 in the Red Sea, still full of trucks and motorbikes.'},
 {n:'Titanic wreck',t:'wreck',lat:41.73,lon:-49.95,f:'Lies about 3,800 m down, far too deep for a turtle to visit.'},
 {n:'Hawaiian hotspot',t:'volcano',lat:19.2,lon:-155.4,f:'The volcanic hotspot that has built the Hawaiian islands over millions of years.'},
 {n:"Kick 'em Jenny submarine volcano",t:'volcano',lat:12.30,lon:-61.64,f:'The most active underwater volcano in the Caribbean.'},
 {n:'Axial Seamount',t:'volcano',lat:45.95,lon:-130.0,f:'An active undersea volcano on the Juan de Fuca Ridge.'},
 {n:'Challenger Deep (Mariana Trench)',t:'trench',lat:11.35,lon:142.2,f:'The deepest known point in the ocean, nearly 11,000 m down.'},
 {n:'Puerto Rico Trench',t:'trench',lat:19.7,lon:-66.5,f:'The deepest part of the Atlantic Ocean, over 8,000 m.'},
 {n:'Great Blue Hole',t:'cave',lat:17.32,lon:-87.53,f:'A giant marine sinkhole on Lighthouse Reef, Belize.'},
];
export const BEACH_GEO={tortuguero:[10.62,-83.38,'Tortuguero'],archie:[27.85,-80.2,'Archie Carr Refuge'],raine:[-11.6,144.3,'Raine Island'],ostional:[9.92,-85.9,'Ostional'],rancho:[23.18,-97.45,'Rancho Nuevo'],grande:[10.95,-61.05,'Grande Riviere']};
export const REEF_BOX=[[-98,-59,9,28],[142,154,-25,-9],[32,44,12,30],[95,155,-11,20],[72,74,-1,8],[-162,-154,18,23],[-92,-77,-2,12],[150,180,-25,-5],[-180,-140,-25,-5],[38,60,-26,-3]];
export const KELP_BOX=[[-126,-114,27,42],[12,20,-36,-28],[-76,-64,-56,-38],[140,152,-44,-32],[166,179,-47,-34],[-10,12,50,64],[-72,-60,41,47]];
export const SARG_BOX=[[-75,-35,20,38,1],[-81,-60,25,40,.6],[-98,-60,10,28,.5],[-60,-15,2,15,.45]];
export const inBox=(L,lat,lon)=>L.some(b=>lon>=b[0]&&lon<=b[1]&&lat>=b[2]&&lat<=b[3]);
export const REGIONS={
 gulfmex:{n:'Gulf of Mexico',f:"Kemp's ridley hatchlings from Rancho Nuevo spend their early years drifting in the Gulf's floating seaweed."},
 carib:{n:'Caribbean Sea',f:'Warm, clear water with coral reefs, seagrass meadows and the second-largest barrier reef in the world off Belize.'},
 sargasso:{n:'Sargasso Sea',f:'The only sea with no coastline. Its floating golden sargassum is a nursery for young loggerheads and green turtles.'},
 med:{n:'Mediterranean Sea',f:'Loggerheads and green turtles nest on its eastern beaches and feed among Posidonia seagrass.'},
 red:{n:'Red Sea',f:'Some of the most heat-tolerant coral reefs on Earth, with many fish found nowhere else.'},
 natl:{n:'North Atlantic',f:'Cold, food-rich water. Leatherbacks travel here to feast on jellyfish.'},
 tatl:{n:'Tropical Atlantic',f:'The trade winds push warm surface water west toward the Caribbean.'},
 satl:{n:'South Atlantic',f:'The Brazil Current carries warm water south along South America.'},
 gbr:{n:'Great Barrier Reef & Coral Sea',f:'The largest coral reef system on Earth, home to six of the seven sea turtle species.'},
 ctri:{n:'Coral Triangle',f:'The richest marine area on the planet, with over 600 kinds of reef-building coral.'},
 haw:{n:'Hawaiian Islands',f:'Green turtles (honu) graze on algae along these volcanic shores.'},
 cali:{n:'California Current',f:'Cold, upwelling water feeds giant kelp forests that grow up to half a metre a day.'},
 etpac:{n:'Eastern Tropical Pacific',f:'Olive ridleys from Costa Rica roam this ocean; hammerheads gather around its islands.'},
 indo:{n:'Indian Ocean',f:'Monsoon winds reverse its currents twice a year.'},
 wpac:{n:'Western Pacific',f:'The Kuroshio Current, the Pacific twin of the Gulf Stream, flows past Japan.'},
 npac:{n:'North Pacific',f:'Loggerheads from Japan cross this whole ocean to feed off Mexico.'},
 spac:{n:'South Pacific',f:'Thousands of islands and atolls are scattered across its vast blue.'},
 south:{n:'Southern Ocean',f:'Freezing water too cold for sea turtles, ruled by krill, seals and whales.'},
 arctic:{n:'Arctic Ocean',f:'Far too cold for turtles. Even leatherbacks rarely come this far north.'},
 open:{n:'Open ocean',f:'Most of the ocean is deep blue water far from any coast.'}};

/* ---------- sea life: species and where they live ---------- */
export const SPECIES={
 queenangel:{n:'Queen angelfish',t:'fish',L:38,sh:'disc',c:['#2b6cb8','#f5c518','#f5c518'],tl:'#f5c518',p:'angel',h:'reef'},
 bluetang:{n:'Blue tang',t:'fish',L:22,sh:'disc',c:['#2c58c9','#3a6fe0','#f2ecd0'],tl:'#2448b0',fc:'#2448b0',p:'tang',h:'reef',s:12},
 sgtmajor:{n:'Sergeant major',t:'fish',L:16,sh:'disc',c:['#e6d24a','#eef0ec','#d8cc68'],p:'bars',h:'reef',s:16},
 stoplight:{n:'Stoplight parrotfish',t:'fish',L:45,sh:'fusi',c:['#1f9a7a','#5ac0a0','#f0a040'],p:'parrot',h:'reef'},
 frgrunt:{n:'French grunt',t:'fish',L:25,sh:'fusi',c:['#f0c030','#f6d860','#e8b830'],p:'hstripes',h:'reef',s:20},
 yellowtail:{n:'Yellowtail snapper',t:'fish',L:45,sh:'fusi',c:['#7a92b4','#eef0f2','#f2cf2a'],p:'ysnap',h:'reef',s:10},
 barracuda:{n:'Great barracuda',t:'fish',L:140,sh:'elong',c:['#6f8a90','#e3e9ea','#40505a'],p:'barra',h:'pel',d:1},
 nurse:{n:'Nurse shark',t:'shark',L:250,c:['#9a7c52','#c9b38c'],k:'nurse',h:'floor'},
 carreef:{n:'Caribbean reef shark',t:'shark',L:220,c:['#7b8288','#e8e8e2'],k:'reef',h:'reef',d:1},
 eagleray:{n:'Spotted eagle ray',t:'ray',L:200,c:['#2b3440','#f4f4f2'],k:'eagle',h:'reef'},
 gmoray:{n:'Green moray',t:'eel',L:180,c:['#4f7a2e','#6a8a3c'],k:'moray',h:'floor',d:1},
 lionfish:{n:'Red lionfish',t:'fish',L:35,sh:'lion',c:['#a8342a','#f1e6dc','#b84a3a'],p:'lion',h:'reef'},
 moonjelly:{n:'Moon jelly',t:'jelly',L:25,c:['#e6e2f0'],k:'moon',h:'pel',e:1},
 dolphin:{n:'Common bottlenose dolphin',t:'dolphin',L:280,c:['#6e7984','#dde1e4'],k:'bottle',h:'pel',s:5},
 stingray:{n:'Southern stingray',t:'ray',L:150,c:['#6d6250','#efe8dc'],k:'sting',h:'floor'},
 sargfish:{n:'Sargassumfish',t:'fish',L:15,sh:'frog',c:['#a8853a','#d9b860','#8a6a2a'],p:'sarg',h:'sarg'},
 trigger:{n:'Juvenile triggerfish',t:'fish',L:8,sh:'disc',c:['#6d7f4a','#c8c49a','#6d7f4a'],p:'mottle',h:'sarg',s:6},
 flyingfish:{n:'Flying fish',t:'fish',L:28,sh:'flying',c:['#1f3a78','#eef2f6','#4a6aa0'],p:'flying',h:'surfz',s:10},
 mahi:{n:'Mahi-mahi',t:'fish',L:120,sh:'mahi',c:['#22966a','#ead43a','#2a7ac8'],tl:'#e8c83a',p:'mahi',h:'pel',d:1},
 manowar:{n:"Portuguese man o' war",t:'jelly',L:25,c:['#6a7de8'],k:'mow',h:'surf',e:1},
 sshrimp:{n:'Sargassum shrimp',t:'shrimp',L:3,c:['#c9a24a'],h:'sarg',e:1,s:8},
 ytuna:{n:'Yellowfin tuna',t:'fish',L:150,sh:'fusi',c:['#1a2c58','#dfe5ea','#f2cf2a'],p:'tuna',finlets:'#f2cf2a',h:'pel',s:6},
 humpback:{n:'Humpback whale (North Atlantic)',t:'whale',L:1400,c:['#2a2f36','#e4e4e0'],k:'humpN',h:'pel'},
 bluesh:{n:'Blue shark',t:'shark',L:300,c:['#2f5aa8','#f0f2f5'],k:'blue',h:'pel',d:1},
 cod:{n:'Atlantic cod',t:'fish',L:90,sh:'fusi',c:['#7e7a4c','#e7e2cc','#6a6440'],p:'cod',barbel:1,h:'cold',s:6},
 mackerel:{n:'Atlantic mackerel',t:'fish',L:35,sh:'fusi',c:['#2a6a70','#e6eef0','#2a6a70'],p:'mack',h:'pel',s:24},
 lionsmane:{n:"Lion's mane jelly",t:'jelly',L:60,c:['#c96a3a'],k:'lion',h:'pel',e:1},
 basking:{n:'Basking shark',t:'shark',L:800,c:['#5a5d60','#8e9194'],k:'basking',h:'pel'},
 chromis:{n:'Mediterranean damselfish',t:'fish',L:12,sh:'disc',c:['#2e3446','#4a5068','#2e3446'],p:'scales',h:'reef',s:24},
 grouper:{n:'Dusky grouper',t:'fish',L:100,sh:'fusi',c:['#4e3a2c','#9a7a58','#3e2e24'],p:'blotch',h:'reef'},
 mauve:{n:'Mauve stinger',t:'jelly',L:10,c:['#d080c8'],k:'moon',h:'pel',e:1},
 hammer:{n:'Scalloped hammerhead',t:'shark',L:330,c:['#77808a','#e9eae6'],k:'hammer',h:'pel',d:1,s:4},
 anthias:{n:'Sea goldie (anthias)',t:'fish',L:12,sh:'fusi',c:['#f2852e','#f8b070','#f07a2a'],p:'anthias',h:'reef',s:30},
 clown:{n:'Clownfish',t:'fish',L:10,sh:'fusi',c:['#f26a1a','#f6904a','#f26a1a'],p:'clown',h:'reef',s:3},
 napoleon:{n:'Humphead wrasse',t:'fish',L:180,sh:'fusi',c:['#2f7f7a','#62a8a0','#2f7f7a'],p:'wrasse',h:'reef'},
 wtreef:{n:'Whitetip reef shark',t:'shark',L:160,c:['#7f868c','#ececea'],k:'whitetip',h:'reef',d:1},
 btreef:{n:'Blacktip reef shark',t:'shark',L:160,c:['#8f8b80','#efefea'],k:'blacktip',h:'reef',d:1},
 regal:{n:'Regal angelfish',t:'fish',L:25,sh:'disc',c:['#f2b22a','#4a5aa8','#f2b22a'],p:'regal',h:'reef'},
 bluespot:{n:'Blue-spotted stingray',t:'ray',L:35,c:['#b8925a','#efe6d6'],k:'bluespot',h:'floor'},
 whaleshark:{n:'Whale shark',t:'shark',L:1000,c:['#3a4a5a','#e6e8ea'],k:'whale',h:'pel'},
 manta:{n:'Manta ray',t:'ray',L:450,c:['#1d2228','#f2f2ef'],k:'manta',h:'pel'},
 idol:{n:'Moorish idol',t:'fish',L:22,sh:'idol',c:['#f2ecd0','#f5f2e8','#f2d03a'],p:'idol',h:'reef',s:3},
 tiger:{n:'Tiger shark',t:'shark',L:420,c:['#6f6a5a','#ece9e0'],k:'tiger',h:'pel',d:1},
 spinner:{n:'Spinner dolphin',t:'dolphin',L:200,c:['#3c444c','#eceeee'],k:'spinner',h:'pel',s:8},
 bumphead:{n:'Bumphead parrotfish',t:'fish',L:130,sh:'fusi',c:['#3e5a52','#6a8a80','#3e5a52'],p:'bump',h:'reef',s:5},
 gtrevally:{n:'Giant trevally',t:'fish',L:150,sh:'fusi',c:['#5a6670','#d8dee2','#3a4048'],p:'solid',h:'reef',d:1},
 seakrait:{n:'Banded sea krait',t:'eel',L:120,c:['#7aa0c8','#1a1a1a'],k:'krait',h:'reef'},
 adultgreen:{n:'Adult green turtle',t:'turtle',L:100,c:['#5a5a3a'],h:'reef',H:{shell:'#4e4a30',sun:'#a8884a',rim:'#5e5a3a',plast:'#e2d08e',skin:'#55503e',pale:'#d8cc9c',edge:'#c8bc90',beak:'#6a6450'}},
 dugong:{n:'Dugong',t:'dugong',L:280,c:['#8a8478','#a8a296'],h:'floor'},
 boxjelly:{n:'Box jellyfish',t:'jelly',L:20,c:['#cfe8f0'],k:'box',h:'pel',e:1},
 ytang:{n:'Yellow tang',t:'fish',L:18,sh:'disc',c:['#f7d61a','#f8e050','#f7d61a'],p:'ytang',h:'reef',s:12},
 cleanerwrasse:{n:'Bluestreak cleaner wrasse',t:'fish',L:10,sh:'fusi',c:['#2f6ad0','#eef2f6','#141414'],p:'cleaner',h:'station',s:5},
 cleanergoby:{n:'Neon goby',t:'fish',L:5,sh:'fusi',c:['#16181a','#2a2e30','#141414'],p:'neongoby',h:'station',s:6},
 cleantang:{n:'Yellow tang (cleaner)',t:'fish',L:18,sh:'disc',c:['#f7d61a','#f8e050','#f7d61a'],p:'ytang',h:'station',s:6},
 humu:{n:'Reef triggerfish (humuhumunukunukuāpuaʻa)',t:'fish',L:25,sh:'disc',c:['#c8b88a','#f2ece0','#c8b88a'],p:'humu',h:'reef'},
 garibaldi:{n:'Garibaldi',t:'fish',L:30,sh:'disc',c:['#f2661a','#f57a2a','#f2661a'],p:'solid',h:'kelp'},
 sealion:{n:'California sea lion',t:'sealion',L:220,c:['#5a4430','#7a5e42'],h:'pel',d:1},
 leopardsh:{n:'Leopard shark',t:'shark',L:150,c:['#8a8070','#ece6d8'],k:'leopard',h:'floor'},
 sardine:{n:'Pacific sardine',t:'fish',L:20,sh:'fusi',c:['#2e6488','#eef2f4','#3a6a8a'],p:'sardine',h:'pel',s:40},
 kingangel:{n:'King angelfish',t:'fish',L:35,sh:'disc',c:['#1c3460','#2a4a80','#f2c21a'],tl:'#f2c21a',fc:'#1c3460',p:'kingangel',h:'reef'},
 galsealion:{n:'Galápagos sea lion',t:'sealion',L:200,c:['#7a6450','#9a8468'],h:'pel'},
 ytsurg:{n:'Yellowtail surgeonfish',t:'fish',L:40,sh:'disc',c:['#3a4048','#5a6068','#2a2e34'],tl:'#f2d23a',p:'tang',h:'reef',s:20},
 orca:{n:'Orca',t:'dolphin',L:700,c:['#0e0e10','#f4f4f2'],k:'orca',h:'pel',d:1},
 krill:{n:'Antarctic krill',t:'shrimp',L:5,c:['#e0705a'],h:'pel',e:1,s:30},
 toothfish:{n:'Antarctic toothfish',t:'fish',L:170,sh:'fusi',c:['#4a4a52','#7a7a82','#4a4a52'],p:'solid',h:'deep'},
 leopardseal:{n:'Leopard seal',t:'sealion',L:330,c:['#5a5e66','#bcbfc4'],h:'pel',d:1},
 salmon:{n:'Chinook salmon',t:'fish',L:90,sh:'fusi',c:['#4a5a6a','#e6eaee','#4a5a6a'],p:'spots',h:'pel',s:6},
 lantern:{n:'Lanternfish',t:'fish',L:8,sh:'fusi',c:['#22283a','#8a94a8','#2a3040'],p:'lantern',h:'deep',s:30},
 angler:{n:'Deep-sea anglerfish',t:'fish',L:20,sh:'frog',c:['#1a1a1e','#2a2a30','#1a1a1e'],p:'solid',h:'deep'},
 oceanicwt:{n:'Oceanic whitetip shark',t:'shark',L:300,c:['#7a7f82','#ecece8'],k:'oceanic',h:'pel',d:1},
 salp:{n:'Salp chain',t:'jelly',L:30,c:['#d8eef0'],k:'salp',h:'pel',e:1},
 plastic:{n:'Plastic bag',t:'plastic',L:30,c:['#f2f4f6'],h:'surf',bad:1},
 amberjack:{n:'Japanese amberjack',t:'fish',L:100,sh:'fusi',c:['#5a6a78','#e6eaee','#d8c84a'],p:'ystripe',h:'pel',s:8},
 bftuna:{n:'Pacific bluefin tuna',t:'fish',L:200,sh:'fusi',c:['#141f40','#e2e6ea','#3a4458'],p:'tuna',finlets:'#e8c83a',h:'pel',s:5},
 herring:{n:'Atlantic herring',t:'fish',L:30,sh:'fusi',c:['#3a5a7a','#e9eef2','#3a5a7a'],p:'solid',h:'cold',s:40},
 porpoise:{n:'Harbor porpoise',t:'dolphin',L:160,c:['#3a3e44','#d8dade'],h:'cold'},
 combjelly:{n:'Comb jelly',t:'jelly',L:8,c:['#e8f0ff'],k:'comb',h:'pel',e:1},
 conch:{n:'Queen conch',t:'conch',L:25,c:['#e8b8a0'],h:'floor'},
 octopus:{n:'Common octopus',t:'octopus',L:60,c:['#a8584a'],h:'floor'},
 redclown:{n:'Red Sea clownfish',t:'fish',L:12,sh:'fusi',c:['#e07a1e','#f2a640','#f4e6a8'],p:'clown2',h:'reef',s:3},
 ipdolphin:{n:'Indo-Pacific bottlenose dolphin',t:'dolphin',L:250,c:['#6c7782','#e4e6e8'],k:'spotbelly',h:'pel',s:5},
 spotdolphin:{n:'Atlantic spotted dolphin',t:'dolphin',L:220,c:['#4e5866','#d8dce0'],k:'spotted',h:'pel',s:8},
 humpbackP:{n:'Humpback whale (North Pacific)',t:'whale',L:1400,c:['#24292f','#9a9c9e'],k:'humpP',h:'pel'},
 humpbackS:{n:'Humpback whale (Southern)',t:'whale',L:1400,c:['#2a2f36','#eeeeea'],k:'humpS',h:'pel'},
 hawksbill:{n:'Hawksbill turtle',t:'turtle',L:80,c:['#6a3e1c'],h:'reef',H:{shell:'#5e3418',sun:'#d0962e',rim:'#7a4a20',plast:'#e8cc78',skin:'#5a3a22',pale:'#e0c890',edge:'#d8b878',beak:'#6a5a40',ridged:1}},
 adultlogger:{n:'Adult loggerhead',t:'turtle',L:95,c:['#7a4a2a'],h:'pel',H:{shell:'#7a4826',sun:'#a8683a',rim:'#8a5832',plast:'#e6c474',skin:'#8a5a34',pale:'#e0c088',edge:'#d0a870',beak:'#7a6a50',ridged:1}},
 blackturtle:{n:'East Pacific green turtle (black turtle)',t:'turtle',L:85,c:['#2e302c'],h:'reef',H:{shell:'#2c2e2a',sun:'#4c4c40',rim:'#3a3c36',plast:'#8c8c82',skin:'#3a3c38',pale:'#a0a096',edge:'#8a8a80'}},
 /* more sea turtles, coloured from field guides */
 leatherA:{n:'Adult leatherback',t:'turtle',L:160,c:['#1c2024'],h:'pel',H:{shell:'#1c2024',rim:'#2e3236',plast:'#d8d4cc',skin:'#202428',pale:'#e2ded6',edge:'#cfcbc2',beak:'#2a2c2e',big:1,mottle:1}},
 oliveA:{n:'Adult olive ridley',t:'turtle',L:68,c:['#5a5e44'],h:'pel',H:{shell:'#585c42',sun:'#767a5c',rim:'#686c52',plast:'#e8e0bc',skin:'#62665a',pale:'#e0dac0',edge:'#c0bca4',ridged:1}},
 kempA:{n:"Adult Kemp's ridley",t:'turtle',L:65,c:['#5e6656'],h:'floor',H:{shell:'#5c6454',sun:'#7a826e',rim:'#6a7262',plast:'#f0eadc',skin:'#626860',pale:'#e8e4d4',edge:'#c8c6b6',ridged:1}},
 flatback:{n:'Flatback turtle',t:'turtle',L:90,c:['#7c8270'],h:'floor',H:{shell:'#7a806c',sun:'#959a86',rim:'#8a907e',plast:'#eee6c8',skin:'#8a8a78',pale:'#e8e2c8',edge:'#d0ccb0'}},
 juvgreen:{n:'Juvenile green turtle',t:'turtle',L:40,c:['#4a3a24'],h:'grass',H:{shell:'#4a3a24',sun:'#b08a4a',rim:'#5a4a30',plast:'#ece2c0',skin:'#4a4234',pale:'#e6dcc0',edge:'#d8ccaa'}},
 juvlogger:{n:'Juvenile loggerhead',t:'turtle',L:45,c:['#6e4224'],h:'sarg',H:{shell:'#6e4224',sun:'#9a6030',rim:'#7e5030',plast:'#e0c07a',skin:'#7a5232',pale:'#dcc08a',edge:'#c8a474',ridged:1}},
 /* more fish, by region */
 barjack:{n:'Bar jack',t:'fish',L:40,sh:'fusi',c:['#8aa0b0','#e8eef2','#304050'],p:'scales',h:'reef',s:12},
 bchromis:{n:'Blue chromis',t:'fish',L:10,sh:'disc',c:['#3a7ad8','#7ab0f0','#2a5aa8'],p:'scales',h:'reef',s:24},
 tarpon:{n:'Atlantic tarpon',t:'fish',L:180,sh:'elong',c:['#7f97a8','#eef2f4','#5a7080'],p:'scales',h:'pel',s:4},
 rsnapper:{n:'Red snapper',t:'fish',L:60,sh:'fusi',c:['#d8504a','#f2c0b0','#c04040'],p:'scales',h:'floor',s:6},
 bftrev:{n:'Bluefin trevally',t:'fish',L:70,sh:'fusi',c:['#3a5a7a','#d8e2ea','#4a8ad0'],p:'spots',h:'reef',s:6},
 fusilier:{n:'Blue-and-gold fusilier',t:'fish',L:25,sh:'fusi',c:['#3a7ac8','#e8eef2','#f2c830'],p:'ystripe',h:'reef',s:30},
 butterfly:{n:'Threadfin butterflyfish',t:'fish',L:20,sh:'disc',c:['#f2ecdc','#f8f4ea','#f2c830'],p:'bars',h:'reef',s:2},
 convict:{n:'Convict tang (manini)',t:'fish',L:20,sh:'disc',c:['#e8eadc','#f4f6ea','#2a2c2a'],p:'bars',h:'reef',s:15},
 goatfish:{n:'Yellowfin goatfish',t:'fish',L:30,sh:'fusi',c:['#e8dcc8','#f4eee2','#f2c830'],p:'ystripe',h:'floor',s:8},
 kelpbass:{n:'Kelp bass',t:'fish',L:50,sh:'fusi',c:['#6a6a4a','#d8d0b0','#5a5a40'],p:'blotch',h:'kelp'},
 senoritaC:{n:'Señorita wrasse (cleaner)',t:'fish',L:20,sh:'elong',c:['#d8a840','#f0d080','#d09030'],p:'scales',h:'station',s:6},
 senorita:{n:'Señorita wrasse',t:'fish',L:20,sh:'elong',c:['#d8a840','#f0d080','#d09030'],p:'scales',h:'kelp',s:10},
 sheephead:{n:'California sheephead',t:'fish',L:70,sh:'fusi',c:['#2a2a2a','#d8d0c0','#d84a4a'],p:'blotch',h:'kelp'},
 seabream:{n:'Saddled seabream',t:'fish',L:25,sh:'fusi',c:['#9aa4ac','#eef0f2','#2a2c30'],p:'spots',h:'reef',s:15},
 owrasse:{n:'Ornate wrasse',t:'fish',L:18,sh:'elong',c:['#3a9a6a','#e0c040','#d84a3a'],p:'wrasse',h:'reef'},
 abftuna:{n:'Atlantic bluefin tuna',t:'fish',L:220,sh:'fusi',c:['#1a2648','#dfe5ea','#9aa8c0'],p:'tuna',finlets:'#e8c838',h:'pel',s:6},
 sheepshead:{n:'Sheepshead',t:'fish',L:45,sh:'disc',c:['#c8c8c0','#eeeee8','#1e1e1e'],p:'bars',h:'floor',s:6},
 reddrum:{n:'Red drum',t:'fish',L:80,sh:'fusi',c:['#a8743a','#e8d8c0','#6a4a2a'],p:'scales',h:'grass',s:4},
 snook:{n:'Common snook',t:'fish',L:80,sh:'elong',c:['#a8a888','#eef0e8','#1e1e1e'],p:'ystripe',h:'grass',s:4},
 greysnapper:{n:'Mangrove (grey) snapper',t:'fish',L:40,sh:'fusi',c:['#7a6a5a','#d8cfc0','#9a5a4a'],p:'scales',h:'grass',s:10},
 lemonshark:{n:'Lemon shark',t:'shark',L:180,c:['#a89a6a','#ece4c8'],k:'reef',h:'grass'},
 gag:{n:'Gag grouper',t:'fish',L:90,sh:'fusi',c:['#6a6a62','#c8c0b0','#3a3a36'],p:'blotch',h:'floor'},
 hogfish:{n:'Hogfish',t:'fish',L:60,sh:'disc',c:['#d8a090','#f0e0d0','#8a3a3a'],p:'mottle',h:'reef'},
 salema:{n:'Salema',t:'fish',L:30,sh:'fusi',c:['#9aa0a8','#e8ecee','#e8c040'],p:'hstripes',h:'grass',s:25},
 redfish:{n:'Golden redfish',t:'fish',L:50,sh:'fusi',c:['#d84a2a','#f0a080','#a83a2a'],p:'scales',h:'floor'},
 mola:{n:'Ocean sunfish (mola)',t:'fish',L:180,sh:'disc',c:['#8a9aa8','#d8e0e6','#7a8a98'],p:'mottle',h:'pel'},
};
export const LIFE={
 gulfmex:'sgtmajor stoplight frgrunt yellowtail barracuda nurse eagleray stingray moonjelly dolphin combjelly sargfish sshrimp plastic bluesh lionfish conch octopus adultlogger kempA juvgreen tarpon rsnapper barjack leatherA sheepshead reddrum snook greysnapper lemonshark gag',
 carib:'queenangel bluetang sgtmajor stoplight frgrunt yellowtail barracuda nurse carreef eagleray gmoray lionfish moonjelly dolphin stingray combjelly plastic conch octopus spotdolphin hawksbill juvgreen leatherA barjack bchromis tarpon adultgreen adultlogger hogfish greysnapper snook lemonshark',
 sargasso:'sargfish trigger flyingfish mahi manowar sshrimp ytuna moonjelly humpback salp plastic oceanicwt juvlogger juvgreen leatherA mola',
 natl:'cod mackerel herring bluesh lionsmane basking porpoise moonjelly humpback combjelly plastic leatherA kempA juvlogger abftuna mola redfish',
 med:'chromis grouper mauve dolphin moonjelly ytuna plastic octopus adultlogger juvlogger adultgreen seabream owrasse abftuna mola salema',
 tatl:'sgtmajor stoplight barracuda hammer flyingfish mahi moonjelly ytuna manta plastic salp manowar spotdolphin leatherA oliveA adultgreen mola',
 satl:'sardine bluesh humpbackS dolphin moonjelly salp orca leatherA juvgreen adultlogger',
 red:'anthias redclown napoleon wtreef regal bluespot lionfish moonjelly ipdolphin idol octopus hawksbill juvgreen fusilier butterfly bftrev',
 indo:'whaleshark manta idol ytuna tiger spinner moonjelly anthias gtrevally salp plastic ipdolphin oliveA leatherA juvgreen fusilier bftrev',
 ctri:'clown idol bumphead btreef gtrevally seakrait whaleshark anthias moonjelly adultgreen boxjelly plastic octopus hawksbill ipdolphin oliveA juvgreen fusilier butterfly bftrev goatfish',
 gbr:'clown idol btreef gtrevally napoleon manta dugong boxjelly humpbackS adultgreen tiger anthias moonjelly bluespot hawksbill flatback juvgreen adultlogger fusilier butterfly bftrev goatfish',
 haw:'ytang idol humu adultgreen wtreef spinner tiger moonjelly plastic manta juvgreen hawksbill convict goatfish butterfly bftrev',
 cali:'garibaldi sealion leopardsh sardine moonjelly bluesh humpbackP dolphin octopus leatherA kelpbass senorita sheephead mola blackturtle',
 etpac:'hammer kingangel ytsurg manta galsealion whaleshark moonjelly mahi ytuna blackturtle oliveA leatherA butterfly',
 wpac:'amberjack bftuna moonjelly idol anthias clown btreef plastic juvlogger adultgreen hawksbill leatherA fusilier',
 npac:'salmon sardine bluesh moonjelly humpbackP orca plastic salp juvlogger leatherA mola',
 spac:'idol btreef manta humpbackS bumphead anthias gtrevally moonjelly salp adultgreen hawksbill juvgreen leatherA butterfly fusilier',
 south:'krill toothfish orca leopardseal salp',
 arctic:'cod orca lionsmane',
 open:'flyingfish ytuna oceanicwt moonjelly salp mahi combjelly plastic leatherA oliveA mola juvlogger'};
export const DEEP_LIFE=['lantern','angler'];

/* ---------- species meshes (built on first sighting) ---------- */
export const FSHAPE={
 fusi:{hr:.25,wr:.55,prof:[[0,.08,.3],[.12,.35,.4],[.35,.85,.8],[.6,1,1],[.8,.9,.9],[.93,.6,.7],[1,.12,.2]],tail:'fork',dors:'low'},
 disc:{hr:.72,wr:.3,prof:[[0,.12,.3],[.12,.45,.5],[.35,.95,.9],[.6,1,1],[.82,.85,.85],[.95,.45,.6],[1,.1,.2]],tail:'round',dors:'tall'},
 elong:{hr:.13,wr:.75,prof:[[0,.1,.3],[.1,.4,.5],[.3,.85,.85],[.6,1,1],[.85,.85,.9],[.96,.5,.6],[1,.15,.2]],tail:'fork',dors:'low'},
 frog:{hr:.62,wr:.7,prof:[[0,.15,.3],[.15,.6,.6],[.4,1,1],[.7,1,1],[.9,.75,.8],[1,.3,.4]],tail:'round',dors:'spiny'},
 idol:{hr:.85,wr:.25,prof:[[0,.1,.3],[.12,.35,.5],[.35,.95,.9],[.6,1,1],[.8,.75,.8],[.95,.25,.4],[1,.08,.15]],tail:'fork',dors:'filament'},
 lion:{hr:.35,wr:.5,prof:[[0,.1,.3],[.15,.45,.5],[.4,.95,.9],[.65,1,1],[.85,.85,.85],[1,.2,.3]],tail:'round',dors:'lion'},
 flying:{hr:.2,wr:.65,prof:[[0,.08,.3],[.12,.35,.4],[.35,.85,.8],[.6,1,1],[.85,.85,.9],[1,.2,.25]],tail:'fork',dors:'low',wings:1},
 mahi:{hr:.28,wr:.4,prof:[[0,.08,.3],[.15,.4,.45],[.4,.75,.8],[.7,.95,.95],[.88,1,.85],[.97,.9,.7],[1,.4,.3]],tail:'fork',dors:'sail'},
};
/* Field Journal notes: what you learn when you find (or hear) each animal */
export const FACTS={sheepshead:'Sheepshead have human-like teeth for crushing oysters, crabs and barnacles.',reddrum:'Red drum have a black spot near the tail that may fool predators into attacking the wrong end.',snook:'Snook hide among mangrove roots and ambush small fish; they cannot survive cold water.',greysnapper:'Young mangrove snappers grow up among mangrove roots and seagrass before moving to reefs.',lemonshark:'Lemon sharks are born in mangrove nurseries and stay close to them for years.',gag:'Gag groupers start life as females and some later change into males.',hogfish:'Hogfish root through the sand with their long snouts, like pigs.',salema:'Salema graze on Posidonia seagrass in big shimmering schools, one of the few fish that eat it.',redfish:'Golden redfish live along cold-water coral reefs and can live for over 50 years.',senoritaC:'In kelp forests, señorita wrasses run cleaning stations, picking parasites off bigger fish.',leatherA:'Leatherbacks are the biggest turtles alive and dive deeper than any other reptile, past 1,300 m.',oliveA:'Olive ridleys nest in huge groups called arribadas, with thousands of females coming ashore together.',kempA:"Kemp's ridleys are the rarest sea turtle; most nest on one stretch of beach in Mexico, often by day.",flatback:'Flatbacks live only around Australia and never go to the open ocean, even as hatchlings.',juvgreen:'Young green turtles move from the open ocean to coastal seagrass and reefs when they are about 30 cm long.',juvlogger:'Young loggerheads drift for years in the open ocean, often in floating sargassum, before settling near coasts.',mola:'Ocean sunfish are the heaviest bony fish and bask on their sides at the surface to warm up.',tarpon:'Tarpon can gulp air at the surface with a special swim bladder.',
 cleanerwrasse:'Runs a "cleaning station": it dances to advertise, then picks parasites and dead skin off visiting fish and turtles.',
 cleanergoby:'Tiny Caribbean cleaners that sit on coral heads and clean much bigger animals, even groupers, without being eaten.',
 cleantang:'In Hawaii, yellow tangs and surgeonfish graze the algae off green turtles\' shells at reef cleaning stations.',
 toadfish:'Oyster toadfish males hoot a "boatwhistle" from oyster reefs to attract females. The warmer the water, the higher they sing.',mantis:'Mantis shrimp rumble at dawn and dusk by vibrating their shells; they can also punch as fast as a bullet.',damsel:'Damselfish pop and chirp while guarding their patch of reef, even at divers and turtles!',
 snapshrimp:'Snapping shrimp snap a claw so fast it makes a collapsing bubble: one of the loudest sounds in the sea, and the reef\'s constant crackle.',
 dolphin:'Each bottlenose dolphin has its own "signature whistle" that works like a name.',spinner:'Spinner dolphins rest in calm bays by day and hunt in deep water at night.',
 spotdolphin:'Atlantic spotted dolphins are born without spots; they get spottier as they age.',ipdolphin:'Indo-Pacific bottlenose dolphins live in coastal waters and get speckled bellies as adults.',
 orca:'Orca families have their own dialects of calls that are passed down through generations.',
 humpback:'Only male humpbacks sing, and every whale in a region sings the same slowly changing song.',humpbackP:'North Pacific humpbacks migrate from Alaska to Hawaii and Mexico to breed.',humpbackS:'Southern humpbacks travel from Antarctica to the Great Barrier Reef and Pacific islands every winter.',
 sealion:'Sea lions bark both in air and underwater; you can hear them on the surface and down below.',galsealion:'Galápagos sea lions play with snorkellers and divers.',
 dugong:'Dugongs chirp and trill to each other while grazing seagrass meadows, just like green turtles do.',
 frgrunt:'Grunts are named for the grunting sound they make by grinding their teeth.',grouper:'Big groupers make deep booming sounds with their swim bladders.',
 stoplight:'Parrotfish crunch coral with beak-like teeth; much of a tropical beach\'s white sand passed through a parrotfish.',bumphead:'Bumphead parrotfish ram coral with their heads and can be heard crunching from far away.',
 sgtmajor:'Male sergeant majors guard purple egg patches on rocks and turn dark blue while they do.',herring:'Herring release bubbles that make a fast ticking sound, possibly to keep their schools together at night.',
 cod:'Male cod grunt to attract mates on their spawning grounds.',whaleshark:'The biggest fish in the world eats some of the smallest food: plankton and tiny fish.',
 manta:'Manta rays have the largest brain of any fish and may recognise themselves in a mirror.',hawksbill:'Hawksbills eat sponges, which are full of glass-like spikes most animals cannot eat.',
 adultgreen:'Adult green turtles are herbivores: seagrass and algae make their fat green, which gives them their name.',adultlogger:'Loggerheads crush crabs, conchs and clams with huge jaw muscles.',
 blackturtle:'East Pacific green turtles are much darker than other greens, so people call them "black turtles".',
 lionfish:'Lionfish are native to the Pacific; in the Atlantic and Caribbean they are an invasive species.',flyingfish:'Flying fish can glide more than 50 metres to escape tuna and dolphins.',
 moonjelly:'Moon jellies are a favourite food of young turtles; leatherbacks eat their own weight in jellies every day.',manowar:"A Portuguese man o' war is a colony of tiny animals, not a single jellyfish. Turtles eat them, stings and all."};

/* real dive depths (metres). r: where adults routinely dive and stay; m: deepest dive ever recorded for the species.
   Leatherback 1,344 m (Solomon Islands 2024; previous record 1,280 m, Cape Verde 2006), and it usually stays above ~250 m.
   Loggerhead ~313 m, olive ridley and green ~290 m, hard-shelled turtles typically above ~175 m; Kemp's ridleys forage in < 50 m.
   Neonates: most dives < 4 m, though even very young turtles can reach a 12 m bottom; oceanic young stay near the surface their first year. */
export const DIVE={'Green turtle':{r:40,m:290},'Loggerhead':{r:100,m:313},'Olive ridley':{r:100,m:290},"Kemp's ridley":{r:50,m:300},'Leatherback':{r:250,m:1344}};
export const DIVE_HATCH={r:4,m:15};
