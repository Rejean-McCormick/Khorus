export class PcmCapture {
 constructor(rate,maxSeconds=190){if(!Number.isFinite(rate)||rate<8000||rate>192000)throw Error('Fréquence PCM invalide.');this.rate=rate;this.limit=Math.ceil(rate*maxSeconds);this.blocks=[];this.first=null;this.length=0;}
 push(pcm,first){if(!(pcm instanceof Float32Array)||!pcm.length||!Number.isSafeInteger(first)||first<0)throw Error('Bloc PCM invalide.');if(this.first===null)this.first=first;if(first!==this.first+this.length)throw Error('Discontinuité de capture : analyse neuronale annulée.');if(this.length+pcm.length>this.limit)throw Error('Capture neuronale trop longue.');this.blocks.push(pcm);this.length+=pcm.length;}
 take(){if(!this.length||this.first===null)throw Error('Aucun PCM capturé.');const pcm=new Float32Array(this.length);let pos=0;for(const b of this.blocks){pcm.set(b,pos);pos+=b.length;}const result={pcm,first:this.first};this.clear();return result;}
 clear(){this.blocks=[];this.length=0;this.first=null;}
}
export function shiftSwiftFrames(frames,first,rate){const offset=first/rate;return frames.map(f=>({...f,timeSec:f.timeSec+offset,supportStartSec:Math.max(offset,f.supportStartSec+offset),supportEndSec:f.supportEndSec+offset}));}
