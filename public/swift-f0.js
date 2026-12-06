// Browser adapter for the MIT SwiftF0 model. Derived from the public model contract
// (see docs/19-RELEASE-v0.2.md), no ONNX runtime bundled in the base build.
export const RATE=16000,HOP=256;
export function resample16k(pcm,rate){
 if(!Number.isFinite(rate)||rate<8000||rate>192000||!pcm.length)throw Error('PCM invalide');
 if(!(pcm instanceof Float32Array)||pcm.some(x=>!Number.isFinite(x)))throw Error('PCM non fini.');
 if(rate===RATE)return pcm;
 const ratio=rate/RATE,cutoff=.94*Math.min(1,RATE/rate),radius=32,out=new Float32Array(Math.floor(pcm.length/ratio));
 for(let i=0;i<out.length;i++){const p=i*ratio,center=Math.floor(p);let sum=0,w=0;for(let j=Math.max(0,center-radius+1);j<=Math.min(pcm.length-1,center+radius);j++){const x=p-j;if(Math.abs(x)>=radius)continue;const a=Math.PI*x*cutoff,k=cutoff*(Math.abs(a)<1e-12?1:Math.sin(a)/a)*(.5+.5*Math.cos(Math.PI*x/radius));sum+=pcm[j]*k;w+=k;}out[i]=w?sum/w:0;}return out;
}
export async function detectSwift(pcm,rate,ortOverride){
 const ort=ortOverride??await import('./vendor/ort/ort.wasm.min.mjs').catch(()=>{throw Error('SwiftF0 : installer ONNX Runtime Web avec npm run setup:swift, puis reconstruire.');});
 const audio=resample16k(pcm,rate);if(audio.length<HOP)throw Error('Audio trop court pour SwiftF0.');
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./vendor/ort/',import.meta.url).href;
 const session=await ort.InferenceSession.create(new URL('./models/swift-f0.onnx',import.meta.url).href,{executionProviders:['wasm']});
 const n=Math.floor(audio.length/HOP),frames=[];
 try{for(let start=0;start<n;start+=1875){const end=Math.min(start+1875,n),left=Math.max(0,start-11),window=audio.subarray(left*HOP,end<n?(end+10)*HOP:audio.length);
 const result=await session.run({audio:new ort.Tensor('float32',window,[1,window.length]),fmin:new ort.Tensor('float32',Float32Array.of(46.875),[]),fmax:new ort.Tensor('float32',Float32Array.of(2093.75),[])});
 const pitch=result.pitch.data,confidence=result.confidence.data;
 if(pitch.length<end-left||confidence.length<end-left)throw Error('Sortie SwiftF0 incompatible.');
 for(let i=start;i<end;i++){let power=0,peak=0,clipped=0;for(let j=i*HOP;j<(i+1)*HOP;j++){const x=audio[j];power+=x*x;peak=Math.max(peak,Math.abs(x));if(Math.abs(x)>=.999)clipped++;}const rms=Math.sqrt(power/HOP),c=peak<.001?0:confidence[i-left],hz=pitch[i-left];const quality=!Number.isFinite(rms)||clipped/HOP>=.01?'invalid':peak<.001?'valid':Number.isFinite(c)&&c>=.5&&Number.isFinite(hz)&&hz>=46.875&&hz<=2093.75?'valid':'unknown';const voiced=quality==='valid'&&peak>=.001;let ap=0,an=0;for(let j=Math.max(0,i*HOP-HOP/2);j<Math.min(audio.length,i*HOP+HOP/2);j++){ap+=audio[j]**2;an++;}const attackRms=Math.sqrt(ap/Math.max(1,an));const t=i*HOP/RATE;frames.push({epoch:0,sampleIndex:i*HOP,timeSec:t,supportStartSec:t-HOP/RATE/2,supportEndSec:t+HOP/RATE/2,frequencyHz:voiced?hz:null,confidence:Number.isFinite(c)?Math.max(0,Math.min(1,c)):0,voiced,quality,rms,attackRms,peak,flags:quality==='unknown'?['ambiguous_pitch']:quality==='invalid'?['invalid_pcm']:[]});}}
 }finally{await session.release();}return frames;
}
