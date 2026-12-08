"""Private local three-detector benchmark; no scores, no audio or frame export.
Requires ffmpeg, numpy, praat-parselmouth, onnxruntime. Input recordings optional.
All detectors receive same decoded 16 kHz PCM; nearest centers within 12 ms.
Native SwiftF0 measured here; browser parity is tested separately.
"""
import argparse, json, pathlib, subprocess, time, hashlib
import numpy as np
import parselmouth
import onnxruntime as ort
ROOT=pathlib.Path(__file__).resolve().parents[1]; RATE=16000; HOP=256
MODEL=ROOT/'public/models/swift-f0.onnx'

def nearest(t,h,grid):
    if not len(t): return np.full(len(grid),np.nan)
    j=np.clip(np.searchsorted(t,grid),0,len(t)-1);p=np.maximum(j-1,0);j=np.where(abs(t[p]-grid)<abs(t[j]-grid),p,j)
    return np.where(abs(t[j]-grid)<=.012,h[j],np.nan)

def compare(a,b):
    valid=np.isfinite(a)&np.isfinite(b);d=1200*np.log2(a[valid]/b[valid]);n=len(d)
    return {'joint_voiced':int(n),'strict_within_50_ratio':float(np.mean(abs(d)<=50)) if n else None,'octave_free_within_50_ratio':float(np.mean(abs((d+600)%1200-600)<=50)) if n else None,'median_abs_cents':float(np.median(abs(d))) if n else None}

def measure(x,session):
    x=np.asarray(x,dtype='<f4');n=len(x)//HOP
    if n<10: raise ValueError('Audio too short')
    # Use the same block context and threshold as the shipped SwiftF0 adapter.
    h=[];t0=time.perf_counter()
    for start in range(0,n,1875):
        end=min(start+1875,n);left=max(0,start-11);window=x[left*HOP:(end+10)*HOP if end<n else len(x)]
        p,c=session.run(['pitch','confidence'],{'audio':window[None,:],'fmin':np.array(46.875,dtype=np.float32),'fmax':np.array(2093.75,dtype=np.float32)})
        for i in range(start,end):
            block=x[i*HOP:(i+1)*HOP];hz=float(p[0,i-left]);conf=float(c[0,i-left]);valid=np.max(abs(block))>=.001 and np.mean(abs(block)>=.999)<.01 and conf>=.5 and 46.875<=hz<=2093.75
            h.append(hz if valid else np.nan)
    swift_ms=(time.perf_counter()-t0)*1000
    grid=np.arange(n)*HOP/RATE;swift=np.array(h)
    out=json.loads(subprocess.check_output(['node','tools/pitch-file.mjs',str(RATE)],input=x.tobytes(),cwd=ROOT));f=out['frames'];pitchy=nearest(np.array([v['timeSec'] for v in f]),np.array([v['frequencyHz'] if v['voiced'] and v['quality']=='valid' else np.nan for v in f]),grid)
    t0=time.perf_counter();praat_obj=parselmouth.Sound(x.astype('float64'),sampling_frequency=RATE).to_pitch_ac(time_step=.016,pitch_floor=65,pitch_ceiling=1200);praat_ms=(time.perf_counter()-t0)*1000;v=praat_obj.selected_array['frequency'];praat=nearest(praat_obj.xs(),np.where(v>0,v,np.nan),grid)
    engines={'pitchy':pitchy,'swift_native':swift,'praat':praat};return {'duration_sec':len(x)/RATE,'frames':n,'voiced':{k:int(np.isfinite(v).sum()) for k,v in engines.items()},'compute_ms':{'pitchy':out['computeMs'],'swift_native':swift_ms,'praat':praat_ms},'agreement':{a+'__'+b:compare(engines[a],engines[b]) for a,b in [('pitchy','swift_native'),('pitchy','praat'),('swift_native','praat')]}}

def main():
    ap=argparse.ArgumentParser();ap.add_argument('recordings',nargs='*');ap.add_argument('--output',default='local-bench-three.json');args=ap.parse_args();s=ort.InferenceSession(str(MODEL),providers=['CPUExecutionProvider']);rows=[];t=np.arange(RATE*2)/RATE
    for hz in [110,220,440,660]:
        for kind in ['sine','harmonic']:
            x=.2*np.sin(2*np.pi*hz*t)
            if kind=='harmonic': x+=.1*np.sin(4*np.pi*hz*t)+.06*np.sin(6*np.pi*hz*t)
            rows.append({'kind':kind,'hz':hz,**measure(x,s)})
    private=[]
    for i,path in enumerate(args.recordings):
        x=np.frombuffer(subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',path,'-t','600','-ac','1','-ar',str(RATE),'-f','f32le','-']),dtype='<f4');private.append({'recording':i+1,**measure(x,s)})
    result={'model_sha256':hashlib.sha256(MODEL.read_bytes()).hexdigest(),'onnxruntime':ort.__version__,'sample_rate':RATE,'warning':'Agreement is not ground truth or song accuracy; synthetic rows here are also agreement metrics. No frame-level data or filenames stored.','synthetic':rows,'private_unannotated':private};pathlib.Path(args.output).write_text(json.dumps(result,indent=2,allow_nan=False)+'\n');print('Report:',args.output)
if __name__=='__main__':main()
