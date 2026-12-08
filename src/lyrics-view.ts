import type {ReferenceNote} from './contracts.js';
import type {MusicNote} from './music.js';
import {listeningNoteIndex} from './listen-display.js';

/** Reference time only: no microphone inference, no fabricated syllables. */
export function lyricPosition(notes:readonly ReferenceNote[],time:number){
 if(!notes.length||!Number.isFinite(time))return {active:null,anchor:null};
 const i=listeningNoteIndex(notes,time);
 if(i>=0)return {active:notes[i].id,anchor:notes[i].id};
 let lo=0,hi=notes.length;
 while(lo<hi){const m=(lo+hi)>>1;if(notes[m].startSec<=time)lo=m+1;else hi=m;}
 return {active:null,anchor:notes[Math.min(lo,notes.length-1)].id};
}
export function lyricWindow(notes:readonly MusicNote[],anchorIndex:number){
 const size=8,start=Math.min(Math.max(0,notes.length-size),Math.max(0,anchorIndex-2));
 return notes.slice(start,start+size);
}
export class LyricsView {
 private notes:readonly MusicNote[]=[];
 private indices=new Map<string,number>();
 private available=false;
 private solfege=false;
 private last='';
 constructor(private line:HTMLElement,private status:HTMLElement){}
 setNotes(notes:readonly MusicNote[],solfege=false){this.solfege=solfege;this.notes=notes;this.indices=new Map(notes.map((n,i)=>[n.id,i]));this.available=notes.some(n=>!!n.lyric?.trim());this.last='';this.clear();}
 clear(){this.render(null,null);}
 update(timeline:readonly ReferenceNote[],time:number){const {active,anchor}=lyricPosition(timeline,time);this.render(active,anchor);}
 private render(active:string|null,anchor:string|null){
  const index=this.indices.get(anchor??'')??0;
  const key=JSON.stringify([active,index]);if(key===this.last)return;this.last=key;
  this.line.replaceChildren();
  if(!this.available){this.status.textContent='Aucune parole associée aux notes de ce passage. Ajoute les syllabes dans l’éditeur ou importe une mélodie avec paroles.';return;}
  const selected=active===null?undefined:this.notes[this.indices.get(active)??-1];
  this.status.textContent=this.solfege?(selected?'Note à chanter : '+selected.lyric:anchor?'Silence / attente':'Notes du passage'):selected?(selected.lyric?.trim()?(selected.lyric==='↳'?'Prolonge la syllabe précédente':'Syllabe à chanter'):'Note sans syllabe renseignée'):anchor?'Silence / attente':'Paroles du passage';
  for(const n of lyricWindow(this.notes,index)){
   const span=document.createElement('span');span.className='lyric-token';span.dataset.noteId=n.id;
   const syllable=n.lyric?.trim()?n.lyric:'—';span.textContent=syllable;
   if(n.id===active&&n.lyric?.trim()){span.dataset.active='true';span.setAttribute('aria-current','true');}
   if(n.lyric==='↳')span.setAttribute('aria-label','Prolonger la syllabe précédente');
   if(!n.lyric?.trim())span.setAttribute('aria-label','Syllabe non renseignée');
   this.line.append(span);
  }
 }
}
