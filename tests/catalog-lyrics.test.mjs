import test from 'node:test';
import assert from 'node:assert/strict';
import {catalog} from '../dist/library.js';
import {demoSong,digest,reference,validateSong} from '../dist/music.js';
import {mergeBuiltinLyrics,builtinLyricsNotice,withLocalLyrics} from '../dist/catalog-lyrics.js';
const strip=s=>({...s,notes:s.notes.map(({lyric,...n})=>n)});
test('five verified French text entries and all six legacy musical identities and references',async()=>{
 for(const s of [await demoSong(),...await catalog()]){
  validateSong(s);assert.ok(s.notes.every(n=>s.id.startsWith('demo-')?n.lyric===undefined:typeof n.lyric==='string'&&n.lyric.trim()));
  const old=strip(s);assert.equal(s.sourceHash,await digest(JSON.stringify(s.id.startsWith('demo-')?old.notes:{notes:old.notes,tempos:old.tempos})));
  assert.deepEqual(reference(s,0,s.notes.length,.75),reference(old,0,old.notes.length,.75));
 }
});
test('Frère Jacques: exact occurrence alignment across all eight phrases',async()=>{
 const s=(await catalog())[0];assert.equal(s.notes.length,32);
 assert.deepEqual(s.notes.map(n=>n.lyric), 'Frè- re Jac- ques Frè- re Jac- ques Dor- mez- vous Dor- mez- vous Son- nez les ma- ti- nes Son- nez les ma- ti- nes Ding dang dong Ding dang dong'.split(' '));
});
test('old approved copy gains lyrics without changing approval, identity or DB object; conflicts untouched',async()=>{
 const s=(await catalog())[0],old={...strip(s),approved:true,warnings:['Transcription ; aucun enregistrement ni paroles inclus.']};const snapshot=structuredClone(old);
 const merged=mergeBuiltinLyrics(old,s);assert.deepEqual(old,snapshot);assert.equal(merged.approved,true);assert.equal(merged.sourceHash,old.sourceHash);assert.equal(merged.id,old.id);assert.equal(merged.notes[0].lyric,'Frè-');assert.ok(merged.warnings.every(w=>!w.includes('ni paroles')));
 for(const modify of [x=>x.notes[0].midi++,x=>x.notes[0].duration+=.1,x=>x.tempos[0].bpm++,x=>x.sourceHash='other',x=>x.notes[0].lyric='personnel',x=>x.id='revision-personal']){const changed=structuredClone(old);modify(changed);assert.equal(mergeBuiltinLyrics(changed,s),changed);}
 assert.equal(mergeBuiltinLyrics(merged,s),merged);
});

test('authentic French sources: exact syllable mapping on unchanged simplified excerpts',async()=>{
 const all=[await demoSong(),...await catalog()];
 assert.deepEqual(all.map(s=>s.title),['Vive le vent — refrain simplifié','Frère Jacques','Au clair de la lune','Ah ! vous dirai-je, maman','Ode à la joie — Beethoven','Douce nuit — début']);
 assert.deepEqual(all[4].notes.map(n=>n.lyric),'Peu- ples des ci- tés loin- tai- nes Qui ray- on- nent cha- que soir Sen- tez- vous vos â- mes plei- nes D’un ar- dent et noble es- poir'.split(' '));
 assert.deepEqual(all[5].notes.map(n=>n.lyric),'Dou- ↳ ce nuit Sain- ↳ te nuit Dans les cieux L’as- tre luit'.split(' '));
 assert.match(builtinLyricsNotice(all[4]),/Bouchor/);assert.match(builtinLyricsNotice(all[5]),/F13/);
 assert.ok(all[0].notes.every(n=>n.lyric===undefined));assert.match(builtinLyricsNotice(all[0]),/Francis Blanche/);
});
test('repair exact R2 and R3/R4 shipped texts, preserve personal edits and musical identity',async()=>{
 const all=[await demoSong(),...await catalog()];
 const fixtures=[["catalog-ode-joie-1", "français (nouveau texte original pour Khorus)", "Tous en- sem- ble sous les é- toiles Nos voix s’é- lè- vent vers toi Nous chan- tons la joie sur ter- re Main dans la main pour de- main"], ["catalog-douce-nuit-1", "français (nouveau texte original pour Khorus)", "Dou- ↳ ce nuit cal- ↳ me nuit Tout s’en- dort Dans la paix"], ["demo-jingle-bells-v1", "français (nouveau texte original pour Khorus, non la version Vive le vent)", "Dans la neige Sur les skis Nous glis- sons gai- ment Sous le ciel d’hi- ver on en- tend nos voix chan- ter tout bas"], ["catalog-ode-joie-1", "allemand (Schiller)", "Freu- de schö- ner Göt- ter- fun- ken Toch- ter aus E- ly- si- um Wir be- tre- ten feu- er- trun- ken Himm- li- sche dein Hei- lig- tum"], ["catalog-douce-nuit-1", "allemand (Joseph Mohr)", "Stil- ↳ le Nacht hei- li- ge Nacht Al- les schläft ein- sam wacht"], ["demo-jingle-bells-v1", "anglais (Jingle Bells, James Lord Pierpont)", "Jin- gle bells Jin- gle bells Jin- gle all the way Oh what fun it is to ride in a one horse o- pen sleigh"]];
 for(const [id,language,seq] of fixtures){
  const s=all.find(s=>s.id===id),tokens=seq.split(' ');assert.equal(tokens.length,s.notes.length);
  const old={...s,title:id.startsWith('demo-')?'Dans la neige — air de Jingle Bells':s.title,approved:true,notes:s.notes.map((n,i)=>({...n,lyric:tokens[i]})),warnings:[`Paroles : ${language}. Syllabes adaptées à cette mélodie simplifiée ; vérifier musicalement.`,'Avertissement personnel']};
  const copy=structuredClone(old),merged=mergeBuiltinLyrics(old,s);assert.deepEqual(old,copy);assert.equal(merged.title,s.title);assert.equal(merged.approved,true);assert.equal(merged.sourceHash,s.sourceHash);assert.deepEqual(merged.notes,s.notes);assert.deepEqual(reference(merged,0,merged.notes.length,1),reference(old,0,old.notes.length,1));assert.ok(!merged.warnings.some(w=>w.includes(language)));assert.ok(merged.warnings.includes('Avertissement personnel'));assert.equal(mergeBuiltinLyrics(merged,s),merged);
  for(const change of [x=>x.notes[0].lyric='Mon texte',x=>delete x.notes[1].lyric,x=>x.notes[0].midi++,x=>x.sourceHash='other',x=>x.id='revision-personal']){const personal=structuredClone(old);change(personal);assert.equal(mergeBuiltinLyrics(personal,s),personal);}
  assert.equal(mergeBuiltinLyrics({...old,title:'Mon titre'},s).title,'Mon titre');
 }
});
test('local lyrics-only save keeps title, approval, musical hash, all notes, tempos and references; never overwrites local text',async()=>{
 const s=await demoSong(),snapshot=structuredClone(s),tokens=Array(s.notes.length).fill('la');tokens[1]='↳';tokens[2]='·';const updated=withLocalLyrics(s,tokens.join(' '));validateSong(updated);
 assert.deepEqual(s,snapshot);assert.deepEqual(strip(updated).notes,s.notes);assert.deepEqual(updated.tempos,s.tempos);assert.equal(updated.sourceHash,s.sourceHash);assert.equal(updated.id,s.id);assert.equal(updated.title,s.title);assert.equal(updated.approved,s.approved);assert.deepEqual(reference(updated,0,25,.75),reference(s,0,25,.75));assert.equal(updated.notes[1].lyric,'↳');assert.equal(updated.notes[2].lyric,undefined);assert.equal(mergeBuiltinLyrics(updated,s),updated);assert.match(builtinLyricsNotice(updated),/localement/);
 for(const input of ['','la','↳ '+tokens.slice(1).join(' '),Array(25).fill('·').join(' ')])assert.throws(()=>withLocalLyrics(s,input));
 assert.throws(()=>withLocalLyrics({...s,id:'revision-personal'},tokens.join(' ')));
});
test('old demo without lyrics or with old title still selects same reference',async()=>{
 const s=await demoSong();assert.equal(mergeBuiltinLyrics(s,s),s);const r3={...s,title:'Dans la neige — air de Jingle Bells'};assert.equal(mergeBuiltinLyrics(r3,s).title,s.title);assert.deepEqual(mergeBuiltinLyrics(r3,s).notes,s.notes);
});
