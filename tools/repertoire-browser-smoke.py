"""Browser validation for independent song packs; uses synthetic data, not Catholic content."""
import json, os, pathlib
from playwright.sync_api import sync_playwright, expect
from test_server import start_server, stop_server
pack={'format':'khorus-repertoire','schemaVersion':1,'id':'smoke','title':'Smoke pack','version':'1','songs':[{'id':'test','title':'Pack exercise','source':'Synthetic','rights':'Test data','description':'Test','notes':[{'midi':60,'beat':0,'duration':1},{'midi':62,'beat':1,'duration':1}],'tempos':[{'beat':0,'bpm':100}]}]}
server,url=start_server()
try:
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
        page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
        page.goto(url,timeout=10000)
        page.get_by_role('button',name='Bibliothèque',exact=True).click()
        expect(page.locator('#library-list .library-item')).to_have_count(6)
        page.locator('#pack-file').set_input_files({'name':'test.khoruspack','mimeType':'application/json','buffer':json.dumps(pack).encode()})
        expect(page.locator('#pack-list')).to_contain_text('Smoke pack');expect(page.locator('#library-list .library-item')).to_have_count(1)
        page.locator('#library-kind').select_option('catalog');expect(page.locator('#library-list .library-item')).to_have_count(6)
        page.locator('#library-kind').select_option('pack:smoke');page.locator('#library-list').get_by_role('button',name='Ouvrir',exact=True).click();expect(page.locator('#start')).to_be_disabled()
        print('PASS isolated install, catalog unchanged, unapproved reference',flush=True)
        pack_song_id=page.locator('#song').input_value()
        page.locator('#approve').click();expect(page.locator('#message')).to_contain_text('Référence approuvée.');expect(page.locator('#start')).to_be_enabled()
        # Seed isolated backing records; they are never played in this test.
        page.evaluate('''async id=>{const {PracticeMemory}=await import('./practice-memory.js');const r=new PracticeMemory();const profile=document.querySelector('#profile').value;await r.putPrefs(profile,{speed:'75'});const track=(songId)=>({songId,kind:'song',firstNote:1,offset:0,name:'fixture.wav',type:'audio/wav',lastModified:0,audio:new Blob([new Uint8Array([1,2,3])],{type:'audio/wav'})});await r.putTrack(track(id));await r.putTrack(track('unrelated-fixture'));}''',pack_song_id)
        page.reload();page.get_by_role('button',name='Bibliothèque',exact=True).click();expect(page.locator('#pack-list')).to_contain_text('Smoke pack');page.locator('#library-kind').select_option('pack:smoke');expect(page.locator('#library-list .library-item')).to_contain_text('Approuvée');page.locator('#pack-list').get_by_role('button',name='Désinstaller').click();expect(page.locator('#pack-list')).to_contain_text('Aucune extension');expect(page.locator('#library-list .library-item')).to_have_count(6);expect(page.locator('#message')).to_have_text('Extension retirée.')
        state=page.evaluate('''async id=>{const {PracticeMemory}=await import('./practice-memory.js');const r=new PracticeMemory();const profile=document.querySelector('#profile').value;return {deleted:(await r.getTrack(id,'song'))===null,unrelated:(await r.getTrack('unrelated-fixture','song'))!==null,speed:(await r.getPrefs(profile)).speed};}''',pack_song_id);assert state=={'deleted':True,'unrelated':True,'speed':'75'},state;assert not errors,errors
        print('PASS approval persistence, targeted uninstall and preserved unrelated preferences/audio',flush=True);browser.close()
finally:stop_server(server)
