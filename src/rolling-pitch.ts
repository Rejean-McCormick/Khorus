import type {PitchFrame} from './contracts.js';
export const PRACTICE_WINDOW_SEC=8;
/** A display window only: capture time and hold evidence are never rebased. */
export function rollingWindow(elapsed:number){
 const now=Math.max(0,Number.isFinite(elapsed)?elapsed:0);
 const start=Math.max(0,now-PRACTICE_WINDOW_SEC*.8);
 return {start,end:start+PRACTICE_WINDOW_SEC,now};
}
/** Bound visual history independently from the scoring/hold tracker. */
export function appendRollingFrame(frames:PitchFrame[],frame:PitchFrame){
 frames.push(frame);
 const cutoff=frame.timeSec-PRACTICE_WINDOW_SEC;
 let n=0;while(n<frames.length&&frames[n].timeSec<cutoff)n++;
 if(n)frames.splice(0,n);
}
