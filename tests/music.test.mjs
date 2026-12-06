import {test} from 'node:test';import assert from 'node:assert/strict';import {secondsAt,reference,validateSong,demoSong} from '../dist/music.js';import {parseMidi} from '../dist/midi.js';
test('tempo map integration',()=>assert.equal(secondsAt(6,[{beat:0,bpm:120},{beat:4,bpm:60}]),4));
test('demo reference monotonic',async()=>{const s=await demoSong();validateSong(s);const r=reference(s,0,6,.5);assert.equal(r.length,6);assert.equal(r[0].startSec,0);assert.equal(r[0].endSec,1.2);});
test('MIDI PPQ note-on/off with tempo',async()=>{const raw=Buffer.from('4d546864000000060000000101e04d54726b0000001400ff510307a12000904564836080450000ff2f00','hex');const b=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);const [s]=await parseMidi(b);assert.equal(s.notes[0].midi,69);assert.equal(s.notes[0].duration,1);assert.equal(s.tempos[0].bpm,120);});
test('reject polyphony',async()=>{const s=await demoSong();s.notes[1].beat=0;assert.throws(()=>validateSong(s),/polyphonique/);});
