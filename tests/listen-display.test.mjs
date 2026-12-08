import test from 'node:test';import assert from 'node:assert/strict';
import {listeningNoteIndex,displaySongLabel} from '../dist/listen-display.js';
const n=(id,startSec,endSec)=>({id,startSec,endSec,targetMidi:69,targetHz:440});
test('listen highlights actual note, not rest or expired note',()=>{const notes=[n('a',0,.5),n('b',1,1.5),n('c',1.5,2)];for(const [t,i] of [[-.01,-1],[0,0],[.49,0],[.5,-1],[.9,-1],[1,1],[1.5,2],[2,-1],[NaN,-1]])assert.equal(listeningNoteIndex(notes,t),i);});
test('same pitch repeated has distinct highlight and reaches past first staff page',()=>{const notes=Array.from({length:30},(_,i)=>n(String(i),i*.25,(i+1)*.25));assert.equal(listeningNoteIndex(notes,6),24);assert.equal(listeningNoteIndex(notes,7.49),29);assert.equal(listeningNoteIndex(notes,7.5),-1);});
test('pedagogical version label hidden without removing approval status or unrelated words',()=>{assert.equal(displaySongLabel('Chant — version pédagogique'),'Chant');assert.equal(displaySongLabel('Chant (Version pedagogique)'),'Chant');assert.equal(displaySongLabel('Version pédagogique : Chant'),'Chant');assert.equal(displaySongLabel('Chant — incipit (exercice)'),'Chant — incipit (exercice)');assert.equal(displaySongLabel('À vérifier'),'À vérifier');});
test('reference playback exposes the actual scheduling origin and unchanged frequency',async()=>{
 const {AudioEngine}=await import('../dist/audio.js');const a=new AudioEngine();const starts=[],ends=[],pitches=[];let called=0;
 const clock={state:'running',currentTime:12,resumeCalls:0,async resume(){this.resumeCalls++;},destination:{},createOscillator(){return {frequency:{value:0},connect(g){return g;},disconnect(){},start(t){starts.push(t);pitches.push(this.frequency.value);},stop(t){ends.push(t);queueMicrotask(()=>this.onended?.());}};},createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){},disconnect(){}};}};
 // Keep the production open() contract: the shared scheduler reads a.context.
 a.context=clock;await a.play([n('a',0,.5),n('b',1,1.5)],0,(c,start)=>{called++;assert.equal(c,clock);assert.equal(start,12.04);});assert.equal(called,1);assert.equal(clock.resumeCalls,1);assert.equal(a.context,clock);assert.deepEqual(starts,[12.04,13.04]);assert.deepEqual(pitches,[440,440]);assert.equal(ends.length,2);
});
