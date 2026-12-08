import type {ReferenceNote} from './contracts.js';
export type PreviewPolicy='always'|'first'|'note'|'never';
export function previewNotes(notes:readonly ReferenceNote[],policy:PreviewPolicy,attempted:boolean):ReferenceNote[]{
 if(policy==='never'||policy==='first'&&attempted||!notes.length)return [];
 if(policy==='note')return [{...notes[0],startSec:0,endSec:Math.min(.8,notes[0].endSec-notes[0].startSec)}];
 return notes.map(n=>({...n}));
}
/** File offset is the timestamp of the first selected note, in the ORIGINAL recording. */
export function mediaPlan(duration:number,offset:number,span:number,speed:number){
 if(![duration,offset,span,speed].every(Number.isFinite)||duration<=0||duration>600||offset<0||span<=0||speed<.25||speed>1.5||offset+span*speed>duration+.000001)throw Error('Piste : vérifie le début, la durée (10 min max) et la vitesse (25–150 %).');
 return {offset,end:Math.min(duration,offset+span*speed),speed,span};
}
export function guideTime(position:number,offset:number,speed:number){return Math.max(0,(position-offset)/speed);}
export function previewKey(profile:string,songId:string,notes:readonly ReferenceNote[],speed:number,octave:number,mode:string){return JSON.stringify([profile,songId,notes.map(n=>n.id),speed,octave,mode]);}
