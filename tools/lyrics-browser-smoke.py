"""Synthetic lyrics and mic; verify display only, not acoustic accuracy."""
import json, os, pathlib
from playwright.sync_api import sync_playwright, expect
from test_server import start_server, stop_server
pack={'format':'khorus-repertoire','schemaVersion':1,'id':'lyrics-smoke','title':'Lyrics smoke','version':'1','songs':[{'id':'test','title':'Synthetic syllables','source':'Synthetic','rights':'Test data','description':'Test','notes':[{'midi':60,'beat':0,'duration':2,'lyric':'la-'},{'midi':60,'beat':3,'duration':2,'lyric':'li'},{'midi':62,'beat':5,'duration':2}],'tempos':[{'beat':0,'bpm':120}]}]}
server,url=start_server()
try:
    with sync_playwright() as p:
        executable=os.environ.get('CHROMIUM') or ('/usr/bin/chromium' if pathlib.Path('/usr/bin/chromium').exists() else None)
        browser=p.chromium.launch(**({'executable_path':executable} if executable else {}),headless=True,args=['--no-sandbox','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        context=browser.new_context(permissions=['microphone']);page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.goto(url,timeout=10000)
        expect(page.locator('#stage-title')).to_have_text('Vive le vent — refrain simplifié')
        expect(page.locator('#lyrics-line .lyric-token')).to_have_count(0)
        expect(page.locator('#lyrics-provenance')).to_contain_text('Francis Blanche')
        # Exact R3 text and title in old DB; no fabricated lyrics should survive reading.
        page.evaluate("""async()=>{const {demoSong}=await import('./music.js');const {LocalRepository}=await import('./idb.js');const repo=new LocalRepository(),data=await repo.init();const s=await demoSong(),tokens='Dans la neige Sur les skis Nous glis- sons gai- ment Sous le ciel d’hi- ver on en- tend nos voix chan- ter tout bas'.split(' ');data.songs.push({...s,title:'Dans la neige — air de Jingle Bells',notes:s.notes.map((n,i)=>({...n,lyric:tokens[i]}))});await repo.commit(data);}""")
        page.reload();expect(page.locator('#stage-title')).to_have_text('Vive le vent — refrain simplifié');expect(page.locator('#lyrics-line .lyric-token')).to_have_count(0)
        for song_id,first in [('catalog-douce-nuit-1','Dou-'),('catalog-ode-joie-1','Peu-')]:
            page.locator('#song').select_option(song_id);expect(page.locator('#lyrics-line .lyric-token').first).to_have_text(first)
        page.locator('#song').select_option('demo-jingle-bells-v1');expect(page.locator('#lyrics-line .lyric-token')).to_have_count(0)
        page.locator('#lyrics-edit').click();page.locator('#lyrics-edit-text').fill('la');page.locator('#lyrics-save').click();expect(page.locator('#message')).to_contain_text('25 syllabes')
        page.locator('#lyrics-edit-text').fill(' '.join(['la']*25));page.locator('#lyrics-save').click();expect(page.locator('#lyrics-line .lyric-token').first).to_have_text('la');expect(page.locator('#lyrics-provenance')).to_contain_text('localement')
        page.reload();expect(page.locator('#lyrics-line .lyric-token').first).to_have_text('la');expect(page.locator('#stage-title')).to_have_text('Vive le vent — refrain simplifié');expect(page.locator('#start')).to_be_enabled()
        print('PASS retired texts removed, source-backed French excerpts, local lyrics validation and persistence',flush=True)
        # A legacy approved catalog copy, exactly as persisted before lyrics.1.
        page.evaluate("""async()=>{const {catalog}=await import('./library.js');const {LocalRepository}=await import('./idb.js');const repo=new LocalRepository(),data=await repo.init();const s=(await catalog())[0];data.songs.push({...s,approved:true,notes:s.notes.map(({lyric,...n})=>n),warnings:['Transcription ; aucun enregistrement ni paroles inclus.']});await repo.commit(data);} """)
        page.reload();expect(page.locator('#lyrics-line .lyric-token').first).to_have_text('la')
        page.locator('#song').select_option('catalog-frere-jacques-1');expect(page.locator('#start')).to_be_enabled();expect(page.locator('#lyrics-line .lyric-token').first).to_have_text('Frè-');expect(page.locator('#to')).to_have_value('32');expect(page.locator('#warnings')).not_to_contain_text('ni paroles inclus')
        page.locator('#speed').evaluate("e=>{e.value=50;e.dispatchEvent(new Event('change'));}")
        page.locator('#listen').click();expect(page.locator('#lyrics-line [data-active=true]')).to_have_text('Frè-');expect(page.locator('#lyrics-line [data-active=true]')).to_have_text('re');page.locator('#stop').click();expect(page.locator('#lyrics-line [data-active=true]')).to_have_count(0);print('PASS Frère Jacques legacy approved copy: 32 notes, retained approval, synchronized lyrics',flush=True)
        page.locator('#speed').evaluate("e=>{e.value=100;e.dispatchEvent(new Event('change'));}")
        page.get_by_role('button',name='Bibliothèque',exact=True).click();page.locator('#pack-file').set_input_files({'name':'lyrics.khoruspack','mimeType':'application/json','buffer':json.dumps(pack).encode()});expect(page.locator('#pack-list')).to_contain_text('Lyrics smoke');page.locator('#library-list').get_by_role('button',name='Ouvrir',exact=True).click();page.locator('#approve').click();expect(page.locator('#start')).to_be_enabled()
        active=page.locator('#lyrics-line [data-active=true]');expect(active).to_have_count(0)
        page.locator('#listen').click();expect(active).to_have_text('la-');page.locator('#listen-pause').click();expect(page.locator('#state')).to_have_text('PAUSE');page.wait_for_timeout(1200);expect(active).to_have_text('la-');page.locator('#listen-pause').click();expect(active).to_have_count(0);expect(active).to_have_text('li');page.locator('#stop').click();expect(active).to_have_count(0);print('PASS lyrics, repeated pitch, silence, pause and stop',flush=True)
        page.locator('#mode').select_option('karaoke');page.locator('#backing-kind').select_option('melody');page.locator('#headphones').check();page.locator('#preview-policy').select_option('never');page.locator('#countdown').select_option('0');page.locator('#start').click();expect(page.locator('#state')).to_have_text('CHANTE',timeout=10000);expect(active).to_have_text('la-');expect(active).to_have_text('li');expect(page.locator('#lyrics-status')).to_have_text('Note sans syllabe renseignée');expect(active).to_have_count(0);expect(page.locator('#state')).to_have_text('TERMINÉ',timeout=15000);expect(active).to_have_count(0);expect(page.locator('#report')).to_be_hidden();assert not errors,errors;print('PASS simultaneous melody and lyrics; missing syllable not invented; no score',flush=True);browser.close()
finally:stop_server(server)
