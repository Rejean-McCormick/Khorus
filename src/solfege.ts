import {digest,noteName,validateSong,type Song,type MusicNote} from './music.js';
/** Fixed-do syllables for display only. Do not overwrite song lyrics or pitch. */
export const solfegeName=(midi:number)=>noteName(midi).replace(/-?\d+$/,'');
export const solfegeNotes=(notes:readonly MusicNote[]):MusicNote[]=>notes.map(n=>({...n,lyric:solfegeName(n.midi)}));
export const SOLFEGE_VERSION='solfege-hold-3';
export const isUntimedSolfegeVersion=(version:string)=>version==='solfege-hold-2'||version===SOLFEGE_VERSION;
export const isSolfegeVersion=(version:string)=>version==='solfege-hold-1'||isUntimedSolfegeVersion(version);
export const HOLD_DURATIONS=[.3,.5,1,1.5,2] as const;
export function validHoldDuration(value:unknown):value is number{return HOLD_DURATIONS.some(n=>n===value);}
/** Original, elementary pedagogical sequences, with no external assets. */
export async function vocalExercises():Promise<Song[]>{
 const patterns=[
  {id:'scale',title:'Gamme de do majeur — montée et descente',pitches:[60,62,64,65,67,69,71,72,71,69,67,65,64,62,60]},
  {id:'five',title:'Cinq notes — Do Ré Mi Fa Sol',pitches:[60,62,64,65,67,65,64,62,60]},
  {id:'thirds',title:'Intervalles — tierces',pitches:[60,64,62,65,64,67,65,69,67,71,69,72,67,64,60]},
  {id:'arpeggio',title:'Arpège majeur — Do Mi Sol Do',pitches:[60,64,67,72,67,64,60]},
  {id:'repeat',title:'Notes répétées — articulation',pitches:[60,60,62,62,64,64,65,65,67,67,65,65,64,64,62,62,60,60]},
  {id:'sustain',title:'Notes longues — tenue et stabilité',pitches:[60,62,64,67,64,62,60],duration:4},
 ];
 return Promise.all(patterns.map(async p=>{const duration=p.duration??1;const notes=p.pitches.map((midi,i)=>({id:`exercise:${p.id}:${i}`,midi,beat:i*duration,duration}));const tempos=[{beat:0,bpm:72}];const song:Song={id:`catalog-exercise-${p.id}-1`,title:p.title,voice:'Exercice vocal',exercise:true,notes,tempos,sourceHash:await digest(JSON.stringify({notes,tempos})),approved:true,warnings:[]};validateSong(song);return song;}));
}
