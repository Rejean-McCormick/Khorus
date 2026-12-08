import test from 'node:test';import assert from 'node:assert/strict';
import {rollingWindow,appendRollingFrame,PRACTICE_WINDOW_SEC} from '../dist/rolling-pitch.js';
import {CoachSession} from '../dist/coach.js';import {DEFAULT_CONFIG} from '../dist/scoring.js';
const f=(i,hz=440)=>({epoch:1,sampleIndex:i*160,timeSec:i*.01+.005,supportStartSec:i*.01,supportEndSec:(i+1)*.01,frequencyHz:hz,confidence:hz?1:0,voiced:!!hz,quality:'valid',rms:hz?.1:0,attackRms:hz?.1:0,peak:hz?.1:0,flags:[]});
test('rolling display starts at zero, keeps cursor visible long after old 15s limit',()=>{
 assert.deepEqual(rollingWindow(-.3),{start:0,end:8,now:0});for(const t of [8,15,20,180,3600]){const w=rollingWindow(t);assert.ok(Math.abs(w.end-w.start-PRACTICE_WINDOW_SEC)<1e-9);assert.ok(w.now>w.start&&w.now<w.end);}
});
test('rolling history is bounded and retains recent signal without changing timestamps',()=>{
 const a=[];for(let i=0;i<60000;i++)appendRollingFrame(a,f(i));assert.ok(a.length<=802);assert.ok(a[0].timeSec>=591.99);assert.equal(a.at(-1).sampleIndex,59999*160);assert.equal(a.at(-1).epoch,1);
});
test('practice can hold same target after 30s of wrong pitch and silence',()=>{
 const note={id:'n',targetMidi:69,targetHz:440,startSec:0,endSec:1};const s=new CoachSession([note],{...DEFAULT_CONFIG,octaveFree:false},1,false);s.begin();s.guard();s.capture();for(let i=0;i<3000;i++)s.push(f(i,i%2?330:null));assert.equal(s.index,0);assert.equal(s.heldSec,0);for(let i=3000;i<3050;i++)s.push(f(i));assert.ok(Math.abs(s.heldSec-.5)<1e-6);s.push(f(3050,null));assert.equal(s.heldSec,0);for(let i=3051;i<3151;i++)s.push(f(i));assert.ok(s.mastered);s.finish('mastered');assert.equal(s.state,'done');
});
