"""Listen-only loops, audio-clock pause, note selection, stop and temporary track roles."""
import os,pathlib,tempfile,wave
from playwright.sync_api import sync_playwright,expect
from test_server import start_server,stop_server
with tempfile.TemporaryDirectory() as tmp:
    wav=pathlib.Path(tmp)/'song.wav'
    with wave.open(str(wav),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(48000);w.writeframes(b'\0'*96000*3)
    server,url=start_server()
    try:
        with sync_playwright() as p:
            executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
            browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
            page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url,timeout=10000)
            expect(page.locator('#song-info')).to_contain_text('25 notes');expect(page.locator('#prefs-status')).to_contain_text('Aucun réglage')
            page.locator('#practice-staff').evaluate("e=>e.closest('details').open=true")
            page.locator('#staff-next').click();expect(page.locator('#staff-page')).to_contain_text('25–25');page.locator('#staff-prev').click()
            page.locator('#speed').evaluate("e=>{e.value=25;e.dispatchEvent(new Event('change'));}")
            page.locator('#practice-staff [data-note-id="demo:2"]').click();mark=page.locator('#practice-staff [data-playing="true"]');expect(mark).to_have_attribute('data-note-id','demo:2');page.locator('#listen-pause').click();expect(page.locator('#state')).to_have_text('PAUSE');current=mark.get_attribute('data-note-id');page.wait_for_timeout(1400);expect(mark).to_have_attribute('data-note-id',current);page.locator('#listen-pause').click();expect(page.locator('#state')).to_have_text('ÉCOUTE');page.locator('#stop').click();expect(mark).to_have_count(0);expect(page.locator('#state')).to_have_text('ARRÊTÉ');expect(page.locator('#from')).to_have_value('1');expect(page.locator('#to')).to_have_value('25');page.locator('#listen').click();expect(mark).to_have_count(1);page.locator('#listen-pause').click();expect(page.locator('#state')).to_have_text('PAUSE');page.locator('#stop').click();expect(mark).to_have_count(0);page.locator('#listen').click();expect(mark).to_have_count(1);page.locator('#stop').click();print('PASS click note, pause/resume, stop while paused and restart without changing A–B',flush=True)
            page.locator('#to').fill('2');page.locator('#to').dispatch_event('change');page.locator('#speed').evaluate("e=>{e.value=100;e.dispatchEvent(new Event('change'));}");page.locator('#listen-settings').evaluate('e=>e.open=true');page.locator('#listen-loop').check();page.locator('#listen-reps').select_option('2');page.locator('#listen-increment').select_option('10');page.locator('#listen-metronome').check();page.locator('#listen').click();expect(page.locator('#listen-status')).to_contain_text('1/2 · 100 %');expect(page.locator('#listen-status')).to_contain_text('2/2 · 110 %',timeout=15000);expect(page.locator('#state')).to_have_text('PRÊT',timeout=15000);expect(page.locator('#speed')).to_have_value('100');print('PASS two A–B repetitions, rate progression and unchanged singing speed',flush=True)
            page.locator('#mode').select_option('karaoke');page.locator('#backing-kind').select_option('song');page.locator('#backing-file').set_input_files(str(wav));page.locator('#backing-kind').select_option('melody');page.locator('#backing-kind').select_option('song');assert page.locator('#backing-file').evaluate('e=>e.files[0]?.name')=='song.wav';page.locator('#backing-kind').select_option('instrumental');assert page.locator('#backing-file').evaluate('e=>e.files.length')==0;page.locator('#backing-kind').select_option('song');assert page.locator('#backing-file').evaluate('e=>e.files[0]?.name')=='song.wav';page.locator('#backing-kind').select_option('melody');page.locator('#from').fill('2');page.locator('#from').dispatch_event('change');page.locator('#backing-kind').select_option('song');assert page.locator('#backing-file').evaluate('e=>e.files.length')==0;assert not errors,errors;print('PASS distinct track roles, restored file and changed passage protection',flush=True);browser.close()
    finally:stop_server(server)
