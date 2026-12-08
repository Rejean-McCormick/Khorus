import test from 'node:test';import assert from 'node:assert/strict';
import {vocalExercises,solfegeName,solfegeNotes,SOLFEGE_VERSION,validHoldDuration} from '../dist/solfege.js';
import {reference,validateSong} from '../dist/music.js';import {catalog,filterSongs} from '../dist/library.js';
import {CoachSession} from '../dist/coach.js';import {DEFAULT_CONFIG,midiHz} from '../dist/scoring.js';
import {validateData} from '../dist/storage.js';import {validatePreferences} from '../dist/practice-memory.js';import {exportSongPackage,importSongPackage} from '../dist/song-package.js';
const notes=[60,60,62].map((targetMidi,i)=>({id:`n${i}`,targetMidi,targetHz:midiHz(targetMidi),startSec:i,endSec:i+1}));
const frame=(i,hz=midiHz(60),extra={})=>({epoch:0,sampleIndex:i*160,timeSec:i*.01+.005,supportStartSec:i*.01,supportEndSec:(i+1)*.01,frequencyHz:hz,confidence:hz?1:0,voiced:hz!==null,quality:'valid',rms:hz?.1:0,attackRms:hz?.1:0,peak:hz?.1:0,flags:[],...extra});
const start=s=>{s.begin();s.guard();s.capture();};const feed=(s,a,b,hz,extra)=>{for(let i=a;i<b;i++)s.push(frame(i,hz,extra));};
test('six original exercises have stable identities and stay separate from songs',async()=>{const a=await vocalExercises(),b=await vocalExercises();assert.equal(a.length,6);assert.deepEqual(a,b);assert.equal(new Set(a.map(s=>s.id)).size,6);for(const s of a){validateSong(s);assert.equal(s.exercise,true);assert.equal(s.approved,true);assert.ok(s.notes.every(n=>n.lyric===undefined));assert.equal(reference(s,0,s.notes.length).length,s.notes.length);}assert.equal(filterSongs([...a,...await catalog()],'','exercise').length,6);assert.equal(filterSongs(a,'tierces','exercise').length,1);});
test('fixed-do labels include accidentals, preserve original words and pitch',()=>{const source=[{id:'a',midi:60,beat:0,duration:1,lyric:'Frè-'},{id:'b',midi:61,beat:1,duration:1},{id:'c',midi:70,beat:2,duration:1}];assert.deepEqual(solfegeNotes(source).map(n=>n.lyric),['Do','Do♯','Si♭']);assert.equal(source[0].lyric,'Frè-');assert.equal(source[1].lyric,undefined);assert.equal(solfegeName(0),'Do');assert.equal(solfegeName(72),'Do');});
test('strict solfege advances only after selected uninterrupted duration; no skipping',()=>{const s=new CoachSession(notes,DEFAULT_CONFIG,1,false);start(s);feed(s,0,60);assert.ok(Math.abs(s.heldSec-.6)<1e-8);assert.equal(s.mastered,false);feed(s,60,61,midiHz(61));assert.equal(s.heldSec,0);feed(s,61,160);assert.equal(s.mastered,false);assert.throws(()=>s.finish('mastered'));assert.throws(()=>s.finish('skipped'));feed(s,160,161);assert.equal(s.mastered,true);s.finish('mastered');assert.equal(s.index,1);start(s);feed(s,0,200);assert.equal(s.mastered,false);feed(s,200,208,null);assert.equal(s.releaseObserved,true);feed(s,208,308);s.finish('mastered');assert.equal(s.index,2);start(s);s.finish('timeout');assert.throws(()=>s.skip());assert.equal(s.index,2);start(s);feed(s,0,8,null);feed(s,8,108,midiHz(62));assert.equal(s.mastered,true);s.finish('mastered');assert.equal(s.state,'done');assert.equal(s.summary().mastered,3);});
test('silence, invalid or malformed frames, gaps and epoch changes reset progress',()=>{const s=new CoachSession(notes,DEFAULT_CONFIG,.5,false);start(s);feed(s,0,25);s.push(frame(25,null));assert.equal(s.heldSec,0);feed(s,26,51);s.push(frame(51,midiHz(60),{quality:'unknown'}));assert.equal(s.heldSec,0);feed(s,52,77);s.push(frame(77,midiHz(60),{supportEndSec:Infinity}));assert.equal(s.heldSec,0);feed(s,78,103);feed(s,110,135);assert.ok(Math.abs(s.heldSec-.25)<1e-8);feed(s,135,160,midiHz(60),{epoch:1});assert.equal(s.mastered,false);feed(s,160,185,midiHz(60),{epoch:1});assert.equal(s.mastered,true);});
test('exercise flag survives package export/import and validation rejects wrong types',async()=>{const [s]=await vocalExercises();assert.throws(()=>validateSong({...s,exercise:'yes'}));const zip=await exportSongPackage(s);const copy=await importSongPackage(zip.buffer);assert.equal(copy.exercise,true);assert.equal(copy.approved,false);});
test('duration preferences and versioned solfege history are backward compatible',()=>{assert.equal(validHoldDuration(.5),true);assert.equal(validHoldDuration(.7),false);assert.deepEqual(validatePreferences({mode:'solfege','hold-duration':'1.5'}),{mode:'solfege','hold-duration':'1.5'});assert.deepEqual(validatePreferences({'hold-duration':'999'}),{});const s=new CoachSession(notes,DEFAULT_CONFIG,.5,false);start(s);feed(s,0,50);s.finish('mastered');s.stop();const record={id:'r',created:'now',profile:'p',songId:'s',title:'t',version:SOLFEGE_VERSION,holdDurationSec:.5,notes,config:DEFAULT_CONFIG,attempts:s.attempts,skippedIds:s.skippedIds,summary:s.summary(),state:s.state};const data={songs:[],reports:[],profiles:['p'],coachSessions:[record]};assert.equal(validateData(data).coachSessions[0].holdDurationSec,.5);assert.throws(()=>validateData({...data,coachSessions:[{...record,holdDurationSec:undefined}]}));assert.throws(()=>validateData({...data,coachSessions:[{...record,skippedIds:['n1']}]}));assert.doesNotThrow(()=>validateData({...data,coachSessions:[{...record,version:'coach-hold-1',holdDurationSec:undefined}]}));assert.doesNotThrow(()=>validateData({...data,coachSessions:[{...record,version:'solfege-hold-1'}]}));assert.throws(()=>validateData({...data,coachSessions:[{...record,version:'solfege-hold-1',holdDurationSec:undefined}]}));assert.doesNotThrow(()=>validateData({...data,coachSessions:[{...record,version:'solfege-hold-2'}]}));assert.throws(()=>validateData({...data,coachSessions:[{...record,version:'solfege-hold-2',holdDurationSec:undefined}]}));});

test('solfege accepts a different second pitch without an observed silence',()=>{
 const scale=[60,62,64].map((targetMidi,i)=>({id:`s${i}`,targetMidi,targetHz:midiHz(targetMidi),startSec:i,endSec:i+1}));
 const s=new CoachSession(scale,DEFAULT_CONFIG,.5,false);start(s);feed(s,0,50,midiHz(60));s.finish('mastered');start(s);
 feed(s,0,100,midiHz(60));assert.equal(s.heldSec,0);assert.equal(s.waitingForRelease,false);
 feed(s,100,149,midiHz(62));assert.equal(s.mastered,false);feed(s,149,150,midiHz(62));assert.equal(s.mastered,true);s.finish('mastered');assert.equal(s.attempts[1].releaseObserved,false);
 start(s);feed(s,0,50,midiHz(64));s.finish('mastered');assert.equal(s.state,'done');
});
test('solfege still requires release for octave-equivalent repeated notes',()=>{
 const scale=[60,72].map((targetMidi,i)=>({id:`o${i}`,targetMidi,targetHz:midiHz(targetMidi),startSec:i,endSec:i+1}));
 const s=new CoachSession(scale,{...DEFAULT_CONFIG,octaveFree:true},.5,false);start(s);feed(s,0,50,midiHz(60));s.finish('mastered');start(s);assert.equal(s.waitingForRelease,true);feed(s,0,250,midiHz(72));assert.equal(s.mastered,false);feed(s,250,258,null);assert.equal(s.waitingForRelease,false);feed(s,258,308,midiHz(72));assert.equal(s.mastered,true);
});
test('shared semitone tolerance boundary alone cannot prove a pitch change',()=>{
 const scale=[60,61].map((targetMidi,i)=>({id:`b${i}`,targetMidi,targetHz:midiHz(targetMidi),startSec:i,endSec:i+1}));
 const s=new CoachSession(scale,{...DEFAULT_CONFIG,toleranceCents:50},.5,false);start(s);feed(s,0,50,midiHz(60));s.finish('mastered');start(s);feed(s,0,250,midiHz(60)*2**(50/1200));assert.equal(s.mastered,false);feed(s,250,251,midiHz(61),{quality:'unknown'});assert.equal(s.heldSec,0);feed(s,251,301,midiHz(61));assert.equal(s.mastered,true);
});

test('real Pitchy frames validate Do then Ré without captured silence',async()=>{
 const {StreamDetector}=await import('../public/detector.js');
 const scale=[60,62].map((targetMidi,i)=>({id:`pcm${i}`,targetMidi,targetHz:midiHz(targetMidi),startSec:i,endSec:i+1}));
 const s=new CoachSession(scale,{...DEFAULT_CONFIG,octaveFree:false},.5,false);
 for(const note of scale){start(s);const rate=48000,origin=.3;const d=new StreamDetector(rate,f=>s.push({...f,timeSec:f.timeSec-origin,supportStartSec:f.supportStartSec-origin,supportEndSec:f.supportEndSec-origin}));
  const pcm=Float32Array.from({length:rate*2},(_,i)=>.12*Math.sin(2*Math.PI*note.targetHz*i/rate));
  for(let i=0;i<pcm.length;i+=128)d.push(pcm.subarray(i,i+128),i);
  assert.equal(s.mastered,true);s.finish('mastered');
 }
 assert.equal(s.state,'done');assert.equal(s.attempts[1].releaseObserved,false);
});
