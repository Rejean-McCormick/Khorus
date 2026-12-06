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
import { detectorAgreement, type DetectorAgreement } from './detector-agreement.js';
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
const engine = new AudioEngine();
let hold:HoldTracker|null=null;
let editor:MelodyEditor|null=null,editorPage=0,coachSaved=false;
let coach:CoachSession|null=null,coachAction:''|'retry'|'skip'='',coachExport:unknown=null;
let lastReplay:Replay|null=null;
let lastFileAnalysis:{frames:PitchFrame[];cutoff:number;offset:number;detector:string;reference:ReferenceNote[];songId:string;speed:number}|null=null;
const repository=new LocalRepository();
let db = await repository.init(), demo = await demoSong(), builtins=[demo,...await catalog()], song = demo, currentView = 'practice', busy = false, serial = 0, frames: PitchFrame[] = [], activeNotes: ReferenceNote[] = [], lastReport: Report | null = null, lastReportNotes: ReferenceNote[] = [], raf = 0, activeKind = '', lastLiveTime = -Infinity;
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const message = (s: string, error = false) => { text('message', s); show('message', !!s); $('message').classList.toggle('error', error); };
async function persist() { try {
    await repository.commit(db); if(!repository.warning)text('storage-status','Stockage local IndexedDB'); return true;
}
catch(e) {
    text('storage-status','Écriture non confirmée — exporter');message(`Écriture locale impossible : ${String(e)}. Exporte les données JSON avant de fermer.`, true);return false;
} }
function opt(s: HTMLSelectElement, value: string, label: string) { s.add(new Option(label, value)); }
function songs() { const byId=new Map(builtins.map(s=>[s.id,s]));for(const s of db.songs)byId.set(s.id,s);return [...byId.values()]; }
function profiles() { const p = select('profile'), prior = p.value; p.replaceChildren(); for (const n of db.profiles)
    opt(p, n, n); if (db.profiles.includes(prior))
    p.value = prior; }
function refreshLibrary() { const s = select('song'); s.replaceChildren(); for (const n of songs())
    opt(s, n.id, n.title + (n.approved ? '' : ' (à valider)')); s.value = song.id; const list = $('library-list'); list.replaceChildren(); for (const n of filterSongs(songs(),input('library-search').value,select('library-kind').value)) {
    const el = document.createElement('div');
    el.className = 'library-item';
    const label = document.createElement('div'), t = document.createElement('strong'), sub = document.createElement('small');
    t.textContent = n.title;
    sub.textContent = `${n.notes.length} notes · ${n.voice} · ${n.approved ? 'Approuvée' : 'À vérifier'}`;
    label.append(t, sub);
    const b = document.createElement('button');
    b.textContent = 'Ouvrir';
    b.onclick = () => { if(busy)return;setSong(n); view('practice'); };
    const actions=document.createElement('div');actions.className='actions';actions.append(b);
    const edit=document.createElement('button');edit.textContent='Modifier';edit.onclick=()=>openEditor(n);actions.append(edit);const pack=document.createElement('button');pack.textContent='Exporter .khorus';pack.onclick=async()=>{if(busy)return;try{if(!confirm('Exporter uniquement cette mélodie et ses paroles éventuelles ? Vérifie les droits avant tout partage.'))return;downloadSongPackage(n.title,await exportSongPackage(n));}catch(e){message(String(e),true);}};actions.append(pack);
    if(db.songs.some(s=>s.id===n.id)){const del=document.createElement('button');del.textContent='Supprimer';del.onclick=()=>{if(busy||!confirm('Retirer cette chanson de la bibliothèque locale ? Les rapports restent inchangés.'))return;db.songs=db.songs.filter(s=>s.id!==n.id);if(song.id===n.id)setSong(demo);else refreshLibrary();void persist();};actions.append(del);}
    el.append(label, actions);
    list.append(el);
} }
function setSong(s: Song) { song = s; select('song').value = s.id; input('from').max = String(s.notes.length); input('to').max = String(s.notes.length); input('from').value = '1'; input('to').value = String(Math.min(6, s.notes.length)); text('song-info', `${s.notes.length} notes · ${s.tempos[0].bpm.toFixed(0)} BPM · ${s.voice}`); show('approval', !s.approved); text('warnings', [...s.warnings, 'Écoute et vérifie les hauteurs et les durées avant approbation.'].join(' ')); resetStage(); refreshLibrary(); }
function range() { const n = song.notes.length; const start = Math.max(1, Math.min(n, Math.floor(Number(input('from').value) || 1))); let end = Math.max(start, Math.min(n, Math.floor(Number(input('to').value) || start))); if (select('mode').value === 'note')
    end = start; input('from').value = String(start); input('to').value = String(end); return [start - 1, end] as const; }
const speed = () => Number(input('speed').value) / 100;
function config(): ScoringConfig { return { ...DEFAULT_CONFIG, octaveFree: input('octave-free').checked, toleranceCents: Number(select('tolerance').value) }; }
function chosen() { const [from, to] = range(); const r = reference(song, from, to, speed()); if (select('mode').value === 'note' && r.length)
    r[0] = { ...r[0], startSec: 0, endSec: 1.6 }; return r; }
function resetStage() { if (busy)
    return; if (!input('octave-free').checked)
    select('octave').value = '0'; select('octave').disabled = !input('octave-free').checked; frames = []; lastReplay=null;lastFileAnalysis=null;btn('manual-apply').disabled=true;activeNotes = chosen(); text('speed-label', `${input('speed').value} %`); show('file-controls', ['file','free'].includes(select('mode').value)); show('manual-controls',select('mode').value==='free');show('coach-controls',select('mode').value==='coach');show('mic-detector-controls',['phrase','timed'].includes(select('mode').value));coachExport=null;btn('coach-export').disabled=true;text('coach-progress',''); text('stage-title', song.title); text('stage-sub', `${activeNotes.length} note${activeNotes.length === 1 ? '' : 's'} · ${Math.round(speed() * 100)} % de la vitesse · ${song.approved ? 'Référence approuvée' : 'À vérifier'}`); text('target-note', activeNotes.length ? noteName(activeNotes[0].targetMidi) : '—'); text('live-note', '—'); text('live-cents', '—'); text('direction', 'Écoute la référence pour commencer.'); show('report', false); lastReport = null; btn('start').disabled = !song.approved || ['file','free'].includes(select('mode').value); btn('analyze').disabled = !song.approved; btn('approve').disabled = false; draw(); renderStaff($('practice-staff'),song.notes.slice(range()[0],range()[1]),range()[0]); }
function view(v: string) { if (busy)
    return; currentView = v; for (const el of document.querySelectorAll<HTMLElement>('.view'))
    el.hidden = el.id !== v; for (const el of document.querySelectorAll<HTMLButtonElement>('.tabs button'))
    el.setAttribute('aria-selected', String(el.dataset.view === v)); if (v === 'history')
    renderHistory(); if (v === 'library')
    refreshLibrary(); if (v === 'practice')
    draw(); if(v==='editor'){if(!editor){editor=new MelodyEditor(song);editorPage=0;}renderEditor();} }
function lock(v: boolean, kind = '') { if(v){$<HTMLAudioElement>('file-preview').pause();}busy = v; activeKind = kind; for (const e of document.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('.controls input,.controls select,.tabs button,#profile,#new-profile,#next,#listen,#approve,#analyze,#start,#audio-file,#offset,#end-offset,#file-detector,#lab-start,#manual-intervals,#manual-apply,#export-replay,#phrase-anchors,#mic-detector,#library-search,#library-kind,#import-file,#restore-file,#clear,#delete-profile,#edit-current,.editor-controls button,.editor-controls input,#history-rows button,#coach-history button,#library-list button,#candidates button'))
    e.disabled = v; btn('stop').disabled = !v || kind === 'lab'; btn('lab-stop').disabled = !v || kind !== 'lab'; if (!v) {
    btn('start').disabled = !song.approved || ['file','free'].includes(select('mode').value);
    btn('analyze').disabled = !song.approved;
    select('octave').disabled = !input('octave-free').checked;btn('manual-apply').disabled=!lastFileAnalysis;
} }
function state(s: string) { text('state', s); }
function fail(e: unknown) { serial++; cancelAnimationFrame(raf); engine.cancel(); lock(false); state('ERREUR'); message(e instanceof Error ? e.message : String(e), true); text('direction', 'Vérifie les permissions et le signal, puis réessaie.'); }
engine.onError = e=>{const wasCoach=activeKind==='coach';if(wasCoach)coach?.stop();fail(e);if(wasCoach)showCoachSummary();};
function noteAt(t: number) { let lo = 0, hi = activeNotes.length - 1; while (lo <= hi) {
    const mid = (lo + hi) >> 1, n = activeNotes[mid];
    if (t < n.startSec)
        hi = mid - 1;
    else if (t >= n.endSec)
        lo = mid + 1;
    else
        return n;
} return undefined; }
function live(f: PitchFrame) { frames.push(f); if (f.timeSec < 0 || f.timeSec - lastLiveTime < .06)
    return; lastLiveTime = f.timeSec; const n = noteAt(f.timeSec); text('target-note', n ? noteName(n.targetMidi) : '—'); text('live-note', f.frequencyHz ? `${noteName(hzMidi(f.frequencyHz))} · ${f.frequencyHz.toFixed(1)} Hz` : '—'); const err = n && f.frequencyHz && f.quality === 'valid' ? pitchErrorCents(f.frequencyHz, n.targetHz, config().octaveFree) : null; text('live-cents', err === null ? '—' : `${err >= 0 ? '+' : ''}${Math.round(err)} ¢`); text('direction', !n ? 'Respiration / silence' : err === null ? 'Signal vocal insuffisant' : Math.abs(err) <= config().toleranceCents ? 'Dans la zone !' : Math.abs(err) > 550 && config().octaveFree ? 'Hauteur éloignée' : err < 0 ? 'Un peu plus aigu ↑' : 'Un peu plus grave ↓'); }
function draw(playhead?: number) { const canvas = $<HTMLCanvasElement>('roll'), ctx = canvas.getContext('2d')!; const W = canvas.width, H = canvas.height; ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#101827'; ctx.fillRect(0, 0, W, H); if (!activeNotes.length)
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
} ctx.font = '13px system-ui'; for (const n of activeNotes) {
    const yy = y(n.targetMidi), xx = x(n.startSec), w = Math.max(3, x(n.endSec) - xx - 2);
    ctx.fillStyle = '#5278bf';
    ctx.fillRect(xx, yy - 6, w, 12);
    if (w > 37) {
        ctx.fillStyle = '#d5e4fd';
        ctx.fillText(noteName(n.targetMidi), xx + 3, yy - 10, Math.max(0, w - 5));const lyric=song.notes.find(v=>v.id===n.id)?.lyric;if(lyric)ctx.fillText(lyric,xx+3,yy+22,Math.max(0,w-5));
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
async function play() { if (busy)
    return; message(''); activeNotes = chosen(); if (!activeNotes.length)
    return; if (activeNotes.at(-1)!.endSec > 180) {
    message('Choisis un passage de moins de 3 minutes.', true);
    return;
} const token = ++serial; lock(true, 'listen'); state('ÉCOUTE'); try {
    await engine.play(activeNotes, Number(select('octave').value));
    if (token !== serial)
        return;
    state('PRÊT');
    text('direction', 'À ton tour : commence quand tu es prêt.');
    lock(false);
}
catch (e) {
    if (token === serial)
        fail(e);
} }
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
 if(!coach)return;const r=coach.summary();text('coach-progress',`${r.mastered}/${r.expected} maîtrisées · ${r.first}/${r.expected} au premier essai · ${r.attempts} tentatives · ${r.advanced}/${r.expected} parcourues`);
 btn('coach-retry').disabled=true;btn('coach-skip').disabled=true;
 coachExport={schemaVersion:1,version:COACH_VERSION,songId:song.id,profile:select('profile').value,notes:coach.notes,config:coach.config,attempts:[...coach.attempts],skippedIds:[...coach.skippedIds],summary:r,state:coach.state};btn('coach-export').disabled=false;
 if(!coachSaved&&['done','stopped'].includes(coach.state)){coachSaved=true;const record:CoachRecord={id:crypto.randomUUID(),created:new Date().toISOString(),profile:select('profile').value,title:song.title,songId:song.id,version:COACH_VERSION,notes:structuredClone([...coach.notes]),config:structuredClone(coach.config),attempts:structuredClone(coach.attempts),skippedIds:[...coach.skippedIds],summary:r,state:coach.state as 'done'|'stopped'};(db.coachSessions??=[]).unshift(record);void persist();}
}
async function runCoach(){
 const ref=chosen();if(!ref.length||ref.length>100){message('Choisis de 1 à 100 notes.',true);return;}
 const token=++serial;coach=new CoachSession(ref,config());coachSaved=false;const session=coach;coachAction='';coachExport=null;btn('coach-export').disabled=true;show('report',false);lastReplay=null;lock(true,'coach');message('');
 try{while(token===serial&&session.state!=='done'&&session.state!=='stopped'){
  session.begin();const note=session.current;activeNotes=[{...note,startSec:0,endSec:15}];frames=[];lastLiveTime=-Infinity;showCoachSummary();btn('coach-export').disabled=true;
  state('MICRO');await engine.mic();if(token!==serial)return;state('ÉCOUTE');text('direction',`Note ${session.index+1}/${ref.length} : écoute ${noteName(note.targetMidi)}.`);await engine.play([{...note,startSec:0,endSec:.7}],Number(select('octave').value));if(token!==serial)return;
  session.guard();state('PRÉPARE-TOI');text('direction','Arrête de chanter un instant.');await sleep(500);if(token!==serial)return;
  session.capture();engine.onFrame=f=>{live(f);session.push(f);};engine.startCapture(.3);state('CHANTE');
  const deadline=performance.now()+20000;while(token===serial&&!session.mastered&&engine.elapsed()<15.16){if(performance.now()>deadline||engine.context?.state!=='running')throw Error('Contexte audio interrompu.');if(!session.releaseObserved)text('direction','Relâche la voix, puis chante la note.');draw(Math.max(0,engine.elapsed()));await sleep(30);}
  if(token!==serial)return;const mastered=session.mastered;state('ANALYSE');await engine.finish();if(token!==serial)return;session.finish(mastered?'mastered':'timeout');showCoachSummary();
  if(mastered){state('RÉUSSI');text('direction','Note maîtrisée ! Respire avant la suivante.');await sleep(650);}
  else{state('À RÉESSAYER');text('direction','Tu peux réécouter et réessayer, ou passer cette note.');coachAction='';btn('coach-retry').disabled=false;btn('coach-skip').disabled=false;while(token===serial&&!coachAction)await sleep(100);if(token!==serial)return;const action=coachAction as string;if(action==='skip')session.skip();btn('coach-retry').disabled=true;btn('coach-skip').disabled=true;}
 }
 if(token!==serial)return;lock(false);showCoachSummary();state('TERMINÉ');text('direction','Exercice terminé. Le maintien et le premier essai sont distincts du score de justesse d’une chanson.');
 }catch(e){if(token===serial){session.stop();fail(e);showCoachSummary();}}
}
async function begin() { if(select('mode').value==='coach'){if(!busy&&song.approved)await runCoach();return;} if (busy || !song.approved)
    return; message(''); activeNotes = chosen(); if (!activeNotes.length)
    return; if (activeNotes.at(-1)!.endSec > 180) {
    message('Choisis un passage de moins de 3 minutes.', true);
    return;
} const token = ++serial; frames = []; hold=null; show('report', false); lock(true, 'practice'); try {
    state('MICRO');
    await engine.mic();
    if (token !== serial) return;
    state('ÉCOUTE');
    text('direction', 'Écoute d’abord, sans chanter.');
    await engine.play(activeNotes, Number(select('octave').value));
    if (token !== serial)
        return;
    state('PRÉPARE-TOI');
    text('direction', 'La référence est terminée. Prépare-toi à chanter.');
    await sleep(500);
    if (token !== serial)
        return;
    const isWait=select('mode').value==='note';hold=isWait?new HoldTracker(activeNotes[0].targetHz,config()):null;
    if(isWait)activeNotes=[{...activeNotes[0],endSec:15}];
    engine.onFrame = f=>{live(f);hold?.push(f);};
    engine.startCapture(.3,!isWait&&select('mic-detector').value==='swift'?'swift':'pitchy');
    lastLiveTime = -Infinity;
    state('CHANTE');
    const end = activeNotes.at(-1)!.endSec;
    const tick = () => { if (token !== serial)
        return; const t = engine.elapsed(); if (t < 0) {
        text('direction', 'Prépare-toi…');
        draw(0);
    }
    else {
        if (t < .1)
            text('direction', 'À toi de chanter !');
        draw(t);
    } if (hold?.mastered || t >= end + .16) {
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
    return; cancelAnimationFrame(raf); const cutoff = Math.max(0, engine.elapsed()); state('ANALYSE'); btn('stop').disabled = false; try {
    const all = await engine.finish();
    if (token !== serial)
        return;
    frames = all;
    const wait=select('mode').value==='note';
    // Le maintien est un résultat pédagogique séparé; la justesse de toute la tentative reste distincte.
    if(wait)activeNotes=[{...activeNotes[0],endSec:Math.max(.1,Math.min(15,cutoff))}];
    const finalSwift=!wait&&select('mic-detector').value==='swift',end=Math.min(cutoff,activeNotes.at(-1)!.endSec);const agreement=finalSwift&&end>0?detectorAgreement(engine.frames,all,0,end):undefined;
    await makeReport(activeNotes, frames, wait?'wait-attempt':select('mode').value, partial, end,0,wait?!!hold?.mastered:undefined,finalSwift?'swift-f0-onnx-experimental':DETECTOR,undefined,[],agreement);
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
    return; if(activeKind==='coach'){coach?.stop();serial++;engine.cancel();lock(false);showCoachSummary();state('ARRÊTÉ');return;} if (activeKind === 'practice' && $('state').textContent === 'CHANTE') {
    await finish(true, serial);
    return;
} serial++; cancelAnimationFrame(raf); engine.cancel(); lock(false); state('ARRÊTÉ'); text('direction', 'Séance annulée avant la capture.'); }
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
async function makeReport(notes:ReferenceNote[], f:PitchFrame[], mode:string, partial:boolean, cutoff:number,offset=0,mastery?:boolean,detector=DETECTOR,manual?:AlignmentAssignment[],anchors:PhraseAnchor[]=[],agreement?:DetectorAgreement) {
    const token=serial,c=config(),free=mode==='file-free-experimental';const aligned=free?(anchors.length?alignPhrases(notes,segmentVoice(f),anchors,cutoff):alignSegments(notes,segmentVoice(f))):undefined;
    const assignments:AlignmentAssignment[]=manual??aligned?.assignments??notes.map(n=>({noteId:n.id,startSec:n.startSec,endSec:n.endSec,status:n.startSec>=cutoff?'unattempted':'matched',confidence:null,timingErrorMs:null}));
    const evaluations=evaluateAssignments(notes,f,assignments,c,Number.isFinite(cutoff)?cutoff:null),summary=summarize(evaluations),referenceHash=await digest(JSON.stringify({songHash:song.sourceHash,notes})),framesHash=await digest(JSON.stringify(f));
    if(token!==serial)return;
    const articulation=free||manual||mode==='wait-attempt'?undefined:articulationEvidence(notes,segmentVoice(f.filter(x=>x.supportEndSec<=cutoff)),cutoff);
    const warnings=[detector===DETECTOR?'Pitchy uniquement : moteur neuronal non validé.':'SwiftF0/ONNX expérimental : parité avec Python et précision vocale non validées.','La repisse acoustique et le bruit ne sont pas automatiquement identifiés.',...(manual?['Intervalles saisis par l’utilisateur : aucune validation automatique de leur exactitude.']:aligned?.warnings??['Justesse des fenêtres distincte de l’articulation ; preuve d’attaque expérimentale.'])];
    if(agreement)warnings.push(agreement.octaveRatio===null?'Aucune durée commune détectée par Pitchy et SwiftF0.':`Accord des détecteurs sur ${agreement.bothVoicedSec.toFixed(2)} s communes : ${(agreement.octaveRatio*100).toFixed(1)} % à ±50 cents, octaves libres. Diagnostic, pas score de justesse.`);if(partial)warnings.push('Séance partielle.');if(mastery!==undefined)warnings.push(mastery?'Maintien de 300 ms réussi (distinct du score de toute la tentative).':'Maintien de 300 ms non réussi.');
    const alignmentVersion=manual?MANUAL_VERSION:free?(anchors.length?PHRASE_ALIGNMENT_VERSION:ALIGNMENT_VERSION):'direct-1';
    const r:Report={schemaVersion:1,id:crypto.randomUUID(),created:new Date().toISOString(),profile:select('profile').value,title:song.title,songId:song.id,referenceHash,config:c,detector,scoringVersion:VERSION,mode,speed:speed(),notes:evaluations,summary,partial,warnings,details:{reference:notes,framesHash,cutoff:Number.isFinite(cutoff)?cutoff:null,offset,alignment:aligned?{assignments,segments:aligned.segments,scale:aligned.scale,offset:aligned.offset,...('phrases' in aligned?{phrases:aligned.phrases,anchors}: {})}:manual?{assignments}:undefined,mastery,alignmentVersion,assignments,articulation,detectorAgreement:agreement}};
    lastReplay={schemaVersion:1,scoringVersion:VERSION,reference:notes,frames:f,assignments,config:c,cutoff:r.details!.cutoff,framesHash,notes:evaluations};
    if(free)($<HTMLTextAreaElement>('manual-intervals')).value=assignments.flatMap((a,i)=>a.status==='matched'?[`${i+1} ${a.startSec!} ${a.endSec!}`]:[]).join('\n');
    db.reports.unshift(r);renderReport(r,notes);await persist();
}
async function applyManual(){
 if(busy||!lastFileAnalysis)return;const a=lastFileAnalysis;
 try{if(song.id!==a.songId||speed()!==a.speed)throw Error('Référence changée : relancer l’analyse.');const assignments=manualAssignments(a.reference,$<HTMLTextAreaElement>('manual-intervals').value,a.cutoff);if(!confirm('Confirmer que les intervalles correspondent aux syllabes réellement chantées ? Ne pas déplacer les notes pour améliorer le score.'))return;serial++;lock(true,'manual');await makeReport(a.reference,a.frames,'file-free-manual',false,a.cutoff,a.offset,undefined,a.detector,assignments);message('Rapport manuel créé ; les notes sans intervalle restent incertaines.');}catch(e){message(String(e),true);}finally{lock(false);}
}
const statuses: Record<string, string> = { very_correct: 'Très juste', close: 'Presque juste', imprecise: 'Imprécise', wrong: 'Fausse', missed: 'Manquée', uncertain: 'Incertaine', unattempted: 'Non tentée' };
function renderReport(r: Report, notes: ReferenceNote[]) { lastReport = r; lastReportNotes = notes; show('report', true); text('report-meta', `${r.profile} · ±${r.config.toleranceCents} cents · ${r.config.octaveFree ? 'Octaves libres' : 'Octaves strictes'} · ${r.partial ? 'Partiel · ' : ''}${r.detector}`); text('score-n', `${r.summary.acceptedCount} / ${r.summary.expectedCount}`); text('score-p', r.summary.successRate === null ? '—' : `${Math.round(r.summary.successRate * 100)} %`); text('score-err', r.summary.medianAbsErrorCents === null ? '—' : `${Math.round(r.summary.medianAbsErrorCents)} ¢`); text('score-stability', r.summary.stabilityCents === null ? '—' : `${Math.round(r.summary.stabilityCents)} ¢`); text('report-warnings',r.warnings.join(' '));const art=r.details?.articulation; text('articulation',art?`Attaques avec indice temporel : ${art.filter(a=>a.status==='observed').length}/${art.length} (expérimental ; une attaque non confirmée n’est pas nécessairement absente).`:'Attaques : non évaluées dans ce mode.');const uncertain = r.summary.counts.uncertain; text('report-tip', uncertain ? `${uncertain} note(s) incertaine(s) : vérifie le signal ou le rythme. Les notes incertaines restent au dénominateur.` : r.summary.acceptedCount === r.summary.expectedCount ? 'Toutes les fenêtres mesurées ont satisfait le seuil sélectionné ; cela ne certifie pas les attaques distinctes.' : 'Réécoute les notes difficiles, puis essaie un passage plus court.'); const tbody = $('result-rows'); tbody.replaceChildren(); for (let i = 0; i < r.notes.length; i++) {
    const e = r.notes[i], n = notes[i], tr = document.createElement('tr');
    const a=(r.details?.alignment as {assignments?:{startSec:number|null;endSec:number|null}[]}|undefined)?.assignments?.[i];const interval=a?.startSec!=null&&a.endSec!=null?` · ${a.startSec.toFixed(2)}–${a.endSec.toFixed(2)} s`:'';const values = [`${i + 1} · ${n ? noteName(n.targetMidi) : e.noteId}${interval}`, statuses[e.status], r.details?.articulation?.[i]?.status==='observed'?'Indice détecté':r.details?.articulation?.[i]?.status==='unconfirmed'?'Non confirmée':'—', e.signedMedianCents === null ? '—' : `${e.signedMedianCents >= 0 ? '+' : ''}${Math.round(e.signedMedianCents)} ¢`, e.voicedCoverage === null ? '—' : `${Math.round(e.voicedCoverage * 100)} %`, e.inToleranceRatio === null ? '—' : `${Math.round(e.inToleranceRatio * 100)} %`];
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
} const ct=$('coach-history');ct.replaceChildren();for(const c of db.coachSessions??[]){const row=document.createElement('div');row.className='library-item';const label=document.createElement('div');label.textContent=`${c.profile} · ${c.title} · ${c.summary.mastered}/${c.summary.expected} maîtrisées · ${c.summary.first} au premier essai · ${c.state==='done'?'terminé':'arrêté'}`;const del=document.createElement('button');del.textContent='Supprimer';del.onclick=()=>{if(!busy&&confirm('Supprimer cet exercice ?')){db.coachSessions=(db.coachSessions??[]).filter(x=>x.id!==c.id);void persist();renderHistory();}};row.append(label,del);ct.append(row);}if(!ct.children.length)ct.textContent='Aucun exercice enregistré.';
}
function compare() { const ids = Array.from(document.querySelectorAll<HTMLInputElement>('#history-rows input:checked')).map(x => x.value); if (ids.length !== 2) {
    text('comparison', 'Sélectionne exactement deux rapports.');
    return;
} const [a, b] = ids.map(id => db.reports.find(r => r.id === id)!); const error=comparisonError(a,b);if(error){text('comparison','Rapports non comparables : '+error);return;} const pa = (a.summary.successRate || 0) * 100, pb = (b.summary.successRate || 0) * 100; text('comparison', `${a.profile} : ${a.summary.acceptedCount}/${a.summary.expectedCount} (${pa.toFixed(1)} %) · ${b.profile} : ${b.summary.acceptedCount}/${b.summary.expectedCount} (${pb.toFixed(1)} %). Écart : ${Math.abs(pa - pb).toFixed(1)} points de pourcentage.${a.mode==='file-free-manual'?' Comparaison conditionnelle aux intervalles manuels confirmés.':''}`); }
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
        p.textContent = `${s.title} · ${s.voice} · ${s.notes.length} notes · ${noteName(Math.min(...s.notes.map(n => n.midi)))}–${noteName(Math.max(...s.notes.map(n => n.midi)))}`;
        const b = document.createElement('button');
        b.textContent = 'Choisir cette voix';
        b.onclick = async () => { if(busy)return;if (!db.songs.some(x => x.id === s.id))
            db.songs.push(s); setSong(db.songs.find(x => x.id === s.id)!); view('practice'); if(await persist())message('Mélodie importée. Écoute-la avant de l’approuver.'); };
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
for (const id of ['mode', 'from', 'to', 'speed', 'octave', 'tolerance', 'octave-free'])
    $(id).addEventListener('change', resetStage);
input('speed').addEventListener('input', () => text('speed-label', `${input('speed').value} %`));
btn('listen').onclick = () => void play();
btn('start').onclick = () => void begin();
btn('stop').onclick = () => void stop();
btn('analyze').onclick = () => void analyze();
btn('next').onclick = () => { const [from, to] = range(), size = to - from, start = Math.min(song.notes.length, to + 1); input('from').value = String(start); input('to').value = String(Math.min(song.notes.length, start + size - 1)); resetStage(); };
btn('approve').onclick = async () => { try {
    if(busy)return;validateSong(song);
    const approved={...song,approved:true};db.songs=db.songs.filter(x=>x.id!==approved.id);db.songs.push(approved);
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
    select('profile').value = n;
} };
btn('manual-apply').onclick=()=>void applyManual();
btn('coach-retry').onclick=()=>{coachAction='retry';};btn('coach-skip').onclick=()=>{coachAction='skip';};btn('coach-export').onclick=()=>{if(coachExport)downloadJSON('khorus-coach.json',coachExport);};
btn('export-replay').onclick=()=>{if(lastReplay&&confirm('Exporter les mesures de hauteur et de temps de la voix ? Ces données personnelles restent dans le fichier téléchargé.'))downloadJSON('khorus-replay.json',lastReplay);};
btn('export-report').onclick = () => { if (lastReport)
    downloadJSON(`khorus-${lastReport.id}.json`, lastReport); };
input('restore-file').onchange=async()=>{if(busy)return;try{const f=input('restore-file').files?.[0];if(!f||f.size>20000000)throw Error('Sauvegarde absente ou trop volumineuse.');if(!confirm('Remplacer toutes les données locales par cette sauvegarde ?'))return;lock(true,'storage');const next=validateData(JSON.parse(await f.text()));await repository.commit(next);db=next;editor=null;profiles();setSong(demo);renderHistory();repository.removeLegacy();message('Sauvegarde restaurée.');}catch(e){message(String(e),true);}finally{if(activeKind==='storage'){lock(false);resetStage();}input('restore-file').value='';}};
btn('export-all').onclick = () => downloadJSON('khorus-data.json', db);
btn('compare').onclick = compare;
btn('clear').onclick = async () => { if (busy||!confirm('Effacer les chansons importées, profils et rapports sur cet appareil ?'))return;lock(true,'storage');try{const next=emptyData();await repository.commit(next);db=next;editor=null;coach=null;coachExport=null;lastReplay=null;profiles();setSong(demo);renderHistory();repository.removeLegacy();message('Données effacées.');}catch(e){message(String(e),true);}finally{lock(false);resetStage();} };
btn('delete-profile').onclick=async()=>{if(busy)return;const p=select('profile').value;if(!confirm(`Supprimer le profil ${p} et tous ses rapports et exercices ?`))return;lock(true,'storage');try{const next=structuredClone(db);next.profiles=next.profiles.filter(x=>x!==p);if(!next.profiles.length)next.profiles=['Chanteur 1'];next.reports=next.reports.filter(r=>r.profile!==p);next.coachSessions=(next.coachSessions??[]).filter(c=>c.profile!==p);await repository.commit(next);db=next;coach=null;coachExport=null;lastReplay=null;profiles();renderHistory();resetStage();message('Profil et séances supprimés.');}catch(e){message(String(e),true);}finally{lock(false);resetStage();}};
input('library-search').oninput=refreshLibrary;select('library-kind').onchange=refreshLibrary;
btn('edit-current').onclick=()=>openEditor(song);btn('edit-prev').onclick=()=>{if(busy||editorPage===0)return;editorPage--;renderEditor();};btn('edit-next').onclick=()=>{if(busy||!editor||((editorPage+1)*20>=editor.draft.notes.length))return;editorPage++;renderEditor();};btn('edit-undo').onclick=()=>{editor?.undo();renderEditor();};btn('edit-redo').onclick=()=>{editor?.redo();renderEditor();};
btn('edit-meta').onclick=()=>{try{if(!editor)return;const d=editor.draft;d.title=input('edit-title').value.trim();d.tempos[0].bpm=Number(input('edit-bpm').value);editor.replace(d);renderEditor();}catch(e){message(String(e),true);}};
btn('edit-append').onclick=()=>{try{if(!editor)return;const d=editor.draft,last=d.notes.at(-1)!;d.notes.push({id:crypto.randomUUID(),midi:last.midi,beat:last.beat+last.duration,duration:1});editor.replace(d);editorPage=Math.floor((d.notes.length-1)/20);renderEditor();}catch(e){message(String(e),true);}};
btn('edit-save').onclick=async()=>{if(!editor||busy)return;const source=editor;try{const d=JSON.stringify(source.draft);const rev=await source.revision();if(editor!==source||busy||currentView!=='editor'||JSON.stringify(source.draft)!==d)return;if(!db.songs.some(s=>s.id===rev.id))db.songs.push(rev);setSong(db.songs.find(s=>s.id===rev.id)!);view('practice');if(await persist())message('Nouvelle révision enregistrée. Écoute-la et approuve-la avant évaluation.');}catch(e){message(String(e),true);}};
btn('lab-start').onclick = () => void lab();
btn('lab-stop').onclick = stopLab;
window.addEventListener('pagehide', () => engine.cancel());
document.addEventListener('visibilitychange', () => { if (document.hidden && busy && (activeKind === 'practice' || activeKind === 'lab' || activeKind === 'listen' || activeKind === 'coach')) {
    if (activeKind === 'lab')
        stopLab();
    else
        void stop();
} });
profiles();
setSong(demo);
if(repository.warning)message(repository.warning,true);text('storage-status',repository.warning?'Stockage à vérifier — exporter les données':'Stockage local IndexedDB');
if ('serviceWorker' in navigator)
    navigator.serviceWorker.register('./sw.js').catch(() => { });
