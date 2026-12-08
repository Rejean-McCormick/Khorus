import type {ReferenceNote} from './contracts.js';
export const RHYTHM_VERSION='onset-evidence-1';
export interface RhythmNote {noteId:string;status:'on_time'|'early'|'late'|'unconfirmed'|'unattempted';errorMs:number|null;observedSec:number|null;}
export interface RhythmReport {version:string;offsetMs:number;toleranceMs:number;notes:RhythmNote[];expected:number;observed:number;onTime:number;unconfirmed:number;unattempted:number;medianAbsMs:number|null;}
/** One-to-one monotone onset matching, independent of target pitch. No inferred offset.
 * Unconfirmed is not proof of absence. Offset is a user-declared timing correction only. */
export function rhythmReport(notes:readonly ReferenceNote[],onsets:readonly number[],cutoff:number,offsetMs=0,toleranceMs=80):RhythmReport {
 if(!Number.isFinite(cutoff)||cutoff<0||!Number.isFinite(offsetMs)||Math.abs(offsetMs)>500||!Number.isFinite(toleranceMs)||toleranceMs<10||toleranceMs>200)throw Error('Paramètres rythmiques invalides.');
 if(onsets.some((t,i)=>!Number.isFinite(t)||(i>0&&t<=onsets[i-1])))throw Error('Attaques non monotones.');
 let j=0;const rows:RhythmNote[]=notes.map((n,i)=>{
  if(n.startSec>=cutoff)return {noteId:n.id,status:'unattempted',errorMs:null,observedSec:null};
  const prev=notes[i-1],next=notes[i+1],center=n.startSec;
  // Exclusive midpoint cells: an onset can never serve two notes.
  const lo=Math.max(center-.25,prev?(prev.startSec+center)/2:-Infinity),hi=Math.min(center+.25,next?(next.startSec+center)/2:Infinity);
  while(j<onsets.length&&onsets[j]-offsetMs/1000<lo)j++;
  let best=-1,delta=Infinity;
  while(j<onsets.length&&onsets[j]-offsetMs/1000<hi&&onsets[j]<cutoff){const d=(onsets[j]-center)*1000-offsetMs;if(Math.abs(d)<Math.abs(delta)){best=j;delta=d;}j++;}
  if(best<0)return {noteId:n.id,status:'unconfirmed',errorMs:null,observedSec:null};
  return {noteId:n.id,status:Math.abs(delta)<=toleranceMs+1e-7?'on_time':delta<0?'early':'late',errorMs:delta,observedSec:onsets[best]};
 });
 const errors=rows.flatMap(n=>n.errorMs===null?[]:[Math.abs(n.errorMs)]).sort((a,b)=>a-b),m=errors.length;
 return {version:RHYTHM_VERSION,offsetMs,toleranceMs,notes:rows,expected:rows.length,observed:m,onTime:rows.filter(n=>n.status==='on_time').length,unconfirmed:rows.filter(n=>n.status==='unconfirmed').length,unattempted:rows.filter(n=>n.status==='unattempted').length,medianAbsMs:m?(errors[Math.floor((m-1)/2)]+errors[Math.floor(m/2)])/2:null};
}
/** Validate derived report values during restore; historical pitch-only reports stay compatible. */
export function validateRhythm(r:RhythmReport,ids:readonly string[]){
 if(!r||r.version!==RHYTHM_VERSION||!Number.isFinite(r.offsetMs)||Math.abs(r.offsetMs)>500||!Number.isFinite(r.toleranceMs)||r.toleranceMs<10||r.toleranceMs>200||!Array.isArray(r.notes)||r.notes.length!==ids.length||r.expected!==ids.length)throw Error('Rapport rythmique invalide.');
 let prev=-Infinity;for(let i=0;i<r.notes.length;i++){const n=r.notes[i];if(!n||n.noteId!==ids[i])throw Error('Identité rythmique invalide.');if(n.status==='unconfirmed'||n.status==='unattempted'){if(n.errorMs!==null||n.observedSec!==null)throw Error('Attaque non confirmée avec mesure.');}else{if(!['on_time','early','late'].includes(n.status)||!Number.isFinite(n.errorMs)||!Number.isFinite(n.observedSec)||n.observedSec!<=prev)throw Error('Mesure rythmique invalide.');const status=Math.abs(n.errorMs!)<=r.toleranceMs+1e-7?'on_time':n.errorMs!<0?'early':'late';if(n.status!==status)throw Error('Statut rythmique incohérent.');prev=n.observedSec!;}}
 const e=r.notes.flatMap(n=>n.errorMs===null?[]:[Math.abs(n.errorMs)]).sort((a,b)=>a-b),m=e.length;const median=m?(e[Math.floor((m-1)/2)]+e[Math.floor(m/2)])/2:null;
 if(r.observed!==m||r.onTime!==r.notes.filter(n=>n.status==='on_time').length||r.unconfirmed!==r.notes.filter(n=>n.status==='unconfirmed').length||r.unattempted!==r.notes.filter(n=>n.status==='unattempted').length||r.medianAbsMs!==median)throw Error('Résumé rythmique incohérent.');
}
