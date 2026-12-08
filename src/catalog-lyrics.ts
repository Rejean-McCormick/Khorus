import type {Song} from './music.js';

// Authentic French texts only. One token per note; ↳ continues a syllable.
const texts:Record<string,{language:string;syllables:string}>= {
 'catalog-frere-jacques-1':{language:'français',syllables:'Frè- re Jac- ques Frè- re Jac- ques Dor- mez- vous Dor- mez- vous Son- nez les ma- ti- nes Son- nez les ma- ti- nes Ding dang dong Ding dang dong'},
 'catalog-au-clair-1':{language:'français',syllables:'Au clair de la lu- ne mon a- mi Pier- rot Prê- te- moi ta plu- me pour é- crire un mot'},
 'catalog-ah-vous-dirai-1':{language:'français',syllables:'Ah vous di- rai- je ma- man Ce qui cau- se mon tour- ment Pa- pa veut que je rai- sonne Comme u- ne gran- de per- sonne Moi je dis que les bon- bons Va- lent mieux que la rai- son'},
 'catalog-ode-joie-1':{language:'français — Maurice Bouchor, Hymne à l’universelle humanité (1927), début',syllables:'Peu- ples des ci- tés loin- tai- nes Qui ray- on- nent cha- que soir Sen- tez- vous vos â- mes plei- nes D’un ar- dent et noble es- poir'},
 'catalog-douce-nuit-1':{language:'français — version F13, Chantons en Église (domaine public), début',syllables:'Dou- ↳ ce nuit Sain- ↳ te nuit Dans les cieux L’as- tre luit'},
};
const previousTexts:Record<string,{language:string;syllables:string}>={
 'catalog-ode-joie-1':{language:'allemand (Schiller)',syllables:'Freu- de schö- ner Göt- ter- fun- ken Toch- ter aus E- ly- si- um Wir be- tre- ten feu- er- trun- ken Himm- li- sche dein Hei- lig- tum'},
 'catalog-douce-nuit-1':{language:'allemand (Joseph Mohr)',syllables:'Stil- ↳ le Nacht hei- li- ge Nacht Al- les schläft ein- sam wacht'},
 'demo-jingle-bells-v1':{language:'anglais (Jingle Bells, James Lord Pierpont)',syllables:'Jin- gle bells Jin- gle bells Jin- gle all the way Oh what fun it is to ride in a one horse o- pen sleigh'},
};
const retiredFrenchTexts:Record<string,{language:string;syllables:string}>= {
 'catalog-ode-joie-1':{language:'français (nouveau texte original pour Khorus)',syllables:'Tous en- sem- ble sous les é- toiles Nos voix s’é- lè- vent vers toi Nous chan- tons la joie sur ter- re Main dans la main pour de- main'},
 'catalog-douce-nuit-1':{language:'français (nouveau texte original pour Khorus)',syllables:'Dou- ↳ ce nuit cal- ↳ me nuit Tout s’en- dort Dans la paix'},
 'demo-jingle-bells-v1':{language:'français (nouveau texte original pour Khorus, non la version Vive le vent)',syllables:'Dans la neige Sur les skis Nous glis- sons gai- ment Sous le ciel d’hi- ver on en- tend nos voix chan- ter tout bas'},
};
const oldDemoTitle='Vive le vent — refrain simplifié';
const r3DemoTitle='Dans la neige — air de Jingle Bells';
const missingDemo='Paroles françaises de Francis Blanche non fournies. Ajoute ton texte français dans « Saisir les paroles ».';
const localMarker='Paroles : texte fourni localement par l’utilisateur ; alignement à vérifier.';
const cleanWarnings=(warnings:string[])=>warnings.map(w=>w.replace(' ; aucun enregistrement ni paroles inclus.',' ; aucun enregistrement inclus.'));
const lyricWarning=(language:string)=>`Paroles : ${language}. Syllabes adaptées à cette mélodie simplifiée ; vérifier musicalement.`;
const obsoleteWarnings=new Set([...Object.values(previousTexts),...Object.values(retiredFrenchTexts)].map(x=>lyricWarning(x.language)));
const sameTokens=(s:Song,seq:string)=>{const tokens=seq.split(' ');return tokens.length===s.notes.length&&s.notes.every((n,i)=>n.lyric===tokens[i]);};
const hasLyrics=(s:Song)=>s.notes.some(n=>!!n.lyric?.trim());
const sameMusic=(a:Song,b:Song)=>a.id===b.id&&a.sourceHash===b.sourceHash&&a.notes.length===b.notes.length&&a.tempos.length===b.tempos.length&&a.tempos.every((t,i)=>t.beat===b.tempos[i].beat&&t.bpm===b.tempos[i].bpm)&&a.notes.every((n,i)=>{const m=b.notes[i];return n.id===m.id&&n.midi===m.midi&&n.beat===m.beat&&n.duration===m.duration&&n.measure===m.measure;});
export function addBuiltinLyrics(song:Song):Song{
 const entry=texts[song.id];if(!entry)return song;
 const syllables=entry.syllables.split(' ');
 if(syllables.length!==song.notes.length||hasLyrics(song))throw Error('Catalogue : syllabes incompatibles avec '+song.id);
 return {...song,notes:song.notes.map((n,i)=>({...n,lyric:syllables[i]})),warnings:[...cleanWarnings(song.warnings),lyricWarning(entry.language)]};
}
/** Read-time repair of exact shipped R2/R3/R4 texts. Personal edits and musical identities are untouched. */
export function mergeBuiltinLyrics(stored:Song,builtin:Song|undefined):Song{
 if(!builtin||!sameMusic(stored,builtin)||stored.warnings.includes(localMarker))return stored;
 const old=[previousTexts[stored.id],retiredFrenchTexts[stored.id]].filter(Boolean);
 const retired=old.some(x=>sameTokens(stored,x.syllables));
 if(hasLyrics(stored)&&!retired)return stored;
 const restoreTitle=stored.id==='demo-jingle-bells-v1'&&stored.title===r3DemoTitle;
 if(!retired&&!restoreTitle&&!hasLyrics(builtin))return stored;
 const warnings=cleanWarnings(stored.warnings).filter(w=>!obsoleteWarnings.has(w));
 const entry=texts[stored.id];if(entry)warnings.push(lyricWarning(entry.language));
 return {...stored,title:restoreTitle?oldDemoTitle:stored.title,notes:stored.notes.map(({lyric,...n},i)=>builtin.notes[i].lyric===undefined?n:{...n,lyric:builtin.notes[i].lyric}),warnings:[...new Set(warnings)]};
}
export function builtinLyricsNotice(song:Song):string{
 if(song.warnings.includes(localMarker))return 'Paroles saisies localement. Vérifie leur alignement en écoutant.';
 if(song.id==='demo-jingle-bells-v1'&&!hasLyrics(song))return missingDemo;
 const entry=texts[song.id];
 if(entry&&sameTokens(song,entry.syllables)&&['catalog-ode-joie-1','catalog-douce-nuit-1'].includes(song.id))return 'Paroles : '+entry.language+'.';
 return '';
}
/** Explicit lyrics-only edit, independent of musical identity. Dot means no syllable; ↳ continues previous syllable. */
export function withLocalLyrics(song:Song,raw:string):Song{
 if(!/^(catalog-|demo-)/.test(song.id))throw Error('Utilise l’éditeur pour une chanson importée ou une extension.');
 if(raw.length>2000000)throw Error('Texte trop volumineux.');
 const tokens=raw.trim()?raw.trim().split(/\s+/u):[];
 if(tokens.length!==song.notes.length)throw Error(`Il faut ${song.notes.length} syllabes ou signes, une par note (reçu : ${tokens.length}).`);
 if(tokens.some((t,i)=>t.length>1024||t==='↳'&&(i===0||tokens[i-1]==='·'))||tokens.every(t=>t==='·'))throw Error('Syllabes invalides : ↳ doit prolonger une syllabe ; · indique une note sans parole.');
 const warnings=song.warnings.filter(w=>w!==localMarker&&!obsoleteWarnings.has(w)&&!Object.values(texts).some(x=>w===lyricWarning(x.language)));
 return {...song,notes:song.notes.map(({lyric,...n},i)=>tokens[i]==='·'?n:{...n,lyric:tokens[i]}),warnings:[...cleanWarnings(warnings),localMarker]};
}
