import type {PitchFrame,ReferenceNote,ScoringConfig} from './contracts.js';
import {HoldTracker} from './wait.js';
import {pitchErrorCents,validateConfig,validateTimeline} from './scoring.js';
export type AttemptOutcome='mastered'|'timeout'|'skipped'|'stopped';
export interface CoachAttempt {noteId:string;attempt:number;outcome:AttemptOutcome;releaseObserved:boolean;}
export const COACH_VERSION='coach-hold-1';
/** One fresh capture per attempt. An observed low-energy unvoiced interval, not merely a
 * gap or an uncertain frame, is required for repeated pitches and the historical coach.
 * Solfege may instead prove a distinct new pitch after a mastered note. */
export class CoachSession {
 index=0; state:'ready'|'listening'|'guard'|'capturing'|'feedback'|'done'|'stopped'='ready';
 readonly attempts:CoachAttempt[]=[];readonly skippedIds:string[]=[]; private hold:HoldTracker|null=null; private releaseStart:number|null=null;private releaseEnd:number|null=null;private releaseEpoch:number|null=null; releaseObserved=false; private previousDistinctHz:number|null=null; private pitchChangeObserved=false;
 get waitingForRelease(){return !this.releaseObserved&&!this.pitchChangeObserved&&this.previousDistinctHz===null;}
 constructor(readonly notes:readonly ReferenceNote[],readonly config:ScoringConfig,readonly holdDuration=.3,readonly allowSkip=true){if(!Number.isFinite(holdDuration)||holdDuration<=0||holdDuration>2)throw Error('Durée de maintien invalide.');validateConfig(config);validateTimeline(notes,[]);if(!notes.length)throw Error('Séquence vide.');}
 get current(){return this.notes[this.index];}
 get attempt(){return this.attempts.filter(x=>x.noteId===this.current?.id).length+1;}
 begin(){if(this.state!=='ready'&&this.state!=='feedback')throw Error('Transition invalide.');this.state='listening';this.hold=null;this.releaseStart=this.releaseEnd=this.releaseEpoch=null;this.releaseObserved=this.attempts.length===0;this.previousDistinctHz=null;this.pitchChangeObserved=false;
  const last=this.attempts.at(-1),previous=this.notes[this.index-1];
  if(!this.allowSkip&&previous&&last?.outcome==='mastered'&&last.noteId===previous.id){const separation=pitchErrorCents(this.current.targetHz,previous.targetHz,this.config.octaveFree);if(separation!==null&&Math.abs(separation)>1e-6)this.previousDistinctHz=previous.targetHz;}
 }
 guard(){if(this.state!=='listening')throw Error('Transition invalide.');this.state='guard';}
 capture(){if(this.state!=='guard')throw Error('Transition invalide.');this.state='capturing';this.hold=new HoldTracker(this.current.targetHz,this.config,this.holdDuration);}
 push(f:PitchFrame){if(this.state!=='capturing'||f.supportEndSec<=0||!this.hold)return false;
  if(!this.releaseObserved&&!this.pitchChangeObserved){
   if(this.previousDistinctHz!==null&&f.quality==='valid'&&f.voiced&&f.frequencyHz!==null&&Number.isFinite(f.supportStartSec)&&Number.isFinite(f.supportEndSec)&&f.supportEndSec>Math.max(0,f.supportStartSec)){
    const old=pitchErrorCents(f.frequencyHz,this.previousDistinctHz,this.config.octaveFree),next=pitchErrorCents(f.frequencyHz,this.current.targetHz,this.config.octaveFree);
    if(old!==null&&next!==null&&Math.abs(old)>this.config.toleranceCents+1e-6&&Math.abs(next)<=this.config.toleranceCents+1e-6){this.pitchChangeObserved=true;return this.hold.push(f);}
   }
   if(f.quality!=='invalid'&&!f.voiced&&Number.isFinite(f.attackRms??f.rms)&&(f.attackRms??f.rms)<.004){const a=Math.max(0,f.supportStartSec);if(this.releaseEnd===null||a-this.releaseEnd>.005||a<this.releaseEnd-1e-6||f.epoch!==this.releaseEpoch)this.releaseStart=a;this.releaseEnd=f.supportEndSec;this.releaseEpoch=f.epoch;this.releaseObserved=this.releaseEnd-this.releaseStart!>=.08-1e-6;}else this.releaseStart=this.releaseEnd=null;return false;}
  return this.hold.push(f);
 }
 get heldSec(){return this.hold?.heldSec??0;}
 get mastered(){return !!this.hold?.mastered;}
 finish(outcome:AttemptOutcome){if(outcome==='skipped'&&!this.allowSkip)throw Error('La note doit être maîtrisée.');if(this.state!=='capturing'&&!(outcome==='stopped'&&['listening','guard','feedback'].includes(this.state)))throw Error('Transition invalide.');if(outcome==='mastered'&&!this.mastered)throw Error('Maintien non démontré.');const feedbackStop=this.state==='feedback';if(!feedbackStop)this.attempts.push({noteId:this.current.id,attempt:this.attempt,outcome,releaseObserved:this.releaseObserved});if(outcome==='stopped'){this.state='stopped';return;}if(outcome==='skipped')this.skippedIds.push(this.current.id);if(outcome==='mastered'||outcome==='skipped')this.advance();else this.state='feedback';}
 skip(){if(!this.allowSkip)throw Error('La note doit être maîtrisée.');if(this.state!=='feedback')throw Error('Passage invalide.');this.skippedIds.push(this.current.id);this.advance();}
 stop(){if(this.state==='done'||this.state==='stopped')return;if(this.state==='ready'){this.state='stopped';return;}this.finish('stopped');}
 private advance(){this.index++;this.state=this.index===this.notes.length?'done':'ready';}
 summary(){const first=this.attempts.filter(x=>x.attempt===1&&x.outcome==='mastered').length;const mastered=new Set(this.attempts.filter(x=>x.outcome==='mastered').map(x=>x.noteId)).size;return {expected:this.notes.length,first,mastered,attempts:this.attempts.length,advanced:this.index};}
}
