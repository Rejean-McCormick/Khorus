"""Optional real browser acceptance test, run after npm run build. No microphone required."""
import os, subprocess, time, pathlib, json, tempfile
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
server=subprocess.Popen(['node','tools/serve.mjs'],cwd=root,env={**os.environ,'PORT':'4175'},stdout=subprocess.DEVNULL)
try:
    time.sleep(.5)
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
        context=browser.new_context(accept_downloads=True)
        # Seed old-format profile before first boot; never recreate it on reload.
        context.add_init_script("if(!sessionStorage.getItem('seed')){sessionStorage.setItem('seed','1');localStorage.setItem('khorus.local.v1',JSON.stringify({songs:[],reports:[],profiles:['Profil historique']}));}")
        page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
        page.goto('http://127.0.0.1:4175/');expect(page.locator('#storage-status')).to_contain_text('IndexedDB');expect(page.locator('#profile')).to_have_value('Profil historique');assert page.evaluate("localStorage.getItem('khorus.local.v1')===null");print('PASS migration réelle localStorage -> IndexedDB')
        page.get_by_role('button',name='Bibliothèque',exact=True).click();expect(page.locator('#library-list .library-item')).to_have_count(6)
        page.locator('#library-search').fill('frere');expect(page.locator('#library-list .library-item')).to_have_count(1);page.locator('#library-list').get_by_role('button',name='Modifier',exact=True).click();expect(page.locator('#edit-title')).to_have_value('Frère Jacques')
        page.locator('#edit-title').fill('Frère Jacques test');page.locator('#edit-meta').click();page.locator('#edit-undo').click();expect(page.locator('#edit-title')).to_have_value('Frère Jacques');page.locator('#edit-redo').click();expect(page.locator('#edit-title')).to_have_value('Frère Jacques test');page.locator('#editor-rows input').first.fill('61');page.locator('#editor-rows').get_by_role('button',name='Appliquer',exact=True).first.click();page.locator('#edit-save').click();expect(page.locator('#stage-title')).to_have_text('Frère Jacques test');expect(page.locator('#start')).to_be_disabled();expect(page.locator('#message')).to_contain_text('Nouvelle révision enregistrée');print('PASS édition et révision')
        page.get_by_role('button',name='Bibliothèque',exact=True).click();page.locator('#library-search').fill('test');expect(page.locator('#library-list .library-item')).to_have_count(1)
        with page.expect_download() as dl:page.locator('#library-list').get_by_role('button',name='Exporter .khorus').click()
        with tempfile.TemporaryDirectory() as tmp:
            file=pathlib.Path(tmp)/'melody.khorus';dl.value.save_as(str(file));page.locator('#import-file').set_input_files(str(file));page.get_by_role('button',name='Choisir cette voix').click();expect(page.locator('#start')).to_be_disabled();expect(page.locator('#stage-title')).to_have_text('Frère Jacques test');expect(page.locator('#message')).to_contain_text('Mélodie importée')
        page.reload();expect(page.locator('#profile')).to_have_value('Profil historique');page.get_by_role('button',name='Bibliothèque',exact=True).click();page.locator('#library-search').fill('test');expect(page.locator('#library-list .library-item')).to_have_count(2);print('PASS archive et persistance après reload')
        # Separate repository connections: stale revision must reject, then fresh data is intact.
        result=page.evaluate('''async()=>{const {LocalRepository}=await import('./idb.js');const a=new LocalRepository(),b=new LocalRepository();const x=await a.init(),y=await b.init();x.profiles.push('A');await a.commit(x);y.profiles.push('B');let conflict=false;try{await b.commit(y)}catch{conflict=true}const c=new LocalRepository();return {conflict,profiles:(await c.init()).profiles}}''')
        assert result['conflict'] and 'A' in result['profiles'] and 'B' not in result['profiles'];print('PASS conflit de deux connexions IDB')
        assert not errors, errors;browser.close()
finally:
    server.terminate();server.wait(timeout=5)
