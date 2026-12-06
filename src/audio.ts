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
    async play(notes: ReferenceNote[], octave = 0) { const gen=this.generation,c = await this.open(); if(gen!==this.generation)throw Error('Lecture annulée.');this.stopPlayback(); const start = c.currentTime + .04; const ended:Promise<void>[]=[]; for (const n of notes) {
        const o = c.createOscillator(), g = c.createGain(), a = start + n.startSec, b = start + n.endSec;
        const dur = b - a;
        if (!(dur > 0))
            continue;
        const edge = Math.min(.035, dur / 3);
        o.type = 'sine';
        o.frequency.value = n.targetHz * 2 ** octave;
        g.gain.setValueAtTime(0, a);
        g.gain.linearRampToValueAtTime(.14, a + edge);
        g.gain.setValueAtTime(.14, b - edge);
        g.gain.linearRampToValueAtTime(0, b);
        o.connect(g).connect(c.destination);
        o.start(a);
        o.stop(b + .005);
        ended.push(new Promise<void>(resolve=>{o.onended = () => { o.disconnect(); g.disconnect(); this.voices = this.voices.filter(x => x !== o); resolve(); };}));
        this.voices.push(o);
    } return new Promise<void>(r=>{const done=()=>{if(this.playbackDone===done)this.playbackDone=null;r();};this.playbackDone=done;void Promise.all(ended).then(done);}); }
    stopPlayback() { this.playbackDone?.(); for (const v of this.voices) {
        try {
            v.stop();
        }
        catch { }
    } this.voices = []; }
    startCapture(lead = .2, finalDetector: 'pitchy'|'swift'='pitchy') { const c = this.context; if (!c || !this.source || !this.stream)
        throw Error('Microphone non préparé.'); if (this.recording)
        throw Error('Capture déjà en cours.'); this.frames = []; this.stopped = false; this.worker?.terminate(); const w = new Worker('./pitch-worker.js', { type: 'module' }); this.worker = w; this.finalDetector=finalDetector; w.postMessage({ type: 'init', rate: c.sampleRate, finalDetector }); this.origin = Math.round((c.currentTime + lead) * c.sampleRate) / c.sampleRate; this.recording = true; this.node = new AudioWorkletNode(c, 'khorus-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] }); w.onmessage = ({ data }) => { if (this.worker===w && data.type === 'frame' && !this.stopped) {
        const f = data.frame as PitchFrame;
        const shifted = { ...f, timeSec: f.timeSec - this.origin, supportStartSec: f.supportStartSec - this.origin, supportEndSec: f.supportEndSec - this.origin };
        this.frames.push(shifted);
        this.onFrame(shifted);
    }
    else if (this.worker===w && data.type === 'error')
        this.onError(data.message); }; w.onerror = () => {if(this.worker===w)this.onError('Erreur du worker audio.');}; this.node.port.onmessage = ({ data }) => { if (this.recording && data.type==='pcm')
        w.postMessage({ type: 'pcm', ...data }, [data.pcm.buffer]); }; this.source.connect(this.node); this.node.connect(c.destination); return this.origin; }
    elapsed() { return (this.context?.currentTime || 0) - this.origin; }
    async finish() {
        const node=this.node,w=this.worker;const gen=this.generation;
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
    cancel() { this.generation++;this.abortJob?.();this.abortJob=null;this.stopPlayback(); this.recording = false; this.stopped = true; this.node?.disconnect();this.node?.port.close(); this.node = null; this.worker?.terminate(); this.worker = null; this.releaseMic(); }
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
