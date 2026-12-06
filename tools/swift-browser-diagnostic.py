"""Khorus v0.5 diagnostic: isolate native model confidence from browser integration.
Place in tools/. Requires built dist with ONNX Web and Python numpy/onnxruntime/playwright.
Does not change scoring thresholds. Returns nonzero on failed checks.
"""
import json
import math
import os
from pathlib import Path
import socket
import statistics
import subprocess
import time
from urllib.request import urlopen

import numpy as np
import onnxruntime as ort
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
for filename in ('dist/vendor/ort/ort.wasm.min.mjs', 'dist/models/swift-f0.onnx'):
    if not (ROOT / filename).is_file():
        raise SystemExit(f'Missing {filename}; run setup:swift and build first.')

# Use a fresh ephemeral port. If the child fails to bind, abort rather than test another server.
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
url = f'http://127.0.0.1:{port}/'
server = subprocess.Popen(['node', 'tools/serve.mjs'], cwd=ROOT,
                          env={**os.environ, 'PORT': str(port)})
try:
    for attempt in range(100):
        if server.poll() is not None:
            raise RuntimeError(f'Server exited: {server.returncode}')
        try:
            with urlopen(url, timeout=.4) as response:
                ready = response.status == 200
            if ready:
                time.sleep(.1)
                if server.poll() is not None:
                    raise RuntimeError('Server failed; refusing to test another process.')
                break
        except OSError:
            pass
        time.sleep(.1)
    else:
        raise RuntimeError('Server did not become ready')
    session = ort.InferenceSession(str(ROOT/'dist/models/swift-f0.onnx'),
                                   providers=['CPUExecutionProvider'])
    results = []
    with sync_playwright() as p:
        args = {'headless': True}
        if os.environ.get('CHROMIUM'):
            args['executable_path'] = os.environ['CHROMIUM']
        browser = p.chromium.launch(**args)
        try:
            page = browser.new_page()
            page.goto(url, wait_until='domcontentloaded')
            for kind, hz in [('sine', h) for h in (0, 110, 220, 440, 660)] + [('harmonic', h) for h in (110,220,440,660)]:
                # Both runtimes receive exactly the same Float32 samples.
                t = np.arange(32000, dtype=np.float64)/16000
                pcm = .2*np.sin(2*np.pi*hz*t)
                if kind == 'harmonic':
                    pcm += .10*np.sin(4*np.pi*hz*t)+.06*np.sin(6*np.pi*hz*t)+.03*np.sin(8*np.pi*hz*t)
                pcm = pcm.astype(np.float32)
                web = page.evaluate('''async samples => {
                  const {detectSwift}=await import('./swift-f0.js');
                  const frames=await detectSwift(Float32Array.from(samples),16000);
                  return frames.map(f=>({frequencyHz:f.frequencyHz, confidence:f.confidence, voiced:f.voiced, quality:f.quality}));
                }''', pcm.tolist())
                pitch, conf = session.run(['pitch','confidence'], {'audio':pcm[None,:],
                    'fmin':np.array(46.875,dtype=np.float32),'fmax':np.array(2093.75,dtype=np.float32)})
                pitch, conf = pitch[0], conf[0].copy()
                conf[np.max(np.abs(pcm.reshape(-1,256)),axis=1)<.001] = 0
                if len(web)!=125 or len(pitch)!=125 or len(conf)!=125:
                    raise RuntimeError(f'Unexpected frame counts: {len(web)}, {len(pitch)}, {len(conf)}')
                if not np.isfinite(conf).all():
                    raise RuntimeError('Native confidence contains non-finite values')
                center=range(15,110)
                wv=[i for i in center if web[i]['voiced']]
                nv=[i for i in center if conf[i]>=.5]
                both=set(wv)&set(nv)
                def errors(ids, getter):
                    return [abs(1200*math.log2(getter(i)/hz)) for i in ids] if hz else []
                we=errors(wv,lambda i:web[i]['frequencyHz'])
                ne=errors(nv,lambda i:float(pitch[i]))
                deltas=[abs(1200*math.log2(web[i]['frequencyHz']/float(pitch[i]))) for i in both]
                confidence_delta=max(abs(float(conf[i])-web[i]['confidence']) for i in range(125))
                mask_delta=sum(bool(web[i]['voiced']) != bool(conf[i]>=.5) for i in center)
                parity=confidence_delta<.02 and (not deltas or max(deltas)<5) and mask_delta==0
                web_median=statistics.median(we) if we else None
                native_median=statistics.median(ne) if ne else None
                # Same 80% coverage, 50-cent accuracy requirement as original smoke test.
                web_pass=(not any(f['voiced'] for f in web)) if not hz else (len(wv)>=76 and web_median is not None and web_median<=50)
                native_pass=(not np.any(conf>=.5)) if not hz else (len(nv)>=76 and native_median is not None and native_median<=50)
                row={'kind':kind,'hz':hz,'web_voiced':len(wv),'native_voiced':len(nv),'center_frames':95,
                     'web_median_error_cents':web_median,'native_median_error_cents':native_median,
                     'web_median_confidence':statistics.median(web[i]['confidence'] for i in center),
                     'native_median_confidence':float(np.median(conf[15:110])),
                     'max_confidence_delta':confidence_delta,'mask_disagreements':mask_delta,
                     'max_common_pitch_delta_cents':max(deltas) if deltas else None,
                     'parity_pass':bool(parity),'web_pass':bool(web_pass),'native_pass':bool(native_pass)}
                results.append(row)
                print(json.dumps(row,allow_nan=False),flush=True)
        finally:
            browser.close()
    report=ROOT/'swift-diagnostic-results.json'
    report.write_text(json.dumps(results,indent=2,allow_nan=False)+'\n',encoding='utf-8')
    print(f'Report: {report}')
    print('Parity failures:', [(r['kind'],r['hz']) for r in results if not r['parity_pass']])
    print('Browser acceptance failures:', [(r['kind'],r['hz']) for r in results if not r['web_pass']])
    print('Native acceptance failures:', [(r['kind'],r['hz']) for r in results if not r['native_pass']])
    raise SystemExit(0 if all(r['parity_pass'] and r['web_pass'] and r['native_pass'] for r in results) else 1)
finally:
    if server.poll() is None:
        server.terminate()
        try:
            server.wait(timeout=5)
        except subprocess.TimeoutExpired:
            server.kill(); server.wait()
