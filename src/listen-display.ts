import type {ReferenceNote} from './contracts.js';
/** Find the actual scheduled note; gaps and note ends are never highlighted. */
export function listeningNoteIndex(notes:readonly ReferenceNote[],seconds:number):number{
 if(!Number.isFinite(seconds)||seconds<0)return -1;
 let lo=0,hi=notes.length-1;
 while(lo<=hi){const mid=(lo+hi)>>1,n=notes[mid];if(seconds<n.startSec)hi=mid-1;else if(seconds>=n.endSec)lo=mid+1;else return mid;}
 return -1;
}
/** Display only: no mutation of stored titles, reference hashes or attribution. */
export function displaySongLabel(value:string):string{
 const result=value.replace(/\s*\(\s*version\s+p[ée]dagogique\s*\)/giu,'').replace(/\s*\[\s*version\s+p[ée]dagogique\s*\]/giu,'').replace(/\s*[-–—:·]\s*version\s+p[ée]dagogique\b/giu,'').replace(/\bversion\s+p[ée]dagogique\b\s*[-–—:·]?\s*/giu,'').replace(/\s{2,}/g,' ').trim();
 return result||'Mélodie';
}
