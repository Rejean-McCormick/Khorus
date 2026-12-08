"""UI and persistence smoke with synthetic pitch frames; not a real microphone test."""
import os, pathlib
from playwright.sync_api import sync_playwright, expect
from test_server import start_server, stop_server
server,url=start_server()
try:
    with sync_playwright() as p:
        exe=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':exe} if exe else {}),headless=True,args=['--no-sandbox'])
        page=browser.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto(url,timeout=8000)
        page.get_by_role('button',name='Étendue vocale',exact=True).click();expect(page.locator('#range')).to_be_visible();expect(page.locator('#range-low')).to_have_text('—')
        page.evaluate("""async()=>{const {AudioEngine}=await import('./audio.js');const a=AudioEngine.prototype;let i=0,engine=null;a.mic=async function(){};a.startCapture=function(lead,detector,keep,retain,mode){if(mode!=='range'||retain||keep)throw Error('Invalid range capture');engine=this;i=0;};a.elapsed=function(){return i*.016;};a.cancel=function(){engine=null;};window.feed=(n,m)=>{let hz=m===null?null:440*2**((m-69)/12);for(let j=0;j<n;j++,i++){if(!engine)throw Error('No capture');engine.onFrame({epoch:0,sampleIndex:i*768,timeSec:i*.016+.008,supportStartSec:i*.016,supportEndSec:(i+1)*.016,frequencyHz:hz,confidence:hz?1:0,voiced:hz!==null,quality:'valid',rms:hz?.1:0,peak:hz?.1:0,flags:[]});}};}""")
        page.locator('#range-start').click();expect(page.locator('#range-state')).to_have_text('MESURE');expect(page.locator('#profile')).to_be_disabled();page.evaluate('feed(4,40);feed(4,60);feed(4,72);feed(1100,null);feed(4,76)');expect(page.locator('#range-state')).to_have_text('MESURE');page.locator('#range-stop').click();expect(page.locator('#range-low')).to_have_text('Mi2');expect(page.locator('#range-high')).to_have_text('Mi5');expect(page.locator('#range-count')).to_have_text('(4)');page.locator('#range-save').click();expect(page.locator('#range-saved')).to_contain_text('Mi2 – Mi5');page.locator('#profile').select_option('Chanteur 2');expect(page.locator('#range-saved')).to_have_text('Aucune étendue enregistrée pour ce profil.');expect(page.locator('#range-low')).to_have_text('—');page.reload();page.get_by_role('button',name='Étendue vocale',exact=True).click();expect(page.locator('#range-saved')).to_contain_text('Mi2 – Mi5');page.get_by_role('button',name='Solfège / Pratique',exact=True).click();expect(page.locator('#solfege #workspace-layout')).to_be_visible();assert not errors,errors
        browser.close();print('PASS: range capture, extrema, stop, persistence, profile isolation, solfege retained')
finally:stop_server(server)
