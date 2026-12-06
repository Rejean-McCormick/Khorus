// Raw mono little-endian float32 PCM from stdin; no audio written to disk.
import {StreamDetector} from '../public/detector.js';
import {performance} from 'node:perf_hooks';
const rate=Number(process.argv[2]||48000);if(!Number.isInteger(rate)||rate<8000||rate>96000)throw Error('Invalid sample rate');
const chunks=[];let size=0;for await(const c of process.stdin){size+=c.length;if(size>rate*4*600)throw Error('Max 10 minutes');chunks.push(c);}const b=Buffer.concat(chunks);if(b.length%4)throw Error('Invalid PCM length');const pcm=new Float32Array(b.length/4);for(let i=0;i<pcm.length;i++)pcm[i]=b.readFloatLE(i*4);
const frames=[];const t=performance.now(),d=new StreamDetector(rate,f=>frames.push(f));for(let i=0;i<pcm.length;i+=8192)d.push(pcm.subarray(i,i+8192),i);console.log(JSON.stringify({frames,computeMs:performance.now()-t,rate}));
