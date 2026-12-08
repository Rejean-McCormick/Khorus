"""Optional original score viewer test after npm run setup:osmd && npm run build."""
import os,pathlib
from playwright.sync_api import sync_playwright,expect
from test_server import start_server,stop_server
ROOT=pathlib.Path(__file__).resolve().parents[1]
if not (ROOT/'dist/vendor/osmd/osmd.min.js').exists():raise SystemExit('OSMD bundle absent; install and run setup:osmd/build.')
server,url=start_server()
try:
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox']);page=browser.new_page();page.goto(url);expect(page.locator('#song-info')).to_contain_text('25 notes');page.get_by_text('Partition originale OSMD (optionnel)',exact=True).click();page.locator('#original-score-file').set_input_files(str(ROOT/'fixtures/test-a4.musicxml'));expect(page.locator('#original-score svg').first).to_be_visible(timeout=20000);expect(page.locator('#song-info')).to_contain_text('25 notes');page.locator('#original-score-clear').click();expect(page.locator('#original-score svg')).to_have_count(0);print('PASS optional OSMD original score viewer without changing reference');browser.close()
finally:stop_server(server)
