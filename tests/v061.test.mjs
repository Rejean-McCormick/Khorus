import test from 'node:test';
import assert from 'node:assert/strict';
import {previewNotes,previewKey,mediaPlan,guideTime} from '../dist/practice-options.js';
import {reference} from '../dist/music.js';
const ref=[{id:'a',targetHz:440,targetMidi:69,startSec:0,endSec:.5},{id:'b',targetHz:466,targetMidi:70,startSec:.5,endSec:1}];
test('preview policy: direct, first attempt, every attempt, first note only',()=>{
 assert.deepEqual(previewNotes(ref,'never',false),[]);assert.deepEqual(previewNotes(ref,'first',true),[]);assert.deepEqual(previewNotes(ref,'first',false),ref);assert.deepEqual(previewNotes(ref,'always',true),ref);assert.deepEqual(previewNotes(ref,'note',true),[ref[0]]);assert.notEqual(previewNotes(ref,'always',false)[0],ref[0]);
});
test('first attempt identity includes singer, revision, range, speed, octave and mode',()=>{
 const key=previewKey('p','s',ref,1,0,'phrase');for(const args of [['q','s',ref,1,0,'phrase'],['p','t',ref,1,0,'phrase'],['p','s',ref.slice(1),1,0,'phrase'],['p','s',ref,.75,0,'phrase'],['p','s',ref,1,1,'phrase'],['p','s',ref,1,0,'karaoke']])assert.notEqual(previewKey(...args),key);
});
test('media plan: original file offset independent of speed, selected span scales',()=>{
 for(const speed of [.25,.5,.75,1,1.5]){const p=mediaPlan(20,2,3/speed,speed);assert.equal(p.offset,2);assert.equal(p.end,5);assert.equal(guideTime(5,2,speed),3/speed);}
});
test('media plan rejects invalid rates, short files and invalid offsets',()=>{
 for(const args of [[10,0,3,.2],[10,0,3,1.6],[2,1,2,1],[10,-1,2,1],[10,NaN,2,1],[Infinity,0,2,1],[601,0,2,1]])assert.throws(()=>mediaPlan(...args));
});
test('practice speed changes duration, never the target frequency or note ID',()=>{
 const s={notes:[{id:'a',midi:69,beat:0,duration:1},{id:'b',midi:70,beat:1,duration:1}],tempos:[{beat:0,bpm:120}]};const original=reference(s,0,2,1);
 for(const speed of [.25,.75,1.5]){const slowed=reference(s,0,2,speed);assert.deepEqual(slowed.map(n=>[n.id,n.targetHz]),original.map(n=>[n.id,n.targetHz]));assert.equal(slowed[1].endSec,original[1].endSec/speed);}
});
import {MediaGuide} from '../dist/media-guide.js';
class FakeAudio extends EventTarget{
 static last;readyState=4;duration=20;currentTime=0;seeking=false;error=null;ended=false;preservesPitch=false;playbackRate=1;defaultPlaybackRate=1;paused=true;src='';
 constructor(){super();FakeAudio.last=this;}
 load(){this.playbackRate=this.defaultPlaybackRate;}
 async play(){this.paused=false;}
 pause(){this.paused=true;}
 removeAttribute(){this.src='';}
}
test('native guide sets pitch preservation, original offset and rate, then cleans up',async()=>{
 const prior=globalThis.Audio;globalThis.Audio=FakeAudio;const g=new MediaGuide();try{await g.prepare(new File(['a'],'a.wav'),2,4,.75,.3);const a=FakeAudio.last;assert.equal(a.preservesPitch,true);assert.equal(a.playbackRate,.75);assert.equal(a.currentTime,2);assert.equal(a.volume,.3);await g.start();assert.equal(a.paused,false);a.currentTime=5;assert.equal(g.elapsed,4);assert.equal(g.ended,true);g.stop();assert.equal(a.paused,true);assert.equal(a.src,'');}finally{g.stop();globalThis.Audio=prior;}
});
test('native guide abort during metadata releases file and rejects pending preparation',async()=>{
 class WaitingAudio extends FakeAudio{readyState=0;}
 const prior=globalThis.Audio;globalThis.Audio=WaitingAudio;const g=new MediaGuide();try{const pending=g.prepare(new File(['a'],'a.wav'),0,1,1,.3);const a=FakeAudio.last;g.stop();await assert.rejects(pending,/annulée/);assert.equal(a.paused,true);assert.equal(a.src,'');}finally{g.stop();globalThis.Audio=prior;}
});
