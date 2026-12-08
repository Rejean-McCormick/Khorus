"""Synthetic microphone; no claim of physical leakage or pitch-preserving DSP accuracy."""
import math, struct, wave, tempfile, os, pathlib
from playwright.sync_api import sync_playwright, expect
from test_server import start_server,stop_server
ROOT=pathlib.Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    wav=pathlib.Path(tmp)/'tone.wav'
    with wave.open(str(wav),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(48000)
        w.writeframes(b''.join(struct.pack('<h',int(5000*math.sin(2*math.pi*440*i/48000))) for i in range(48000*12)))
    server,url=start_server()
    try:
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
            browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-audio-capture={wav}'])
            context=browser.new_context(permissions=['microphone']);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url);expect(page.locator('#song-info')).to_contain_text('25 notes')
            page.get_by_role('button',name='Bibliothèque',exact=True).click();page.locator('#import-file').set_input_files(str(ROOT/'fixtures/test-a4.musicxml'));page.get_by_role('button',name='Choisir cette voix').click();page.get_by_role('button',name='Approuver cette mélodie').click()
            page.locator('#mode').select_option('timed');page.locator('#preview-policy').select_option('never');page.locator('#speed').evaluate("e=>{e.value=75;e.dispatchEvent(new Event('change'));}")
            page.locator('#start').click();expect(page.locator('#report')).to_be_visible(timeout=20000);expect(page.locator('#score-n')).to_have_text('2 / 2');print('PASS direct singing at 75%, reference unchanged')
            page.locator('#mode').select_option('karaoke');page.locator('#backing-kind').select_option('song');page.locator('#backing-file').set_input_files(str(wav));page.locator('#headphones').check();page.locator('#keep-voice').check();page.locator('#start').click();expect(page.locator('#state')).to_have_text('TERMINÉ',timeout=25000);expect(page.locator('#report')).to_be_hidden();expect(page.locator('#voice-replay')).to_be_visible();print('Replay:',page.locator('#voice-replay-status').inner_text(),flush=True);expect(page.locator('#mic-preview')).to_be_visible();expect(page.locator('#mic-preview')).to_have_attribute('src',__import__('re').compile('^blob:'));print('PASS original song, 75%, capture and no score')
            page.locator('#backing-kind').select_option('melody');page.locator('#start').click();expect(page.locator('#state')).to_have_text('TERMINÉ',timeout=20000);expect(page.locator('#report')).to_be_hidden();print('PASS simultaneous synth melody, no score')
            page.locator('#backing-kind').select_option('song');page.locator('#backing-file').set_input_files(str(wav));page.locator('#countdown').select_option('5');page.locator('#start').click();expect(page.locator('#state')).to_have_text('PRÉPARE-TOI');page.locator('#stop').click();expect(page.locator('#state')).to_have_text('ARRÊTÉ');expect(page.locator('#report')).to_be_hidden();print('PASS abort during countdown')
            page.get_by_role('button',name='Progression').click();expect(page.locator('#history-rows tr')).to_have_count(1);assert not errors,errors;print('PASS assisted practice does not inflate history');browser.close()
    finally:stop_server(server)

