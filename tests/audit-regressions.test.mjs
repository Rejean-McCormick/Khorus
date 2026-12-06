// Run from the Khorus repo: npm run build; node --test PATH/audit-regressions.mjs
// These assertions specify desired behavior. Some deliberately fail on v0.1.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = name => import(pathToFileURL(resolve(process.cwd(),name)).href);
const { evaluateTimed, summarize, DEFAULT_CONFIG } = await mod('dist/scoring.js');
const { demoSong, validateSong } = await mod('dist/music.js');
const { parseMidi } = await mod('dist/midi.js');
const { StreamDetector } = await mod('public/detector.js');
const { load } = await mod('dist/storage.js');
const note = (id,startSec,endSec) => ({id,startSec,endSec,targetMidi:69,targetHz:440});
const frames = (hz,duration=2) => Array.from({length: Math.round(duration/.016)},(_,i)=>({epoch:0,sampleIndex:i*768,timeSec:(i+.5)*.016,supportStartSec:i*.016,supportEndSec:(i+1)*.016,frequencyHz:hz,voiced:hz!==null,quality:'valid',confidence:1,rms:.1,peak:.2,flags:[]}));
function midiTrack(p){const a=Buffer.from([0,255,3,1,65,0,0x90,p,100,0x83,0x60,0x80,p,0,0,255,47,0]);const h=Buffer.alloc(8);h.write('MTrk');h.writeUInt32BE(a.length,4);return Buffer.concat([h,a]);}
function detect(fn,duration=2){const out=[];const d=new StreamDetector(48000,f=>out.push(f));const size=48000*duration;for(let i=0;i<size;i+=1024)d.push(Float32Array.from({length:Math.min(1024,size-i)},(_,j)=>fn(i+j)),i);return out;}

test('MIDI: pistes de même nom et canal ont des identités différentes',async()=>{
 const b=Buffer.concat([Buffer.from('4d546864000000060001000201e0','hex'),midiTrack(69),midiTrack(72)]);
 const songs=await parseMidi(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));
 assert.equal(songs.length,2);assert.equal(new Set(songs.map(s=>s.id)).size,2);
});
test('Modèle musical: IDs de notes dupliqués refusés',async()=>{const song=await demoSong();song.notes[1].id=song.notes[0].id;assert.throws(()=>validateSong(song));});
test('Scoring: aucun échantillon après cutoff ne doit être noté',()=>{
 const n=note('a',0,1);const out=evaluateTimed([n],frames(440),DEFAULT_CONFIG,.2);
 assert.equal(out[0].accepted,false);assert.ok(out[0].voicedCoverage===null||out[0].voicedCoverage<.3);
});
test('Scoring: config non valide doit être rejetée',()=>{
 assert.throws(()=>evaluateTimed([note('a',0,1)],frames(440),{...DEFAULT_CONFIG,minObservedCoverage:-1}));
});
test('Stockage: structure interne invalide doit être refusée ou isolée',()=>{
 globalThis.localStorage={getItem:()=>JSON.stringify({songs:[null],reports:[null],profiles:[42]})};
 const data=load();assert.ok(data.songs.every(s=>s&&typeof s.id==='string'));assert.ok(data.reports.every(r=>r&&typeof r.id==='string'));assert.ok(data.profiles.every(p=>typeof p==='string'));
});
test('Diagnostic: une seule note tenue obtient quatre hauteurs justes sur quatre occurrences répétées',()=>{
 const out=evaluateTimed(Array.from({length:4},(_,i)=>note(String(i),.5+i*.5,1+i*.5)),detect(i=>.2*Math.sin(2*Math.PI*440*i/48000),3));
 assert.equal(summarize(out).acceptedCount,4);console.log('DIAGNOSTIC: 4/4 en hauteur, aucune preuve des quatre attaques; ne pas présenter comme une réussite rythmique.');
});
test('Diagnostic: fondamentale 220 Hz avec harmonique 440 Hz dominante',()=>{
 const out=evaluateTimed([note('a',.5,1.5)],detect(i=>.03*Math.sin(2*Math.PI*220*i/48000)+.2*Math.sin(2*Math.PI*440*i/48000)),{...DEFAULT_CONFIG,octaveFree:false});
 console.log('DIAGNOSTIC octave stricte:',JSON.stringify(out[0]));
 assert.ok(out.length===1); // measurement only; not a detector accuracy gate
});
test('Diagnostic: ±100 cents accepte mathématiquement un demi-ton entier',()=>{
 const out=evaluateTimed([note('a',0,1)],frames(440*2**(1/12)),{...DEFAULT_CONFIG,toleranceCents:100});
 assert.equal(out[0].accepted,true);console.log('DIAGNOSTIC: seuil conforme au code mais trop large pour une mesure stricte de justesse.');
});
