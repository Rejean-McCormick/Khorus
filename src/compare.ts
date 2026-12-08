import type { Report } from './storage.js';
/** Same selected reference, algorithm and tolerance. Manual alignment is allowed
 * only if all intervals were explicitly assigned; no claim of ground truth. */
export function comparisonError(a:Report,b:Report):string|null {
 if(a.referenceHash!==b.referenceHash||a.detector!==b.detector||a.scoringVersion!==b.scoringVersion||a.mode!==b.mode||a.speed!==b.speed||a.partial||b.partial)return 'Référence, moteur, mode, vitesse ou état partiel différents.';
 const keys=Object.keys(a.config) as (keyof typeof a.config)[];
 if(keys.length!==Object.keys(b.config).length||keys.some(k=>a.config[k]!==b.config[k]))return 'Paramètres de notation différents.';
 if(!a.details?.alignmentVersion||a.details.alignmentVersion!==b.details?.alignmentVersion)return 'Versions d’alignement différentes ou non documentées.';
 if(a.mode==='karaoke'||a.mode==='wait-attempt'||a.mode==='file-free-experimental')return 'Mode pédagogique ou alignement automatique non validé.';
 if(a.mode==='file-free-manual'&&[a,b].some(r=>!r.details?.assignments||r.details.assignments.length!==r.notes.length||r.details.assignments.some(x=>x.status!=='matched')))return 'Intervalles manuels incomplets.';
 if(a.notes.length!==b.notes.length||a.notes.some((n,i)=>n.noteId!==b.notes[i].noteId))return 'Occurrences musicales différentes.';
 return null;
}
