/* First Tide - audio-vox.js
   Procedural WebAudio: level model (dB SPL / dB re 1 µPa -> loudness), air/water crossing, ambient beds, the VOX voice table and which animals say what. */
import { $s } from './state.js';
import { clamp, rnd } from './config.js';

/* ---------- audio ----------
   Every sound is synthesised to match published recordings, and played at its real-world level.
   Source levels: underwater in dB re 1 µPa at 1 m, in air in dB SPL at 1 m. Underwater levels are converted to the
   equivalent in-air loudness (about -62 dB), spread over distance (-20 log r), and sounds crossing the surface lose
   most of their energy and high frequencies. One mapping (80 dB at the ear = comfortably loud) sets the final volume. */
export let AC=null,surfG=null,master=null;
export const SND={lis:{x:0,y:0,z:0,yaw:0,under:false,upm:100,map:false},voices:0,beds:{}};
const eqGain=db=>Math.pow(10,(db-80)/20)*.55;
export function audioInit(){
  if(AC){AC.resume&&AC.resume();return}
  try{
    AC=new (window.AudioContext||window.webkitAudioContext)();
    const sr=AC.sampleRate,mk=(sec,fn)=>{const n=Math.floor(sr*sec),b=AC.createBuffer(1,n,sr),d=b.getChannelData(0);fn(d,n);return b};
    SND.white=mk(2,(d,n)=>{for(let i=0;i<n;i++)d[i]=Math.random()*2-1});
    SND.brown=mk(4,(d,n)=>{let l=0;for(let i=0;i<n;i++){l=(l+.02*(Math.random()*2-1))/1.02;d[i]=l*3.5}});
    /* snapping shrimp: a dense crackle of sub-millisecond snaps ("bacon frying") */
    SND.crackle=mk(4,(d,n)=>{let i=0;while(i<n){i+=Math.floor(-Math.log(Math.random())*sr/1400);const a=Math.pow(Math.random(),3)*(Math.random()<.5?1:-1),L=Math.floor(sr*.0004);for(let k=0;k<L&&i+k<n;k++)d[i+k]+=a*Math.exp(-k/(L*.25))*(k%2?-1:1)}});
    const comp=AC.createDynamicsCompressor();comp.threshold.value=-16;comp.knee.value=12;comp.ratio.value=5;comp.attack.value=.004;comp.release.value=.25;
    master=AC.createGain();master.gain.value=$s.muted?0:1;master.connect(comp);comp.connect(AC.destination);
    const bed=(buf,type,f,Q)=>{const s=AC.createBufferSource();s.buffer=buf;s.loop=true;const fl=AC.createBiquadFilter();fl.type=type;fl.frequency.value=f;if(Q)fl.Q.value=Q;const g=AC.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(master);s.start(0,Math.random()*2);return {g,f:fl}};
    SND.beds={surf:bed(SND.brown,'lowpass',900),wind:bed(SND.white,'bandpass',500,.4),rumble:bed(SND.brown,'lowpass',220),slosh:bed(SND.brown,'lowpass',650),shrimp:bed(SND.crackle,'highpass',1800),slap:bed(SND.brown,'bandpass',420,.8)};
    surfG=SND.beds.surf.g;loadRecordings();
  }catch(e){AC=null}
}
window.__snd=()=>({state:AC&&AC.state,log:(SND.log||[]).slice(),beds:Object.fromEntries(Object.entries(SND.beds).map(([k,v])=>[k,+v.g.gain.value.toFixed(3)])),lis:SND.lis,clear(){SND.log=[]}});
export function bedSet(name,db,tc){const b=SND.beds[name];if(!b||!AC)return;b.g.gain.setTargetAtTime(db<5?0:eqGain(db),AC.currentTime,tc||.25)}
/* small synthesis helpers */
const A_={
  f(type,fr,Q){const b=AC.createBiquadFilter();b.type=type;b.frequency.value=fr;if(Q)b.Q.value=Q;return b},
  g(v){const g=AC.createGain();g.gain.value=v===undefined?1:v;return g},
  env(g,t0,a,h,r,pk){g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(pk,t0+a);g.gain.setValueAtTime(pk,t0+a+h);g.gain.exponentialRampToValueAtTime(.0001,t0+a+h+r)},
  osc(type,t0,dur,curve){const o=AC.createOscillator(),ny=AC.sampleRate/2-50;o.type=type;o.frequency.setValueAtTime(Math.min(ny,curve[0][1]),t0);for(let i=1;i<curve.length;i++)o.frequency.exponentialRampToValueAtTime(clamp(curve[i][1],20,ny),t0+curve[i][0]);o.start(t0);o.stop(t0+dur+.05);return o},
  noise(t0,dur,buf){const s=AC.createBufferSource();s.buffer=buf||SND.white;s.start(t0,Math.random()*1.4,dur+.05);return s},
  buf(sec,fn){const sr=AC.sampleRate,n=Math.max(1,Math.floor(sr*sec)),b=AC.createBuffer(1,n,sr),d=b.getChannelData(0);fn(d,n,sr);const s=AC.createBufferSource();s.buffer=b;return s},
  chain(...n){for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n[0]}};
/* noise burst through a band filter */
function nb(out,t0,dur,type,fr,Q,a,r,pk,frEnd){const s=A_.noise(t0,dur+r),f=A_.f(type,fr,Q),g=A_.g(0);if(frEnd)f.frequency.exponentialRampToValueAtTime(frEnd,t0+dur);A_.env(g,t0,a,Math.max(0,dur-a),r,pk===undefined?1:pk);A_.chain(s,f,g,out)}
/* tonal unit with formant */
function tone(out,t0,dur,type,curve,form,Q,a,r,pk,vib){const o=A_.osc(type,t0,dur+r,curve),g=A_.g(0);if(vib){const l=AC.createOscillator(),lg=A_.g(vib[1]);l.frequency.value=vib[0];l.connect(lg);lg.connect(o.frequency);l.start(t0);l.stop(t0+dur+r+.05)}
  A_.env(g,t0,a,Math.max(0,dur-a),r,pk===undefined?1:pk);if(form){const f=A_.f('bandpass',form,Q||2);A_.chain(o,f,g,out)}else A_.chain(o,g,out)}
/* repeating impulse train (clicks, pulsed calls, rasps) */
function pulses(out,t0,dur,rate0,rate1,decay,hp,pk,carrier){const s=A_.buf(dur,(d,n,sr)=>{let t=0,ph=0;while(t<dur){const rr=rate0+(rate1-rate0)*(t/dur),i=Math.floor(t*sr),L=Math.floor(sr*decay*6);for(let k=0;k<L&&i+k<n;k++){const e=Math.exp(-k/(sr*decay));d[i+k]+=e*(carrier?Math.sin(2*Math.PI*carrier*k/sr):(Math.random()*2-1))}t+=1/rr}});
  const g=A_.g(pk===undefined?1:pk),f=A_.f('highpass',hp||200);s.start(t0);A_.chain(s,f,g,out)}
/* a swim-bladder pulse: a few cycles of a damped sine at the bladder's resonance (how fish drum, knock and boom) */
function bladder(out,t0,f,cycles,pk){const d=cycles/f+.02,s=A_.buf(d,(dd,n,sr)=>{for(let i=0;i<n;i++){const tt=i/sr;dd[i]=Math.sin(2*Math.PI*f*tt)*Math.exp(-tt*f/(cycles*.55))*Math.min(1,tt*f*2)}});const g=A_.g(pk===undefined?1:pk);s.start(t0);A_.chain(s,g,out);return d}
/* ---------- the voices: kind -> {w: underwater source level, a: in-air level, play} ---------- */
const VOX={
 /* bottlenose & other dolphins: frequency-modulated whistles, mean peak ~10 kHz, 7-14 kHz, ~0.5 s, louder in the middle (Janik 2000; Adriatic whistle studies) */
 whistle:{w:150,play(o,t,x){const f0=rnd(6500,9500),sh=Math.floor(rnd(0,4)),d=rnd(.3,.9),c=sh===0?[[0,f0],[d,f0*1.7]]:sh===1?[[0,f0*1.6],[d*.5,f0],[d,f0*1.5]]:sh===2?[[0,f0],[d*.3,f0*1.5],[d*.6,f0*.9],[d,f0*1.6]]:[[0,f0*1.4],[d,f0*.8]];
   tone(o,t,d,'sine',c,0,0,d*.25,d*.3,.8);tone(o,t,d,'sine',c.map(([q,f])=>[q,f*2]),0,0,d*.25,d*.3,.1);return d+.2}},
 /* echolocation: broadband clicks, the audible part is a ticking train that speeds into a buzz */
 clicks:{w:165,play(o,t){const d=rnd(.5,1.4);pulses(o,t,d,rnd(15,40),rnd(80,350),.00012,3500,.35);return d+.1}},
 squawk:{w:152,play(o,t){const d=rnd(.25,.6);pulses(o,t,d,rnd(250,500),rnd(400,900),.0004,800,.35);return d+.1}},
 /* dolphin breath at the surface: a sharp "chuff" */
 dBlow:{a:84,play(o,t){nb(o,t,.12,'bandpass',1100,.7,.005,.12,1);nb(o,t+.18,.22,'bandpass',1700,.9,.04,.1,.35);return .6}},
 porpBlow:{a:76,play(o,t){nb(o,t,.08,'bandpass',1300,1,.004,.1,1);return .3}},
 /* orca pulsed calls: rapid pulse trains heard as a buzzy tone with a sharp end upsweep, often with a separate high-frequency
    component at the same time (two voices at once) - every pod has its own dialect (Ford 1989) */
 orca:{w:148,play(o,t){const d=rnd(.6,1.4),f=rnd(900,1600),s=A_.buf(d,(dd,n,sr)=>{let ph=0;for(let i=0;i<n;i++){const q=i/n,fr=f*(q<.75?1+q*.2:1.15+(q-.75)*6),pr=rnd(.95,1.05);ph+=fr/sr;const p=ph%1;dd[i]=(p<.08?1:-.08)*(Math.sin(q*Math.PI))}});
   const bp=A_.f('bandpass',f*2.2,1.2),g=A_.g(.9);s.start(t);A_.chain(s,bp,g,o);if(Math.random()<.5){const h=rnd(6000,9000);tone(o,t+d*.1,d*.8,'sine',[[0,h],[d*.8,h*rnd(1.05,1.25)]],0,0,.05,.1,.25)}return d+.1}},
 /* humpback: song of moans, whoops, grunts and cries; most units are flat tonal moans over a second long with peaks below 5 kHz,
    and choruses are loudest near 315 and 630 Hz; median unit level 173 dB (Guazzo 2020) */
 humpSong:{w:166,play(o,t){let q=0;const n=Math.floor(rnd(3,6)),base=rnd(140,320);for(let i=0;i<n;i++){const r=Math.random(),k=r<.5?0:r<.65?1:r<.8?2:3,d=k===0?rnd(1.2,3):k===1?rnd(.6,1.1):k===2?rnd(.3,.6):rnd(1,1.8);
     if(k===0)tone(o,t+q,d,'sawtooth',[[0,base],[d*.6,base*1.25],[d,base*.9]],base*3,3,.25,.4,.8,[5,base*.02]);
     else if(k===1)tone(o,t+q,d,'sawtooth',[[0,base*1.4],[d,base*4.2]],base*6,2,.06,.2,.7);
     else if(k===2)pulses(o,t+q,d,rnd(30,60),rnd(30,60),.004,40,.8,base*.6);
     else tone(o,t+q,d,'sine',[[0,rnd(900,1500)],[d,rnd(500,800)]],0,0,.1,.3,.45,[7,20]);
     q+=d+rnd(.4,1.4)}return q+.5}},
 humpCall:{w:140,play(o,t){const d=rnd(.35,.6);tone(o,t,d,'sawtooth',[[0,rnd(120,170)],[d,rnd(280,420)]],500,2.5,.05,.15,.8);return d+.2}},
 /* humpback blow: a loud, wheezy whoosh you can hear across the water */
 hBlow:{a:100,w:150,play(o,t){nb(o,t,1.5,'bandpass',900,.5,.06,.6,1,500);nb(o,t+2.2,.9,'bandpass',600,.6,.2,.3,.35);return 3.4}},
 /* sea lions: harmonic barks in bursts of 1-3; underwater about 1.0-1.4 barks a second, in air about twice as fast (Schusterman 1977) */
 bark:{w:140,a:96,play(o,t,x){const n=Math.floor(rnd(1,4)),gap=x&&x.air?rnd(.36,.5):rnd(.72,1);for(let i=0;i<n;i++){const f=rnd(500,700);tone(o,t+i*gap,.14,'sawtooth',[[0,f*1.1],[.14,f*.85]],900,1.5,.01,.06,.9)}return n*gap+.2}},
 /* dugongs: bird-like chirps (3-18 kHz, under 60 ms, with harmonics) and trills, rising cascades lasting up to 2.2 s (Anderson & Barclay 1995) */
 dugong:{w:140,play(o,t){if(Math.random()<.25){const d=rnd(.6,2),n=Math.floor(d/.07);let f=rnd(3000,4000);for(let i=0;i<n;i++){tone(o,t+i*.07,.05,'sine',[[0,f],[.05,f*1.15]],0,0,.004,.02,.6);tone(o,t+i*.07,.05,'sine',[[0,f*2],[.05,f*2.3]],0,0,.004,.02,.15);f=Math.min(12000,f*1.04)}return d+.2}
   const n=Math.floor(rnd(2,6));for(let i=0;i<n;i++){const a=rnd(3000,6000),b=a*rnd(1.2,1.8),d=rnd(.025,.06);tone(o,t+i*.12,d,'sine',[[0,a],[d,b]],0,0,.004,.02,.7);tone(o,t+i*.12,d,'sine',[[0,a*2],[d,b*2]],0,0,.004,.02,.2)}return n*.12+.1}},
 /* fish */
 grunt:{w:130,play(o,t){const d=rnd(.08,.25);pulses(o,t,d,rnd(25,45),rnd(25,45),.006,60,1,rnd(140,260));return d+.1}},
 /* ships: large container ships and tankers radiate about 186 dB re 1 µPa (McKenna et al. 2012): a deep engine rumble,
    propeller blade-rate beats and a cavitation hiss; low frequencies carry for many kilometres */
 shipNoise:{w:186,a:90,play(o,t){nb(o,t,2.4,'lowpass',150,0,.5,.7,1);pulses(o,t,2.4,6.5,6.5,.03,30,.45);tone(o,t,2.4,'sine',[[0,46],[2.4,47]],0,0,.5,.7,.5);nb(o,t,2.4,'bandpass',1900,.8,.5,.7,.12);return 2.6}},
 /* fishing boats: a diesel thrum, around 175 dB underwater */
 fishBoat:{w:176,a:88,play(o,t){tone(o,t,2,'sawtooth',[[0,58],[2,61]],170,1.2,.3,.4,.55);nb(o,t,2,'lowpass',320,0,.3,.4,.6);return 2.2}},
 /* small outboard engines: a high whine, around 170 dB underwater; fast boats are a major cause of turtle injuries */
 outboard:{w:172,a:96,play(o,t){const f=rnd(150,190);tone(o,t,1.3,'sawtooth',[[0,f],[1.3,f*1.08]],900,1.5,.15,.3,.6,[5,4]);nb(o,t,1.3,'bandpass',2600,.9,.15,.3,.2);return 1.4}},
 /* big groupers: single loud, low booms from the swim bladder peaking near 60 Hz, heard by divers (Mann et al. 2009) */
 boom:{w:145,play(o,t){bladder(o,t,rnd(52,72),rnd(4,7),1);return .7}},
 /* parrotfish biting reef rock: a crunch of broadband clicks, most energy 2-6 kHz (Tricas & Boyle 2014) */
 crunch:{w:132,play(o,t){const n=Math.floor(rnd(2,6));let q=0;for(let i=0;i<n;i++){nb(o,t+q,.025,'bandpass',rnd(2000,6000),1.1,.001,.035,1);nb(o,t+q,.015,'lowpass',500,0,.001,.03,.35);q+=rnd(.18,.4)}return q+.1}},
 whoop:{w:126,play(o,t){tone(o,t,.22,'sine',[[0,rnd(250,350)],[.22,rnd(700,950)]],0,0,.02,.05,.8);return .3}},
 /* damselfish: a pop is one ~7 ms pulse peaking at 680-1300 Hz; a courtship chirp is a quick train of them (Parmentier et al. 2006) */
 pops:{w:124,play(o,t){const n=Math.random()<.5?Math.floor(rnd(1,3)):Math.floor(rnd(4,12)),f=rnd(680,1300),pp=rnd(.02,.04);for(let i=0;i<n;i++)bladder(o,t+i*pp,f*rnd(.95,1.05),rnd(4,8),1);return n*pp+.1}},
 /* red drum: trains of low knocks, fundamental 140-160 Hz, mostly around dusk when they spawn (DOSITS; Montie et al. 2016) */
 drum:{w:135,play(o,t){const n=Math.floor(rnd(3,12)),f=rnd(140,160),pr=rnd(.04,.07);for(let i=0;i<n;i++)bladder(o,t+i*pr,f,3,1);return n*pr+.2}},
 /* oyster toadfish boatwhistle: a tonal hoot 250-650 ms, fundamental 140-260 Hz rising about 11 Hz per °C (Ricci et al. 2017) */
 boatwhistle:{w:130,play(o,t,x){const T=x&&x.temp||22,f=clamp(140+(T-18)*11,140,260),d=rnd(.25,.65);nb(o,t,.06,'lowpass',400,0,.005,.05,.6);tone(o,t+.05,d,'sawtooth',[[0,f*.97],[d,f]],f*2,1.5,.03,.08,.8);return d+.2}},
 /* mantis shrimp: low rumbles near 167 Hz lasting about 0.2 s, mostly at dawn and dusk (Staaterman et al. 2011) */
 rumble:{w:120,play(o,t){const d=rnd(.15,.25);pulses(o,t,d,rnd(150,180),rnd(150,180),.002,60,.8,167);return d+.1}},
 knock:{w:128,play(o,t){const n=Math.floor(rnd(1,4));for(let i=0;i<n;i++)nb(o,t+i*.08,.01,'bandpass',rnd(300,600),2,.001,.04,1);return .4}},
 frt:{w:108,play(o,t){const d=rnd(.6,2);pulses(o,t,d,rnd(40,90),rnd(40,90),.00015,2500,.6);return d+.1}},
 /* surface and splashes: size in cm decides how big it sounds */
 splash:{both:1,play(o,t,x){const s=x.size;nb(o,t,.05+s/2500,'lowpass',Math.max(400,4000-s*2),0,.003,.15+s/900,1);nb(o,t+.02,.1+s/1600,'highpass',2500,0,.01,.25+s/700,.45);
     if(s>300)tone(o,t,.4,'sine',[[0,90],[.4,45]],0,0,.005,.8,.8);return .5+s/500},db:x=>({a:40+22*Math.log10(Math.max(5,x.size)),w:122+22*Math.log10(Math.max(5,x.size))})},
 bubbles:{w:110,play(o,t){const n=Math.floor(rnd(4,10));for(let i=0;i<n;i++)tone(o,t+i*rnd(.02,.07),.03,'sine',[[0,rnd(500,1400)],[.03,rnd(1500,2600)]],0,0,.002,.03,.5);return .7}},
 tBreath:{a:68,play(o,t){nb(o,t,.25,'bandpass',900,.8,.01,.15,1);nb(o,t+.45,.35,'bandpass',1500,1,.1,.1,.4);return 1}},
 /* the player turtle (heard from its own head) */
 pStroke:{self:1,play(o,t){nb(o,t,.3,'lowpass',380,0,.08,.2,1,240);return .6}},
 pBreath:{self:1,play(o,t){nb(o,t,.16,'bandpass',1100,.9,.006,.1,1);nb(o,t+.32,.3,'bandpass',1800,1.1,.12,.08,.45);return .8}},
 pSquelch:{self:1,play(o,t){nb(o,t,.12,'lowpass',1400,0,.005,.1,1,300);tone(o,t+.04,.1,'sine',[[0,320],[.1,130]],0,0,.005,.06,.4);return .35}},
 pCrunch:{self:1,play(o,t){for(let i=0;i<4;i++)nb(o,t+i*rnd(.05,.09),.015,'bandpass',rnd(1800,3200),1.3,.001,.025,1);return .45}},
 pTear:{self:1,play(o,t){nb(o,t,.2,'bandpass',900,1.2,.02,.06,1,2600);return .35}},
 pCrinkle:{self:1,play(o,t){for(let i=0;i<8;i++)nb(o,t+i*rnd(.02,.05),.01,'highpass',4500,0,.001,.015,1);return .5}},
 pLunge:{self:1,play(o,t){nb(o,t,.3,'lowpass',500,0,.03,.15,1,200);return .5}},
 pHurt:{self:1,play(o,t){tone(o,t,.12,'sine',[[0,140],[.12,55]],0,0,.004,.15,1);nb(o,t,.06,'lowpass',900,0,.002,.08,.6);return .4}},
 pRub:{self:1,play(o,t){pulses(o,t,.45,40,60,.003,700,.9);nb(o,t,.4,'bandpass',1100,1.2,.05,.1,.5);return .6}},
 pBubble:{self:1,play(o,t){const n=Math.floor(rnd(6,12));for(let i=0;i<n;i++)tone(o,t+i*rnd(.02,.05),.04,'sine',[[0,rnd(400,900)],[.04,rnd(1200,2200)]],0,0,.003,.04,.6);return .7}},
 peck:{w:104,play(o,t){const n=Math.floor(rnd(1,4));for(let i=0;i<n;i++)nb(o,t+i*.06,.008,'bandpass',rnd(3000,5000),1.5,.001,.015,1);return .3}},
 pCrawl:{self:1,play(o,t,x){nb(o,t,.05,'bandpass',x&&x.wet?900:3200,1,.006,.05,1);return .15}},
 /* beach wildlife */
 gull:{a:88,play(o,t){const n=Math.floor(rnd(4,8));let f=rnd(1250,1450);for(let i=0;i<n;i++){tone(o,t+i*.15,.11,'sawtooth',[[0,f*1.08],[.11,f*.9]],2000,1.3,.012,.04,.8);f*=.97}return n*.15+.1}},
 gullK:{a:86,play(o,t){tone(o,t,.18,'sawtooth',[[0,1500],[.18,1150]],2100,1.4,.01,.05,.9);return .3}},
 hiss:{a:58,play(o,t){nb(o,t,.5,'highpass',2800,0,.04,.2,1);return .8}},
 wing:{a:66,play(o,t){for(let i=0;i<3;i++)nb(o,t+i*.22,.07,'lowpass',500,0,.02,.1,1);return .8}},
 crabRun:{a:44,play(o,t){const d=rnd(.25,.5);pulses(o,t,d,rnd(22,32),rnd(22,32),.0003,3500,.8);return d}},
 crabRasp:{a:52,play(o,t){const d=rnd(.3,.6);pulses(o,t,d,55,70,.0012,1500,.8);return d}},
 raccoon:{a:64,play(o,t){const d=rnd(.4,.8);tone(o,t,d,'sawtooth',[[0,rnd(450,600)],[d,rnd(700,900)]],1400,1.5,.03,.08,.7,[22,120]);return d+.1}},
 sniff:{a:50,play(o,t){for(let i=0;i<3;i++)nb(o,t+i*.12,.05,'bandpass',2500,1,.01,.04,1);return .45}},
 coati:{a:70,play(o,t){const n=Math.floor(rnd(2,5));for(let i=0;i<n;i++)tone(o,t+i*.14,.07,'sine',[[0,rnd(2200,2800)],[.07,rnd(3200,4000)]],0,0,.005,.03,.8);return n*.14+.1}},
 snort:{a:66,play(o,t){nb(o,t,.12,'bandpass',700,1,.005,.08,1);return .3}},
 yip:{a:92,play(o,t){const n=Math.floor(rnd(1,4));for(let i=0;i<n;i++)tone(o,t+i*.28,.18,'sawtooth',[[0,600],[.08,1300],[.18,750]],1300,1.2,.01,.06,.8);return n*.28+.1}},
 howl:{a:96,play(o,t){const d=rnd(1.4,2.2);tone(o,t,d,'sawtooth',[[0,480],[d*.3,900],[d,620]],900,2,.2,.4,.7,[5,12]);return d+.4}},
 bark2:{a:96,play(o,t){const n=Math.floor(rnd(1,3));for(let i=0;i<n;i++){tone(o,t+i*.32,.16,'sawtooth',[[0,rnd(380,480)],[.16,300]],900,1.1,.005,.07,1);nb(o,t+i*.32,.08,'bandpass',1200,1,.003,.05,.4)}return n*.32+.1}},
 pant:{a:58,play(o,t){for(let i=0;i<4;i++)nb(o,t+i*.2,.08,'bandpass',1600,.8,.02,.05,1);return .9}},
 paw:{a:48,play(o,t){nb(o,t,.03,'lowpass',600,0,.002,.05,1);return .1}},
 sCrawl:{a:36,play(o,t){nb(o,t,.05,'bandpass',3000,1,.006,.05,1);return .15}},
 sibChirp:{a:34,play(o,t){tone(o,t,.07,'sine',[[0,rnd(1200,2400)],[.07,rnd(900,1600)]],0,0,.005,.03,1);return .12}},
 ui:{ui:1,play(o,t,x){const f=x&&x.f||660;tone(o,t,.5,'sine',[[0,f],[.5,f]],0,0,.01,.6,.5);tone(o,t+.12,.5,'sine',[[0,f*1.5],[.5,f*1.5]],0,0,.01,.6,.3);return 1.2}}
};
/* play a voice at a world position; pos 'self' = right at the turtle's head */
/* real recordings: if sounds/manifest.json exists (e.g. {"humpSong":["humpback1.mp3"]}), those clips play instead of the synthesis.
   Missing files or folder = synthesis as normal. Use public-domain clips (US government recordings such as NOAA Fisheries and the
   National Park Service) or clips you hold a licence for. */
const REC={};let recTried=false;
export function loadRecordings(base='sounds/'){if(recTried||!AC)return;recTried=true;if(location.protocol==='file:'||!document.querySelector('script[type=module][src]'))return;
  fetch(base+'manifest.json').then(r=>r.ok?r.json():null).then(m=>{if(!m)return;for(const [k,list] of Object.entries(m))for(const f of [].concat(list))
    fetch(base+f).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&AC.decodeAudioData(b)).then(buf=>{if(buf)(REC[k]=REC[k]||[]).push(buf)}).catch(()=>{})}).catch(()=>{})}
function playRec(o,t,list){const b=list[Math.floor(Math.random()*list.length)],s=AC.createBufferSource();s.buffer=b;s.connect(o);s.start(t);return b.duration}
export function snd(kind,pos,x){
  if(!AC||$s.muted||AC.state!=='running')return;const V=VOX[kind];if(!V)return;
  const L=SND.lis,t0=AC.currentTime+.01;let eq,lp=0,pan=0;
  if(V.ui)eq=58;
  else if(pos==='self'||V.self){eq=(SND.hydro&&L.under?-8:0)+{pStroke:40,pBreath:54,pSquelch:50,pCrunch:52,pTear:50,pCrinkle:52,pLunge:46,pHurt:66,pCrawl:42,pRub:46,pBubble:44}[kind]+(x&&x.vol||0);if(L.under&&kind!=='pBreath')lp=2500}
  else{
    const dx=pos[0]-L.x,dy=pos[1]-L.y,dz=pos[2]-L.z,d=Math.hypot(dx,dy,dz)/L.upm,r=Math.max(d,.5);
    const db=V.db?V.db(x):V,srcW=V.both?L.under:V.w!==undefined&&(V.a===undefined||(x&&x.under!==undefined?x.under:pos[1]<0));
    let lvl=srcW?(V.both?db.w:V.w)-62:(V.both?db.a:V.a);if(lvl===undefined||isNaN(lvl))return;
    lvl-=20*Math.log10(r);
    if(!V.both&&srcW!==L.under){lvl-=srcW?20:26;lp=srcW?500:700}else if(L.under)lp=Math.max(1800,18000/(1+r/25));
    eq=lvl+(x&&x.vol||0);
    /* hydrophone (Listen mode) amplifies what travels through the water */
    if(SND.hydro&&L.under&&(srcW||V.both))eq+=10;
    if(SND.onPing&&L.under&&(srcW||V.both))SND.onPing(kind,pos,eq,x);
    if(d>.05){const hd=Math.hypot(dx,dz)||1;pan=L.map?clamp(dx/(L.upm*4),-1,1)*.8:clamp((dz*Math.cos(L.yaw)-dx*Math.sin(L.yaw))/hd,-1,1)*.75}}
  if(eq<14)return;if(SND.voices>24&&eq<50)return;if(SND.voices>40)return;
  try{const g=A_.g(eqGain(eq));let head=g;
    if(lp){const f=A_.f('lowpass',lp);g.connect(f);head=f}
    if(AC.createStereoPanner&&pan){const p=AC.createStereoPanner();p.pan.value=pan;head.connect(p);head=p}
    head.connect(master);SND.voices++;const dur=(REC[kind]&&REC[kind].length?playRec(g,t0,REC[kind]):V.play(g,t0,x||{}))||1;(SND.log=SND.log||[]).push(kind+':'+Math.round(eq));if(SND.log.length>200)SND.log.shift();
    setTimeout(()=>{SND.voices--;try{g.disconnect()}catch(e){}},(dur+1)*1000);return dur}catch(e){}
}
export function blip(fr,dur,type){
  if(!AC||$s.muted)return;if(fr>=600){snd('ui',null,{f:fr});return}return;
  try{const o=AC.createOscillator(),g=AC.createGain();o.type=type||'sine';o.frequency.setValueAtTime(fr,AC.currentTime);o.frequency.exponentialRampToValueAtTime(fr*.5,AC.currentTime+dur);
  g.gain.setValueAtTime(.15,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+dur);o.connect(g);g.connect(master);o.start();o.stop(AC.currentTime+dur)}catch(e){}
}

/* who makes which sounds (sharks, rays, jellies, eels, tuna and most fish are silent) */
const DOLV=[['whistle',2,7],['clicks',4,12],['squawk',12,28]];
const VOICE_BY={dolphin:DOLV,ipdolphin:DOLV,spotdolphin:DOLV,spinner:DOLV,orca:[['orca',3,9],['clicks',8,16]],porpoise:[],
 sealion:[['bark',6,14]],galsealion:[['bark',6,14]],dugong:[['dugong',6,15]],
 frgrunt:[['grunt',3,9]],grouper:[['boom',8,20]],stoplight:[['crunch',4,10]],bumphead:[['crunch',3,8]],napoleon:[['crunch',9,18]],
 sgtmajor:[['pops',5,12],['whoop',10,22]],chromis:[['pops',5,12]],anthias:[['pops',8,16]],clown:[['pops',6,12]],redclown:[['pops',6,12]],
 goliath:[['boom',6,16]],gag:[['boom',14,30]],reddrum:[['drum',4,10]],damsel:[['pops',5,12]],garibaldi:[['knock',6,14]],humu:[['knock',6,14]],trigger:[['knock',8,16]],titantrig:[['knock',6,14]],bicolor:[['pops',4,10]],ytdamsel:[['pops',5,12]],humbug:[['pops',5,12]],squirrel:[['grunt',6,14],['knock',9,20]],kelprock:[['grunt',12,26]],cod:[['grunt',8,18]],herring:[['frt',6,14]]};
export function voiceTick(e,dt){
  const sp=e.sp,id=e.id;if(e.dist>6500||!AC)return;
  if(sp.t==='whale'){if(e.sing===undefined)e.sing=Math.random()<.45;e.vT=(e.vT===undefined?rnd(0,4):e.vT)-dt;
    if(e.vT<=0&&e.y<-sp.L*.3){const d=snd(e.sing?'humpSong':'humpCall',[e.x,e.y,e.z])||4;e.vT=e.sing?d+rnd(.5,2.5):rnd(10,24)}return}
  const V=VOICE_BY[id];if(!V||!V.length)return;
  if(!e.vt)e.vt=V.map(v=>rnd(0,v[2]));
  for(let i=0;i<V.length;i++){e.vt[i]-=dt;if(e.vt[i]>0)continue;e.vt[i]=rnd(V[i][1],V[i][2]);
    const m=e.mem&&e.mem.length?e.mem[Math.floor(Math.random()*e.mem.length)]:e;
    if(sp.t==='sealion'&&m.y>-sp.L*.4)snd('bark',[m.x,20,m.z],{air:1,under:false,src:id});else if(m.y<-10)snd(V[i][0],[m.x,m.y,m.z],{src:id})}}

/* unseen callers around the listener: toadfish on oyster reefs, mantis shrimp and damselfish on reefs, red drum at dusk */
export function habitatDue(){return !!(AC&&SND.lis&&SND.lis.under&&AC.currentTime>=(SND.habN||0))}
export function habitatVoices(o){SND.habN=AC.currentTime+rnd(2.5,6);
  const L=SND.lis,a=Math.random()*6.283,r=rnd(400,2500),pos=[L.x+Math.cos(a)*r,L.y-rnd(50,300),L.z+Math.sin(a)*r],dusk=o.hr>17&&o.hr<22,dawn=o.hr>4&&o.hr<8;
  if(o.oyster&&o.temp>16&&Math.random()<.7){snd('boatwhistle',pos,{temp:o.temp,src:'toadfish'});return}
  if(o.drum&&dusk&&Math.random()<.6){snd('drum',pos,{src:'reddrum'});return}
  if(o.bio==='reef'){const q=Math.random();if(q<(dusk||dawn?.45:.15))snd('rumble',pos,{src:'mantis'});else if(q<.7)snd('pops',pos,{src:'damsel'})}}
