import type {PitchFrame} from './contracts.js';
import {pitchErrorCents,validateTimeline} from './scoring.js';
export interface DetectorAgreement {version:'overlap-agreement-1';pitchyVoicedSec:number;swiftVoicedSec:number;bothVoicedSec:number;strictWithin50Sec:number;octaveWithin50Sec:number;strictRatio:number|null;octaveRatio:number|null;}
/** Diagnostic only. Integrate disjoint frame supports by overlap, never use the
 * target or choose the detector giving the higher score. */
export function detectorAgreement(pitchy:readonly PitchFrame[],swift:readonly PitchFrame[],start:number,end:number):DetectorAgreement{
 if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start)throw Error('Fenêtre de comparaison invalide.');validateTimeline([],pitchy);validateTimeline([],swift);
 const valid=(f:PitchFrame)=>f.quality==='valid'&&f.voiced&&f.frequencyHz!==null;
 const coverage=(fs:readonly PitchFrame[])=>fs.reduce((sum,f)=>sum+(valid(f)?Math.max(0,Math.min(end,f.supportEndSec)-Math.max(start,f.supportStartSec)):0),0);
 let i=0,j=0,both=0,strict=0,octave=0;
 while(i<pitchy.length&&j<swift.length){const a=pitchy[i],b=swift[j],w=Math.max(0,Math.min(end,a.supportEndSec,b.supportEndSec)-Math.max(start,a.supportStartSec,b.supportStartSec));if(w&&valid(a)&&valid(b)){both+=w;if(Math.abs(pitchErrorCents(a.frequencyHz!,b.frequencyHz!,false)!)<=50+1e-6)strict+=w;if(Math.abs(pitchErrorCents(a.frequencyHz!,b.frequencyHz!,true)!)<=50+1e-6)octave+=w;}if(a.supportEndSec<=b.supportEndSec)i++;else j++;}
 return {version:'overlap-agreement-1',pitchyVoicedSec:coverage(pitchy),swiftVoicedSec:coverage(swift),bothVoicedSec:both,strictWithin50Sec:strict,octaveWithin50Sec:octave,strictRatio:both?strict/both:null,octaveRatio:both?octave/both:null};
}
