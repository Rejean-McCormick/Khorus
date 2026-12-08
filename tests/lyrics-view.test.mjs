import test from 'node:test';
import assert from 'node:assert/strict';
import {lyricPosition,lyricWindow} from '../dist/lyrics-view.js';
const notes=[{id:'a',startSec:0,endSec:1},{id:'b',startSec:1,endSec:2},{id:'c',startSec:3,endSec:4}];
test('lyrics follow exact occurrence, silence, preroll and end',()=>{
 assert.deepEqual(lyricPosition(notes,-.1),{active:null,anchor:'a'});
 assert.deepEqual(lyricPosition(notes,0),{active:'a',anchor:'a'});
 assert.deepEqual(lyricPosition(notes,1),{active:'b',anchor:'b'});
 assert.deepEqual(lyricPosition(notes,2),{active:null,anchor:'c'});
 assert.deepEqual(lyricPosition(notes,3),{active:'c',anchor:'c'});
 assert.deepEqual(lyricPosition(notes,4),{active:null,anchor:'c'});
});
test('lyrics window reaches late notes without mutating or filling missing text',()=>{
 const source=Array.from({length:30},(_,i)=>({id:String(i),lyric:i%2?'la-':undefined}));
 assert.deepEqual(lyricWindow(source,0),source.slice(0,8));
 assert.deepEqual(lyricWindow(source,25),source.slice(22));
 assert.equal(lyricWindow(source,25).find(n=>n.id==='24').lyric,undefined);
 assert.deepEqual(lyricWindow([],0),[]);
});

test('lyrics view shows only supplied text and clears marks on silence and stop',async()=>{
 const {LyricsView}=await import('../dist/lyrics-view.js');
 const node=()=>({children:[],dataset:{},attributes:{},textContent:'',replaceChildren(){this.children=[];},append(n){this.children.push(n);},setAttribute(k,v){this.attributes[k]=v;}});
 const previous=globalThis.document;globalThis.document={createElement:node};
 try{
  const line=node(),status=node(),view=new LyricsView(line,status);
  view.setNotes([{id:'a',lyric:'<la>'},{id:'b',lyric:'li'},{id:'c'}]);
  assert.equal(line.children[0].textContent,'<la>');
  view.update(notes,.1);assert.equal(line.children[0].dataset.active,'true');
  view.update(notes,1);assert.equal(line.children[1].dataset.active,'true');
  view.update(notes,2.5);assert.equal(line.children.some(n=>n.dataset.active),false);
  view.update(notes,3);assert.equal(status.textContent,'Note sans syllabe renseignée');assert.equal(line.children[2].textContent,'—');
  view.clear();assert.equal(line.children.some(n=>n.dataset.active),false);
  view.setNotes([{id:'x'}]);assert.equal(line.children.length,0);assert.match(status.textContent,/Aucune parole/);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;}
});
