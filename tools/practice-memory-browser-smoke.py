"""Local backing and preferences survive reload; no user files required."""
import os,pathlib,tempfile,wave,math,struct
from playwright.sync_api import sync_playwright,expect
from test_server import start_server,stop_server
ROOT=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    wav=pathlib.Path(tmp)/'fixture.wav'
    with wave.open(str(wav),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(48000)
        w.writeframes(b''.join(struct.pack('<h',int(3000*math.sin(2*math.pi*440*i/48000))) for i in range(48000*12)))
    server,url=start_server()
    try:
        with sync_playwright() as p:
            kwargs={'headless':True,'args':['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-audio-capture={wav}']}
            if os.environ.get('CHROMIUM'):kwargs['executable_path']=os.environ['CHROMIUM']
            browser=p.chromium.launch(**kwargs);context=browser.new_context(permissions=['microphone']);page=context.new_page();page.on('dialog',lambda d:d.accept());page.goto(url)
            expect(page.locator('#song-info')).to_contain_text('25 notes');expect(page.locator('#prefs-status')).to_contain_text('Aucun réglage')
            page.locator('#mode').select_option('karaoke');page.locator('#backing-kind').select_option('song');page.locator('#backing-file').set_input_files(str(wav));page.locator('#memory-save').click();expect(page.locator('#memory-status')).to_contain_text('fixture.wav')
            page.locator('#speed').evaluate("e=>{e.value=75;e.dispatchEvent(new Event('change'));}");page.locator('#preview-policy').select_option('never');page.locator('#prefs-save').click();expect(page.locator('#prefs-status')).to_contain_text('mémorisés')
            page.reload();expect(page.locator('#prefs-status')).to_contain_text('restaurés');expect(page.locator('#speed')).to_have_value('75');expect(page.locator('#mode')).to_have_value('karaoke');expect(page.locator('#headphones')).not_to_be_checked();expect(page.locator('#memory-status')).to_contain_text('fixture.wav');assert page.locator('#backing-file').evaluate('e=>e.files.length')==0
            result=page.evaluate('''async()=>{const {PracticeMemory}=await import('./practice-memory.js');const r=new PracticeMemory();const id=document.querySelector('#song').value;const t=await r.getTrack(id,'song');return {size:t.audio.size,offset:t.offset,first:t.firstNote}}''');assert result['size']==wav.stat().st_size and result['offset']==0 and result['first']==1
            page.locator('#memory-load').click();expect(page.locator('#memory-status')).to_contain_text('Piste chargée');assert page.locator('#backing-file').evaluate('e=>e.files.length')==1
            page.locator('#memory-remove').click();expect(page.locator('#memory-status')).to_contain_text('Aucune piste');assert page.locator('#backing-file').evaluate('e=>e.files.length')==0
            print('PASS persistent backing, preferences, consent reset and deletion');browser.close()
    finally:stop_server(server)
