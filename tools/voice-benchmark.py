"""Optional offline benchmark. Requires numpy, parselmouth (praat-parselmouth), ffmpeg, Node 22.
No source audio or per-frame pitch exported. Real recordings are unannotated, so agreement is NOT accuracy.
Usage: python tools/voice-benchmark.py [private-audio.mp3 ...] > local-bench.json
"""
import sys, subprocess, json, time, pathlib, platform
import numpy as np
import parselmouth
ROOT=pathlib.Path(__file__).resolve().parents[1]
RATE=48000

def analyze(x):
    out=json.loads(subprocess.check_output(['node','tools/pitch-file.mjs',str(RATE)],input=np.asarray(x,dtype='<f4').tobytes(),cwd=ROOT))
    t=time.perf_counter();p=parselmouth.Sound(x.astype('float64'),sampling_frequency=RATE).to_pitch_ac(time_step=.016,pitch_floor=65,pitch_ceiling=1200);ms=(time.perf_counter()-t)*1000
    f=out['frames'];pt=np.array([a['timeSec'] for a in f]);ph=np.array([a['frequencyHz'] if a['frequencyHz'] is not None else np.nan for a in f]);q=p.selected_array['frequency'];qt=p.xs();indices=np.clip(np.searchsorted(qt,pt),0,len(qt)-1);prev=np.maximum(indices-1,0);indices=np.where(abs(qt[prev]-pt)<abs(qt[indices]-pt),prev,indices);qh=np.where((abs(qt[indices]-pt)<=.012)&(q[indices]>0),q[indices],np.nan)
    return pt,ph,qh,out['computeMs'],ms

def metrics(h,truth):
    ok=np.isfinite(h);err=1200*np.log2(h[ok]/truth[ok]);return {'frames':int(len(h)),'voiced':int(ok.sum()),'median_abs_cents':round(float(np.median(abs(err))),3) if len(err) else None,'p95_abs_cents':round(float(np.percentile(abs(err),95)),3) if len(err) else None,'within_50c_all_frames':round(float(np.sum(abs(err)<=50)/len(h)),4),'within_50c_octave_free_all_frames':round(float(np.sum(abs((err+600)%1200-600)<=50)/len(h)),4)}

def synthetic():
    rows=[];t=np.arange(RATE*2)/RATE;rng=np.random.default_rng(42)
    for hz in [110,220,440,660]:
        for kind in ['sine','harmonics','dominant_second','noise_10db','vibrato']:
            f=np.full(len(t),hz,dtype=float);phase=2*np.pi*np.cumsum(f)/RATE
            if kind=='vibrato':f=hz*2**((35*np.sin(2*np.pi*5*t))/1200);phase=2*np.pi*np.cumsum(f)/RATE
            x=.2*np.sin(phase)
            if kind=='harmonics':x+=.12*np.sin(2*phase)+.08*np.sin(3*phase)
            if kind=='dominant_second':x=.03*np.sin(phase)+.2*np.sin(2*phase)
            if kind=='noise_10db':x+=rng.normal(0,np.sqrt(np.mean(x*x)/10),len(t))
            pt,ph,qh,pm,qm=analyze(x);truth=np.interp(pt,t,f);rows.append({'hz':hz,'case':kind,'pitchy':metrics(ph,truth),'praat':metrics(qh,truth),'pitchy_compute_ms':round(pm,2),'praat_compute_ms':round(qm,2)})
    for kind,x in [('silence',np.zeros(RATE*2)),('white_noise',rng.normal(0,.05,RATE*2))]:
        pt,ph,qh,pm,qm=analyze(x);rows.append({'case':kind,'pitchy_voiced':int(np.isfinite(ph).sum()),'praat_voiced':int(np.isfinite(qh).sum()),'frames':len(pt)})
    return rows

def real(path,index):
    b=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',path,'-t','600','-ac','1','-ar',str(RATE),'-f','f32le','-'],stderr=subprocess.PIPE);x=np.frombuffer(b,dtype='<f4');pt,ph,qh,pm,qm=analyze(x);both=np.isfinite(ph)&np.isfinite(qh);d=1200*np.log2(ph[both]/qh[both]);return {'recording':index,'duration_sec':round(len(x)/RATE,3),'frames':len(pt),'pitchy_voiced':int(np.isfinite(ph).sum()),'praat_voiced':int(np.isfinite(qh).sum()),'joint_voiced':int(both.sum()),'joint_within_50c':round(float(np.mean(abs(d)<=50)),4) if len(d) else None,'joint_within_50c_octave_free':round(float(np.mean(abs((d+600)%1200-600)<=50)),4) if len(d) else None,'pitchy_compute_ms':round(pm,2),'praat_compute_ms':round(qm,2)}
if __name__=='__main__':
    result={'environment':{'python':sys.version.split()[0],'numpy':np.__version__,'praat':parselmouth.__version__,'platform':platform.system(),'node':subprocess.check_output(['node','--version'],text=True).strip()},'synthetic':synthetic(),'private_unannotated':[real(p,i+1) for i,p in enumerate(sys.argv[1:])],'warning':'Inter-detector agreement on unannotated voices does not measure true F0 or note accuracy. No musical score computed.'};print(json.dumps(result,indent=2,allow_nan=False))
