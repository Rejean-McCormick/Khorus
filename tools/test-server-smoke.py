"""Exercise real server shutdown after success and exception, without Playwright."""
import time
from test_server import start_server,stop_server
servers=[]
try:
    a,url_a=start_server();servers.append(a)
    b,url_b=start_server();servers.append(b)
    assert url_a!=url_b
    assert a.poll() is None and b.poll() is None
    start=time.monotonic()
    try: raise AssertionError('intentional test failure')
    except AssertionError: pass
    finally: stop_server(a)
    assert a.poll() is not None and b.poll() is None
    assert time.monotonic()-start<11
    assert not a.khorus_log.exists()
    print('PASS isolated ports and bounded shutdown after failure')
finally:
    for s in servers: stop_server(s)
assert all(s.poll() is not None for s in servers)
print('PASS both child processes stopped; cleanup idempotent')
