import type {PitchFrame} from './contracts.js';
import {hzMidi} from './scoring.js';
export const RANGE_MIN_HZ=45,RANGE_MAX_HZ=1800;
export const RANGE_MIN_MIDI=Math.round(hzMidi(RANGE_MIN_HZ)),RANGE_MAX_MIDI=Math.round(hzMidi(RANGE_MAX_HZ));
export interface VoiceRangeRecord {version:1;profile:string;created:string;notes:number[];}
/** Short evidence filter, no target, no timed hold. Absolute octave, bounded memory. */
export class VoiceRange {
 private seen=new Set<number>();
 private recent:{midi:number;end:number;epoch:number}[]=[];
 get notes(){return [...this.seen].sort((a,b)=>a-b);}
 push(f:PitchFrame):number|null{
  const hz=f.frequencyHz;
  if(f.quality!=='valid'||!f.voiced||hz===null||!Number.isFinite(hz)||hz<RANGE_MIN_HZ||hz>RANGE_MAX_HZ||!Number.isFinite(f.confidence)||f.confidence<.85||!Number.isFinite(f.supportStartSec)||!Number.isFinite(f.supportEndSec)||f.supportStartSec<0||f.supportEndSec<=f.supportStartSec){this.recent=[];return null;}
  const midi=hzMidi(hz),last=this.recent.at(-1);
  if(last&&(last.epoch!==f.epoch||Math.abs(f.supportStartSec-last.end)>.004))this.recent=[];
  this.recent.push({midi,end:f.supportEndSec,epoch:f.epoch});if(this.recent.length>3)this.recent.shift();
  if(this.recent.length<3)return null;
  const sorted=this.recent.map(x=>x.midi).sort((a,b)=>a-b);
  if(sorted[2]-sorted[0]>1.05)return null;
  const note=Math.round(sorted[1]);this.seen.add(note);return note;
 }
}
export function rangeSummary(notes:readonly number[]){if(!notes.length)return null;const low=Math.min(...notes),high=Math.max(...notes);return {low,high,semitones:high-low};}
// Illustrative choral spans, not diagnostic voice classifications or comfortable tessituras.
export const CHOIR_RANGES=[{name:'Basse',low:40,high:64},{name:'Baryton',low:45,high:69},{name:'Ténor',low:48,high:72},{name:'Alto',low:53,high:77},{name:'Mezzo-soprano',low:57,high:81},{name:'Soprano',low:60,high:84}];
export function rangeMatches(notes:readonly number[]){const s=rangeSummary(notes);if(!s||s.semitones<1)return [];return CHOIR_RANGES.map(r=>({...r,coverage:Math.round(100*Math.max(0,Math.min(r.high,s.high)-Math.max(r.low,s.low))/(r.high-r.low))}));}
export function validateVoiceRanges(value:unknown,profiles:readonly string[]):asserts value is VoiceRangeRecord[]{
 if(!Array.isArray(value)||value.length>profiles.length)throw Error('Étendues vocales invalides.');const seen=new Set<string>();
 for(const r of value){if(!r||r.version!==1||!profiles.includes(r.profile)||seen.has(r.profile)||typeof r.created!=='string'||!Number.isFinite(Date.parse(r.created))||!Array.isArray(r.notes)||r.notes.length<2||r.notes.length>RANGE_MAX_MIDI-RANGE_MIN_MIDI+1||!r.notes.every((n:unknown,i:number)=>typeof n==='number'&&Number.isInteger(n)&&n>=RANGE_MIN_MIDI&&n<=RANGE_MAX_MIDI&&(i===0||n>r.notes[i-1])))throw Error('Étendue vocale invalide.');seen.add(r.profile);}
}
