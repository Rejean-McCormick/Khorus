class KhorusCapture extends AudioWorkletProcessor {
 constructor(){super();this.buffer=new Float32Array(1024);this.n=0;this.first=0;this.expected=null;this.stopped=false;this.port.onmessage=({data})=>{if(data.type==='stop'){this.stopped=true;this.flush();this.port.postMessage({type:'stopped'});}};}
 flush(){if(!this.n)return;const pcm=this.n===this.buffer.length?this.buffer:this.buffer.slice(0,this.n);this.port.postMessage({type:'pcm',firstSampleIndex:this.first,pcm},[pcm.buffer]);this.buffer=new Float32Array(1024);this.n=0;}
 process(inputs,outputs){const input=inputs[0]?.[0];if(input&&!this.stopped){if(this.expected!==null&&currentFrame!==this.expected)this.flush();this.expected=currentFrame+input.length;for(let i=0;i<input.length;i++){if(!this.n)this.first=currentFrame+i;this.buffer[this.n++]=input[i];if(this.n===this.buffer.length)this.flush();}}for(const channel of outputs[0]||[])channel.fill(0);return true;}
}
registerProcessor('khorus-capture',KhorusCapture);
