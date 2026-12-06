import type { AlignmentAssignment, ReferenceNote } from './contracts.js';
/** User-supplied boundaries, seconds relative to the selected excerpt.
 * No pitch information is consulted. Unlisted notes are explicitly ambiguous. */
export const MANUAL_VERSION='manual-intervals-1';
export function manualAssignments(notes:readonly ReferenceNote[],source:string,duration:number):AlignmentAssignment[]{
 if(!Number.isFinite(duration)||duration<=0||source.length>200000)throw Error('Passage invalide.');
 const map=new Map<number,{start:number;end:number}>();
 for(const line of source.split(/\r?\n/)){
  if(!line.trim()||line.trim().startsWith('#'))continue;
  const parts=line.trim().split(/\s+/);if(parts.length!==3||!parts.every(p=>/^\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(p)))throw Error('Format : numéro début fin (ex. 1 0.20 0.65).');
  const [i,start,end]=parts.map(p=>Number(p.replace(',','.')));if(!Number.isInteger(i)||i<1||i>notes.length||map.has(i)||start<0||end<=start||end>duration+1e-7)throw Error(`Intervalle invalide pour note ${i}.`);
  map.set(i,{start,end});
 }
 if(!map.size)throw Error('Saisir au moins un intervalle.');
 let end=0;return notes.map((n,i)=>{const v=map.get(i+1);if(!v)return {noteId:n.id,startSec:null,endSec:null,status:'ambiguous',confidence:null,timingErrorMs:null};if(v.start<end-1e-7)throw Error('Intervalles non monotones ou chevauchants.');end=v.end;return {noteId:n.id,startSec:v.start,endSec:v.end,status:'matched',confidence:null,timingErrorMs:null};});
}
