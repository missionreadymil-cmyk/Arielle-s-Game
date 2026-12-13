/* First Tide - state.js
   Game-wide mutable state that more than one module reassigns (ES module imports are read-only bindings). */
import { BEACHES } from './config.js';
export const $s = {
  B:BEACHES[0],
  S:null,
  phase:'menu',
  muted:false,
  sandDirty:true,
  tipT:0,
  G3t0:0,
  curMesh:null,
  curProg:null,
  OP:null,
  OCAM:'eye',
  ODRIFT:false,
  last:performance.now()
};

/* 'turtle' or 'human' eyes, remembered between visits */
let eyes0='turtle';try{eyes0=localStorage.getItem('ft_eyes')||'turtle'}catch(e){}
$s.eyes=eyes0;
