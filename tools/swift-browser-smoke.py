"""Actual ONNX inference in Chromium, not a fake runtime.
Install npm runtime via README, build, pip install playwright, install Chromium.
Optionally pip install numpy onnxruntime for parity at 16 kHz.
"""
import os, pathlib, subprocess, time, json, math, statistics
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
if not (root/'dist/vendor/ort/ort.wasm.min.mjs').exists():
    raise SystemExit('ONNX Runtime absent dans dist/. Exécuter setup:swift puis build.')
server=subprocess.Popen(['node','tools/serve.mjs'],cwd=root,env={**os.environ,'PORT':'4175'})
try:
    time.sleep(.5)
    with sync_playwright() as p:
        args={'headless':True}
        if os.environ.get('CHROMIUM'): args['executable_path']=os.environ['CHROMIUM']
        browser=p.chromium.launch(**args)
        page=browser.new_page(); page.goto('http://127.0.0.1:4175/')
        data=page.evaluate('''async () => {
          const {detectSwift}=await import('./swift-f0.js');
          const results=[];
          for(const hz of [0,110,220,440,660]) {
            const pcm=Float32Array.from({length:32000},(_,i)=>.2*Math.sin(2*Math.PI*hz*i/16000));
            const t=performance.now();const frames=await detectSwift(pcm,16000);
            results.push({hz,elapsedMs:performance.now()-t,frames:frames.map(f=>({frequencyHz:f.frequencyHz,confidence:f.confidence,voiced:f.voiced,quality:f.quality}))});
          }return results;
        }''')
        browser.close()
    for row in data:
        hz=row['hz']; frames=row['frames']; assert len(frames)==125
        if hz==0: assert not any(f['voiced'] for f in frames), 'silence voiced'
        else:
            center=frames[15:-15];errors=[abs(1200*math.log2(f['frequencyHz']/hz)) for f in center if f['voiced']]
            assert len(errors)>=.8*len(center), f'insufficient voiced coverage {hz}'
            assert statistics.median(errors)<=50, f'median error >50 cents {hz}'
            print(f'{hz} Hz: median error {statistics.median(errors):.2f} cents, {len(errors)}/{len(center)} voiced')
    try:
        import numpy as np, onnxruntime as ort
    except ImportError:
        print('Parité Python non exécutée : installer numpy onnxruntime.');raise SystemExit(0)
    s=ort.InferenceSession(str(root/'dist/models/swift-f0.onnx'),providers=['CPUExecutionProvider'])
    for row in data:
        hz=row['hz'];pcm=(.2*np.sin(2*np.pi*hz*np.arange(32000)/16000)).astype(np.float32)
        pitch,conf=s.run(['pitch','confidence'],{'audio':pcm[None,:],'fmin':np.array(46.875,dtype=np.float32),'fmax':np.array(2093.75,dtype=np.float32)})
        conf=conf[0].copy();conf[np.max(np.abs(pcm.reshape(-1,256)),axis=1)<.001]=0
        assert len(conf)==len(row['frames']);deltas=[]
        for i,f in enumerate(row['frames']):
            assert abs(float(conf[i])-f['confidence'])<.02,(hz,i,'confidence divergence')
            if f['voiced'] and conf[i]>=.5:deltas.append(abs(1200*math.log2(float(pitch[0,i])/f['frequencyHz'])))
        if deltas:assert max(deltas)<5,(hz,max(deltas),'pitch divergence')
    print('PASS: parité CPU Python / WASM Web à 16 kHz sur signaux synthétiques.')
finally:
    server.terminate();server.wait(timeout=5)
