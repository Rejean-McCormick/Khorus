import type { AlignmentAssignment, PitchFrame, ReferenceNote } from './contracts.js';
import { evaluateNote, validateTimeline, validateConfig, DEFAULT_CONFIG } from './scoring.js';
import { detectEnergyAttacks, splitAtAttacks } from './attacks.js';
import type { ScoringConfig } from './contracts.js';
export interface Segment { startSec:number; endSec:number; }
export const ALIGNMENT_VERSION='pitch-blind-events-0.2';
/** Segmentation indépendante des cibles. Changements de fréquence observée servent
 * uniquement d'indice de frontière; aucune recherche de pitch cible. */
export function segmentVoice(frames:readonly PitchFrame[]):Segment[]{
    const out:Segment[]=[];let current:Segment|null=null, lastHz:number|null=null, pending:PitchFrame[]=[];
    const close=()=>{if(current&&current.endSec-current.startSec>=.055)out.push(current);current=null;lastHz=null;pending=[];};
    for(const f of frames){
        if(f.quality!=='valid'||!f.voiced||!f.frequencyHz){if(current&&f.supportEndSec-current.endSec>=.055)close();continue;}
        if(current&&f.supportStartSec-current.endSec>=.055)close();
        if(!current){current={startSec:f.supportStartSec,endSec:f.supportEndSec};lastHz=f.frequencyHz;continue;}
        if(lastHz!==null&&Math.abs(1200*Math.log2(f.frequencyHz/lastHz))>=75){
            pending.push(f);
            if(pending.length>=3&&pending.at(-1)!.supportEndSec-pending[0].supportStartSec>=.04){const start=pending[0].supportStartSec; if(start-current.startSec>=.055){current.endSec=Math.min(current.endSec,start);out.push(current);current={startSec:start,endSec:f.supportEndSec};}else current.endSec=f.supportEndSec;lastHz=f.frequencyHz;pending=[];}
        }else{pending=[];current.endSec=f.supportEndSec;lastHz=lastHz===null?f.frequencyHz:.9*lastHz+.1*f.frequencyHz;}
    }
    close();return splitAtAttacks(out,detectEnergyAttacks(frames));
}
/** Alignment monotone à coût temporel exclusivement. Les hypothèses de tempo
 * sont calculées sans consulter les hauteurs. Au moindre doute, pas de score. */
export function alignSegments(notes:readonly ReferenceNote[],segments:readonly Segment[]){
    const n=notes.length,m=segments.length;
    const ambiguous=():AlignmentAssignment[]=>notes.map(r=>({noteId:r.id,startSec:null,endSec:null,status:'ambiguous',confidence:null,timingErrorMs:null}));
    if(!n||!m||n*m>250000||n>1000||m>1000)return {assignments:ambiguous(),segments,scale:null,offset:null,warnings:['Alignement insuffisant ou trop volumineux. Choisir un passage court.']};
    const base=notes[0].startSec, span=notes[n-1].endSec-base, offset=segments[0].startSec, scale=(segments[m-1].endSec-offset)/span;
    if(!Number.isFinite(scale)||scale<.5||scale>2||Math.abs(n-m)>Math.max(2,n*.2))return {assignments:ambiguous(),segments,scale,offset,warnings:['Nombre d’attaques ou durée incompatible avec la référence.']};
    const cols=m+1,D=new Float64Array((n+1)*cols).fill(Infinity), R=new Float64Array(D.length).fill(Infinity), back=new Uint8Array(D.length);const gap=.8;
    const cost=(i:number,j:number)=>{const a=notes[i],b=segments[j],dur=(a.endSec-a.startSec)*scale, onset=Math.abs(b.startSec-(offset+(a.startSec-base)*scale));if(onset>Math.max(.22,dur*.85))return Infinity;return .65*Math.min(1,onset/Math.max(.1,dur))+.35*Math.min(1,Math.abs((b.endSec-b.startSec)-dur)/Math.max(.1,dur));};
    D[0]=0;
    for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){if(!i&&!j)continue;const k=i*cols+j;let v=Infinity,op=0;if(i&&j){v=D[k-cols-1]+cost(i-1,j-1);op=1;}if(i&&D[k-cols]+gap<v){v=D[k-cols]+gap;op=2;}if(j&&D[k-1]+gap<v){v=D[k-1]+gap;op=3;}D[k]=v;back[k]=op;}
    R[n*cols+m]=0;for(let i=n;i>=0;i--)for(let j=m;j>=0;j--){const k=i*cols+j;if(i===n&&j===m)continue;R[k]=Math.min(i<n&&j<m?cost(i,j)+R[k+cols+1]:Infinity,i<n?gap+R[k+cols]:Infinity,j<m?gap+R[k+1]:Infinity);}
    const optimum=D[n*cols+m];const assignments=ambiguous();let i=n,j=m;
    while(i||j){const op=back[i*cols+j];if(op===1){const ni=i-1,sj=j-1;let alt=Infinity;for(let q=0;q<=m;q++){alt=Math.min(alt,D[ni*cols+q]+gap+R[i*cols+q]);if(q<m&&q!==sj)alt=Math.min(alt,D[ni*cols+q]+cost(ni,q)+R[i*cols+q+1]);}const b=segments[sj];if(alt-optimum>=.15&&cost(ni,sj)<=.55)assignments[ni]={noteId:notes[ni].id,startSec:b.startSec,endSec:b.endSec,status:'matched',confidence:null,timingErrorMs:null};i--;j--;}else if(op===2){i--;}else if(op===3){j--;}else break;}
    // Missing notes are ambiguous, not confirmed deletions: segmentation can miss attacks.
    const warnings=['Alignement expérimental, tempo global estimé sans utiliser les hauteurs cibles. Les attaques non distinguées restent incertaines.'];
    return {assignments,segments,scale,offset,warnings};
}
export function evaluateFree(notes:readonly ReferenceNote[],frames:readonly PitchFrame[],config:ScoringConfig=DEFAULT_CONFIG){validateConfig(config);validateTimeline(notes,frames);const alignment=alignSegments(notes,segmentVoice(frames));return {...alignment,evaluations:notes.map((n,i)=>evaluateNote(n,frames,alignment.assignments[i],config))};}
