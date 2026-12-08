/** Backing is never time-stretched or transposed. Offset is file time of first selected note. */
export function backingPlan(duration:number,offset:number,span:number,speed:number){
 if(![duration,offset,span,speed].every(Number.isFinite)||offset<0||span<=0||speed!==1||offset+span>duration+.000001)throw Error('Accompagnement : vitesse 100 %, début valide et fichier assez long requis.');
 return {offset,duration:span};
}
/** Audio replay only: never invent samples or use replay to compute scores. */
export type ReplayResult={blob:Blob|null;status:'complete'|'partial'|'unavailable';reason:string;durationSec:number};
type ReplaySegment={first:number;count:number;parts:Float32Array[]};
export class VoiceReplay {
 private segments:ReplaySegment[]=[];private count=0;private invalid:string|null=null;
 constructor(readonly rate:number,readonly maxSeconds=190){if(!Number.isInteger(rate)||rate<8000||rate>192000||!Number.isFinite(maxSeconds)||maxSeconds<=0||maxSeconds>190)throw Error('PCM invalide.');}
 push(pcm:Float32Array,first:number){
  if(this.invalid)return;
  const last=this.segments.at(-1);
  if(!Number.isSafeInteger(first)||first<0||!pcm.length||!Number.isSafeInteger(first+pcm.length)||last&&first<last.first+last.count){this.reject('Indices PCM invalides ou chevauchants.');return;}
  if(this.count+pcm.length>this.rate*this.maxSeconds){this.reject('Limite de mémoire audio dépassée.');return;}
  if(last&&first===last.first+last.count){last.parts.push(pcm.slice());last.count+=pcm.length;}
  else {if(this.segments.length>=4096){this.reject('Trop de discontinuités PCM.');return;}this.segments.push({first,count:pcm.length,parts:[pcm.slice()]});}
  this.count+=pcm.length;
 }
 private reject(reason:string){this.clear();this.invalid=reason;}
 /** Legacy strict API: no replay at all if a gap occurred. */
 take(startSample:number,endSample:number):Blob|null{
  if(this.segments.length>1){this.clear();return null;}
  return this.takeDetailed(startSample,endSample).blob;
 }
 /** UI API: if necessary, expose only the longest actual contiguous excerpt, explicitly labelled partial. */
 takeDetailed(startSample:number,endSample:number):ReplayResult{
  const unavailable=(reason:string):ReplayResult=>({blob:null,status:'unavailable',reason,durationSec:0});
  try{
   if(this.invalid)return unavailable(this.invalid);
   if(!Number.isSafeInteger(startSample)||!Number.isSafeInteger(endSample)||endSample<=startSample)return unavailable('Fenêtre de réécoute invalide.');
   const candidates=this.segments.map(s=>({s,a:Math.max(0,startSample-s.first),b:Math.min(s.count,endSample-s.first)})).filter(x=>x.b>x.a);
   if(!candidates.length)return unavailable('Aucun échantillon PCM reçu dans la fenêtre demandée.');
   const {s,a,b}=candidates.reduce((best,x)=>x.b-x.a>best.b-best.a?x:best);
   const data=new ArrayBuffer(44+(b-a)*2),v=new DataView(data);const str=(at:number,t:string)=>{for(let i=0;i<t.length;i++)v.setUint8(at+i,t.charCodeAt(i));};
   str(0,'RIFF');v.setUint32(4,data.byteLength-8,true);str(8,'WAVE');str(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,this.rate,true);v.setUint32(28,this.rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,'data');v.setUint32(40,(b-a)*2,true);
   let pos=0;for(const p of s.parts){for(let i=Math.max(0,a-pos);i<Math.min(p.length,b-pos);i++){const x=p[i];if(!Number.isFinite(x))return unavailable('Échantillon PCM non fini.');v.setInt16(44+(pos+i-a)*2,Math.round(Math.max(-1,Math.min(1,x))*32767),true);}pos+=p.length;}
   const complete=s.first+a===startSample&&s.first+b===endSample;
   return {blob:new Blob([data],{type:'audio/wav'}),status:complete?'complete':'partial',reason:complete?'':'Capture incomplète : seul le plus long extrait continu réellement reçu est disponible.',durationSec:(b-a)/this.rate};
  }finally{this.clear();}
 }
 clear(){this.segments=[];this.count=0;this.invalid=null;}
}
