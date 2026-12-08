"""Synthetic Catholic pack: startup import and persistence, without real lyrics."""
import json, os, pathlib, tempfile
from playwright.sync_api import sync_playwright, expect
from test_server import start_server, stop_server

def pack(id):
    return {'format':'khorus-repertoire','schemaVersion':1,'id':id,'title':id,'version':'1','songs':[{'id':'test','title':'Chant test '+id,'source':'Synthetic','rights':'Test','description':'Test','notes':[{'midi':60,'beat':0,'duration':1,'lyric':'la'}],'tempos':[{'beat':0,'bpm':100}]}]}
with tempfile.TemporaryDirectory() as d:
    folder=pathlib.Path(d);(folder/'enabled').touch()
    for filename,id in [('Khorus-Catholic-v0.1.0.khoruspack','catholic'),('Khorus-Catholic-collecte01-prive.khoruspack','catholic-collecte01-prive')]:
        (folder/filename).write_text(json.dumps(pack(id)),encoding='utf8')
    old=os.environ.get('KHORUS_LOCAL_PACK_DIR');os.environ['KHORUS_LOCAL_PACK_DIR']=d
    server,url=start_server()
    try:
        with sync_playwright() as p:
            exe=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
            browser=p.chromium.launch(**({'executable_path':exe} if exe else {}),headless=True,args=['--no-sandbox'])
            page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
            page.goto(url,timeout=10000)
            expect(page.locator('#song optgroup').first).to_have_attribute('label','Chants catholiques')
            expect(page.locator('#song optgroup').first.locator('option')).to_have_count(2)
            id=page.locator('#song').input_value();assert id.startswith('pack:catholic-collecte01-prive:')
            page.locator('#approve').click();expect(page.locator('#start')).to_be_enabled()
            page.reload();expect(page.locator('#song')).to_have_value(id);expect(page.locator('#start')).to_be_enabled()
            page.get_by_role('button',name='Bibliothèque',exact=True).click();expect(page.locator('#library-kind')).to_have_value('catholic');expect(page.locator('#library-list .library-item')).to_have_count(2)
            page.locator('#library-kind').select_option('all');expect(page.locator('#library-list .library-item')).to_have_count(8)
            assert not errors,errors;print('PASS automatic packs, approved song preserved, Catholic default and all songs available');browser.close()
    finally:
        stop_server(server)
        if old is None:os.environ.pop('KHORUS_LOCAL_PACK_DIR',None)
        else:os.environ['KHORUS_LOCAL_PACK_DIR']=old
