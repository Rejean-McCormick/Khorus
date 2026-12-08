import {addBuiltinLyrics} from './catalog-lyrics.js';
import {digest,validateSong,type Song,type MusicNote} from './music.js';
/** Public-domain traditional tunes, hand-entered simplified exercises (no recordings; lyrics added after computing musical identity). */
const tunes=[
 {id:'frere-jacques',title:'Frère Jacques',bpm:90, pitches:[60,62,64,60,60,62,64,60,64,65,67,64,65,67,67,69,67,65,64,60,67,69,67,65,64,60,60,55,60,60,55,60], durations:[1,1,1,1,1,1,1,1,1,1,2,1,1,2,.5,.5,.5,.5,1,1,.5,.5,.5,.5,1,1,1,1,2,1,1,2]},
 {id:'au-clair',title:'Au clair de la lune',bpm:86,pitches:[60,60,60,62,64,62,60,64,62,62,60,60,60,60,62,64,62,60,64,62,62,60],durations:[1,1,1,1,2,2,1,1,1,1,4,1,1,1,1,2,2,1,1,1,1,4]},
 {id:'ah-vous-dirai',title:'Ah ! vous dirai-je, maman',bpm:92,pitches:[60,60,67,67,69,69,67,65,65,64,64,62,62,60,67,67,65,65,64,64,62,67,67,65,65,64,64,62,60,60,67,67,69,69,67,65,65,64,64,62,62,60]},
 {id:'ode-joie',title:'Ode à la joie — Beethoven',bpm:96,pitches:[64,64,65,67,67,65,64,62,60,60,62,64,64,62,62,64,64,65,67,67,65,64,62,60,60,62,64,62,60,60],durations:[1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2,1,1,1,1,1,1,1,1,1,1,1,1,1.5,.5,2]},
 {id:'douce-nuit',title:'Douce nuit — début',bpm:72,pitches:[67,69,67,64,67,69,67,64,74,74,71,72,72,67],durations:[1.5,.5,1,3,1.5,.5,1,3,2,1,3,2,1,3]},
];
export async function catalog():Promise<Song[]>{return Promise.all(tunes.map(async t=>{
 let beat=0;const notes=t.pitches.map((midi,i)=>{const duration=t.durations?.[i]??(i%7===6?2:1);const n={id:`${t.id}:${i}`,midi,beat,duration};beat+=duration;return n;});
 const tempos=[{beat:0,bpm:t.bpm}];const song:Song={id:`catalog-${t.id}-1`,title:t.title,voice:'Mélodie simplifiée',notes,tempos,sourceHash:await digest(JSON.stringify({notes,tempos})),approved:false,warnings:['Transcription pédagogique simplifiée, à vérifier à l’écoute. Mélodie traditionnelle ou œuvre du domaine public ; aucun enregistrement ni paroles inclus.']};const enriched=addBuiltinLyrics(song);validateSong(enriched);return enriched;
}));}
export function filterSongs(songs:Song[],query:string,kind:string){const norm=(s:string)=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();const q=norm(query.trim());return songs.filter(s=>(kind==='all'||(kind==='exercise'?s.exercise===true:kind==='catalog'?s.id.startsWith('catalog-')||s.id.startsWith('demo-'):!s.id.startsWith('catalog-')&&!s.id.startsWith('demo-')))&&norm(s.title+' '+s.voice).includes(q));}
export type MelodyDraft={title:string;notes:MusicNote[];tempos:Song['tempos']};
export class MelodyEditor {
 private history:MelodyDraft[];private cursor=0;
 readonly source:Song;
 constructor(source:Song){validateSong(source);this.source=structuredClone(source);this.history=[structuredClone({title:source.title,notes:source.notes,tempos:source.tempos})];}
 get draft(){return structuredClone(this.history[this.cursor]);}
 get canUndo(){return this.cursor>0;}get canRedo(){return this.cursor<this.history.length-1;}
 replace(next:MelodyDraft){const draft=structuredClone(next);validateSong({...this.source,...draft});if(!draft.title.trim()||draft.title.length>512)throw Error('Titre invalide.');if(JSON.stringify(draft)===JSON.stringify(this.history[this.cursor]))return;this.history.splice(this.cursor+1);this.history.push(draft);if(this.history.length>51)this.history.shift();this.cursor=this.history.length-1;}
 undo(){if(this.canUndo)this.cursor--;return this.draft;}redo(){if(this.canRedo)this.cursor++;return this.draft;}
 async revision():Promise<Song>{const d=this.draft;const hash=await digest(JSON.stringify({parent:this.source.id,...d}));const s:Song={...this.source,...d,id:`revision-${hash}`,sourceHash:hash,approved:false,warnings:[...this.source.warnings.filter(w=>!w.startsWith('Révision de ')),`Révision de ${this.source.id} : vérifier à nouveau la mélodie.`]};validateSong(s);return s;}
}
/** Readable, explicitly simplified pitch staff; not a full notation engraver. */
export function staffPosition(midi:number){const m=Math.round(midi),pc=((m%12)+12)%12,steps=[0,0,1,1,2,3,3,4,4,5,6,6],acc=['','♯','','♯','','','♯','','♯','','♭',''];return {step:(Math.floor(m/12)-5)*7+steps[pc],accidental:acc[pc],fractional:Math.abs(m-midi)>1e-7};}
