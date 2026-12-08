import type { PitchFrame, ScoringConfig } from './contracts.js';
import { pitchErrorCents } from './scoring.js';
/** Un maintien continu est requis. Le compteur est réinitialisé sur un trou,
 * une fréquence hors seuil, du silence ou un signal non valide. */
export class HoldTracker {
    start:number|null=null; end:number|null=null; mastered=false; private epoch:number|null=null;
    constructor(readonly targetHz:number,readonly config:ScoringConfig,readonly duration=.3){if(!Number.isFinite(duration)||duration<=0)throw Error('Durée de maintien invalide.');}
    get heldSec(){return this.start===null||this.end===null?0:Math.min(this.duration,Math.max(0,this.end-this.start));}
    push(f:PitchFrame){if(this.mastered)return true;const e=f.frequencyHz===null?null:pitchErrorCents(f.frequencyHz,this.targetHz,this.config.octaveFree);
        if(f.quality!=='valid'||!f.voiced||e===null||Math.abs(e)>this.config.toleranceCents+1e-6||!Number.isFinite(f.supportStartSec)||!Number.isFinite(f.supportEndSec)||f.supportEndSec<=Math.max(0,f.supportStartSec)){this.start=this.end=null;return false;}
        const a=Math.max(0,f.supportStartSec);if(this.end===null||a-this.end>.005||this.epoch!==f.epoch||a<this.end-1e-6)this.start=a;this.end=f.supportEndSec;this.epoch=f.epoch;this.mastered=this.end-this.start!>=this.duration-1e-6;return this.mastered;}
}
