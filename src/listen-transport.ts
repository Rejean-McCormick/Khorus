import type {ReferenceNote} from './contracts.js';
import {secondsAt,type Song} from './music.js';
export function listenRates(initial:number,repetitions:number,increment:number):number[]{
 if(!Number.isInteger(initial)||initial<25||initial>150||initial%5||!Number.isInteger(repetitions)||repetitions<1||repetitions>20||![0,5,10,15].includes(increment))throw Error('Réglages de boucle invalides.');
 return Array.from({length:repetitions},(_,i)=>Math.min(150,initial+i*increment));
}
/** Retain occurrence identities and rests; the first selected attack is time zero. */
export function listenFrom(notes:readonly ReferenceNote[],index:number):ReferenceNote[]{
 if(!Number.isInteger(index)||index<0||index>=notes.length)throw Error('Note de départ invalide.');
 const origin=notes[index].startSec;return notes.slice(index).map(n=>({...n,startSec:n.startSec-origin,endSec:n.endSec-origin}));
}
/** Quarter-note pulse on the original beat grid, including tempo changes and rests. */
export function listenClicks(song:Song,first:number,lastExclusive:number,rate:number):number[]{
 if(!Number.isFinite(rate)||rate<.25||rate>1.5||!Number.isInteger(first)||!Number.isInteger(lastExclusive)||first<0||lastExclusive>song.notes.length||first>=lastExclusive)throw Error('Métronome : passage invalide.');
 const a=song.notes[first].beat,b=song.notes[lastExclusive-1].beat+song.notes[lastExclusive-1].duration,origin=secondsAt(a,song.tempos),out:number[]=[];
 for(let beat=Math.ceil(a);beat<b;beat++){if(out.length>=7500)throw Error('Métronome : passage trop long.');out.push((secondsAt(beat,song.tempos)-origin)/rate);}
 return out;
}
