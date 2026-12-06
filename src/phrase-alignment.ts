import type {ReferenceNote,AlignmentAssignment} from './contracts.js';
import {alignSegments,type Segment} from './alignment.js';
export const PHRASE_ALIGNMENT_VERSION='pitch-blind-phrase-anchors-1';
export interface PhraseAnchor {noteIndex:number;timeSec:number;}
/** User-declared phrase starts, relative to the selected audio excerpt. */
export function parsePhraseAnchors(text:string,count:number,duration:number):PhraseAnchor[]{
 if(!Number.isFinite(duration)||duration<=0||!Number.isInteger(count)||count<1)throw Error('Passage invalide.');
 const result:PhraseAnchor[]=[];for(const line of text.trim().split(/\r?\n/)){if(!line.trim())continue;const t=line.trim().split(/\s+/);const noteIndex=Number(t[0])-1,timeSec=Number(t[1]);const last=result.at(-1);if(t.length!==2||!Number.isInteger(noteIndex)||noteIndex<1||noteIndex>=count||!Number.isFinite(timeSec)||timeSec<=0||timeSec>=duration||(last&&(last.noteIndex>=noteIndex||last.timeSec>=timeSec)))throw Error('Ancrages invalides : numéro de note (2 à N) et seconde croissants.');result.push({noteIndex,timeSec});}return result;
}
export function alignPhrases(notes:readonly ReferenceNote[],segments:readonly Segment[],anchors:readonly PhraseAnchor[],duration:number){
 if(!anchors.length)return alignSegments(notes,segments);
 const parsed=parsePhraseAnchors(anchors.map(a=>`${a.noteIndex+1} ${a.timeSec}`).join('\n'),notes.length,duration);
 const boundaries=[{noteIndex:0,timeSec:0},...parsed,{noteIndex:notes.length,timeSec:duration}];
 const assignments:AlignmentAssignment[]=[];const phrases=[];const warnings=['Alignement par phrases avec ancrages utilisateur, expérimental. Aucune hauteur cible utilisée. Un segment traversant un ancrage reste incertain.'];
 for(let k=0;k<boundaries.length-1;k++){const a=boundaries[k],b=boundaries[k+1],ns=notes.slice(a.noteIndex,b.noteIndex), ss=segments.filter(s=>s.startSec>=a.timeSec-1e-7&&s.endSec<=b.timeSec+1e-7);const crossing=segments.some(s=>(s.startSec<a.timeSec-1e-7&&s.endSec>a.timeSec+1e-7)||(s.startSec<b.timeSec-1e-7&&s.endSec>b.timeSec+1e-7));const r=alignSegments(ns,ss);const accepted=crossing?ns.map(n=>({noteId:n.id,startSec:null,endSec:null,status:'ambiguous' as const,confidence:null,timingErrorMs:null})):r.assignments;assignments.push(...accepted);phrases.push({from:a.noteIndex,to:b.noteIndex,startSec:a.timeSec,endSec:b.timeSec,scale:r.scale,offset:r.offset,crossing});if(crossing)warnings.push(`Phrase ${k+1} : segment traversant une frontière ; correspondances incertaines.`);else if(r.assignments.some(x=>x.status==='ambiguous'))warnings.push(`Phrase ${k+1} : correspondances incertaines.`);}
 return {assignments,segments,scale:null,offset:null,warnings,phrases,anchors:parsed};
}
