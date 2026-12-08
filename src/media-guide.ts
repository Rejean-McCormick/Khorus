import {mediaPlan,guideTime} from './practice-options.js';
/** Local native pitch-preserving playback. Media clock != microphone sample clock;
 * deliberately not used for a scored performance. */
export class MediaGuide {
 private audio:HTMLAudioElement|null=null;
 private url:string|null=null;
 private abort:AbortController|null=null;
 private plan:ReturnType<typeof mediaPlan>|null=null;
 private wait(event:string,ready:()=>boolean,timeout=15000){
  const a=this.audio!,signal=this.abort!.signal;
  return new Promise<void>((resolve,reject)=>{
   const cleanup=()=>{clearTimeout(timer);a.removeEventListener(event,check);a.removeEventListener('error',bad);signal.removeEventListener('abort',cancel);};
   const done=(e?:Error)=>{cleanup();e?reject(e):resolve();};
   const check=()=>{if(ready())done();};const bad=()=>done(Error('Lecture du fichier impossible.'));const cancel=()=>done(Error('Lecture annulée.'));
   const timer=setTimeout(()=>done(Error('Délai de préparation audio dépassé.')),timeout);
   a.addEventListener(event,check);a.addEventListener('error',bad);signal.addEventListener('abort',cancel,{once:true});
   if(signal.aborted)cancel();else if(a.error)bad();else check();
  });
 }
 async prepare(file:File,offset:number,span:number,speed:number,volume:number){
  this.stop();if(file.size>60000000)throw Error('Fichier audio trop volumineux (60 Mo max).');
  if(!Number.isFinite(volume)||volume<0||volume>1)throw Error('Volume invalide.');
  const a=new Audio(), controller=new AbortController();this.audio=a;this.abort=controller;
  try{
   if(speed!==1&&!( 'preservesPitch' in a))throw Error('Ce navigateur ne garantit pas la conservation de la tonalité. Utilise Chrome ou Edge, ou 100 %.');
   if('preservesPitch' in a)a.preservesPitch=true;
   a.preload='auto';a.volume=volume;a.defaultPlaybackRate=speed;a.playbackRate=speed;this.url=URL.createObjectURL(file);a.src=this.url;a.load();
   await this.wait('loadedmetadata',()=>a.readyState>=1);
   if(controller.signal.aborted)throw Error('Lecture annulée.');
   a.playbackRate=speed;
   this.plan=mediaPlan(a.duration,offset,span,speed);
   a.currentTime=offset;
   await this.wait('seeked',()=>!a.seeking&&Math.abs(a.currentTime-offset)<.05);
   await this.wait('canplay',()=>a.readyState>=3);
  }catch(e){if(this.audio===a)this.stop();throw e;}
 }
 async start(){const a=this.audio,signal=this.abort?.signal;if(!a||!signal||signal.aborted)throw Error('Piste non prête.');
  let timer:ReturnType<typeof setTimeout>|undefined;let cancel:()=>void=()=>{};
  try{await Promise.race([a.play(),new Promise<never>((_,reject)=>{cancel=()=>reject(Error('Lecture annulée.'));signal.addEventListener('abort',cancel,{once:true});timer=setTimeout(()=>reject(Error('Lecture audio bloquée.')),10000);})]);if(signal.aborted)throw Error('Lecture annulée.');}catch(e){if(this.audio===a)this.stop();throw e;}finally{clearTimeout(timer);signal.removeEventListener('abort',cancel);}
 }
 get elapsed(){return this.audio&&this.plan?guideTime(this.audio.currentTime,this.plan.offset,this.plan.speed):0;}
 get ended(){return !!(this.audio&&this.plan&&(this.audio.ended||this.audio.currentTime>=this.plan.end));}
 get failed(){return !!this.audio?.error;}
 stop(){this.abort?.abort();this.abort=null;const a=this.audio;this.audio=null;this.plan=null;if(a){a.pause();a.removeAttribute('src');a.load();}if(this.url)URL.revokeObjectURL(this.url);this.url=null;}
}
