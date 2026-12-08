import {validateRepertoires,type Repertoire} from './repertoire.js';
import {validateRhythm} from './rhythm.js';
import type { NoteEvaluation, ScoringConfig } from './contracts.js';
import { validateSong, type Song } from './music.js';
import { summarize, validateConfig, validateTimeline } from './scoring.js';
export interface Report {
    schemaVersion: 1;
    id: string;
    created: string;
    profile: string;
    title: string;
    songId: string;
    referenceHash: string;
    config: ScoringConfig;
    detector: string;
    scoringVersion: string;
    mode: string;
    speed: number;
    notes: NoteEvaluation[];
    summary: ReturnType<typeof summarize>;
    partial: boolean;
    warnings: string[];
    details?: {reference: import('./contracts.js').ReferenceNote[]; framesHash:string; cutoff:number|null; offset:number; alignment?:unknown; mastery?:boolean; alignmentVersion?:string; assignments?:import('./contracts.js').AlignmentAssignment[]; detectorAgreement?:import('./detector-agreement.js').DetectorAgreement; perNoteAgreement?:ReturnType<typeof import('./detector-agreement.js').agreementByNote>; rhythm?:import('./rhythm.js').RhythmReport; backing?:{sha256:string;offsetSec:number;headphonesConfirmed:boolean}; articulation?:ReturnType<typeof import('./attacks.js').articulationEvidence>};
}
import {isSolfegeVersion,validHoldDuration} from './solfege.js';
export interface CoachRecord {
    id:string; created:string; profile:string; songId:string; title:string;
    version:string; holdDurationSec?:number; notes:import('./contracts.js').ReferenceNote[]; config:ScoringConfig;
    attempts:import('./coach.js').CoachAttempt[]; skippedIds:string[];
    summary:{expected:number;first:number;mastered:number;attempts:number;advanced:number}; state:'done'|'stopped';
}
import {validateVoiceRanges,type VoiceRangeRecord} from './voice-range.js';
export interface LocalData {
    voiceRanges?: VoiceRangeRecord[];
    songs: Song[];
    repertoires?: Repertoire[];
    reports: Report[];
    profiles: string[];
    coachSessions?: CoachRecord[];
}
const KEY = 'khorus.local.v1';
const defaults=():LocalData=>({songs:[],reports:[],profiles:['Chanteur 1','Chanteur 2']});
export let loadWarning='';
export function validateData(value: unknown): LocalData {
    const v=value as LocalData;
    if(!v||!Array.isArray(v.songs)||!Array.isArray(v.reports)||!Array.isArray(v.profiles)||!v.profiles.length||!v.profiles.every(p=>typeof p==='string'&&p.trim()&&p.length<=60)||new Set(v.profiles).size!==v.profiles.length)throw Error('Sauvegarde invalide.');
    if(v.voiceRanges!==undefined)validateVoiceRanges(v.voiceRanges,v.profiles);
    for(const s of v.songs){validateSong(s);if(s.id.startsWith('pack:'))throw Error('Chant d’extension hors de son répertoire.');}
    if(v.repertoires!==undefined)validateRepertoires(v.repertoires);
    if(new Set(v.songs.map(s=>s.id)).size!==v.songs.length)throw Error('Chansons dupliquées.');
    for(const r of v.reports){
        if(!r||r.schemaVersion!==1||![r.id,r.profile,r.title,r.songId,r.referenceHash,r.created,r.detector,r.scoringVersion,r.mode].every(x=>typeof x==='string')||!Number.isFinite(r.speed)||r.speed<=0||typeof r.partial!=='boolean'||!Array.isArray(r.warnings)||!r.warnings.every(w=>typeof w==='string')||!Array.isArray(r.notes)||!r.notes.every(n=>n&&typeof n.noteId==='string'&&['very_correct','close','imprecise','wrong','missed','uncertain','unattempted'].includes(n.status)&&typeof n.accepted==='boolean'&&[n.medianAbsErrorCents,n.stabilityCents,n.signedMedianCents,n.timingErrorMs].every(x=>x===null||Number.isFinite(x))&&[n.observedCoverage,n.voicedCoverage,n.inToleranceRatio,n.inToleranceCoverage].every(x=>x===null||(Number.isFinite(x)&&x>=0&&x<=1+1e-6))&&Array.isArray(n.flags)&&n.flags.every(f=>typeof f==='string')))throw Error('Rapport invalide.');
        validateConfig(r.config); if(r.details?.rhythm!==undefined)validateRhythm(r.details.rhythm,r.notes.map(n=>n.noteId)); if(!r.summary||r.summary.expectedCount!==r.notes.length||r.summary.acceptedCount!==r.notes.filter(n=>n.accepted).length)throw Error('Résumé incohérent.');
        r.summary=summarize(r.notes);
    }
    if(new Set(v.reports.map(r=>r.id)).size!==v.reports.length)throw Error('Rapports dupliqués.');
    if(v.coachSessions!==undefined){
        if(!Array.isArray(v.coachSessions)||v.coachSessions.length>20000)throw Error('Historique coach invalide.');
        const ids=new Set<string>();
        for(const c of v.coachSessions){
            if(!c||![c.id,c.created,c.profile,c.songId,c.title,c.version].every(x=>typeof x==='string')||ids.has(c.id)||!['done','stopped'].includes(c.state)||!Array.isArray(c.notes)||!c.notes.length||c.notes.length>100||!Array.isArray(c.attempts)||!Array.isArray(c.skippedIds))throw Error('Séance coach invalide.');
            if(isSolfegeVersion(c.version)&&(!validHoldDuration(c.holdDurationSec)||c.skippedIds.length||c.attempts.some(a=>a?.outcome==='skipped')))throw Error('Séance de solfège invalide.');
            ids.add(c.id);validateConfig(c.config);validateTimeline(c.notes,[]);
            const noteIds=new Set(c.notes.map(n=>n.id)), mastered=new Set<string>(), counts=new Map<string,number>();let first=0;
            for(const a of c.attempts){if(!a||!noteIds.has(a.noteId)||a.attempt!==(counts.get(a.noteId)??0)+1||!['mastered','timeout','skipped','stopped'].includes(a.outcome)||typeof a.releaseObserved!=='boolean'||mastered.has(a.noteId))throw Error('Tentative coach invalide.');counts.set(a.noteId,a.attempt);if(a.outcome==='mastered'){mastered.add(a.noteId);if(a.attempt===1)first++;}}
            const skipped=new Set(c.skippedIds);if(skipped.size!==c.skippedIds.length||[...skipped].some(id=>!noteIds.has(id)||mastered.has(id)))throw Error('Notes passées invalides.');
            const advanced=mastered.size+skipped.size;const expected={expected:c.notes.length,first,mastered:mastered.size,attempts:c.attempts.length,advanced};if(!c.summary||Object.entries(expected).some(([k,n])=>c.summary[k as keyof typeof expected]!==n)||c.state==='done'&&advanced!==c.notes.length)throw Error('Résumé coach incohérent.');
        }
    }
    return v;
}
export function load(): LocalData {loadWarning=''; try {const raw=localStorage.getItem(KEY);return raw?validateData(JSON.parse(raw)):defaults();}catch{loadWarning='Données locales invalides ou illisibles. Les données brutes n’ont pas été effacées.';return defaults();}}
export function save(d: LocalData) {validateData(d);if(loadWarning)throw Error(loadWarning);localStorage.setItem(KEY,JSON.stringify(d));}
export function restore(d:unknown){const valid=validateData(d);localStorage.setItem(KEY,JSON.stringify(valid));loadWarning='';return valid;}
export function clear() { localStorage.removeItem(KEY); loadWarning=''; }
export function downloadJSON(filename: string, data: unknown) { const u = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); }
