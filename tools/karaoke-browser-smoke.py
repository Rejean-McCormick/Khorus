"""Browser acceptance for local backing and optional replay. Synthetic mic only.
Does not prove rejection of acoustic leakage, physical microphone latency or vocal accuracy.
"""
import math, struct, wave, tempfile, os, pathlib
from playwright.sync_api import sync_playwright, expect
from test_server import start_server,stop_server
ROOT=pathlib.Path(__file__).resolve().parents[1]
def tone(file,hz):
    with wave.open(str(file),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(48000)
        w.writeframes(b''.join(struct.pack('<h',int(5000*math.sin(2*math.pi*hz*i/48000))) for i in range(48000*8)))
with tempfile.TemporaryDirectory() as tmp:
    mic=pathlib.Path(tmp)/'mic.wav';backing=pathlib.Path(tmp)/'backing.wav';tone(mic,440);tone(backing,220)
    server,url=start_server()
    try:
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
            browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',f'--use-file-for-fake-audio-capture={mic}'])
            context=browser.new_context(permissions=['microphone']);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url);expect(page.locator('#song-info')).to_contain_text('25 notes')
            page.get_by_role('button',name='Bibliothèque',exact=True).click();page.locator('#import-file').set_input_files(str(ROOT/'fixtures/test-a4.musicxml'));page.get_by_role('button',name='Choisir cette voix').click();page.get_by_role('button',name='Approuver cette mélodie').click()
            page.locator('#mode').select_option('karaoke');page.locator('#backing-file').set_input_files(str(backing));page.locator('#start').click();expect(page.locator('#message')).to_contain_text('écouteurs');print('PASS refusal without headphones confirmation')
            page.locator('#headphones').check();page.locator('#keep-voice').check();page.locator('#start').click();expect(page.locator('#report-meta')).to_contain_text('Diagnostic karaoké non validé',timeout=20000);expect(page.locator('#rhythm-summary')).to_contain_text('Rythme');expect(page.locator('#voice-replay')).to_be_visible();print('Replay:',page.locator('#voice-replay-status').inner_text(),flush=True);expect(page.locator('#mic-preview')).to_be_visible();expect(page.locator('#mic-preview')).to_have_attribute('src',__import__('re').compile('^blob:'));page.locator('#forget-voice').click();expect(page.locator('#voice-replay')).to_be_hidden();print('PASS backing run, independent rhythm, temporary voice replay')
            page.get_by_role('button',name='Progression').click();expect(page.locator('#history-rows')).to_contain_text('Aucune séance');print('PASS no karaoke score persisted')
            assert not errors,errors;browser.close()
    finally:stop_server(server)
