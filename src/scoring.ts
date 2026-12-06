import type { PitchFrame, ReferenceNote, NoteEvaluation, ScoringConfig, AlignmentAssignment, NoteStatus } from './contracts.js';
export const VERSION = '1.1.0';
export const DEFAULT_CONFIG: Readonly<ScoringConfig> = Object.freeze({ schemaVersion: 1, octaveFree: true, toleranceCents: 50, minObservedCoverage: .8, minVoicedCoverage: .6, minInToleranceRatio: .7, minValidFrames: 3, minValidSec: .04, edgeGuardMaxSec: .04, edgeGuardFraction: .15 });
const EPS = 1e-6;
export function pitchErrorCents(f: number, t: number, octaveFree = true): number | null {
    if (![f, t].every(x => Number.isFinite(x) && x > 0))
        return null;
    const raw = 1200 * (Math.log2(f) - Math.log2(t));
    if (!octaveFree)
        return raw;
    const e = raw - 1200 * Math.floor((raw + 600) / 1200);
    return Math.abs(Math.abs(e) - 600) <= EPS ? -600 : e;
}
export const midiHz = (m: number, a4 = 440) => a4 * 2 ** ((m - 69) / 12);
export const hzMidi = (f: number) => 69 + 12 * Math.log2(f / 440);
type Weighted = {
    v: number;
    w: number;
};
export function weightedMedian(items: Weighted[]): number | null { const a = items.filter(x => x.w > 0 && Number.isFinite(x.v) && Number.isFinite(x.w)).sort((a, b) => a.v - b.v); let s = 0; const h = a.reduce((z, x) => z + x.w, 0) / 2; for (const x of a) {
    s += x.w;
    if (s >= h)
        return x.v;
} return null; }
const med = (v: number[]) => weightedMedian(v.map(v => ({ v, w: 1 })));
export function validateConfig(c: ScoringConfig) {
    if (!c || c.schemaVersion!==1 || typeof c.octaveFree!=='boolean' || !Number.isFinite(c.toleranceCents) || c.toleranceCents<=0 || c.toleranceCents>100 || ![c.minObservedCoverage,c.minVoicedCoverage,c.minInToleranceRatio].every(x=>Number.isFinite(x)&&x>0&&x<=1) || !Number.isInteger(c.minValidFrames) || c.minValidFrames<1 || !Number.isFinite(c.minValidSec) || c.minValidSec<=0 || !Number.isFinite(c.edgeGuardMaxSec) || c.edgeGuardMaxSec<0 || !Number.isFinite(c.edgeGuardFraction) || c.edgeGuardFraction<0 || c.edgeGuardFraction>=.5) throw Error('Configuration de notation invalide.');
}
export function validateTimeline(notes: readonly ReferenceNote[], frames: readonly PitchFrame[]) {
    let end=-Infinity; const ids=new Set<string>();
    for(const n of notes){if(!n||typeof n.id!=='string'||!n.id||ids.has(n.id)||![n.startSec,n.endSec,n.targetHz,n.targetMidi].every(Number.isFinite)||n.targetHz<=0||n.endSec<=n.startSec||n.startSec<end-1e-7)throw Error('Référence invalide.');ids.add(n.id);end=n.endSec;}
    end=-Infinity; let prev=-Infinity;
    for(const f of frames){if(!f||!['valid','unknown','invalid'].includes(f.quality)||typeof f.voiced!=='boolean'||(f.frequencyHz!==null&&(!Number.isFinite(f.frequencyHz)||f.frequencyHz<=0))||(f.voiced&&f.frequencyHz===null)||(!f.voiced&&f.frequencyHz!==null)||!Number.isFinite(f.confidence)||f.confidence<0||f.confidence>1||![f.supportStartSec,f.supportEndSec,f.timeSec].every(Number.isFinite)||f.supportStartSec<end-1e-7||f.supportEndSec<=f.supportStartSec||f.timeSec<prev)throw Error('Chronologie audio invalide.');end=f.supportEndSec;prev=f.timeSec;}
}
export function evaluateNote(note: ReferenceNote, frames: readonly PitchFrame[], a: AlignmentAssignment, c: ScoringConfig = DEFAULT_CONFIG, cutoff = Infinity): NoteEvaluation {
    validateConfig(c);
    const result: NoteEvaluation = { noteId: note.id, status: 'uncertain', accepted: false, signedMedianCents: null, medianAbsErrorCents: null, stabilityCents: null, observedCoverage: null, voicedCoverage: null, inToleranceRatio: null, inToleranceCoverage: null, timingErrorMs: a.timingErrorMs, flags: [] };
    if (a.status === 'unattempted') {
        result.status = 'unattempted';
        return result;
    }
    if (a.status === 'ambiguous') {
        result.flags = ['alignment_ambiguous'];
        return result;
    }
    if (a.status === 'missing') {
        result.status = 'missed';
        return result;
    }
    if (a.startSec === null || a.endSec === null || a.endSec <= a.startSec)
        return result;
    const duration = a.endSec - a.startSec, g = Math.min(c.edgeGuardMaxSec, c.edgeGuardFraction * duration), start = a.startSec + g, end = a.endSec - g, d = end - start;
    let observed = 0, voiced = 0, count = 0;
    const errs: Weighted[] = [], raw: Weighted[] = [];
    let lastEnd = start;
    let lo=0,hi=frames.length;
    while(lo<hi){const mid=(lo+hi)>>>1;if(frames[mid].supportEndSec<=start)lo=mid+1;else hi=mid;}
    for (let i=lo;i<frames.length;i++) {
        const f=frames[i];
        if (f.supportStartSec >= end)
            break;
        const left = Math.max(start, lastEnd, f.supportStartSec), right = Math.min(end, f.supportEndSec, cutoff), w = right - left;
        if (!(w > 0))
            continue;
        lastEnd = right;
        if (f.quality !== 'valid')
            continue;
        observed += w;
        if (!f.voiced || f.frequencyHz === null)
            continue;
        const e = pitchErrorCents(f.frequencyHz, note.targetHz, c.octaveFree);
        if (e === null)
            continue;
        voiced += w;
        count++;
        errs.push({ v: e, w });
        raw.push({ v: 1200 * Math.log2(f.frequencyHz / 440), w });
    }
    result.observedCoverage = Math.min(1, observed / d);
    result.voicedCoverage = Math.min(1, voiced / d);
    if (result.observedCoverage + EPS < c.minObservedCoverage) {
        result.flags = [cutoff < a.endSec ? 'interrupted' : 'insufficient_observation'];
        return result;
    }
    if (count === 0) {
        result.status = 'missed';
        return result;
    }
    if (result.voicedCoverage + EPS < c.minVoicedCoverage || count < c.minValidFrames || voiced + EPS < c.minValidSec) {
        result.flags = ['insufficient_voice'];
        return result;
    }
    const ratio = (t: number) => errs.filter(x => Math.abs(x.v) <= t + EPS).reduce((s, x) => s + x.w, 0) / voiced;
    const abs = weightedMedian(errs.map(x => ({ v: Math.abs(x.v), w: x.w })))!;
    const signed = weightedMedian(errs);
    result.medianAbsErrorCents = abs;
    result.signedMedianCents = c.octaveFree && errs.some(x => Math.abs(x.v) > 550) ? null : signed;
    const center = weightedMedian(raw)!;
    result.stabilityCents = weightedMedian(raw.map(x => ({ v: Math.abs(x.v - center), w: x.w })));
    result.inToleranceRatio = ratio(c.toleranceCents);
    result.inToleranceCoverage = result.inToleranceRatio * result.voicedCoverage;
    const pass = (t: number) => abs <= t + EPS && ratio(t) + EPS >= c.minInToleranceRatio;
    result.status = pass(25) ? 'very_correct' : pass(50) ? 'close' : abs <= 100 + EPS ? 'imprecise' : 'wrong';
    result.accepted = pass(c.toleranceCents);
    const flags: string[] = [];
    if (abs <= 50 && !pass(50))
        flags.push('unstable');
    if (raw.some(x => Math.abs(x.v - center) > 1000))
        flags.push('possible_octave_jump');
    result.flags = flags;
    return result;
}
export function summarize(notes: readonly NoteEvaluation[]) { const counts: Record<NoteStatus, number> = { very_correct: 0, close: 0, imprecise: 0, wrong: 0, missed: 0, uncertain: 0, unattempted: 0 }; for (const n of notes)
    counts[n.status]++; const acceptedCount = notes.filter(n => n.accepted).length; return { expectedCount: notes.length, acceptedCount, successRate: notes.length ? acceptedCount / notes.length : null, counts, medianAbsErrorCents: med(notes.flatMap(n => n.medianAbsErrorCents === null ? [] : [n.medianAbsErrorCents])), stabilityCents: med(notes.flatMap(n => n.stabilityCents === null ? [] : [n.stabilityCents])) }; }
export function evaluateTimed(notes: readonly ReferenceNote[], frames: readonly PitchFrame[], config: ScoringConfig = DEFAULT_CONFIG, stoppedAt = Infinity) {
    validateConfig(config); validateTimeline(notes,frames);
    if (Number.isNaN(stoppedAt)||stoppedAt<0) throw Error('Fin de capture invalide.');
    return notes.map(n=>evaluateNote(n,frames,{noteId:n.id,startSec:n.startSec,endSec:n.endSec,status:n.startSec>=stoppedAt?'unattempted':'matched',confidence:null,timingErrorMs:null},config,stoppedAt));
}
