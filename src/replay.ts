import type { AlignmentAssignment, NoteEvaluation, PitchFrame, ReferenceNote, ScoringConfig } from './contracts.js';
import { digest } from './music.js';
import { evaluateNote, summarize, validateTimeline, validateConfig, VERSION } from './scoring.js';
export const REPLAY_VERSION=1;
export interface Replay {schemaVersion:1;scoringVersion:string;reference:ReferenceNote[];frames:PitchFrame[];assignments:AlignmentAssignment[];config:ScoringConfig;cutoff:number|null;framesHash:string;notes:NoteEvaluation[];}
export function evaluateAssignments(notes:readonly ReferenceNote[],frames:readonly PitchFrame[],assignments:readonly AlignmentAssignment[],config:ScoringConfig,cutoff:number|null){
 validateTimeline(notes,frames);validateConfig(config);if(cutoff!==null&&(!Number.isFinite(cutoff)||cutoff<0))throw Error('Fin de capture invalide.');
 if(assignments.length!==notes.length)throw Error('Nombre d’assignations invalide.');let end=-Infinity;
 for(let i=0;i<notes.length;i++){const a=assignments[i];if(a.noteId!==notes[i].id||!['matched','missing','ambiguous','unattempted'].includes(a.status)||!(a.timingErrorMs===null||Number.isFinite(a.timingErrorMs)))throw Error('Assignation invalide.');if(a.status==='matched'){if(a.startSec===null||a.endSec===null||!Number.isFinite(a.startSec)||!Number.isFinite(a.endSec)||a.startSec<end-1e-7||a.endSec<=a.startSec)throw Error('Intervalles non monotones.');end=a.endSec;}}
 return notes.map((n,i)=>evaluateNote(n,frames,assignments[i],config,cutoff??Infinity));
}
export async function replay(r:Replay){if(r.schemaVersion!==1||r.scoringVersion!==VERSION)throw Error('Version de notation incompatible.');if(await digest(JSON.stringify(r.frames))!==r.framesHash)throw Error('Empreinte des frames incorrecte.');const notes=evaluateAssignments(r.reference,r.frames,r.assignments,r.config,r.cutoff);return {notes,summary:summarize(notes),matches:JSON.stringify(notes)===JSON.stringify(r.notes)};}
