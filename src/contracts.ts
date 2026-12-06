/** Khorus v1 — contrats de conception. Aucune implémentation runtime. */
export type Rational = Readonly<{
    n: number;
    d: number;
}>;
export type Hash = string; // SHA-256 hex; validation runtime obligatoire
export interface TempoEvent {
    atQuarter: Rational;
    quarterBpm: number;
}
export interface SourceNote {
    id: string;
    partId: string;
    voiceId: string;
    staffId?: string;
    measureLabel: string;
    writtenMidi: number;
    concertMidi: number;
    lyric?: string;
}
export interface NoteOccurrence {
    id: string;
    sourceIds: readonly string[];
    pass: number;
    atQuarter: Rational;
    durationQuarter: Rational;
    midi: number;
    lyric?: string;
    exclusion?: 'rap' | 'freestyle' | 'unpitched' | 'unsupported';
}
export interface SongModel {
    schemaVersion: 1;
    id: string;
    title: string;
    sourceHash: Hash;
    validation: 'draft' | 'approved';
    selectedVoiceId: string;
    sourceNotes: readonly SourceNote[];
    occurrences: readonly NoteOccurrence[];
    tempoMap: readonly TempoEvent[];
    warnings: readonly string[];
}
export interface ReferenceNote {
    id: string;
    targetMidi: number;
    targetHz: number;
    startSec: number;
    endSec: number;
}
export interface PracticeReference {
    hash: Hash;
    songHash: Hash;
    notes: readonly ReferenceNote[];
    excludedCount: number;
    a4Hz: number;
    explicitTransposeSemitones: number;
    tempoFactor: number;
}
export interface PcmBlock {
    epoch: number;
    firstSampleIndex: number;
    sampleRate: number;
    pcm: Float32Array;
}
export interface PitchFrame {
    epoch: number;
    sampleIndex: number;
    timeSec: number;
    supportStartSec: number;
    supportEndSec: number;
    frequencyHz: number | null;
    confidence: number;
    voiced: boolean;
    quality: 'valid' | 'invalid' | 'unknown';
    rms: number;
    /** RMS of the short, centered support interval, independent of pitch. */
    attackRms?: number;
    peak: number;
    flags: readonly string[];
}
export interface EngineIdentity {
    id: string;
    version: string;
    modelHash?: Hash;
    configHash: Hash;
}
export interface AlignmentAssignment {
    noteId: string;
    startSec: number | null;
    endSec: number | null;
    status: 'matched' | 'missing' | 'ambiguous' | 'unattempted';
    confidence: number | null;
    timingErrorMs: number | null;
}
export interface ScoringConfig {
    schemaVersion: 1;
    octaveFree: boolean;
    toleranceCents: number;
    minObservedCoverage: number;
    minVoicedCoverage: number;
    minInToleranceRatio: number;
    minValidFrames: number;
    minValidSec: number;
    edgeGuardMaxSec: number;
    edgeGuardFraction: number;
}
export type NoteStatus = 'very_correct' | 'close' | 'imprecise' | 'wrong' | 'missed' | 'uncertain' | 'unattempted';
export interface NoteEvaluation {
    noteId: string;
    status: NoteStatus;
    accepted: boolean;
    signedMedianCents: number | null;
    medianAbsErrorCents: number | null;
    stabilityCents: number | null;
    observedCoverage: number | null;
    voicedCoverage: number | null;
    inToleranceRatio: number | null;
    inToleranceCoverage: number | null;
    timingErrorMs: number | null;
    flags: readonly string[];
}
export interface EvaluationReport {
    schemaVersion: 1;
    sessionId: string;
    referenceHash: Hash;
    mode: 'wait' | 'synchronized' | 'free';
    provisional: boolean;
    detector: EngineIdentity;
    preprocessing: EngineIdentity;
    alignment: EngineIdentity;
    scoring: EngineIdentity;
    config: ScoringConfig;
    notes: readonly NoteEvaluation[];
    expectedCount: number;
    acceptedCount: number;
    successRate: number | null;
    excludedCount: number;
    counts: Readonly<Record<NoteStatus, number>>;
    medianAbsErrorCents: number | null;
    stabilityCents: number | null;
    warnings: readonly string[];
}
