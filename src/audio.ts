import {VoiceReplay,backingPlan} from './transport.js';
import type { PitchFrame, ReferenceNote } from './contracts.js';
export const DETECTOR = 'pitchy-snapshot-fft-khorus-2';
export class AudioEngine {
    context: AudioContext | null = null;
    stream: MediaStream | null = null;
    node: AudioWorkletNode | null = null;
    worker: Worker | null = null;
    source: MediaStreamAudioSourceNode | null = null;
    frames: PitchFrame[] = [];
    origin = 0;
    onFrame: (f: PitchFrame) => void = () => { };
    onError: (s: string) => void = () => { };
    private voices: OscillatorNode[] = [];
    private recording = false;
    private backing: AudioBufferSourceNode|null=null;
    private replay: VoiceReplay|null=null;
    async loadBacking(file:File){if(file.size>60000000)throw Error('Accompagnement trop volumineux.');const c=await this.open();const b=await c.decodeAudioData(await file.arrayBuffer());if(b.duration>600)throw Error('Accompagnement trop long.');return b;}
    scheduleBacking(b:AudioBuffer,offset:number,span:number,speed:number,volume=.45){const c=this.context;if(!c||!this.recording||this.origin<=c.currentTime)throw Error('Transport non prêt.');const plan=backingPlan(b.duration,offset,span,speed);const n=c.createBufferSource(),g=c.createGain();n.buffer=b;g.gain.value=volume;n.connect(g).connect(c.destination);this.backing=n;n.onended=()=>{n.disconnect();g.disconnect();if(this.backing===n)this.backing=null;};n.start(this.origin,plan.offset,plan.duration);}
    stopBacking(){const n=this.backing;this.backing=null;if(n)try{n.stop();}catch{}}
    takeReplay(cutoff:number){const r=this.replay;this.replay=null;return r?.takeDetailed(Math.round(this.origin*r.rate),Math.round((this.origin+cutoff)*r.rate))??null;}
    private finalDetector: 'pitchy'|'swift'='pitchy';
    private stopped = false;
    private generation=0;
    private abortJob: (()=>void)|null=null;
    private playbackDone: (()=>void)|null=null;
    async open() { if (!this.context || this.context.state === 'closed')
        this.context = new AudioContext(); await this.context.resume(); return this.context; }
    async mic() {
        const gen=++this.generation,ctx=await this.open();
        if(gen!==this.generation)throw Error('Microphone annulé.');
        if(!navigator.mediaDevices?.getUserMedia)throw Error('Microphone indisponible. Utiliser localhost ou HTTPS.');
        if(this.stream?.getAudioTracks().some(t=>t.readyState==='live'))return;
        const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,autoGainControl:false,noiseSuppression:false}});
        try{
            if(gen!==this.generation)throw Error('Microphone annulé.');
            await ctx.audioWorklet.addModule('./capture-worklet.js');
            if(gen!==this.generation)throw Error('Microphone annulé.');
            this.source=ctx.createMediaStreamSource(stream);this.stream=stream;
            for(const track of stream.getTracks())track.addEventListener('ended',()=>{if(this.stream===stream)this.onError('Le microphone a été déconnecté.');});
        }catch(e){stream.getTracks().forEach(t=>t.stop());throw e;}
    }
    async play(notes: ReferenceNote[], octave = 0, onScheduled?: (clock: AudioContext, start: number) => void, clicks:readonly number[] = []) { const gen=this.generation,c = await this.open(); if(gen!==this.generation)throw Error('Lecture annulée.');this.stopPlayback(); const start=c.currentTime+.04; const done=this.scheduleNotes(notes,octave,start,.14,clicks); onScheduled?.(c,start); return done; }
    scheduleGuide(notes:ReferenceNote[],octave:number,volume:number){const c=this.context;if(!c||!this.recording||this.origin<=c.currentTime)throw Error('Transport non prêt.');this.stopPlayback();void this.scheduleNotes(notes,octave,this.origin,.14*volume);}
    private scheduleNotes(notes:ReferenceNote[],octave:number,start:number,volume:number,clicks:readonly number[]=[]){const c=this.context!;const ended:Promise<void>[]=[]; for (const n of notes) {
        const o = c.createOscillator(), g = c.createGain(), a = start + n.startSec, b = start + n.endSec;
        const dur = b - a;
        if (!(dur > 0))
            continue;
        const edge = Math.min(.035, dur / 3);
        o.type = 'sine';
        o.frequency.value = n.targetHz * 2 ** octave;
        g.gain.setValueAtTime(0, a);
        g.gain.linearRampToValueAtTime(volume, a + edge);
        g.gain.setValueAtTime(volume, b - edge);
        g.gain.linearRampToValueAtTime(0, b);
        o.connect(g).connect(c.destination);
        o.start(a);
        o.stop(b + .005);
        ended.push(new Promise<void>(resolve=>{o.onended = () => { o.disconnect(); g.disconnect(); this.voices = this.voices.filter(x => x !== o); resolve(); };}));
        this.voices.push(o);
    } const end=notes.at(-1)?.endSec??0;
    for(const t of clicks){if(!Number.isFinite(t)||t<0||t>=end)continue;const a=start+t,b=start+Math.min(t+.045,end),o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=1100;g.gain.setValueAtTime(0,a);g.gain.linearRampToValueAtTime(.045,Math.min(a+.004,b));g.gain.linearRampToValueAtTime(0,b);o.connect(g).connect(c.destination);o.start(a);o.stop(b);ended.push(new Promise<void>(resolve=>{o.onended=()=>{o.disconnect();g.disconnect();this.voices=this.voices.filter(x=>x!==o);resolve();};}));this.voices.push(o);}
    return new Promise<void>(r=>{const done=()=>{if(this.playbackDone===done)this.playbackDone=null;r();};this.playbackDone=done;void Promise.all(ended).then(done);}); }
    stopPlayback() { this.playbackDone?.(); for (const v of this.voices) {
        try {
            v.stop();
        }
        catch { }
    } this.voices = []; }
    startCapture(lead = .2, finalDetector: 'pitchy'|'swift'='pitchy', keepVoice=false, retainFrames=true, captureMode:'default'|'range'='default') { const c = this.context; if (!c || !this.source || !this.stream)
        throw Error('Microphone non préparé.'); if (this.recording)
        throw Error('Capture déjà en cours.'); this.replay?.clear();this.replay=keepVoice?new VoiceReplay(c.sampleRate):null;this.frames = []; this.stopped = false; this.worker?.terminate(); const w = new Worker('./pitch-worker.js', { type: 'module' }); this.worker = w; this.finalDetector=finalDetector; w.postMessage({ type: 'init', rate: c.sampleRate, finalDetector, captureMode }); this.origin = Math.round((c.currentTime + lead) * c.sampleRate) / c.sampleRate; this.recording = true; this.node = new AudioWorkletNode(c, 'khorus-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }); w.onmessage = ({ data }) => { if (this.worker===w && data.type === 'frame' && !this.stopped) {
        const f = data.frame as PitchFrame;
        const shifted = { ...f, timeSec: f.timeSec - this.origin, supportStartSec: f.supportStartSec - this.origin, supportEndSec: f.supportEndSec - this.origin };
        if(retainFrames)this.frames.push(shifted);
        this.onFrame(shifted);
    }
    else if (this.worker===w && data.type === 'error')
        this.onError(data.message); }; w.onerror = () => {if(this.worker===w)this.onError('Erreur du worker audio.');}; this.node.port.onmessage = ({ data }) => { if (this.recording && data.type==='pcm'){this.replay?.push(data.pcm,data.firstSampleIndex);
        w.postMessage({ type: 'pcm', ...data }, [data.pcm.buffer]);} }; this.source.connect(this.node); this.node.connect(c.destination); return this.origin; }
    elapsed() { return (this.context?.currentTime || 0) - this.origin; }
    async finish() {
        this.stopBacking();this.stopPlayback();const node=this.node,w=this.worker;const gen=this.generation;
        const ack=(target:MessagePort|Worker, type:string, request:string, timeout=4000)=>new Promise<{frames?:PitchFrame[]}>((resolve,reject)=>{
            const cleanup=()=>{clearTimeout(timer);target.removeEventListener('message',handler as EventListener);if(this.abortJob===abort)this.abortJob=null;};
            const abort=()=>{cleanup();reject(Error('Capture annulée.'));};
            const handler=(e:MessageEvent)=>{if(e.data.type===type){cleanup();resolve(e.data);}else if(e.data.type==='error'){cleanup();reject(Error(e.data.message));}};
            const timer=setTimeout(()=>{cleanup();reject(Error('Vidage audio incomplet : aucune note finale enregistrée.'));},timeout);
            this.abortJob=abort;target.addEventListener('message',handler as EventListener);target.postMessage({type:request});
        });
        try{
            if(node)await ack(node.port,'stopped','stop');
            if(gen!==this.generation)throw Error('Capture annulée.');
            this.recording=false;
            // Release the physical microphone before potentially slow neural inference.
            node?.disconnect();if(node&&this.source)try{this.source.disconnect(node);}catch{}this.releaseMic();
            const result=w?await ack(w,'finished','finish',this.finalDetector==='swift'?120000:4000):undefined;
            if(gen!==this.generation)throw Error('Capture annulée.');
            if(this.finalDetector==='swift'){if(!result?.frames)throw Error('Résultat SwiftF0 absent ; aucun score de substitution.');return result.frames.map(f=>({...f,timeSec:f.timeSec-this.origin,supportStartSec:f.supportStartSec-this.origin,supportEndSec:f.supportEndSec-this.origin}));}
            return [...this.frames];
        }finally{if(gen===this.generation){this.recording=false;this.stopped=true;node?.disconnect();if(node&&this.source)try{this.source.disconnect(node);}catch{}node?.port.close();w?.terminate();this.node=null;this.worker=null;this.releaseMic();}}
    }
    releaseMic() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.source?.disconnect(); this.source = null; }
    cancel() { this.stopBacking();this.replay?.clear();this.replay=null;this.generation++;this.abortJob?.();this.abortJob=null;this.stopPlayback(); this.recording = false; this.stopped = true; this.node?.disconnect();this.node?.port.close(); this.node = null; this.worker?.terminate(); this.worker = null; this.releaseMic(); }
    async analyzeFile(file: File, detector: 'pitchy'|'swift'='pitchy') {
        if(file.size>60000000)throw Error('Audio trop volumineux (60 Mo max).');
        const gen=++this.generation,c=await this.open(),buf=await c.decodeAudioData(await file.arrayBuffer());
        if(gen!==this.generation)throw Error('Analyse annulée.');
        if(buf.duration>600)throw Error('Audio trop long (10 minutes max).');
        const pcm=new Float32Array(buf.length);for(let ch=0;ch<buf.numberOfChannels;ch++){const b=buf.getChannelData(ch);for(let i=0;i<b.length;i++)pcm[i]+=b[i]/buf.numberOfChannels;}
        return new Promise<{frames:PitchFrame[];duration:number}>((resolve,reject)=>{
            const w=new Worker('./pitch-worker.js',{type:'module'});this.worker=w;
            const cleanup=()=>{clearTimeout(timer);w.terminate();if(this.worker===w)this.worker=null;if(this.abortJob===abort)this.abortJob=null;};
            const fail=(e:Error)=>{cleanup();reject(e);};const abort=()=>fail(Error('Analyse annulée.'));
            const timer=setTimeout(()=>fail(Error('Délai d’analyse dépassé.')),120000);this.abortJob=abort;
            w.onmessage=({data})=>{if(data.type==='offline'){cleanup();resolve({frames:data.frames,duration:buf.duration});}else if(data.type==='error')fail(Error(data.message));};w.onerror=()=>fail(Error('Analyse audio échouée.'));
            w.postMessage({type:'offline',pcm,rate:buf.sampleRate,detector},[pcm.buffer]);
        });
    }
}
