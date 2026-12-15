'use strict';
// Run: node tests/ocean-regression.cjs
// Seeded CPU-side integration with mock DOM and buffer allocator; not a browser or GPU benchmark.
function gameChecks(){
  let assertions=0,meshes=0,vertices=0,deleted=0,label='';
  const check=(ok,msg)=>{if(!ok)throw Error(label+': '+msg);assertions++;};
  const live=new Set();
  gl={deleteBuffer(b){if(b!==undefined){check(live.has(b),'double or unknown buffer deletion');live.delete(b);deleted++;}}};
  G3.ok=true;G3.osurf={};G3.perm=[];
  G3.mk=(P,N,I,C,M)=>{
    const n=P.length/3;
    check(Number.isInteger(n)&&n<65536,'vertex count');
    check((!N||N.length===P.length)&&(!C||C.length===P.length)&&(!M||M.length===n),'attribute lengths');
    for(const [key,arr] of [['P',P],['N',N],['C',C],['M',M]])check(!arr||arr.every(Number.isFinite),'nonfinite '+key);
    check(I.every(i=>Number.isInteger(i)&&i>=0&&i<n),'mesh indices');
    const m={n:I.length};for(const k of ['vb','nb','cb','mb','ib']){m[k]={};live.add(m[k]);}
    G3.owned.push(m);meshes++;vertices+=n;return m;
  };
  const W=1440,H=720;
  Object.assign(WD,{ok:true,W,H,dep:new Float32Array(W*H).fill(30),hot:new Float32Array(W*H),CW:180,CH:90,cu:new Float32Array(16200),cv:new Float32Array(16200)});
  prims();
  const beaches=[];
  for(const b of BEACHES){
    label=b.id;ocStart(b.id,false);
    check(phase==='ocean'&&OP.size===5&&G3.turtleStage==='hatch','start');
    check(OCN.chunks.size>=1,'initial terrain');
    for(let i=0;i<36;i++){
      ocUpdate(1/30);chunksUpdate();
      check(Number.isFinite(OP.x+OP.y+OP.z+OP.hp+OP.food+OP.air),'finite player state');
    }
    check(OP.y<=-3,'surface bound');
    for(const e of OCN.ents){
      check(Number.isFinite(e.x+e.y+e.z+e.yaw+e.pitch),'finite wildlife');
      for(const m of e.mem||[e])check(m.y<=-3&&m.y>=Math.min(-3,floorY(m.x,m.z)+animalClearance(e.sp))-1e-8,'animal floor bound');
    }
    OP.age=240;OP.hp=75;OP.food=65;OP.air=77;OP.dist=123;OCN.eaten=7;ocSave();
    ocStart(null,true);
    check(OP.age===240&&OP.hp===75&&OP.food===65&&OP.air===77&&OP.dist===123&&OCN.eaten===7,'save restoration');
    check(OP.size===oceanTurtleSize(240)&&G3.turtleStage===oceanTurtleStage(b.species,OP.size),'resume growth');
    const [lat,lon]=BEACH_GEO[b.id],bio=biomeAt(lat,lon,10);
    check(['grass','reef','kelp'].includes(bio),'coastal feeding habitat');
    beaches.push({id:b.id,biome:bio,stage:G3.turtleStage});
    toMenu();
    check(OCN.chunks.size===0&&OCN.ents.length===0&&G3.oceanPlayer===null&&live.size===0,'ocean cleanup');
  }
  check(regionAt(27.85,-80.2)==='sargasso','Florida original region');
  let species=0;
  for(const id of Object.keys(SPECIES)){label=id;speciesMesh(id);species++;}
  clearOceanLifeMeshes();check(live.size===0,'species mesh cleanup');
  label='terrain';
  for(let ci=-2;ci<=2;ci++)for(let cj=-2;cj<=2;cj++)if((ci+cj)%2===0)OCN.chunks.set(ci+','+cj,chunkBuild(ci,cj));
  let maxTerrainError=0;
  for(let i=0;i<50000;i++){
    const x=i%5===0?(Math.floor(Math.random()*5)-2)*CS:(Math.random()*4-2)*CS,z=i%7===0?(Math.floor(Math.random()*5)-2)*CS:(Math.random()*4-2)*CS,st=CS/CG,ix=Math.floor(x/st),iz=Math.floor(z/st),u=x/st-ix,v=z/st-iz;
    const a=terrainSampleY(ix*st,iz*st),b=terrainSampleY((ix+1)*st,iz*st),c=terrainSampleY(ix*st,(iz+1)*st),d=terrainSampleY((ix+1)*st,(iz+1)*st);
    const expected=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
    const err=Math.abs(floorY(x,z)-expected);maxTerrainError=Math.max(maxTerrainError,err);
    check(err<1e-8,'triangle interpolation, cached/uncached');
  }
  clearOceanChunks();check(live.size===0,'terrain cleanup');
  label='degenerate loft';
  for(const rings of [[ring(0,0,0,1),ring(0,1,0,1),ring(0,1,0,.5),ring(0,0,0,.3)],[ring(0,0,0,1),ring(0,0,0,.5)],[ring(0,0,0,1),ring(0,1,0,1),ring(0,0,0,.5)]]){
    const m=loft(rings,12,true);check(m.P.every(Number.isFinite)&&m.N.every(Number.isFinite),'finite geometry');
  }
  label='chunk traversal';
  OP={x:0,y:-80,z:0,size:5};
  for(let i=0;i<100;i++){
    OP.x=(i-50)*CS+50;OP.z=(i%3-1)*CS+25;ODRIFT=i%3===0;chunksUpdate();
    check(OCN.chunks.has(Math.floor(OP.x/CS)+','+Math.floor(OP.z/CS)),'current terrain');
    check(OCN.chunks.size<=49,'chunk count');
    check(Number.isFinite(floorY(OP.x,OP.z)),'terrain after crossing');
  }
  ODRIFT=false;clearOceanChunks();check(live.size===0,'eviction and partial upload cleanup');
  label='atomic activation';
  const mesh=G3.mk([0,0,0,1,0,0,0,0,1],null,[0,1,2]);G3.owned.pop();
  const stage={meshes:[mesh],cols:[[0,-100,0,20]],pois:[{n:'test'}],sarg:[[0,0,20]],anem:[],vents:[]};
  const ch0={feat:null,cols:[],pois:[],sarg:[],anem:[],vents:[],pendingMeshes:stage.meshes,pendingFeatures:stage};
  OP={x:0,y:-100,z:0,size:5};
  check(!activateChunkFeatures(ch0,OP)&&ch0.feat===null&&ch0.pois.length===0&&ch0.sarg.length===0,'overlap deferred');
  OP.x=40;
  check(activateChunkFeatures(ch0,OP)&&ch0.feat===stage.meshes&&ch0.cols===stage.cols&&ch0.pois===stage.pois&&ch0.sarg===stage.sarg,'atomic metadata publication');
  freeOceanChunk(ch0);check(live.size===0,'activated mesh cleanup');
  label='population';
  OP={x:0,y:-100,z:0,yaw:0,pitch:0,size:5,food:50,hp:100};
  const nonfood=SPECIES.adultgreen,edible=SPECIES.moonjelly;
  OCN.ents=Array.from({length:24},(_,i)=>({sp:nonfood,x:3000+i*10,y:-100,z:0}));
  for(let i=0;i<20&&!OCN.ents.some(e=>wildlifeDistance(e,OP)<LIFE_NEAR&&isFood(e.sp));i++)spawnLife();
  check(OCN.ents.length<=24&&OCN.ents.some(e=>wildlifeDistance(e,OP)<LIFE_NEAR&&isFood(e.sp)),'actual spawn recycles distant entities for food');
  const full=Array.from({length:10},(_,i)=>({sp:nonfood,x:100+i*10,y:-100,z:0}));
  check(wildlifeVictims(full,OP,10,edible,1)?.length===1,'near food reserve');
  check(wildlifeVictims(full,OP,10,nonfood,1)===null,'local cap');
  check(wildlifeDistance({mem:[{x:3000,y:-100,z:0},{x:10,y:-100,z:0}]},OP)===10,'school member distance');
  const largeSchools=Array.from({length:8},(_,i)=>({sp:nonfood,mem:Array.from({length:30},()=>({x:3000+i*10,y:-100,z:0}))}));
  check(wildlifeVictims(largeSchools,OP,16,edible,30)?.length===1,'school member budget');
  label='feeding';
  OCN.ents=[];OCN.tips={};phase='ocean';WD.dep.fill(10);
  OP={x:0,z:0,yaw:0,pitch:0,size:5,food:50,hp:100};
  const foodChunk=chunkBuild(0,0);foodChunk.feat=[];OCN.chunks.set('0,0',foodChunk);
  OP.y=floorY(OP.x,OP.z)+12;OCN.eatCd=0;
  check(biomeAt(0,0,10)==='grass','grass fixture');
  ocEat();check(OP.food===55,'seagrass meal');
  OP.y=-4;OP.food=50;OCN.eatCd=0;foodChunk.sarg=[[0,0,20]];
  ocEat();check(OP.food===54,'sargassum meal');
  foodChunk.sarg=[];foodChunk.feat=null;OP.food=50;OCN.eatCd=0;
  foodChunk.pendingFeatures={meshes:[],cols:[],pois:[],sarg:[[0,0,20]],anem:[],vents:[]};
  ocEat();check(OP.food===50,'unpublished seaweed cannot feed');
  clearOceanChunks();check(live.size===0,'food fixture cleanup');
  WD.dep.fill(30);OCN.ents=[];OCN.eatCd=0;OP.y=-100;OP.food=50;
  const jelly={id:'moonjelly',sp:edible,x:3,y:-100,z:0,hx:3,hy:-100,hz:0,range:1e9,bored:0,nCh:0,vx:0,vy:0,vz:0,yaw:0,pitch:0,ph:0,tt:1,cool:0,ty:-100,mem:null,sc:1};
  OCN.ents=[jelly];check(ocEat()==='lunge','food lunge');updateLife(1/30);
  check(OP.food>50&&OCN.ents.length===0,'jellyfish consumed');
  label='frame time';
  for(const ms of [16.7,33.3,50,66.7,100,150,200,250]){
    const steps=oceanFrameSteps(ms);check(Math.abs(steps.reduce((a,b)=>a+b,0)-Math.min(.15,ms/1000))<1e-9&&steps.every(d=>d<=.033),'bounded frame time');
  }
  check(oceanFrameSteps(5000).length===0&&oceanFrameSteps(-1).length===0,'suspension guard');
  return {assertions,beaches,species,meshes,vertices,deleted,maxTerrainError,liveBuffers:live.size,terrainCases:50000,streamingCrossings:100};
}

function runRegression(html){
  const script=html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if(!script)throw Error('Game script not found');
  Function(script);
  const needle='glInit();renderCh2();';
  if(!script.includes(needle))throw Error('Game bootstrap changed; update test injection');
  const patched=script.replace(needle,'return ('+gameChecks.toString()+')();');
  let seed=123456789;
  const seededMath=Object.create(Math);seededMath.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const noop=()=>{};
  const el=()=>{const classes=new Set();return {
    width:1,height:1,style:{},classList:{
      add:(...v)=>v.forEach(x=>classes.add(x)),remove:(...v)=>v.forEach(x=>classes.delete(x)),contains:x=>classes.has(x),
      toggle:(x,v)=>v===undefined?(classes.has(x)?(classes.delete(x),false):(classes.add(x),true)):(v?classes.add(x):classes.delete(x),v)
    },
    getContext:()=>({setTransform:noop,clearRect:noop}),addEventListener:noop,querySelectorAll:()=>[],focus:noop
  };};
  const elements=new Map(),document={getElementById:id=>{if(!elements.has(id))elements.set(id,el());return elements.get(id);},createElement:el,addEventListener:noop};
  const store=new Map(),localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
  let tick=0;
  return Function('document','window','localStorage','innerWidth','innerHeight','addEventListener','requestAnimationFrame','performance','Math',patched)(document,{devicePixelRatio:2},localStorage,1280,720,noop,noop,{now:()=>tick+=.25},seededMath);
}
module.exports=runRegression;
if(require.main===module){const fs=require('node:fs'),path=require('node:path');console.log(JSON.stringify(runRegression(fs.readFileSync(path.join(__dirname,'../index.html'),'utf8')),null,2));}
