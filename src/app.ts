import {VoiceRange,rangeSummary,rangeMatches,RANGE_MIN_MIDI,RANGE_MAX_MIDI,type VoiceRangeRecord} from './voice-range.js';
import {rollingWindow,appendRollingFrame} from './rolling-pitch.js';
import {catholicSongs,isCatholic,startupSong,mergeLocalPacks,readLocalPacks,lastCatholic,rememberCatholic} from './local-repertoires.js';
import {mergeBuiltinLyrics,builtinLyricsNotice,withLocalLyrics} from './catalog-lyrics.js';
import {vocalExercises,solfegeNotes,solfegeName,SOLFEGE_VERSION,isSolfegeVersion,isUntimedSolfegeVersion,validHoldDuration} from './solfege.js';
import {LyricsView} from './lyrics-view.js';
import {listenRates,listenFrom,listenClicks} from './listen-transport.js';
import {listeningNoteIndex,displaySongLabel} from './listen-display.js';
import {parseRepertoire,installRepertoire,removeRepertoire} from './repertoire.js';
import {PracticeMemoryUI} from './practice-memory-ui.js';
import {previewNotes,previewKey,type PreviewPolicy} from './practice-options.js';
import {MediaGuide} from './media-guide.js';
import {OriginalScoreViewer} from './osmd-viewer.js';
import {rhythmReport} from './rhythm.js';
import {backingPlan,type ReplayResult} from './transport.js';
import { AudioEngine, DETECTOR } from './audio.js';
import { demoSong, parseMusicXML, reference, digest, noteName, validateSong, type Song } from './music.js';
import { parseUltraStar } from './ultrastar.js';
import { unzipScore } from './mxl.js';
import { manualAssignments, MANUAL_VERSION } from './manual-alignment.js';
import { articulationEvidence } from './attacks.js';
import { comparisonError } from './compare.js';
import { evaluateAssignments, type Replay } from './replay.js';
import { alignSegments, segmentVoice, ALIGNMENT_VERSION } from './alignment.js';
import { HoldTracker } from './wait.js';
import { detectorAgreement, agreementByNote, type DetectorAgreement } from './detector-agreement.js';
import { CoachSession, COACH_VERSION } from './coach.js';
import { alignPhrases, parsePhraseAnchors, PHRASE_ALIGNMENT_VERSION, type PhraseAnchor } from './phrase-alignment.js';
import { parseMidi } from './midi.js';
import { DEFAULT_CONFIG, VERSION, pitchErrorCents, hzMidi, evaluateTimed, summarize } from './scoring.js';
import { validateData, downloadJSON, type Report, type CoachRecord } from './storage.js';
import { LocalRepository, emptyData } from './idb.js';
import { catalog, filterSongs, MelodyEditor } from './library.js';
import { renderStaff } from './staff.js';
import { exportSongPackage, importSongPackage, downloadSongPackage } from './song-package.js';
import type { AlignmentAssignment, PitchFrame, ReferenceNote, ScoringConfig } from './contracts.js';
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const select = (id: string) => $<HTMLSelectElement>(id), input = (id: string) => $<HTMLInputElement>(id), btn = (id: string) => $<HTMLButtonElement>(id);
const text = (id: string, v: string) => { $(id).textContent = v; };
const show = (id: string, v: boolean) => { $(id).hidden = !v; };
const lyricsView=new LyricsView($('lyrics-line'),$('lyrics-status'));
const engine = new AudioEngine();
const mediaGuide=new MediaGuide();
const attempted=new Set<string>();
let guideMode: 'none'|'instrumental'|'media'|'melody'='none';
const unscoredGuide=()=>guideMode==='media'||guideMode==='melody';
function updateGuideControls(){const mode=select('mode').value;show('mic-detector-controls',['phrase','timed'].includes(mode)||mode==='karaoke'&&select('backing-kind').value==='instrumental'&&speed()===1);show('backing-file-controls',select('backing-kind').value!=='melody');text('backing-volume-label',`${input('backing-volume').value} %`);text('guide-warning',select('backing-kind').value==='instrumental'&&speed()===1?'Diagnostic conditionnel, non sauvegardé. Utilise une piste sans voix.':'Entraînement accompagné : hauteur du signal capté uniquement, aucun score.');}
async function prepareCountdown(token:number,minimum=0){const seconds=Number(select('countdown').value);state('PRÉPARE-TOI');for(let n=seconds;n>0;n--){if(token!==serial)return false;text('direction',`Chante dans ${n}…`);await sleep(1000);}if(!seconds&&minimum){text('direction','Prépare-toi…');await sleep(minimum);}return token===serial;}

const scoreViewer=new OriginalScoreViewer($('original-score'));
let hold:HoldTracker|null=null;
let backingInfo:NonNullable<Report['details']>['backing'];
function forgetVoice(){const a=$<HTMLAudioElement>('mic-preview');a.pause();if(a.dataset.url)URL.revokeObjectURL(a.dataset.url);delete a.dataset.url;a.removeAttribute('src');a.load();a.hidden=true;text('voice-replay-status','');show('voice-replay',false);}
function displayVoice(result:ReplayResult|null){forgetVoice();if(!result)return;show('voice-replay',true);const a=$<HTMLAudioElement>('mic-preview');if(result.blob){a.src=URL.createObjectURL(result.blob);a.dataset.url=a.src;a.hidden=false;text('voice-replay-status',`${result.status==='partial'?result.reason+' ':''}${result.durationSec.toFixed(2)} s de signal micro, en mémoire seulement ; la musique peut y être audible.`);}else{text('voice-replay-status',`Réécoute indisponible : ${result.reason}`);}}


let editor:MelodyEditor|null=null,editorPage=0,coachSaved=false;
let coach:CoachSession|null=null,coachAction:''|'retry'|'skip'='',coachExport:unknown=null;
let lastReplay:Replay|null=null;
let lastFileAnalysis:{frames:PitchFrame[];cutoff:number;offset:number;detector:string;reference:ReferenceNote[];songId:string;speed:number}|null=null;
const repository=new LocalRepository();
let db = await repository.init(), demo = await demoSong(), builtins=[demo,...await catalog(),...await vocalExercises()], song = demo, currentView = 'practice', busy = false, serial = 0, frames: PitchFrame[] = [], activeNotes: ReferenceNote[] = [], lastReport: Report | null = null, lastReportNotes: ReferenceNote[] = [], raf = 0, activeKind = '', lastLiveTime = -Infinity;
let localPackWarning='';
try{const next=await mergeLocalPacks(db.repertoires??[],await readLocalPacks());if(next.length!==(db.repertoires??[]).length){const updated={...db,repertoires:next};await repository.commit(updated);db=updated;}}catch(e){localPackWarning='Chargement automatique indisponible : '+String(e);}
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const message = (s: string, error = false) => { text('message', s); show('message', !!s); $('message').classList.toggle('error', error); };
async function persist() { try {
    await repository.commit(db); if(!repository.warning)text('storage-status','Stockage local IndexedDB'); return true;
}
catch(e) {
    text('storage-status','Écriture non confirmée — exporter');message(`Écriture locale impossible : ${String(e)}. Exporte les données JSON avant de fermer.`, true);return false;
} }
function opt(s: HTMLSelectElement, value: string, label: string) { s.add(new Option(label, value)); }
function songs() { const byId=new Map(builtins.map(s=>[s.id,s]));for(const s of db.songs)byId.set(s.id,mergeBuiltinLyrics(s,byId.get(s.id)));for(const p of db.repertoires??[])for(const n of p.songs)byId.set(n.id,n);return [...byId.values()]; }
function profiles() { const p = select('profile'), prior = p.value; p.replaceChildren(); for (const n of db.profiles)
    opt(p, n, n); if (db.profiles.includes(prior))
    p.value = prior; }
type Workspace='practice'|'solfege';
let workspace:Workspace='practice';
const workspaceSelections=new Map<Workspace,{songId:string;from:string;to:string;mode:string}>();
let rollingTime:number|null=null;
const isSolfege=()=>workspace==='solfege';
const isCoachMode=()=>['coach','solfege'].includes(select('mode').value);
const holdDuration=()=>{const v=Number(select('hold-duration').value);return validHoldDuration(v)?v:1;};
function showHold(held=0,duration=holdDuration()){const bar=$<HTMLProgressElement>('hold-progress');bar.max=duration;bar.value=held;text('hold-label',`${held.toFixed(2).replace('.',',')} / ${duration.toFixed(2).replace('.',',')} s`);}
function refreshLibrary() { const s = select('song'); s.replaceChildren(); const group=(label:string,items:Song[])=>{if(!items.length)return;const g=document.createElement('optgroup');g.label=label;for(const n of items)g.append(new Option(displaySongLabel(n.title)+(n.approved?'':' (à valider)'),n.id));s.append(g);};const catholic=catholicSongs(db.repertoires??[]);group('Chants catholiques',catholic.filter(n=>!n.exercise));group('Exercices de chant / solfège',songs().filter(n=>n.exercise));const core=songs().filter(n=>!n.exercise&&!n.id.startsWith('pack:'));group('Catalogue intégré',core.filter(n=>n.id.startsWith('catalog-')||n.id.startsWith('demo-')));group('Imports et révisions',core.filter(n=>!n.id.startsWith('catalog-')&&!n.id.startsWith('demo-')));for(const p of db.repertoires??[])if(!catholic.some(n=>p.songs.some(x=>x.id===n.id)))group(p.title,p.songs.filter(n=>!n.exercise)); s.value = song.id; const list = $('library-list'); list.replaceChildren(); const kinds=select('library-kind'),previous=kinds.value;kinds.replaceChildren();for(const [value,label] of [['all','Toutes'],['exercise','Exercices de chant / solfège'],...(catholic.length?[['catholic','Tous les chants catholiques']]:[]),['catalog','Catalogue intégré'],['custom','Imports et révisions'],...(db.repertoires??[]).map(p=>['pack:'+p.id,p.title])])opt(kinds,value,label);kinds.value=Array.from(kinds.options).some(o=>o.value===previous)?previous:'all';renderPacks();const kind=kinds.value;for (const n of filterSongs(songs().filter(n=>kind==='custom'?!n.id.startsWith('pack:'):kind==='catholic'?isCatholic(n.id):kind.startsWith('pack:')?n.id.startsWith(kind+':'):true),input('library-search').value,kind==='catholic'||kind.startsWith('pack:')?'all':kind)) {
    const el = document.createElement('div');
    el.className = 'library-item';
    const label = document.createElement('div'), t = document.createElement('strong'), sub = document.createElement('small');
    t.textContent = displaySongLabel(n.title);
    sub.textContent = `${(db.repertoires??[]).find(p=>p.songs.some(s=>s.id===n.id))?.title??'Bibliothèque'} · ${n.notes.length} notes · ${n.exercise?'Exercice de chant · ':''}${displaySongLabel(n.voice)} · ${n.approved ? 'Approuvée' : 'À vérifier'}`;
    label.append(t, sub);
    const b = document.createElement('button');
    b.textContent = 'Ouvrir';
    b.onclick = () => { if(busy)return;view(n.exercise?'solfege':'practice');setSong(n); };
    const actions=document.createElement('div');actions.className='actions';actions.append(b);if(!n.exercise){const practice=document.createElement('button');practice.textContent='Pratiquer en solfège';practice.onclick=()=>{if(!busy){view('solfege');setSong(n);}};actions.append(practice);}const classify=document.createElement('button');classify.textContent=n.exercise?'Retirer le statut exercice':'Classer comme exercice';classify.onclick=()=>void classifySong(n);actions.append(classify);
    const edit=document.createElement('button');edit.textContent='Modifier';edit.onclick=()=>openEditor(n);actions.append(edit);const pack=document.createElement('button');pack.textContent='Exporter .khorus';pack.onclick=async()=>{if(busy)return;try{if(!confirm('Exporter uniquement cette mélodie et ses paroles éventuelles ? Vérifie les droits avant tout partage.'))return;downloadSongPackage(n.title,await exportSongPackage(n));}catch(e){message(String(e),true);}};actions.append(pack);
    if(db.songs.some(s=>s.id===n.id)){const del=document.createElement('button');del.textContent='Supprimer';del.onclick=()=>{if(busy||!confirm('Retirer cette chanson de la bibliothèque locale ? Les rapports restent inchangés.'))return;void practiceMemory.repo.deleteSong(n.id).catch(e=>message('Suppression de piste impossible : '+String(e),true));db.songs=db.songs.filter(s=>s.id!==n.id);if(song.id===n.id)setSong(songs().find(s=>s.id===demo.id)??demo);else refreshLibrary();void persist();};actions.append(del);}
    el.append(label, actions);
    list.append(el);
} }
async function classifySong(n:Song){if(busy)return;lock(true,'storage');try{const next=structuredClone(db),updated={...n,exercise:!n.exercise};const pack=(next.repertoires??[]).find(p=>p.songs.some(s=>s.id===n.id));if(pack)pack.songs=pack.songs.map(s=>s.id===n.id?updated:s);else next.songs=[...next.songs.filter(s=>s.id!==n.id),updated];await repository.commit(next);db=next;lock(false);if(song.id===n.id){song=updated;resetStage();}refreshLibrary();message(updated.exercise?'Chanson classée comme exercice.':'Chanson retirée des exercices.');}catch(e){lock(false);message(String(e),true);}}
function setSong(s: Song) { show('lyrics-edit-panel',false); if(song.id!==s.id){input('backing-file').value='';input('backing-offset').value='0';input('headphones').checked=false;}queueMicrotask(()=>void practiceMemory.refresh()); scoreViewer.clear();input('original-score-file').value='';text('original-score-status','');song = s; if(!isSolfege())rememberCatholic(s.id); select('song').value = s.id; input('from').max = String(s.notes.length); input('to').max = String(s.notes.length); input('from').value = '1'; input('to').value = String(s.notes.length); text('song-info', `${s.notes.length} notes · ${s.tempos[0].bpm.toFixed(0)} BPM · ${displaySongLabel(s.voice)}`); show('approval', !s.approved); text('warnings', displaySongLabel([...s.warnings, 'Écoute et vérifie les hauteurs et les durées avant approbation.'].join(' '))); resetStage(); refreshLibrary(); }
function range() { const n = song.notes.length; const start = Math.max(1, Math.min(n, Math.floor(Number(input('from').value) || 1))); let end = Math.max(start, Math.min(n, Math.floor(Number(input('to').value) || n))); if (select('mode').value === 'note')
    end = start; input('from').value = String(start); input('to').value = String(end); return [start - 1, end] as const; }
const speed = () => isSolfege()?1:Number(input('speed').value) / 100;
function config(): ScoringConfig { return { ...DEFAULT_CONFIG, octaveFree: input('octave-free').checked, toleranceCents: Number(select('tolerance').value) }; }
function chosen() { const [from, to] = range(); const r = reference(song, from, to, speed()); if (select('mode').value === 'note' && r.length)
    r[0] = { ...r[0], startSec: 0, endSec: 1.6 }; return r; }
function resetStage() { if (busy)
    return; if (!input('octave-free').checked)
    select('octave').value = '0'; select('octave').disabled = !input('octave-free').checked; rollingTime=null;frames = []; lastReplay=null;lastFileAnalysis=null;btn('manual-apply').disabled=true;activeNotes = chosen(); const [lyricFrom,lyricTo]=range();const lyricNotes=song.notes.slice(lyricFrom,lyricTo);lyricsView.setNotes(isSolfege()?solfegeNotes(lyricNotes):lyricNotes,isSolfege());text('lyrics-heading',isSolfege()?'Solfège — notes à chanter':'Paroles'); const lyricNotice=isSolfege()?'Noms des notes (do fixe), sans modifier les paroles originales.':builtinLyricsNotice(song);text('lyrics-provenance',lyricNotice);show('lyrics-provenance',!!lyricNotice);show('lyrics-edit',!isSolfege()&&/^(catalog-|demo-)/.test(song.id));show('lyrics-edit-panel',false); text('speed-label', `${input('speed').value} %`); show('file-controls', ['file','free'].includes(select('mode').value)); show('manual-controls',select('mode').value==='free');show('coach-controls',isCoachMode());show('solfege-hold',isSolfege());show('rolling-hint',isSolfege());show('coach-skip',!isSolfege());text('coach-instructions',isSolfege()?'Chante le nom de la note. Le compteur repart à zéro si la hauteur sort de la tolérance ou si tu interromps le son. La prochaine note arrive seulement après la réussite. Tu peux enchaîner deux hauteurs différentes sans silence ; articule de nouveau les notes répétées.':'Écoute, relâche ta voix, puis tiens la note juste 300 ms. Les résultats de maîtrise sont distincts du score musical.');showHold();show('mic-detector-controls',['phrase','timed','karaoke'].includes(select('mode').value));show('backing-controls',select('mode').value==='karaoke');show('preview-controls',!['file','free'].includes(select('mode').value));updateGuideControls();show('replay-controls',['phrase','timed','karaoke','note'].includes(select('mode').value));show('rhythm-controls',['phrase','timed','karaoke','file'].includes(select('mode').value));forgetVoice();backingInfo=undefined;coachExport=null;btn('coach-export').disabled=true;text('coach-progress',''); text('stage-title', displaySongLabel(song.title)); text('stage-sub', `${activeNotes.length} note${activeNotes.length === 1 ? '' : 's'} · ${isSolfege()?'Maintien libre':Math.round(speed() * 100)+' % de la vitesse'} · ${song.approved ? 'Référence approuvée' : 'À vérifier'}`); text('target-note', activeNotes.length ? noteName(activeNotes[0].targetMidi) : '—'); text('live-note', '—'); text('live-cents', '—'); text('direction', 'Écoute si nécessaire, ou chante directement.'); show('report', false); lastReport = null; btn('start').disabled = !song.approved || ['file','free'].includes(select('mode').value); btn('analyze').disabled = !song.approved; btn('approve').disabled = false; draw(); renderPracticePage();text('listen-status','');state('PRÊT'); }
function switchWorkspace(next:Workspace){
 if(workspace===next)return;
 workspaceSelections.set(workspace,{songId:song.id,from:input('from').value,to:input('to').value,mode:select('mode').value});
 workspace=next;
 $(next).append($('workspace-layout'));
 const saved=workspaceSelections.get(next),target=songs().find(s=>s.id===saved?.songId)??(next==='solfege'?songs().find(s=>s.exercise):songs().find(s=>s.id===demo.id))??demo;
 select('mode').value=next==='solfege'?'solfege':saved?.mode==='solfege'?'phrase':saved?.mode??'phrase';
 select('mode').dispatchEvent(new Event('change'));
 text('reference-heading',next==='solfege'?'01 / EXERCICE':'01 / RÉFÉRENCE');text('song-label',next==='solfege'?'Exercice ou mélodie':'Chanson');text('stage-heading',next==='solfege'?'02 / PRATIQUE DU SOLFÈGE':'02 / STUDIO');
 btn('start').textContent=next==='solfege'?'● Commencer la pratique':'● Chanter / Réessayer';
 setSong(target);if(saved?.songId===target.id){input('from').value=saved.from;input('to').value=saved.to;resetStage();}
}
// The range explorer owns no score, target, or playback. The shared audio lock
// prevents concurrent sessions; only the summary is eligible for persistence.
let rangeSession=new VoiceRange(),rangeOwner='',rangeFrames:PitchFrame[]=[],rangeLive:number|null=null,rangeElapsed=0,rangeReady=false,rangeRecording=false,rangeMapSignature='',rangeLastRender=-Infinity,rangeRAF=0;
const rangeLabel=(n:number)=>noteName(n);
function rangeButtons(){btn('range-start').disabled=busy;btn('range-stop').disabled=!(busy&&activeKind==='range');btn('range-save').disabled=busy||!rangeReady||rangeSession.notes.length<2;}
function resetVoiceRange(profile=select('profile').value){rangeOwner=profile;rangeSession=new VoiceRange();rangeFrames=[];rangeLive=null;rangeElapsed=0;rangeReady=false;rangeRecording=false;rangeLastRender=-Infinity;rangeMapSignature='';text('range-state','PRÊT');text('range-status','Prêt à explorer ta voix.');}
function showVoiceRange(){if(rangeOwner!==select('profile').value)resetVoiceRange();text('range-profile',`Profil actif : ${rangeOwner}`);renderVoiceRange();drawVoiceRange();}
function renderVoiceRange(){const notes=rangeSession.notes,s=rangeSummary(notes);text('range-low',s?rangeLabel(s.low):'—');text('range-high',s?rangeLabel(s.high):'—');text('range-live',rangeLive===null?'—':`${rangeLabel(rangeLive)}`);text('range-span',s?`${Math.floor(s.semitones/12)} oct. + ${s.semitones%12} d.t.`:'—');text('range-count',`(${notes.length})`);const sig=notes.join(',')+'|'+(rangeLive===null?'':Math.round(rangeLive));
 if(rangeMapSignature!==sig){rangeMapSignature=sig;const map=$('range-map');map.replaceChildren();const seen=new Set(notes),first=Math.floor(RANGE_MIN_MIDI/12)*12,last=Math.floor(RANGE_MAX_MIDI/12)*12;for(let base=first;base<=last;base+=12){const row=document.createElement('div');row.className='range-octave';const label=document.createElement('strong');label.textContent=String(Math.floor(base/12)-1);row.append(label);for(let m=base;m<base+12;m++){const cell=document.createElement('span');cell.className='range-key'+(seen.has(m)?' found':'')+(rangeLive!==null&&Math.round(rangeLive)===m?' current':'')+(m<RANGE_MIN_MIDI||m>RANGE_MAX_MIDI?' outside':'');cell.textContent=rangeLabel(m).replace(/-?\d+$/,'');cell.title=rangeLabel(m)+(seen.has(m)?' — détectée':' — non confirmée');row.append(cell);}map.append(row);}
 const matches=$('range-matches');matches.replaceChildren();if(!rangeMatches(notes).length)matches.textContent='Explore plusieurs hauteurs pour afficher les repères.';for(const r of rangeMatches(notes)){const row=document.createElement('div');row.className='range-match';const name=document.createElement('span');name.textContent=`${r.name} · ${rangeLabel(r.low)} – ${rangeLabel(r.high)}`;const meter=document.createElement('progress');meter.max=100;meter.value=r.coverage;meter.setAttribute('aria-label',`Part de l’intervalle ${r.name} comprise entre les extrêmes mesurés`);const value=document.createElement('span');value.textContent=`${r.coverage} %`;row.append(name,meter,value);matches.append(row);}}
 const saved=db.voiceRanges?.find(r=>r.profile===rangeOwner),summary=saved&&rangeSummary(saved.notes);btn('range-save').textContent=saved?'Remplacer la mesure enregistrée':'Enregistrer pour ce profil';text('range-saved',saved&&summary?`Dernière mesure enregistrée : ${rangeLabel(summary.low)} – ${rangeLabel(summary.high)} · ${new Date(saved.created).toLocaleString('fr-CA')}`:'Aucune étendue enregistrée pour ce profil.');rangeButtons();}
function drawVoiceRange(){const c=$<HTMLCanvasElement>('range-plot'),ctx=c.getContext('2d');if(!ctx)return;const W=c.width,H=c.height;ctx.fillStyle='#101827';ctx.fillRect(0,0,W,H);const win=rollingWindow(rangeElapsed),s=rangeSummary(rangeSession.notes);const low=Math.min(48,s?s.low-2:48,rangeLive===null?48:Math.floor(rangeLive)-2),high=Math.max(72,s?s.high+2:72,rangeLive===null?72:Math.ceil(rangeLive)+2);const x=(t:number)=>62+(t-win.start)/(win.end-win.start)*(W-78),y=(m:number)=>15+(high-m)/(high-low)*(H-45);ctx.font='14px system-ui';ctx.fillStyle='#9aaec5';ctx.strokeStyle='#253347';for(let m=Math.ceil(low/3)*3;m<=high;m+=3){ctx.fillText(rangeLabel(m),8,y(m)+4);ctx.beginPath();ctx.moveTo(62,y(m));ctx.lineTo(W-16,y(m));ctx.stroke();}for(let t=Math.ceil(win.start);t<=win.end;t++){ctx.fillText(`${t}s`,x(t),H-8);}ctx.save();ctx.beginPath();ctx.rect(62,8,W-78,H-35);ctx.clip();ctx.strokeStyle='#56e2c1';ctx.lineWidth=2.4;ctx.beginPath();let last:PitchFrame|null=null;for(const f of rangeFrames){if(f.timeSec<win.start||f.timeSec>win.end||f.quality!=='valid'||!f.voiced||!f.frequencyHz||f.confidence<.85){last=null;continue;}const yy=y(hzMidi(f.frequencyHz)),xx=x(f.timeSec);if(last&&last.epoch===f.epoch&&f.supportStartSec-last.supportEndSec<.004&&Math.abs(hzMidi(f.frequencyHz)-hzMidi(last.frequencyHz!))<3)ctx.lineTo(xx,yy);else ctx.moveTo(xx,yy);last=f;}ctx.stroke();ctx.restore();}
async function startVoiceRange(){if(busy)return;resetVoiceRange();const token=++serial;lock(true,'range');text('range-state','MICRO');text('range-status','Autorise le microphone.');renderVoiceRange();drawVoiceRange();message('');try{await engine.mic();if(token!==serial)return;engine.onFrame=f=>{if(token!==serial||f.timeSec<0)return;rangeSession.push(f);appendRollingFrame(rangeFrames,f);rangeLive=f.quality==='valid'&&f.voiced&&f.frequencyHz&&Number.isFinite(f.frequencyHz)&&f.frequencyHz>0&&f.confidence>=.85?hzMidi(f.frequencyHz):null;if(f.timeSec-rangeLastRender>=.08){rangeLastRender=f.timeSec;renderVoiceRange();text('range-status',rangeLive===null?'À l’écoute… chante une note confortable.':'Hauteur détectée — explore librement.');}};engine.startCapture(0,'pitchy',false,false,'range');rangeRecording=true;text('range-state','MESURE');text('range-status','À l’écoute… chante une note confortable.');const tick=()=>{if(token!==serial)return;rangeElapsed=Math.max(0,engine.elapsed());drawVoiceRange();rangeRAF=requestAnimationFrame(tick);};tick();}catch(e){if(token===serial)stopVoiceRange(String(e));}}
function stopVoiceRange(error?:string){if(activeKind!=='range')return;if(rangeRecording)rangeElapsed=Math.max(0,engine.elapsed());serial++;cancelAnimationFrame(rangeRAF);engine.cancel();rangeRecording=false;rangeLive=null;rangeReady=!error&&rangeSession.notes.length>=2;lock(false);text('range-state',error?'ERREUR':'TERMINÉ');text('range-status',error?`Mesure interrompue : ${error}`:rangeReady?'Mesure terminée. Tu peux enregistrer cette étendue ou recommencer.':'Pas assez de hauteurs distinctes détectées. Réessaie en explorant plusieurs notes.');renderVoiceRange();drawVoiceRange();}
async function saveVoiceRange(){if(busy||!rangeReady||rangeOwner!==select('profile').value||rangeSession.notes.length<2)return;const record:VoiceRangeRecord={version:1,profile:rangeOwner,created:new Date().toISOString(),notes:rangeSession.notes};const next={...db,voiceRanges:[...(db.voiceRanges??[]).filter(r=>r.profile!==rangeOwner),record]};lock(true,'storage');try{await repository.commit(next);db=next;rangeReady=false;text('range-status','Étendue enregistrée localement pour ce profil.');}catch(e){text('range-status',`Enregistrement impossible : ${String(e)}`);}finally{lock(false);renderVoiceRange();}}

function view(v: string) { if (busy)
    return; if(v==='practice'||v==='solfege')switchWorkspace(v);currentView = v; for (const el of document.querySelectorAll<HTMLElement>('.view'))
    el.hidden = el.id !== v; for (const el of document.querySelectorAll<HTMLButtonElement>('.tabs button'))
    el.setAttribute('aria-selected', String(el.dataset.view === v)); if (v === 'history'){show('comparison-plot',false);renderHistory();} if (v === 'library')
    refreshLibrary(); if (v === 'practice'||v==='solfege')
    draw(); if(v==='range')showVoiceRange(); if(v==='editor'){if(!editor){editor=new MelodyEditor(song);editorPage=0;}renderEditor();} }
function lock(v: boolean, kind = '') { if(v){$<HTMLAudioElement>('file-preview').pause();$<HTMLAudioElement>('mic-preview').pause();}busy = v; activeKind = kind;lyricsView.clear(); for (const e of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('.controls input,.controls select,#hold-duration,#lyrics-edit,#lyrics-save,#lyrics-cancel,#lyrics-edit-text,#memory-save,#memory-load,#memory-remove,#prefs-save,#prefs-load,.tabs button,#profile,#new-profile,#next,#previous,#listen,#listen-loop,#listen-reps,#listen-increment,#listen-metronome,#approve,#analyze,#start,#audio-file,#offset,#end-offset,#file-detector,#lab-start,#manual-intervals,#manual-apply,#export-replay,#phrase-anchors,#mic-detector,#original-score-file,#original-score-clear,#library-search,#library-kind,#pack-file,#pack-list button,#import-file,#restore-file,#clear,#delete-profile,#edit-current,.editor-controls button,.editor-controls input,#history-rows button,#coach-history button,#library-list button,#candidates button'))
    e.disabled = v; btn('stop').disabled = !v || kind === 'lab'; btn('lab-stop').disabled = !v || kind !== 'lab'; if (!v) {
    btn('start').disabled = !song.approved || ['file','free'].includes(select('mode').value);
    btn('analyze').disabled = !song.approved;
    select('octave').disabled = !input('octave-free').checked;btn('manual-apply').disabled=!lastFileAnalysis;btn('export-replay').disabled=!lastReplay;
} updateListenButtons(); rangeButtons(); }
function state(s: string) { text('state', s);if(['ANALYSE','PRÉPARE-TOI','MICRO','ERREUR','ARRÊTÉ','TERMINÉ','PRÊT','RÉUSSI','À RÉESSAYER'].includes(s))lyricsView.clear(); }
function fail(e: unknown) { const wasListen=activeKind==='listen';mediaGuide.stop();serial++; cancelAnimationFrame(raf); engine.cancel(); lock(false);if(wasListen){listeningRun++;clearListenTransport();activeNotes=chosen();renderPracticePage();draw();} state('ERREUR'); message(e instanceof Error ? e.message : String(e), true); text('direction', 'Vérifie les permissions et le signal, puis réessaie.'); }
engine.onError = e=>{if(activeKind==='range'){stopVoiceRange(e);return;}const wasCoach=activeKind==='coach';if(wasCoach)coach?.stop();fail(e);if(wasCoach)showCoachSummary();};
function noteAt(t: number) { let lo = 0, hi = activeNotes.length - 1; while (lo <= hi) {
    const mid = (lo + hi) >> 1, n = activeNotes[mid];
    if (t < n.startSec)
        hi = mid - 1;
    else if (t >= n.endSec)
        lo = mid + 1;
    else
        return n;
} return undefined; }
function live(f: PitchFrame) { if(activeKind==='practice'&&unscoredGuide()){if(f.timeSec>=0){text('live-note',f.frequencyHz?`${noteName(hzMidi(f.frequencyHz))} · ${f.frequencyHz.toFixed(1)} Hz`:'—');text('live-cents','—');}return;} if(rollingTime!==null)appendRollingFrame(frames,f);else frames.push(f); if (f.timeSec < 0 || f.timeSec - lastLiveTime < .06)
    return; lastLiveTime = f.timeSec; const n = rollingTime!==null?activeNotes[0]:noteAt(f.timeSec); text('target-note', n ? noteName(n.targetMidi) : '—'); text('live-note', f.frequencyHz ? `${noteName(hzMidi(f.frequencyHz))} · ${f.frequencyHz.toFixed(1)} Hz` : '—'); const err = n && f.frequencyHz && f.quality === 'valid' ? pitchErrorCents(f.frequencyHz, n.targetHz, config().octaveFree) : null; text('live-cents', err === null ? '—' : `${err >= 0 ? '+' : ''}${Math.round(err)} ¢`); text('direction', activeKind==='coach'&&coach?.waitingForRelease ? 'Relâche la voix un instant, puis chante la note.' : !n ? 'Respiration / silence' : err === null ? 'Signal vocal insuffisant' : Math.abs(err) <= config().toleranceCents ? 'Dans la zone !' : Math.abs(err) > 550 && config().octaveFree ? 'Hauteur éloignée' : err < 0 ? 'Un peu plus aigu ↑' : 'Un peu plus grave ↓'); }
function draw(playhead?: number, listeningId?: string) { const canvas = $<HTMLCanvasElement>('roll'), ctx = canvas.getContext('2d')!; const W = canvas.width, H = canvas.height; ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#101827'; ctx.fillRect(0, 0, W, H); if(rollingTime!==null&&activeNotes.length){drawRolling(ctx,W,H,activeNotes[0],playhead??rollingTime);return;} if (!activeNotes.length)
    return; const total = activeNotes.at(-1)!.endSec; const min = Math.floor(Math.min(...activeNotes.map(n => n.targetMidi))) - 3, max = Math.ceil(Math.max(...activeNotes.map(n => n.targetMidi))) + 3; const x = (s: number) => 62 + s / Math.max(total, .2) * (W - 80), y = (m: number) => 24 + (max - m) / (max - min) * (H - 55); ctx.font = '12px system-ui'; for (let m = min; m <= max; m++) {
    const yy = y(m);
    ctx.strokeStyle = '#253347';
    ctx.beginPath();
    ctx.moveTo(62, yy);
    ctx.lineTo(W - 18, yy);
    ctx.stroke();
    ctx.fillStyle = '#90a6bc';
    if (max - min < 16 || m % 2 === 0)
        ctx.fillText(noteName(m), 9, yy + 4);
} ctx.font = '13px system-ui'; const lyrics=new Map(song.notes.map(n=>[n.id,n.lyric])); for (const n of activeNotes) {
    const yy = y(n.targetMidi), xx = x(n.startSec), w = Math.max(3, x(n.endSec) - xx - 2);
    ctx.fillStyle = n.id===listeningId ? '#facc15' : '#5278bf';
    ctx.fillRect(xx, yy - 6, w, 12);
    if (w > 37) {
        ctx.fillStyle = '#d5e4fd';
        ctx.fillText(noteName(n.targetMidi), xx + 3, yy - 10, Math.max(0, w - 5));const lyric=isSolfege()?solfegeName(n.targetMidi):lyrics.get(n.id);if(lyric)ctx.fillText(lyric,xx+3,yy+22,Math.max(0,w-5));
    }
} ctx.strokeStyle = '#56e2c1'; ctx.lineWidth = 2.5; ctx.beginPath(); let prev: PitchFrame | null = null; for (const f of frames) {
    if (f.timeSec < 0 || f.timeSec > total || !f.frequencyHz || f.quality !== 'valid') {
        prev = null;
        continue;
    }
    const n = noteAt(f.timeSec);
    if (!n) {
        prev = null;
        continue;
    }
    let m = hzMidi(f.frequencyHz);
    if (config().octaveFree)
        m -= 12 * Math.round((m - n.targetMidi) / 12);
    const yy = y(m);
    if (yy < 0 || yy > H) {
        prev = null;
        continue;
    }
    if (!prev || f.timeSec - prev.timeSec > .04)
        ctx.moveTo(x(f.timeSec), yy);
    else
        ctx.lineTo(x(f.timeSec), yy);
    prev = f;
} ctx.stroke(); ctx.lineWidth = 1; if (playhead !== undefined) {
    ctx.strokeStyle = '#e7f1fc';
    ctx.beginPath();
    ctx.moveTo(x(Math.max(0, Math.min(total, playhead))), 0);
    ctx.lineTo(x(Math.max(0, Math.min(total, playhead))), H);
    ctx.stroke();
} }
function drawRolling(ctx:CanvasRenderingContext2D,W:number,H:number,n:ReferenceNote,elapsed:number){
 const {start,end,now}=rollingWindow(elapsed),left=62,right=W-18,top=24,bottom=H-31;
 const cfg=config(),span=cfg.octaveFree?6:12,low=n.targetMidi-span,high=n.targetMidi+span;
 const x=(t:number)=>left+(t-start)/(end-start)*(right-left),y=(m:number)=>top+(high-m)/(high-low)*(bottom-top);
 ctx.font='12px system-ui';for(let m=low;m<=high;m++){const yy=y(m);ctx.strokeStyle='#253347';ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.stroke();if(span===6||m%2===0){ctx.fillStyle='#90a6bc';ctx.fillText(noteName(m),9,yy+4);}}
 const band=cfg.toleranceCents/100;ctx.fillStyle='#5278bf55';ctx.fillRect(left,y(n.targetMidi+band),right-left,y(n.targetMidi-band)-y(n.targetMidi+band));ctx.strokeStyle='#80a9fd';ctx.beginPath();ctx.moveTo(left,y(n.targetMidi));ctx.lineTo(right,y(n.targetMidi));ctx.stroke();
 ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();ctx.strokeStyle='#56e2c1';ctx.fillStyle='#56e2c1';ctx.lineWidth=2.5;let prev:PitchFrame|null=null;
 for(const f of frames){if(f.timeSec<start||f.timeSec>end||f.timeSec<0||!f.frequencyHz||!f.voiced||f.quality!=='valid'){prev=null;continue;}let m=hzMidi(f.frequencyHz);if(cfg.octaveFree)m-=12*Math.round((m-n.targetMidi)/12);const yy=y(m);if(yy<top||yy>bottom){prev=null;continue;}const xx=x(f.timeSec);if(prev&&f.epoch===prev.epoch&&f.timeSec-prev.timeSec<=.04){let pm=hzMidi(prev.frequencyHz!);if(cfg.octaveFree)pm-=12*Math.round((pm-n.targetMidi)/12);ctx.beginPath();ctx.moveTo(x(prev.timeSec),y(pm));ctx.lineTo(xx,yy);ctx.stroke();}else{ctx.beginPath();ctx.arc(xx,yy,1.8,0,2*Math.PI);ctx.fill();}prev=f;}
 ctx.strokeStyle='#e7f1fc';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x(now),top);ctx.lineTo(x(now),bottom);ctx.stroke();ctx.restore();
 ctx.fillStyle='#90a6bc';for(let t=Math.ceil(start);t<=end;t++){ctx.fillText(t+' s',x(t)-9,H-10);}
}
// Listen-only transport visualization, driven by the actual Web Audio clock.
let listeningRun=0,staffPage=0;
let listeningClock:AudioContext|null=null,pausePending=false;
function renderPracticePage(p=0){const [from,to]=range(),count=to-from;staffPage=Math.max(0,Math.min(Math.ceil(count/24)-1,p));const start=from+staffPage*24;renderStaff($('practice-staff'),song.notes.slice(start,Math.min(to,start+24)),start);$('practice-staff').querySelector('svg')?.setAttribute('role','group');$('practice-staff').scrollLeft=0;text('staff-page',`${start+1}–${Math.min(to,start+24)} / ${song.notes.length}`);for(const el of $('practice-staff').querySelectorAll<SVGElement>('[data-note-id]')){el.setAttribute('tabindex','0');el.setAttribute('role','button');el.setAttribute('aria-label',`Écouter depuis la note ${song.notes.findIndex(n=>n.id===el.getAttribute('data-note-id'))+1}`);}updateListenButtons();}
function updateListenButtons(){btn('listen-pause').disabled=activeKind!=='listen'||!listeningClock||pausePending;btn('listen-pause').textContent=listeningClock?.state==='suspended'?'▶ Reprendre':'Ⅱ Pause';const [from,to]=range();btn('staff-prev').disabled=busy||staffPage===0;btn('staff-next').disabled=busy||(staffPage+1)*24>=to-from;}
async function toggleListenPause(){const clock=listeningClock,token=serial;if(!clock||activeKind!=='listen'||pausePending)return;pausePending=true;updateListenButtons();try{if(clock.state==='suspended'){await clock.resume();if(token===serial&&listeningClock===clock)state('ÉCOUTE');}else if(clock.state==='running'){await clock.suspend();if(token===serial&&listeningClock===clock)state('PAUSE');}}catch(e){if(token===serial)fail(e);}finally{if(token===serial){pausePending=false;updateListenButtons();}}}
function clearListenTransport(){listeningClock=null;pausePending=false;updateListenButtons();}

async function playHighlighted(notes:ReferenceNote[],octave:number,clicks:readonly number[]=[]){
 const run=++listeningRun, token=serial, selected=activeNotes.slice(), currentSong=song;
 const first=currentSong.notes.findIndex(n=>n.id===selected[0]?.id);
 const staff=$('practice-staff');
 const indices=new Map(currentSong.notes.map((n,i)=>[n.id,i]));
 const timeline=new Map(selected.map(n=>[n.id,n]));
 const base=timeline.get(notes[0]?.id)?.startSec??0;
 let animation=0, page=-1, previous=-2, lastPaint=-Infinity;
 function clearMark(){const old=staff.querySelector<SVGElement>('[data-playing="true"]');if(old){old.removeAttribute('data-playing');old.setAttribute('fill','#80a9fd');}}
 function renderPage(p:number){if(first<0)return;renderStaff(staff,currentSong.notes.slice(first+p*24,Math.min(first+(p+1)*24,first+selected.length)),first+p*24);staff.scrollLeft=0;page=p;if(activeKind==='listen')text('staff-page',`${first+p*24+1}–${Math.min(first+(p+1)*24,first+selected.length)} / ${currentSong.notes.length}`);}
 try{await engine.play(notes,octave,(clock,start)=>{
  if(activeKind==='listen'){listeningClock=clock;updateListenButtons();}
  function tick(){if(run!==listeningRun||token!==serial)return;
   const t=clock.currentTime-start;
   const i=listeningNoteIndex(notes,t);lyricsView.update(notes,t);
   if(i!==previous){clearMark();previous=i;
    if(i>=0){const absolute=indices.get(notes[i].id);if(absolute!==undefined&&first>=0&&absolute>=first&&absolute<first+selected.length){const p=Math.floor((absolute-first)/24);if(p!==page)renderPage(p);const mark=Array.from(staff.querySelectorAll<SVGElement>('[data-note-id]')).find(el=>el.getAttribute('data-note-id')===notes[i].id);if(mark){mark.setAttribute('data-playing','true');mark.setAttribute('fill','#facc15');const outer=staff.getBoundingClientRect(),inner=mark.getBoundingClientRect();if(inner.left<outer.left+12||inner.right>outer.right-12)staff.scrollLeft+=inner.left-outer.left-outer.width/2;}}
     text('target-note',noteName(notes[i].targetMidi));
    }else{text('target-note','—');}}
   if(t-lastPaint>=.025||t<lastPaint){draw(Math.max(0,base+t),i>=0?notes[i].id:undefined);lastPaint=t;}
   animation=requestAnimationFrame(tick);
  }
  animation=requestAnimationFrame(tick);
 },clicks);}finally{cancelAnimationFrame(animation);if(run===listeningRun&&activeKind==='listen')clearListenTransport();if(run===listeningRun&&(token===serial||!busy)){clearMark();lyricsView.clear();renderPage(0);draw();text('target-note',selected.length?noteName(selected[0].targetMidi):'—');}}
}

async function play(startId?:string) { if (busy)return;
 rollingTime=null;message('');const [from,to]=range(),original=chosen();if(!original.length)return;
 const first=startId===undefined?0:original.findIndex(n=>n.id===startId);if(first<0)return;
 let rates:number[];try{rates=listenRates(speed()*100,!isSolfege()&&input('listen-loop').checked?Number(select('listen-reps').value):1,isSolfege()?0:Number(select('listen-increment').value));}catch(e){message(String(e),true);return;}
 if(original.length>2000||original.at(-1)!.endSec>600){message('Écoute : choisis un passage de 10 minutes et 2 000 notes maximum.',true);return;}
 const token=++serial,octave=Number(select('octave').value),metro=!isSolfege()&&input('listen-metronome').checked;
 const priorFrames=JSON.stringify(activeNotes)===JSON.stringify(original)?frames:[];frames=[];lock(true,'listen');state('ÉCOUTE');
 try{for(const [i,rate] of rates.entries()){
   if(token!==serial)return;
   // Scale the exact selected timeline, including the special note-hold preview.
   activeNotes=original.map(n=>({...n,startSec:n.startSec*speed()*100/rate,endSec:n.endSec*speed()*100/rate}));
   const index=i===0?first:0,notes=listenFrom(activeNotes,index);
   text('listen-status',`Passage ${i+1}/${rates.length} · ${rate} %`);state('ÉCOUTE');
   await playHighlighted(notes,octave,metro?listenClicks(song,from+index,to,rate/100):[]);
   if(token!==serial)return;
   if(i+1<rates.length){text('direction','Nouvelle répétition…');await sleep(300);}
 }
 if(token!==serial)return;activeNotes=original;frames=priorFrames;clearListenTransport();lock(false);renderPracticePage();draw();state('PRÊT');text('direction','À ton tour : commence quand tu es prêt.');text('listen-status',`Écoute terminée · ${rates.length} passage(s)`);
 }catch(e){if(token===serial){activeNotes=original;frames=priorFrames;clearListenTransport();fail(e);renderPracticePage();draw();}}
}
function openEditor(source:Song){if(busy)return;editor=new MelodyEditor(source);editorPage=0;view('editor');renderEditor();}
function renderEditor(){if(!editor)return;editorPage=Math.max(0,editorPage);const d=editor.draft;input('edit-title').value=d.title;input('edit-bpm').value=String(d.tempos[0].bpm);const start=editorPage*20;if(start>=d.notes.length){editorPage=Math.max(0,Math.ceil(d.notes.length/20)-1);renderEditor();return;}text('edit-page',`${start+1}–${Math.min(start+20,d.notes.length)} / ${d.notes.length}`);btn('edit-prev').disabled=editorPage===0;btn('edit-next').disabled=start+20>=d.notes.length;btn('edit-undo').disabled=!editor.canUndo;btn('edit-redo').disabled=!editor.canRedo;
 const table=$('editor-rows');table.replaceChildren();for(const [i,n] of d.notes.slice(start,start+20).entries()){
  const tr=document.createElement('tr'),num=document.createElement('td');num.textContent=String(start+i+1);tr.append(num);
  const field=(label:string,value:string,type:string)=>{const td=document.createElement('td'),el=document.createElement('input');el.type=type;el.value=value;el.setAttribute('aria-label',`${label}, note ${start+i+1}`);if(type==='number')el.step='any';td.append(el);tr.append(td);return el;};
  const midi=field('MIDI',String(n.midi),'number'),beat=field('Début',String(n.beat),'number'),duration=field('Durée',String(n.duration),'number'),lyric=field('Syllabe',n.lyric??'','text');lyric.maxLength=1024;
  const td=document.createElement('td'),apply=document.createElement('button'),del=document.createElement('button');apply.textContent='Appliquer';del.textContent='Retirer';apply.onclick=()=>{try{if([midi,beat,duration].some(x=>!x.value.trim()))throw Error('Les champs numériques sont obligatoires.');const next=editor!.draft;next.notes[start+i]={...n,midi:Number(midi.value),beat:Number(beat.value),duration:Number(duration.value),lyric:lyric.value||undefined};editor!.replace(next);renderEditor();message('Modification appliquée au brouillon.');}catch(e){message(String(e),true);}};del.onclick=()=>{try{const next=editor!.draft;next.notes.splice(start+i,1);editor!.replace(next);renderEditor();}catch(e){message(String(e),true);}};td.append(apply,del);tr.append(td);table.append(tr);
 }
 renderStaff($('editor-staff'),d.notes.slice(start,start+20),start);
}
function showCoachSummary(){
 if(!coach)return;const r=coach.summary();text('coach-progress',coach.allowSkip?`${r.mastered}/${r.expected} maîtrisées · ${r.first}/${r.expected} au premier essai · ${r.attempts} tentatives · ${r.advanced}/${r.expected} parcourues`:`${r.mastered}/${r.expected} notes maîtrisées${['done','stopped'].includes(coach.state)?'':` · Note ${coach.index+1}/${r.expected}`}`);
 btn('coach-retry').disabled=true;btn('coach-skip').disabled=true;
 coachExport={schemaVersion:1,version:coach.allowSkip?COACH_VERSION:SOLFEGE_VERSION,...(!coach.allowSkip?{holdDurationSec:coach.holdDuration}:{}),songId:song.id,profile:select('profile').value,notes:coach.notes,config:coach.config,attempts:[...coach.attempts],skippedIds:[...coach.skippedIds],summary:r,state:coach.state};btn('coach-export').disabled=false;
 if(!coachSaved&&['done','stopped'].includes(coach.state)){coachSaved=true;const record:CoachRecord={id:crypto.randomUUID(),created:new Date().toISOString(),profile:select('profile').value,title:song.title,songId:song.id,version:coach.allowSkip?COACH_VERSION:SOLFEGE_VERSION,...(!coach.allowSkip?{holdDurationSec:coach.holdDuration}:{}),notes:structuredClone([...coach.notes]),config:structuredClone(coach.config),attempts:structuredClone(coach.attempts),skippedIds:[...coach.skippedIds],summary:r,state:coach.state as 'done'|'stopped'};(db.coachSessions??=[]).unshift(record);void persist();}
}
async function runCoach(){
 const ref=chosen();if(!ref.length||ref.length>100){message('Choisis de 1 à 100 notes.',true);return;}
 const token=++serial;const solfege=isSolfege();coach=new CoachSession(ref,config(),solfege?holdDuration():.3,!solfege);coachSaved=false;const session=coach;coachAction='';coachExport=null;btn('coach-export').disabled=true;show('report',false);lastReplay=null;lock(true,'coach');message('');
 try{while(token===serial&&session.state!=='done'&&session.state!=='stopped'){
  session.begin();rollingTime=null;const note=session.current;activeNotes=[{...note,startSec:0,endSec:15}];frames=[];lastLiveTime=-Infinity;showHold(0,session.holdDuration);text('target-note',noteName(note.targetMidi));text('live-note','—');text('live-cents','—');draw(0);showCoachSummary();btn('coach-export').disabled=true;
  state('MICRO');await engine.mic();if(token!==serial)return;const key=previewKey(select('profile').value,song.id,[note],speed(),Number(select('octave').value),solfege?'solfege':'coach');const prep=previewNotes([{...note,startSec:0,endSec:.7}],select('preview-policy').value as PreviewPolicy,attempted.has(key));if(prep.length){state('ÉCOUTE');text('direction',`Note ${session.index+1}/${ref.length} : écoute ${noteName(note.targetMidi)}.`);await playHighlighted(prep,Number(select('octave').value));if(token!==serial)return;}
  session.guard();if(!await prepareCountdown(token,500))return;
  session.capture();if(solfege){rollingTime=0;show('rolling-hint',true);}engine.onFrame=f=>{session.push(f);live(f);};engine.startCapture(.3,'pitchy',false,!solfege);attempted.add(key);state('CHANTE');
  let lastClock=engine.elapsed(),lastAdvance=performance.now();while(token===serial&&!session.mastered&&(solfege||engine.elapsed()<15.16)){const elapsed=engine.elapsed();if(elapsed>lastClock){lastClock=elapsed;lastAdvance=performance.now();}if(performance.now()-lastAdvance>5000||engine.context?.state!=='running')throw Error('Contexte audio interrompu.');if(session.waitingForRelease)text('direction','Relâche la voix un instant, puis chante la note.');if(solfege){rollingTime=Math.max(0,elapsed);showHold(session.heldSec,session.holdDuration);}lyricsView.update(activeNotes,solfege?0:elapsed);draw(Math.max(0,elapsed));await sleep(30);}
  if(token!==serial)return;const mastered=session.mastered;if(solfege){rollingTime=Math.max(0,engine.elapsed());showHold(session.heldSec,session.holdDuration);draw(rollingTime);}state('ANALYSE');await engine.finish();if(token!==serial)return;session.finish(mastered?'mastered':'timeout');showCoachSummary();
  if(mastered){state('RÉUSSI');text('direction','Note maîtrisée ! Respire avant la suivante.');await sleep(650);}
  else{state('À RÉESSAYER');if(solfege)lyricsView.update(activeNotes,0);text('direction',solfege?'Maintien non réussi. Réessaie la même note pour continuer.':'Tu peux réécouter et réessayer, ou passer cette note.');coachAction='';btn('coach-retry').disabled=false;btn('coach-skip').disabled=solfege;while(token===serial&&!coachAction)await sleep(100);if(token!==serial)return;const action=coachAction as string;if(action==='skip'&&!solfege)session.skip();btn('coach-retry').disabled=true;btn('coach-skip').disabled=true;}
 }
 if(token!==serial)return;lock(false);showCoachSummary();state('TERMINÉ');text('direction','Exercice terminé. Le maintien et le premier essai sont distincts du score de justesse d’une chanson.');
 }catch(e){if(token===serial){session.stop();fail(e);showCoachSummary();}}
}
async function begin() { if(isCoachMode()){if(!busy&&song.approved)await runCoach();return;} if (busy || !song.approved)
    return; message(''); activeNotes = chosen(); if (!activeNotes.length)
    return; if (activeNotes.at(-1)!.endSec > 180) {
    message('Choisis un passage de moins de 3 minutes.', true);
    return;
} const token = ++serial; frames = []; hold=null;forgetVoice();backingInfo=undefined; show('report', false); lock(true, 'practice');state('PRÉPARATION'); try {
    const karaoke=select('mode').value==='karaoke',kind=select('backing-kind').value;
    let backing:AudioBuffer|undefined;let offset=Number(input('backing-offset').value);const volume=Number(input('backing-volume').value)/100;
    const end=activeNotes.at(-1)!.endSec;guideMode=!karaoke?'none':kind==='melody'?'melody':kind==='instrumental'&&speed()===1?'instrumental':'media';
    lastReport=null;lastReplay=null;
    if(karaoke){if(!input('headphones').checked)throw Error('Confirme les écouteurs avant de chanter avec la musique.');if(kind!=='melody'){
      const savedBacking=await practiceMemory.backing();if(token!==serial)return;const file=savedBacking.file;offset=savedBacking.offset;input('backing-offset').value=String(offset);
      if(guideMode==='instrumental'){backing=await engine.loadBacking(file);if(token!==serial)return;backingPlan(backing.duration,offset,end,speed());backingInfo={sha256:await digest(await file.arrayBuffer()),offsetSec:offset,headphonesConfirmed:true};}
      else await mediaGuide.prepare(file,offset,end,speed(),volume);
      if(token!==serial)return;
    }}
    state('MICRO');await engine.mic();if(token!==serial)return;
    const key=previewKey(select('profile').value,song.id,activeNotes,speed(),Number(select('octave').value),select('mode').value);
    const prep=previewNotes(activeNotes,select('preview-policy').value as PreviewPolicy,attempted.has(key));
    if(prep.length){state('ÉCOUTE');text('direction','Écoute d’abord, sans chanter.');await playHighlighted(prep,Number(select('octave').value));if(token!==serial)return;}
    if(!await prepareCountdown(token,prep.length?500:0))return;
    const isWait=select('mode').value==='note';hold=isWait?new HoldTracker(activeNotes[0].targetHz,config()):null;
    if(isWait)activeNotes=[{...activeNotes[0],endSec:15}];
    engine.onFrame=f=>{live(f);hold?.push(f);};
    // For native media, capture begins before play; score disabled because clocks differ.
    engine.startCapture(guideMode==='media'?0:.3,!isWait&&!unscoredGuide()&&select('mic-detector').value==='swift'?'swift':'pitchy',input('keep-voice').checked);
    if(guideMode==='media'){await mediaGuide.start();if(token!==serial)return;}
    if(backing)engine.scheduleBacking(backing,offset,end,speed(),volume);
    if(guideMode==='melody')engine.scheduleGuide(activeNotes,Number(select('octave').value),volume);
    attempted.add(key);
    lastLiveTime = -Infinity;
    state('CHANTE');
    const captureEnd = activeNotes.at(-1)!.endSec;
    const tick = () => { if (token !== serial)
        return; if(engine.context?.state!=='running'||mediaGuide.failed){fail(Error('Audio interrompu.'));return;} const t = guideMode==='media'?mediaGuide.elapsed:engine.elapsed();lyricsView.update(activeNotes,t); if (t < 0) {
        text('direction', 'Prépare-toi…');
        draw(0);
    }
    else {
        if(unscoredGuide()){text('direction','Chante avec la musique — entraînement sans score.');const n=noteAt(t);text('target-note',n?noteName(n.targetMidi):'—');}
        else if (t < .1) text('direction', 'À toi de chanter !');
        draw(t);
    } if (hold?.mastered || (guideMode==='media'?mediaGuide.ended||t>=captureEnd||engine.elapsed()>captureEnd+15:t>=captureEnd+.16)) {
        void finish(false, token);
        return;
    } raf = requestAnimationFrame(tick); };
    tick();
}
catch (e) {
    if (token === serial)
        fail(e);
} }
async function finish(partial: boolean, token: number) { if (token !== serial)
    return; mediaGuide.stop();cancelAnimationFrame(raf); const cutoff = Math.max(0, engine.elapsed()); state('ANALYSE'); btn('stop').disabled = false; try {
    const all = await engine.finish();
    if (token !== serial)
        return;
    displayVoice(engine.takeReplay(cutoff));
    if(unscoredGuide()){frames=[];lastReport=null;lastReplay=null;show('report',false);lock(false);state('TERMINÉ');text('direction','Entraînement accompagné terminé. Aucun score : la musique peut contaminer le micro.');draw();return;}
    frames = all;
    const wait=select('mode').value==='note';
    // Le maintien est un résultat pédagogique séparé; la justesse de toute la tentative reste distincte.
    if(wait)activeNotes=[{...activeNotes[0],endSec:Math.max(.1,Math.min(15,cutoff))}];
    const finalSwift=!wait&&select('mic-detector').value==='swift',end=Math.min(cutoff,activeNotes.at(-1)!.endSec);const agreement=finalSwift&&end>0?detectorAgreement(engine.frames,all,0,end):undefined;
    await makeReport(activeNotes, frames, wait?'wait-attempt':select('mode').value, partial, end,0,wait?!!hold?.mastered:undefined,finalSwift?'swift-f0-onnx-experimental':DETECTOR,undefined,[],agreement,finalSwift?agreementByNote(activeNotes,engine.frames,all,end):undefined);
    if(wait)text('direction',hold?.mastered?'Note tenue juste pendant 300 ms ! Passage suivant ou nouvel essai.':'Maintien non réussi : réessaie cette note.');hold=null;
    if (token !== serial)
        return;
    lock(false);
    state('TERMINÉ');
    draw();
}
catch (e) {
    if (token === serial)
        fail(e);
} }
async function stop() { if (!busy||activeKind==='storage')
    return; if(activeKind==='listen'){serial++;listeningRun++;engine.cancel();clearListenTransport();activeNotes=chosen();lock(false);renderPracticePage();draw();state('ARRÊTÉ');text('listen-status','Écoute arrêtée.');text('direction','Écoute arrêtée.');return;} if(activeKind==='coach'){coach?.stop();if(rollingTime!==null){rollingTime=Math.max(0,engine.elapsed());draw(rollingTime);}serial++;engine.cancel();lock(false);showCoachSummary();state('ARRÊTÉ');return;} if (activeKind === 'practice' && $('state').textContent === 'CHANTE') {
    await finish(true, serial);
    return;
} mediaGuide.stop();serial++; cancelAnimationFrame(raf); engine.cancel(); lock(false); state('ARRÊTÉ'); text('direction', 'Séance annulée avant la capture.'); }
async function analyze() { if (busy || !song.approved)
    return; const f = input('audio-file').files?.[0]; if (!f) {
    message('Choisis un fichier audio.', true);
    return;
} const offset = Number(input('offset').value); if (!Number.isFinite(offset) || offset < 0) {
    message('Décalage invalide.', true);
    return;
} activeNotes = chosen(); if (!activeNotes.length)
    return; const token = ++serial; lock(true, 'file');show('report',false);lastReport=null;lastReplay=null;lastFileAnalysis=null;state('ANALYSE'); message('Analyse locale du fichier audio…'); try {
    const detector=select('file-detector').value==='swift'?'swift':'pitchy';const result = await engine.analyzeFile(f,detector);
    if (token !== serial)
        return;
    if (offset >= result.duration)
        throw Error('Décalage après la fin du fichier.');
    frames = result.frames.map(f => ({ ...f, timeSec: f.timeSec - offset, supportStartSec: f.supportStartSec - offset, supportEndSec: f.supportEndSec - offset }));
    const free=select('mode').value==='free';const endText=input('end-offset').value;const endOffset=endText?Number(endText):result.duration;if(!Number.isFinite(endOffset)||endOffset<=offset||endOffset>result.duration+.001)throw Error('Fin de passage invalide.');const available=Math.min(result.duration,endOffset)-offset;frames=frames.filter(f=>f.supportStartSec<available).map(f=>({...f,supportEndSec:Math.min(f.supportEndSec,available)}));const partial=!free&&available<activeNotes.at(-1)!.endSec;
    if(free)frames=frames.filter(f=>f.supportStartSec>=0);
    if(free)lastFileAnalysis={frames:[...frames],cutoff:available,offset,detector:detector==='swift'?'swift-f0-onnx-experimental':DETECTOR,reference:[...activeNotes],songId:song.id,speed:speed()};
    const anchors=free?parsePhraseAnchors($<HTMLTextAreaElement>('phrase-anchors').value,activeNotes.length,available):[];
    await makeReport(activeNotes, frames, free?'file-free-experimental':'file-timed', partial, available,offset,undefined,detector==='swift'?'swift-f0-onnx-experimental':DETECTOR,undefined,anchors);
    if(token!==serial)return;
    lock(false);
    state('TERMINÉ');
    if(free){frames=[];text('direction','Chant libre : voir les intervalles assignés dans le rapport (courbe non synchronisée masquée).');}
    if(!repository.warning&&!$('message').classList.contains('error'))message(free?'Alignement expérimental : vérifie les frontières et les notes incertaines.':'Analyse synchronisée : vérifier décalage et tempo.');
    draw();
}
catch (e) {
    if (token === serial)
        fail(e);
} }
async function makeReport(notes:ReferenceNote[], f:PitchFrame[], mode:string, partial:boolean, cutoff:number,offset=0,mastery?:boolean,detector=DETECTOR,manual?:AlignmentAssignment[],anchors:PhraseAnchor[]=[],agreement?:DetectorAgreement,perNoteAgreement?:ReturnType<typeof agreementByNote>) {
    const token=serial,c=config(),free=mode==='file-free-experimental';const aligned=free?(anchors.length?alignPhrases(notes,segmentVoice(f),anchors,cutoff):alignSegments(notes,segmentVoice(f))):undefined;
    const assignments:AlignmentAssignment[]=manual??aligned?.assignments??notes.map(n=>({noteId:n.id,startSec:n.startSec,endSec:n.endSec,status:n.startSec>=cutoff?'unattempted':'matched',confidence:null,timingErrorMs:null}));
    const evaluations=evaluateAssignments(notes,f,assignments,c,Number.isFinite(cutoff)?cutoff:null),summary=summarize(evaluations),referenceHash=await digest(JSON.stringify({songHash:song.sourceHash,notes})),framesHash=await digest(JSON.stringify(f));
    if(token!==serial)return;
    const articulation=free||manual||mode==='wait-attempt'?undefined:articulationEvidence(notes,segmentVoice(f.filter(x=>x.supportEndSec<=cutoff)),cutoff);
    const rhythm=articulation?rhythmReport(notes,segmentVoice(f.filter(x=>x.supportEndSec<=cutoff)).map(x=>x.startSec),cutoff,Number(input('rhythm-offset').value)):undefined;
    const warnings=[detector===DETECTOR?'Pitchy : précision sur voix humaine non validée.':'SwiftF0/ONNX : parité synthétique Windows validée ; précision vocale non validée.','La repisse acoustique et le bruit ne sont pas automatiquement identifiés.',...(manual?['Intervalles saisis par l’utilisateur : aucune validation automatique de leur exactitude.']:aligned?.warnings??['Justesse des fenêtres distincte de l’articulation ; preuve d’attaque expérimentale.'])];
    if(mode==='karaoke')warnings.push('Karaoké expérimental : mesures conditionnelles, contamination acoustique non vérifiée ; aucun rapport ajouté à l’historique ni comparaison autorisée.');
    if(agreement)warnings.push(agreement.octaveRatio===null?'Aucune durée commune détectée par Pitchy et SwiftF0.':`Accord des détecteurs sur ${agreement.bothVoicedSec.toFixed(2)} s communes : ${(agreement.octaveRatio*100).toFixed(1)} % à ±50 cents, octaves libres. Diagnostic, pas score de justesse.`);if(partial)warnings.push('Séance partielle.');if(mastery!==undefined)warnings.push(mastery?'Maintien de 300 ms réussi (distinct du score de toute la tentative).':'Maintien de 300 ms non réussi.');
    const alignmentVersion=manual?MANUAL_VERSION:free?(anchors.length?PHRASE_ALIGNMENT_VERSION:ALIGNMENT_VERSION):'direct-1';
    const r:Report={schemaVersion:1,id:crypto.randomUUID(),created:new Date().toISOString(),profile:select('profile').value,title:song.title,songId:song.id,referenceHash,config:c,detector,scoringVersion:VERSION,mode,speed:speed(),notes:evaluations,summary,partial,warnings,details:{reference:notes,framesHash,cutoff:Number.isFinite(cutoff)?cutoff:null,offset,alignment:aligned?{assignments,segments:aligned.segments,scale:aligned.scale,offset:aligned.offset,...('phrases' in aligned?{phrases:aligned.phrases,anchors}: {})}:manual?{assignments}:undefined,mastery,alignmentVersion,assignments,articulation,rhythm,perNoteAgreement,backing:mode==='karaoke'?backingInfo:undefined,detectorAgreement:agreement}};
    lastReplay={schemaVersion:1,scoringVersion:VERSION,reference:notes,frames:f,assignments,config:c,cutoff:r.details!.cutoff,framesHash,notes:evaluations};
    if(free)($<HTMLTextAreaElement>('manual-intervals')).value=assignments.flatMap((a,i)=>a.status==='matched'?[`${i+1} ${a.startSec!} ${a.endSec!}`]:[]).join('\n');
    renderReport(r,notes);if(mode!=='karaoke'){db.reports.unshift(r);await persist();}else{lastReplay=null;btn('export-replay').disabled=true;}
}
async function applyManual(){
 if(busy||!lastFileAnalysis)return;const a=lastFileAnalysis;
 try{if(song.id!==a.songId||speed()!==a.speed)throw Error('Référence changée : relancer l’analyse.');const assignments=manualAssignments(a.reference,$<HTMLTextAreaElement>('manual-intervals').value,a.cutoff);if(!confirm('Confirmer que les intervalles correspondent aux syllabes réellement chantées ? Ne pas déplacer les notes pour améliorer le score.'))return;serial++;lock(true,'manual');await makeReport(a.reference,a.frames,'file-free-manual',false,a.cutoff,a.offset,undefined,a.detector,assignments);message('Rapport manuel créé ; les notes sans intervalle restent incertaines.');}catch(e){message(String(e),true);}finally{lock(false);}
}
const statuses: Record<string, string> = { very_correct: 'Très juste', close: 'Presque juste', imprecise: 'Imprécise', wrong: 'Fausse', missed: 'Manquée', uncertain: 'Incertaine', unattempted: 'Non tentée' };
function renderReport(r: Report, notes: ReferenceNote[]) { lastReport = r; lastReportNotes = notes; show('report', true); text('report-meta', `${r.mode==='karaoke'?'Diagnostic karaoké non validé · ':''}${r.profile} · ±${r.config.toleranceCents} cents · ${r.config.octaveFree ? 'Octaves libres' : 'Octaves strictes'} · ${r.partial ? 'Partiel · ' : ''}${r.detector}`); text('score-n', `${r.summary.acceptedCount} / ${r.summary.expectedCount}`); text('score-p', r.summary.successRate === null ? '—' : `${Math.round(r.summary.successRate * 100)} %`); text('score-err', r.summary.medianAbsErrorCents === null ? '—' : `${Math.round(r.summary.medianAbsErrorCents)} ¢`); text('score-stability', r.summary.stabilityCents === null ? '—' : `${Math.round(r.summary.stabilityCents)} ¢`); text('report-warnings',r.warnings.join(' '));const rhythm=r.details?.rhythm;text('rhythm-summary',rhythm?`Rythme : ${rhythm.onTime}/${rhythm.expected} attaques dans ±${rhythm.toleranceMs} ms ; ${rhythm.observed} détectées, ${rhythm.unconfirmed} non confirmées, ${rhythm.unattempted} non tentées. Écart médian ${rhythm.medianAbsMs===null?'—':Math.round(rhythm.medianAbsMs)+' ms'}. Correction déclarée ${rhythm.offsetMs} ms.`:'Rythme : non évalué dans ce mode.');const art=r.details?.articulation; text('articulation',art?`Attaques avec indice temporel : ${art.filter(a=>a.status==='observed').length}/${art.length} (expérimental ; une attaque non confirmée n’est pas nécessairement absente).`:'Attaques : non évaluées dans ce mode.');const uncertain = r.summary.counts.uncertain; text('report-tip', r.mode==='karaoke'?'Mesures du signal capté, non certifiées comme voix seule. Aucun résultat ajouté à la progression.':uncertain ? `${uncertain} note(s) incertaine(s) : vérifie le signal ou le rythme. Les notes incertaines restent au dénominateur.` : r.summary.acceptedCount === r.summary.expectedCount ? 'Toutes les fenêtres mesurées ont satisfait le seuil sélectionné ; cela ne certifie pas les attaques distinctes.' : 'Réécoute les notes difficiles, puis essaie un passage plus court.'); const tbody = $('result-rows'); tbody.replaceChildren(); for (let i = 0; i < r.notes.length; i++) {
    const e = r.notes[i], n = notes[i], tr = document.createElement('tr');
    const a=(r.details?.alignment as {assignments?:{startSec:number|null;endSec:number|null}[]}|undefined)?.assignments?.[i];const interval=a?.startSec!=null&&a.endSec!=null?` · ${a.startSec.toFixed(2)}–${a.endSec.toFixed(2)} s`:'';const values = [`${i + 1} · ${n ? noteName(n.targetMidi) : e.noteId}${interval}`, statuses[e.status], r.details?.articulation?.[i]?.status==='observed'?'Indice détecté':r.details?.articulation?.[i]?.status==='unconfirmed'?'Non confirmée':'—', r.details?.perNoteAgreement?.[i]?.agreement?.octaveRatio!=null?`${Math.round(r.details.perNoteAgreement[i].agreement!.octaveRatio!*100)} %`:'—', rhythm?.notes[i]?.errorMs!=null?`${Math.round(rhythm.notes[i].errorMs!)} ms`:'—', e.signedMedianCents === null ? '—' : `${e.signedMedianCents >= 0 ? '+' : ''}${Math.round(e.signedMedianCents)} ¢`, e.voicedCoverage === null ? '—' : `${Math.round(e.voicedCoverage * 100)} %`, e.inToleranceRatio === null ? '—' : `${Math.round(e.inToleranceRatio * 100)} %`];
    values.forEach((v, j) => { const td = document.createElement('td'); td.textContent = v; if (j === 1)
        td.className = e.accepted ? 'good' : e.status === 'uncertain' ? 'uncertain' : 'bad'; tr.append(td); });
    const td = document.createElement('td'), b = document.createElement('button');
    b.textContent = 'Écouter';
    b.disabled = !n;
    b.onclick = () => { if (!busy && n)
        void engine.play([{ ...n, startSec: 0, endSec: .8 }], Number(select('octave').value)).catch(fail); };
    td.append(b);
    tr.append(td);
    tbody.append(tr);
} }
function renderHistory() { const tbody = $('history-rows'); tbody.replaceChildren(); for (const r of db.reports) {
    const tr = document.createElement('tr');
    const vals = [r.profile, r.title, `${r.summary.acceptedCount}/${r.summary.expectedCount}`, r.summary.medianAbsErrorCents === null ? '—' : `${Math.round(r.summary.medianAbsErrorCents)} ¢`, r.mode + (r.partial ? ' · partiel' : '')];
    for (const v of vals) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.append(td);
    }
    const td = document.createElement('td'), check = document.createElement('input');
    check.type = 'checkbox';
    check.value = r.id;
    check.setAttribute('aria-label', `Sélectionner rapport ${r.profile} ${r.created}`);
    td.append(check);
    const dl = document.createElement('button');
    dl.textContent = 'JSON';
    dl.onclick = () => downloadJSON(`khorus-${r.id}.json`, r);
    td.append(dl);const del=document.createElement('button');del.textContent='Supprimer';del.onclick=()=>{if(!busy&&confirm('Supprimer ce rapport ?')){db.reports=db.reports.filter(x=>x.id!==r.id);persist();renderHistory();}};td.append(del);
    tr.append(td);
    tbody.append(tr);
} if (!db.reports.length) {
    const tr = document.createElement('tr'), td = document.createElement('td');
    td.colSpan = 6;
    td.textContent = 'Aucune séance enregistrée.';
    tr.append(td);
    tbody.append(tr);
} const ct=$('coach-history');ct.replaceChildren();for(const c of db.coachSessions??[]){const row=document.createElement('div');row.className='library-item';const label=document.createElement('div');label.textContent=`${c.profile} · ${c.title} · ${isSolfegeVersion(c.version)?'Solfège '+c.holdDurationSec+' s · '+(isUntimedSolfegeVersion(c.version)?'sans chrono · ':'ancien chrono · '):''}${c.summary.mastered}/${c.summary.expected} maîtrisées${isUntimedSolfegeVersion(c.version)?'':' · '+c.summary.first+' au premier essai'} · ${c.state==='done'?'terminé':'arrêté'}`;const del=document.createElement('button');del.textContent='Supprimer';del.onclick=()=>{if(!busy&&confirm('Supprimer cet exercice ?')){db.coachSessions=(db.coachSessions??[]).filter(x=>x.id!==c.id);void persist();renderHistory();}};row.append(label,del);ct.append(row);}if(!ct.children.length)ct.textContent='Aucun exercice enregistré.';
}
function drawComparison(a:Report,b:Report){const canvas=$<HTMLCanvasElement>('comparison-plot'),ctx=canvas.getContext('2d')!;show('comparison-plot',true);const W=canvas.width,H=canvas.height;ctx.fillStyle='#101827';ctx.fillRect(0,0,W,H);const count=a.notes.length,x=(i:number)=>55+i/Math.max(1,count-1)*(W-80),limit=Math.max(100,...[a,b].flatMap(r=>r.notes.flatMap(n=>n.signedMedianCents===null?[]:[Math.abs(n.signedMedianCents)]))),y=(v:number)=>H/2-v/limit*(H/2-35);ctx.font='12px system-ui';ctx.fillStyle='#dbe7f5';ctx.fillText('Écart médian signé par note (cents), pas la courbe audio brute',15,17);for(const v of [-limit,0,limit]){ctx.strokeStyle='#51627a';ctx.beginPath();ctx.moveTo(50,y(v));ctx.lineTo(W-20,y(v));ctx.stroke();ctx.fillText(String(Math.round(v)),8,y(v)+4);}for(const [r,color,label] of [[a,'#56e2c1','A'],[b,'#fbbf24','B']] as const){ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineWidth=2;ctx.beginPath();let prior=false;for(let i=0;i<count;i++){const v=r.notes[i].signedMedianCents;if(v===null){prior=false;continue;}if(prior)ctx.lineTo(x(i),y(v));else ctx.moveTo(x(i),y(v));prior=true;}ctx.stroke();for(let i=0;i<count;i++){const v=r.notes[i].signedMedianCents;if(v!==null){ctx.beginPath();ctx.arc(x(i),y(v),2.5,0,2*Math.PI);ctx.fill();}}ctx.fillText(label+' : '+r.profile,label==='A'?55:W/2,H-8,W/2-60);}}
function compare() { show('comparison-plot',false);const ids = Array.from(document.querySelectorAll<HTMLInputElement>('#history-rows input:checked')).map(x => x.value); if (ids.length !== 2) {
    text('comparison', 'Sélectionne exactement deux rapports.');
    return;
} const [a, b] = ids.map(id => db.reports.find(r => r.id === id)!); const error=comparisonError(a,b);if(error){text('comparison','Rapports non comparables : '+error);return;} const pa = (a.summary.successRate || 0) * 100, pb = (b.summary.successRate || 0) * 100; text('comparison', `${a.profile} : ${a.summary.acceptedCount}/${a.summary.expectedCount} (${pa.toFixed(1)} %) · ${b.profile} : ${b.summary.acceptedCount}/${b.summary.expectedCount} (${pb.toFixed(1)} %). Écart : ${Math.abs(pa - pb).toFixed(1)} points de pourcentage.${a.mode==='file-free-manual'?' Comparaison conditionnelle aux intervalles manuels confirmés.':''}`);drawComparison(a,b); }
async function importFile() { if(busy)return;const f = input('import-file').files?.[0]; if (!f)
    return; message(''); $('candidates').replaceChildren(); try {
    if (f.size > 10000000)
        throw Error('Partition trop volumineuse.');
    const b = await f.arrayBuffer();
    const first = new Uint8Array(b, 0, Math.min(4, b.byteLength));
    const isMidi = String.fromCharCode(...first) === 'MThd';
    const c = f.name.toLowerCase().endsWith('.khorus') ? [await importSongPackage(b)] : isMidi ? await parseMidi(b) : f.name.toLowerCase().endsWith('.txt') ? await parseUltraStar(new TextDecoder().decode(b)) : await parseMusicXML(f.name.toLowerCase().endsWith('.mxl')?await unzipScore(b):new TextDecoder().decode(b));
    if(busy||input('import-file').files?.[0]!==f)return;const area = $('candidates');
    for (const s of c) {
        const el = document.createElement('div');
        el.className = 'library-item';
        const p = document.createElement('div');
        p.textContent = `${s.title} · ${displaySongLabel(s.voice)} · ${s.notes.length} notes · ${noteName(Math.min(...s.notes.map(n => n.midi)))}–${noteName(Math.max(...s.notes.map(n => n.midi)))}`;
        const b = document.createElement('button');
        b.textContent = 'Choisir cette voix';
        b.onclick = async () => { if(busy)return;if (!db.songs.some(x => x.id === s.id))
            db.songs.push(s); view('practice');setSong(db.songs.find(x => x.id === s.id)!); if(await persist())message('Mélodie importée. Écoute-la avant de l’approuver.'); };
        el.append(p, b);
        area.append(el);
    }
    message(`${c.length} voix monodique(s) trouvée(s).`);
}
catch (e) {
    message(e instanceof Error ? e.message : String(e), true);
} }
async function lab() { if (busy)
    return; const token = ++serial; lock(true, 'lab'); message(''); try {
    await engine.mic();
    if (token !== serial) return;
    engine.onFrame = f => { text('lab-hz', f.frequencyHz ? `${f.frequencyHz.toFixed(1)} Hz` : '—'); text('lab-confidence', `${Math.round(f.confidence * 100)} %`); text('lab-rms', f.rms.toFixed(4)); if (engine.frames.length > 1000)
        engine.frames.splice(0, 500); };
    engine.startCapture(0);
    message('Microphone actif. Aucun audio brut sauvegardé.');
}
catch (e) {
    if (token === serial)
        fail(e);
} }
function stopLab() { serial++; engine.cancel(); lock(false); message('Microphone arrêté.'); }
for (const b of document.querySelectorAll<HTMLButtonElement>('.tabs button'))
    b.onclick = () => view(b.dataset.view!);
select('song').onchange = () => { const s = songs().find(s => s.id === select('song').value); if (s)
    setSong(s); };
// Keep the explicitly chosen preparation policy when switching modes.
let priorMode=select('mode').value;
const previewByMode=new Map<string,string>([['karaoke','never']]);
select('mode').addEventListener('change',()=>{if(isSolfege())select('mode').value='solfege';else if(select('mode').value==='solfege')select('mode').value='phrase';previewByMode.set(priorMode,select('preview-policy').value);priorMode=select('mode').value;select('preview-policy').value=previewByMode.get(priorMode)??'always';});
for (const id of ['mode', 'from', 'to', 'speed', 'octave', 'tolerance', 'octave-free','hold-duration'])
    $(id).addEventListener('change', resetStage);
select('backing-kind').onchange=updateGuideControls;input('backing-volume').oninput=updateGuideControls;
input('speed').addEventListener('input', () => text('speed-label', `${input('speed').value} %`));
btn('listen').onclick = () => void play();
btn('listen-pause').onclick=()=>void toggleListenPause();
btn('staff-prev').onclick=()=>{if(!busy)renderPracticePage(staffPage-1);};btn('staff-next').onclick=()=>{if(!busy)renderPracticePage(staffPage+1);};
function listenAtStaff(e:Event){if(busy)return;const mark=(e.target as Element|null)?.closest('[data-note-id]'),id=mark?.getAttribute('data-note-id');if(id)void play(id);}
$('practice-staff').addEventListener('click',listenAtStaff);$('practice-staff').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();listenAtStaff(e);}});
document.addEventListener('keydown',e=>{if(e.defaultPrevented||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!['practice','solfege'].includes(currentView))return;const target=e.target as HTMLElement;if(e.key==='Escape'&&busy&&activeKind==='listen'){e.preventDefault();void stop();return;}if(target.closest('input,select,textarea,button,summary,a,[contenteditable], [role=button]'))return;if(e.code==='Space'&&(!busy||activeKind==='listen')){e.preventDefault();if(busy)void toggleListenPause();else void play();}});
btn('previous').onclick=()=>{if(busy)return;const [from,to]=range(),size=to-from,start=Math.max(0,from-size);input('from').value=String(start+1);input('to').value=String(Math.min(song.notes.length,start+size));resetStage();};
btn('lyrics-edit').onclick=()=>{if(busy)return;show('lyrics-edit-panel',true);$<HTMLTextAreaElement>('lyrics-edit-text').value=song.notes.map(n=>n.lyric??'·').join(' ');text('lyrics-edit-help',`${song.title} : ${song.notes.length} notes. Colle le texte découpé syllabe par syllabe ; la mélodie ne change pas.`);$<HTMLTextAreaElement>('lyrics-edit-text').focus();};
btn('lyrics-cancel').onclick=()=>show('lyrics-edit-panel',false);
btn('lyrics-save').onclick=async()=>{if(busy)return;try{
 const updated=withLocalLyrics(song,$<HTMLTextAreaElement>('lyrics-edit-text').value);validateSong(updated);
 if(!confirm('Enregistrer ces paroles pour cette chanson sur cet appareil ? La mélodie et son historique restent inchangés.'))return;
 lock(true,'storage');const next=structuredClone(db);next.songs=next.songs.filter(s=>s.id!==updated.id);next.songs.push(updated);await repository.commit(next);db=next;
 song=updated;show('lyrics-edit-panel',false);refreshLibrary();message('Paroles enregistrées localement.');
 }catch(e){message(String(e),true);}finally{if(activeKind==='storage'){lock(false);resetStage();}}};
btn('start').onclick = () => void begin();
btn('stop').onclick = () => void stop();
btn('analyze').onclick = () => void analyze();
btn('next').onclick = () => { const [from, to] = range(), size = to - from, start = Math.min(song.notes.length, to + 1); input('from').value = String(start); input('to').value = String(Math.min(song.notes.length, start + size - 1)); resetStage(); };
btn('approve').onclick = async () => { try {
    if(busy)return;validateSong(song);
    const approved={...song,approved:true};const pack=(db.repertoires??[]).find(p=>p.songs.some(s=>s.id===song.id));if(pack)pack.songs=pack.songs.map(s=>s.id===approved.id?approved:s);else{db.songs=db.songs.filter(x=>x.id!==approved.id);db.songs.push(approved);}
    setSong(approved);
    if(await persist())message('Référence approuvée.');
}
catch (e) {
    fail(e);
} };
$<HTMLAudioElement>('file-preview').addEventListener('play',()=>{if(busy)$<HTMLAudioElement>('file-preview').pause();});
input('audio-file').onchange=()=>{lastFileAnalysis=null;btn('manual-apply').disabled=true;const el=$<HTMLAudioElement>('file-preview');if(el.dataset.url)URL.revokeObjectURL(el.dataset.url);const f=input('audio-file').files?.[0];if(f){el.src=URL.createObjectURL(f);el.dataset.url=el.src;el.hidden=false;}else{el.removeAttribute('src');el.hidden=true;}};
for(const id of ['offset','end-offset','file-detector','phrase-anchors'])$(id).addEventListener('change',()=>{lastFileAnalysis=null;btn('manual-apply').disabled=true;});
input('import-file').onchange = () => void importFile();
btn('new-profile').onclick = () => { if(busy)return;const n = prompt('Nom ou pseudonyme du profil (local uniquement)')?.trim().slice(0, 60); if (n && !db.profiles.includes(n)) {
    db.profiles.push(n);
    persist();
    profiles();
    select('profile').value = n;resetVoiceRange(n);if(currentView==='range')showVoiceRange();void practiceMemory.restorePrefs(true);
} };
btn('manual-apply').onclick=()=>void applyManual();
btn('coach-retry').onclick=()=>{coachAction='retry';};btn('coach-skip').onclick=()=>{if(!isSolfege())coachAction='skip';};btn('coach-export').onclick=()=>{if(coachExport)downloadJSON('khorus-coach.json',coachExport);};
btn('export-replay').onclick=()=>{if(lastReplay&&confirm('Exporter les mesures de hauteur et de temps de la voix ? Ces données personnelles restent dans le fichier téléchargé.'))downloadJSON('khorus-replay.json',lastReplay);};
btn('export-report').onclick = () => { if (lastReport)
    downloadJSON(`khorus-${lastReport.id}.json`, lastReport); };
input('restore-file').onchange=async()=>{if(busy)return;try{const f=input('restore-file').files?.[0];if(!f||f.size>20000000)throw Error('Sauvegarde absente ou trop volumineuse.');if(!confirm('Remplacer les données locales ? Les pistes et réglages mémorisés seront aussi effacés (non inclus dans le JSON).'))return;lock(true,'storage');const next=validateData(JSON.parse(await f.text()));await practiceMemory.repo.clear();practiceMemory.clearSession();await repository.commit(next);db=next;editor=null;profiles();resetVoiceRange();setSong(songs().find(s=>s.id===demo.id)??demo);renderHistory();repository.removeLegacy();message('Sauvegarde restaurée.');}catch(e){message(String(e),true);}finally{if(activeKind==='storage'){lock(false);resetStage();}input('restore-file').value='';}};
btn('export-all').onclick = () => downloadJSON('khorus-data.json', db);
btn('compare').onclick = compare;
btn('clear').onclick = async () => { if (busy||!confirm('Effacer les chansons importées, profils, rapports, pistes et réglages mémorisés sur cet appareil ?'))return;lock(true,'storage');try{const next=emptyData();await practiceMemory.repo.clear();practiceMemory.clearSession();await repository.commit(next);db=next;editor=null;coach=null;coachExport=null;lastReplay=null;profiles();resetVoiceRange();setSong(songs().find(s=>s.id===demo.id)??demo);renderHistory();repository.removeLegacy();message('Données effacées.');}catch(e){message(String(e),true);}finally{lock(false);resetStage();} };
btn('delete-profile').onclick=async()=>{if(busy)return;const p=select('profile').value;if(!confirm(`Supprimer le profil ${p} et tous ses rapports et exercices ?`))return;lock(true,'storage');try{const next=structuredClone(db);next.profiles=next.profiles.filter(x=>x!==p);if(!next.profiles.length)next.profiles=['Chanteur 1'];next.reports=next.reports.filter(r=>r.profile!==p);next.coachSessions=(next.coachSessions??[]).filter(c=>c.profile!==p);next.voiceRanges=(next.voiceRanges??[]).filter(r=>r.profile!==p);await practiceMemory.repo.deletePrefs(p);await repository.commit(next);db=next;coach=null;coachExport=null;lastReplay=null;profiles();resetVoiceRange();renderHistory();resetStage();message('Profil et séances supprimés.');}catch(e){message(String(e),true);}finally{lock(false);resetStage();}};
function renderPacks(){const root=$('pack-list');root.replaceChildren();for(const p of db.repertoires??[]){const row=document.createElement('div');row.className='library-item';const label=document.createElement('span');label.textContent=`${p.title} · v${p.version} · ${p.songs.length} chants`;const b=document.createElement('button');b.textContent='Désinstaller';b.disabled=busy;b.onclick=async()=>{if(busy||!confirm('Retirer cette extension ? Les rapports et copies éditées seront conservés. Les pistes locales liées à ces chants seront supprimées.'))return;lock(true,'storage');try{const next=structuredClone(db);next.repertoires=removeRepertoire(next.repertoires??[],p.id);await repository.commit(next);db=next;if(p.songs.some(n=>n.id===song.id))setSong(songs().find(s=>s.id===demo.id)??demo);else refreshLibrary();const failures:string[]=[];for(const n of p.songs){try{await practiceMemory.repo.deleteSong(n.id);}catch(e){failures.push(String(e));}}if(failures.length)message('Extension retirée, mais certaines pistes locales restent à effacer : '+failures.join('; '),true);else message('Extension retirée.');}catch(e){message(String(e),true);}finally{lock(false);resetStage();}};row.append(label,b);root.append(row);}if(!root.children.length)root.textContent='Aucune extension installée.';}
input('pack-file').onchange=async()=>{if(busy)return;const f=input('pack-file').files?.[0];if(!f)return;lock(true,'storage');try{if(f.size>5_000_000)throw Error('Extension trop volumineuse.');const p=await parseRepertoire(await f.text());if(!confirm(`Installer ${p.title} (${p.songs.length} chants) ?`))return;const next=structuredClone(db);next.repertoires=installRepertoire(next.repertoires??[],p);await repository.commit(next);db=next;refreshLibrary();select('library-kind').value='pack:'+p.id;refreshLibrary();message('Extension installée. Vérifie les mélodies avant approbation.');}catch(e){message(String(e),true);}finally{lock(false);input('pack-file').value='';}};
input('library-search').oninput=refreshLibrary;select('library-kind').onchange=refreshLibrary;
btn('edit-current').onclick=()=>openEditor(song);btn('edit-prev').onclick=()=>{if(busy||editorPage===0)return;editorPage--;renderEditor();};btn('edit-next').onclick=()=>{if(busy||!editor||((editorPage+1)*20>=editor.draft.notes.length))return;editorPage++;renderEditor();};btn('edit-undo').onclick=()=>{editor?.undo();renderEditor();};btn('edit-redo').onclick=()=>{editor?.redo();renderEditor();};
btn('edit-meta').onclick=()=>{try{if(!editor)return;const d=editor.draft;d.title=input('edit-title').value.trim();d.tempos[0].bpm=Number(input('edit-bpm').value);editor.replace(d);renderEditor();}catch(e){message(String(e),true);}};
btn('edit-append').onclick=()=>{try{if(!editor)return;const d=editor.draft,last=d.notes.at(-1)!;d.notes.push({id:crypto.randomUUID(),midi:last.midi,beat:last.beat+last.duration,duration:1});editor.replace(d);editorPage=Math.floor((d.notes.length-1)/20);renderEditor();}catch(e){message(String(e),true);}};
btn('edit-save').onclick=async()=>{if(!editor||busy)return;const source=editor;try{const d=JSON.stringify(source.draft);const rev=await source.revision();if(editor!==source||busy||currentView!=='editor'||JSON.stringify(source.draft)!==d)return;if(!db.songs.some(s=>s.id===rev.id))db.songs.push(rev);view('practice');setSong(db.songs.find(s=>s.id===rev.id)!);if(await persist())message('Nouvelle révision enregistrée. Écoute-la et approuve-la avant évaluation.');}catch(e){message(String(e),true);}};
btn('range-start').onclick=()=>void startVoiceRange();btn('range-stop').onclick=()=>stopVoiceRange();btn('range-save').onclick=()=>void saveVoiceRange();select('profile').addEventListener('change',()=>{resetVoiceRange();if(currentView==='range')showVoiceRange();});
btn('lab-start').onclick = () => void lab();
btn('lab-stop').onclick = stopLab;
btn('original-score-clear').onclick=()=>{scoreViewer.clear();input('original-score-file').value='';text('original-score-status','');};input('original-score-file').onchange=async()=>{if(busy)return;const f=input('original-score-file').files?.[0];if(!f)return;try{text('original-score-status','Chargement…');await scoreViewer.show(f);text('original-score-status','Partition originale, sans synchronisation ni effet sur la notation.');}catch(e){text('original-score-status',String(e));}};btn('forget-voice').onclick=forgetVoice;$<HTMLAudioElement>('mic-preview').addEventListener('play',()=>{if(busy)$<HTMLAudioElement>('mic-preview').pause();});window.addEventListener('pagehide', () => {serial++;listeningRun++;cancelAnimationFrame(rangeRAF);mediaGuide.stop();engine.cancel();forgetVoice();});
document.addEventListener('visibilitychange', () => { if(document.hidden&&activeKind==='range'){stopVoiceRange();return;} if (document.hidden && busy && (activeKind === 'practice' || activeKind === 'lab' || activeKind === 'listen' || activeKind === 'coach')) {
    if (activeKind === 'lab')
        stopLab();
    else
        void stop();
} });
const practiceMemory=new PracticeMemoryUI(()=>song.id,()=>select('profile').value,()=>busy,resetStage);
profiles();
setSong(startupSong(db.repertoires??[],lastCatholic(),songs().find(s=>s.id===demo.id)??demo));
if(catholicSongs(db.repertoires??[]).length){select('library-kind').value='catholic';refreshLibrary();}
practiceMemory.mount();
if(repository.warning||localPackWarning)message([repository.warning,localPackWarning].filter(Boolean).join(' · '),true);text('storage-status',repository.warning?'Stockage à vérifier — exporter les données':'Stockage local IndexedDB');
if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => { });
