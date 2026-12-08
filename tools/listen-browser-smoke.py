"""Browser regression: full range, actual playback note, page transition and stop."""
import os,pathlib
from playwright.sync_api import sync_playwright,expect
from test_server import start_server,stop_server
server,url=start_server()
try:
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox'])
        page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url,timeout=10000)
        expect(page.locator('#song-info')).to_contain_text('25 notes');expect(page.locator('#to')).to_have_value('25')
        print('PASS entire song selected by default',flush=True)
        page.locator('#speed').evaluate("e=>{e.value=150;e.dispatchEvent(new Event('change'));}")
        page.locator('#listen').click();mark=page.locator('#practice-staff [data-playing="true"]');expect(mark).to_have_count(1,timeout=5000)
        expect(mark).to_have_attribute('data-note-id','demo:0')
        expect(mark).to_have_attribute('data-note-id','demo:24',timeout=35000)
        expect(page.locator('#state')).to_have_text('PRÊT',timeout=5000);expect(mark).to_have_count(0)
        print('PASS note highlight follows audio, including beyond 24 notes',flush=True)
        page.locator('#listen').click();expect(mark).to_have_count(1);page.locator('#stop').click();expect(mark).to_have_count(0);expect(page.locator('#state')).to_have_text('ARRÊTÉ');assert not errors,errors
        print('PASS stop removes highlight',flush=True);browser.close()
finally:stop_server(server)
