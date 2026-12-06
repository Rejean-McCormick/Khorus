"""Optional: pip install playwright; Chromium installed; npm run build first."""
import math, struct, wave, tempfile, os, subprocess, time, pathlib
from playwright.sync_api import sync_playwright, expect
root=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    wav=pathlib.Path(tmp)/'tone.wav'
    with wave.open(str(wav),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(48000)
        w.writeframes(b''.join(struct.pack('<h',int(6500*math.sin(2*math.pi*440*i/48000))) for i in range(48000*12)))
    server=subprocess.Popen(['node','tools/serve.mjs'],cwd=root,env={**os.environ,'PORT':'4174'},stdout=subprocess.DEVNULL)
    try:
        time.sleep(.5)
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
            browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-audio-capture={wav}'])
            context=browser.new_context(permissions=['microphone'],viewport={'width':1360,'height':900})
            page=context.new_page();errors=[];page.on('pageerror',lambda error: errors.append(str(error)))
            page.goto('http://127.0.0.1:4174/');expect(page.locator('#song-info')).to_contain_text('25 notes')
            page.screenshot(path=str(root/'smoke-desktop.png'),full_page=True)
            page.get_by_role('button',name='Bibliothèque').click();page.locator('#import-file').set_input_files(str(root/'fixtures/test-a4.musicxml'));page.get_by_role('button',name='Choisir cette voix').click();expect(page.locator('#song-info')).to_contain_text('2 notes');expect(page.locator('#start')).to_be_disabled();page.get_by_role('button',name='Approuver cette mélodie').click();expect(page.locator('#start')).to_be_enabled()
            page.locator('#mode').select_option('note');page.locator('#start').click();expect(page.locator('#report-warnings')).to_contain_text('Maintien de 300 ms réussi',timeout=20000);print('PASS microphone A4, maintien 300 ms')
            page.locator('#mode').select_option('file');page.locator('#to').fill('2');page.locator('#to').dispatch_event('change');page.locator('#audio-file').set_input_files(str(wav));page.locator('#analyze').click();expect(page.locator('#score-n')).to_have_text('2 / 2',timeout=20000);print('PASS WAV timed scoring, score 2/2')
            page.get_by_role('button',name='Progression').click();expect(page.locator('#history-rows tr')).to_have_count(2);page.reload();page.get_by_role('button',name='Progression').click();expect(page.locator('#history-rows tr')).to_have_count(2);print('PASS local persistence')
            page.get_by_role('button',name='Audio Lab').click();page.locator('#lab-start').click();expect(page.locator('#lab-hz')).not_to_have_text('—',timeout=10000);assert abs(float(page.locator('#lab-hz').inner_text().split()[0])-440)<2;page.locator('#lab-stop').click();print('PASS Audio Lab')
            # Offline shell after service worker readiness
            page.evaluate('navigator.serviceWorker.ready');page.reload();context.set_offline(True);page.reload();expect(page.locator('#song-info')).to_contain_text('25 notes');print('PASS offline reload');context.set_offline(False)
            page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(root/'smoke-mobile.png'),full_page=True)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'mobile overflow'
            assert not errors, errors;print('PASS mobile viewport, no JS exceptions');browser.close()
    finally:
        server.terminate();server.wait(timeout=5)
