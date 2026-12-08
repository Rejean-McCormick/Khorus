"""Start an isolated server, no shared log handles or pipe-reader threads."""
import os, pathlib, subprocess, tempfile, time
from urllib.request import urlopen
ROOT=pathlib.Path(__file__).resolve().parents[1]
def start_server():
    node=subprocess.check_output(['node','-p','process.execPath'],cwd=ROOT,text=True,timeout=10).strip()
    directory=pathlib.Path(tempfile.mkdtemp(prefix='khorus-test-'))
    ready=directory/'ready.txt'
    try:
        child=subprocess.Popen([node,'tools/serve.mjs'],cwd=ROOT,env={**os.environ,'PORT':'0','KHORUS_TEST_READY':str(ready)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    except BaseException:
        directory.rmdir();raise
    child.khorus_log=ready # backwards-compatible test assertion; readiness file, not open log
    try:
        deadline=time.monotonic()+10
        while time.monotonic()<deadline:
            if child.poll() is not None:raise RuntimeError(f'Khorus server exited: {child.returncode}')
            if ready.exists():
                value=ready.read_text(encoding='utf-8').strip()
                if value.isdecimal():
                    port=int(value)
                    if not 1<=port<=65535:raise RuntimeError('Invalid bound port')
                    url=f'http://127.0.0.1:{port}/'
                    with urlopen(url,timeout=5) as res:
                        if res.status!=200 or child.poll() is not None:raise RuntimeError('Server not ready')
                    return child,url
            time.sleep(.05)
        raise RuntimeError('Khorus server startup timed out; run npm start to inspect errors.')
    except BaseException:
        stop_server(child);raise

def stop_server(child):
    if child.poll() is None:
        try:child.terminate()
        except ProcessLookupError:pass
        try:child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            try:child.kill()
            except ProcessLookupError:pass
            child.wait(timeout=5)
    ready=getattr(child,'khorus_log',None)
    if ready:
        deadline=time.monotonic()+3
        while True:
            try:ready.unlink(missing_ok=True);break
            except PermissionError:
                if time.monotonic()>=deadline:raise
                time.sleep(.1)
        try:ready.parent.rmdir()
        except FileNotFoundError:pass
