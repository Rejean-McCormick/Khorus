import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {pitchErrorCents,evaluateTimed,summarize,DEFAULT_CONFIG} from '../dist/scoring.js';
const vectors=JSON.parse(readFileSync('docs/contracts/scoring-vectors.json','utf8')).pitchVectors;
for(const v of vectors)test(v.id,()=>{const e=pitchErrorCents(v.sungHz,v.targetHz,v.octaveFree);if(v.expectedErrorCents===null)assert.equal(e,null);else assert.ok(Math.abs(e-v.expectedErrorCents)<1e-6,`${e} != ${v.expectedErrorCents}`);assert.equal(e!==null&&Math.abs(e)<=50+1e-6,v.acceptedAt50);});
const note={id:'a',targetMidi:69,targetHz:440,startSec:0,endSec:1};
function frame(i,hz=440,quality='valid'){return {epoch:0,sampleIndex:i*768,timeSec:(i+.5)*.016,supportStartSec:i*.016,supportEndSec:(i+1)*.016,frequencyHz:hz,confidence:hz?1:0,voiced:hz!==null,quality,rms:hz?.1:0,peak:hz?.2:0,flags:[]};}
const frames=(hz,quality='valid')=>Array.from({length:63},(_,i)=>frame(i,hz,quality));
for(const [name,hz,expected] of [['octave',220,'very_correct'],['right',440,'very_correct'],['halfstep',440*2**(1/12),'imprecise'],['whole tone',440*2**(2/12),'wrong'],['silence',null,'missed']])test(name,()=>{const [n]=evaluateTimed([note],frames(hz));assert.equal(n.status,expected);assert.equal(n.accepted,expected==='very_correct');});
test('uncertain does not disappear',()=>{const n=evaluateTimed([note],frames(null,'unknown'));assert.equal(n[0].status,'uncertain');assert.equal(summarize(n).expectedCount,1);assert.equal(summarize(n).successRate,0);});
test('traversing target briefly does not pass',()=>{const f=frames(440*2**(2/12));f[30]=frame(30,440);assert.equal(evaluateTimed([note],f)[0].accepted,false);});
test('median sign cannot cancel opposing errors',()=>{const f=frames(440*2**(2/12));for(let i=0;i<31;i++)f[i]=frame(i,440*2**(-2/12));assert.equal(evaluateTimed([note],f)[0].status,'wrong');});
test('gaps remain gaps',()=>{const f=frames(440).filter((_,i)=>i<20||i>43);assert.equal(evaluateTimed([note],f)[0].status,'uncertain');});
test('unattempted retained',()=>{const a=evaluateTimed([note,{...note,id:'b',startSec:1,endSec:2}],frames(440),DEFAULT_CONFIG,1);assert.equal(a[1].status,'unattempted');assert.equal(summarize(a).successRate,.5);});
test('strict octave rejects',()=>assert.equal(evaluateTimed([note],frames(220),{...DEFAULT_CONFIG,octaveFree:false})[0].accepted,false));
test('50 cent boundary inclusive',()=>assert.equal(evaluateTimed([note],frames(440*2**(50/1200)))[0].accepted,true));
