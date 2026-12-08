"""Local endpoint smoke; synthetic files only, no real pack exposed."""
import tempfile,os,pathlib,json
from urllib.request import urlopen,Request
from urllib.error import HTTPError
from test_server import start_server,stop_server
with tempfile.TemporaryDirectory() as d:
    p=pathlib.Path(d); (p/'enabled').touch(); (p/'Khorus-Catholic-v0.1.0.khoruspack').write_text('fixture',encoding='utf-8');(p/'other.khoruspack').write_text('private')
    old=os.environ.get('KHORUS_LOCAL_PACK_DIR');os.environ['KHORUS_LOCAL_PACK_DIR']=d
    server,url=start_server()
    try:
        endpoint=url+'__local-catholic-packs'
        with urlopen(endpoint) as r:
            assert json.load(r)==['fixture'];assert r.headers['Cache-Control']=='no-store'
        for headers in [{'Host':'attacker.example'},{'Origin':'http://attacker.example'},{'Sec-Fetch-Site':'cross-site'}]:
            try: urlopen(Request(endpoint,headers=headers));raise AssertionError('not refused')
            except HTTPError as e: assert e.code==403
        (p/'enabled').unlink()
        with urlopen(endpoint) as r: assert json.load(r)==[]
        print('PASS local pack allowlist, no-store, cross-origin refusal, disable marker')
    finally:
        stop_server(server)
        if old is None:os.environ.pop('KHORUS_LOCAL_PACK_DIR',None)
        else:os.environ['KHORUS_LOCAL_PACK_DIR']=old
