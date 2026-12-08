/** Explicit local backing storage. Separate from private microphone data and JSON reports. */
export type TrackKind='song'|'instrumental';
export interface Track {songId:string;kind:TrackKind;firstNote:number;offset:number;name:string;type:string;lastModified:number;audio:Blob;}
const DB='khorus-practice-memory',STORE='items';
export const trackKey=(songId:string,kind:TrackKind)=>JSON.stringify(['track',songId,kind]);
export const prefsKey=(profile:string)=>JSON.stringify(['prefs',profile]);
export function validateTrack(t:Track):Track{if(!t||typeof t.songId!=='string'||!t.songId||!['song','instrumental'].includes(t.kind)||!Number.isSafeInteger(t.firstNote)||t.firstNote<1||!Number.isFinite(t.offset)||t.offset<0||t.offset>600||typeof t.name!=='string'||!t.name||t.name.length>255||typeof t.type!=='string'||!Number.isFinite(t.lastModified)||!(t.audio instanceof Blob)||t.audio.size<1||t.audio.size>60_000_000)throw Error('Accompagnement mémorisé invalide (60 Mo max).');return t;}
const options:Record<string,readonly string[]>={mode:['phrase','coach','solfege','note','karaoke','timed','file','free'],'hold-duration':['0.3','0.5','1','1.5','2'],'preview-policy':['always','first','note','never'],countdown:['0','1','3','5'],'backing-kind':['song','instrumental','melody'],octave:['-1','0','1'],tolerance:['15','25','50'],'mic-detector':['pitchy','swift']};
export const preferenceIds=[...Object.keys(options),'speed','backing-volume','octave-free'];
export function validatePreferences(raw:unknown):Record<string,string|boolean>{const out:Record<string,string|boolean>={};if(!raw||typeof raw!=='object')return out;const r=raw as Record<string,unknown>;for(const [id,values] of Object.entries(options)){const v=r[id];if(typeof v==='string'&&values.includes(v))out[id]=v;}for(const [id,min,max] of [['speed',25,150],['backing-volume',0,100]] as const){const v=r[id];if(typeof v==='string'&&/^\d+$/.test(v)&&+v>=min&&+v<=max&&+v%5===0)out[id]=v;}if(typeof r['octave-free']==='boolean')out['octave-free']=r['octave-free'];return out;}
export function resolveTrack(t:Track,firstNote:number):{file:File;offset:number}{validateTrack(t);if(t.firstNote!==firstNote)throw Error('Le début du passage a changé. Charge la piste mémorisée et règle son décalage, puis mémorise à nouveau.');return {file:new File([t.audio],t.name,{type:t.type,lastModified:t.lastModified}),offset:t.offset};}
function open():Promise<IDBDatabase>{return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);let blocked=false;r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onblocked=()=>{blocked=true;reject(Error('Stockage des pistes bloqué par un autre onglet.'));};r.onerror=()=>reject(r.error);r.onsuccess=()=>{if(blocked){r.result.close();return;}r.result.onversionchange=()=>r.result.close();resolve(r.result);};});}
export class PracticeMemory {
 private async tx<T>(mode:IDBTransactionMode,action:(s:IDBObjectStore)=>IDBRequest<T>):Promise<T>{const db=await open();try{return await new Promise<T>((resolve,reject)=>{const tx=db.transaction(STORE,mode);let req:IDBRequest<T>;try{req=action(tx.objectStore(STORE));}catch(e){tx.abort();reject(e);return;}tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error??req.error??Error('Transaction annulée.'));});}finally{db.close();}}
 async getTrack(songId:string,kind:TrackKind){const r=await this.tx('readonly',s=>s.get(trackKey(songId,kind)));return r===undefined?null:validateTrack(r);}
 async putTrack(t:Track){validateTrack(t);await this.tx('readwrite',s=>s.put(t,trackKey(t.songId,t.kind)));}
 async deleteTrack(songId:string,kind:TrackKind){await this.tx('readwrite',s=>s.delete(trackKey(songId,kind)));}
 async getPrefs(profile:string){return validatePreferences(await this.tx('readonly',s=>s.get(prefsKey(profile))));}
 async putPrefs(profile:string,p:unknown){await this.tx('readwrite',s=>s.put(validatePreferences(p),prefsKey(profile)));}
 async deletePrefs(profile:string){await this.tx('readwrite',s=>s.delete(prefsKey(profile)));}
 async clear(){await this.tx('readwrite',s=>s.clear());}
 async deleteSong(songId:string){const db=await open();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');const s=tx.objectStore(STORE);for(const kind of ['song','instrumental'] as const)s.delete(trackKey(songId,kind));tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
}
