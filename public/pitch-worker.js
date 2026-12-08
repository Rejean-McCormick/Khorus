import {StreamDetector} from './detector.js';
import {PcmCapture,shiftSwiftFrames} from './pcm-capture.js';
let detector,capture,rate;
self.onmessage=async({data:m})=>{try{
 if(m.type==='init'){rate=m.rate;capture=m.finalDetector==='swift'?new PcmCapture(rate):null;detector=new StreamDetector(rate,f=>self.postMessage({type:'frame',frame:f}),4096,.016,m.captureMode);}
 else if(m.type==='pcm'){capture?.push(m.pcm,m.firstSampleIndex);detector.push(m.pcm,m.firstSampleIndex);}
 else if(m.type==='finish'){if(capture){const {pcm,first}=capture.take();capture=null;const {detectSwift}=await import('./swift-f0.js');const frames=shiftSwiftFrames(await detectSwift(pcm,rate),first,rate);self.postMessage({type:'finished',frames});}else self.postMessage({type:'finished'});}
 else if(m.type==='offline'){if(m.detector==='swift'){const {detectSwift}=await import('./swift-f0.js');self.postMessage({type:'offline',frames:await detectSwift(m.pcm,m.rate)});return;}const frames=[];const d=new StreamDetector(m.rate,f=>frames.push(f));for(let i=0;i<m.pcm.length;i+=8192)d.push(m.pcm.subarray(i,i+8192),i);self.postMessage({type:'offline',frames});}
}catch(e){capture?.clear();capture=null;self.postMessage({type:'error',message:String(e)});}};
