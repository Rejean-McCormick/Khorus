import type { PitchFrame, ReferenceNote } from './contracts.js';
export const ATTACK_VERSION='energy-valley-0.1';
export interface Attack {timeSec:number;kind:'voice_start'|'energy_recovery';strength:number;}
const usable=(f:PitchFrame)=>f.quality!=='invalid'&&Number.isFinite(f.attackRms)&&f.attackRms!>=0;
/** Independent of the score and pitch target. Conservative amplitude-valley evidence,
 * not a phoneme recognizer. Never manufactures attacks in a constant-amplitude tone. */
export function detectEnergyAttacks(frames:readonly PitchFrame[]):Attack[]{
 const out:Attack[]=[];let last=-Infinity;const window=.115;
 for(let i=1;i<frames.length-1;i++){
  const f=frames[i];if(!usable(f)||!usable(frames[i-1])||!usable(frames[i+1]))continue;
  const e=f.attackRms!;if(e>frames[i-1].attackRms!||e>frames[i+1].attackRms!)continue;
  let l=0,r=0,lt=0,rt=0;
  for(let j=i-1;j>=0&&f.timeSec-frames[j].timeSec<=window;j--){if(!usable(frames[j])||frames[j].epoch!==f.epoch||frames[j+1].supportStartSec-frames[j].supportEndSec>.005)break;l=Math.max(l,frames[j].attackRms!);lt++;}
  for(let j=i+1;j<frames.length&&frames[j].timeSec-f.timeSec<=window;j++){if(!usable(frames[j])||frames[j].epoch!==f.epoch||frames[j].supportStartSec-frames[j-1].supportEndSec>.005)break;r=Math.max(r,frames[j].attackRms!);rt++;}
  const level=Math.min(l,r);if(lt<3||rt<3||level<.008||e>level*.32||f.timeSec-last<.12)continue;
  out.push({timeSec:f.timeSec,kind:'energy_recovery',strength:1-e/level});last=f.timeSec;
 }
 return out;
}
export function splitAtAttacks<T extends {startSec:number;endSec:number}>(segments:readonly T[],attacks:readonly Attack[]):{startSec:number;endSec:number}[]{
 const result:{startSec:number;endSec:number}[]=[];
 for(const s of segments){let start=s.startSec;for(const a of attacks){if(a.timeSec-start>=.075&&s.endSec-a.timeSec>=.075){result.push({startSec:start,endSec:a.timeSec});start=a.timeSec;}}result.push({startSec:start,endSec:s.endSec});}return result;
}
export function articulationEvidence(notes:readonly ReferenceNote[],segments:readonly {startSec:number;endSec:number}[],cutoff=Infinity){
 const used=new Set<number>();return notes.map(n=>{const window=Math.min(.12,(n.endSec-n.startSec)*.4);let best=-1,error=Infinity;for(let i=0;i<segments.length;i++){const d=segments[i].startSec-n.startSec;if(!used.has(i)&&segments[i].startSec<cutoff&&Math.abs(d)<=window&&Math.abs(d)<Math.abs(error)){best=i;error=d;}}if(best>=0)used.add(best);return {noteId:n.id,status:n.startSec>=cutoff?'unattempted':best>=0?'observed':'unconfirmed',onsetErrorMs:best>=0?error*1000:null} as const;});
}
