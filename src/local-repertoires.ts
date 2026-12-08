import {parseRepertoire,installRepertoire,type Repertoire} from './repertoire.js';
import type {Song} from './music.js';
export const CATHOLIC_IDS=['catholic-collecte01-prive','catholic-collecte02-prive','catholic'] as const;
export const isCatholic=(id:string)=>CATHOLIC_IDS.some(p=>id.startsWith(`pack:${p}:`));
export function catholicSongs(packs:Repertoire[]):Song[]{return CATHOLIC_IDS.flatMap(id=>packs.find(p=>p.id===id)?.songs??[]);}
export function startupSong(packs:Repertoire[],last:string|null,fallback:Song):Song{const songs=catholicSongs(packs);return songs.find(s=>s.id===last)??songs.find(s=>s.notes.some(n=>n.lyric?.trim()))??songs[0]??fallback;}
/** Never replace an installed extension, including local approval and lyrics. */
export async function mergeLocalPacks(current:Repertoire[],raw:unknown):Promise<Repertoire[]>{
 if(!Array.isArray(raw)||raw.length>3)throw Error('Liste locale invalide.');let next=current;const seen=new Set<string>();
 for(const item of raw){if(typeof item!=='string')throw Error('Extension locale invalide.');const p=await parseRepertoire(item);if(!CATHOLIC_IDS.some(id=>id===p.id)||seen.has(p.id))throw Error('Identité locale inattendue ou dupliquée.');seen.add(p.id);if(!next.some(x=>x.id===p.id))next=installRepertoire(next,p);}
 return next;
}
export async function readLocalPacks():Promise<unknown>{
 const response=await fetch('./__local-catholic-packs',{cache:'no-store',signal:AbortSignal.timeout(4000)});
 if(response.status===404)return [];if(!response.ok)throw Error(`Répertoires locaux : HTTP ${response.status}`);return response.json();
}
const LAST='khorus-last-catholic-song-v1';
export function lastCatholic():string|null{try{return localStorage.getItem(LAST);}catch{return null;}}
export function rememberCatholic(id:string){if(isCatholic(id))try{localStorage.setItem(LAST,id);}catch{/* Preference only. */}}
