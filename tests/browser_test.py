"""Local smoke test, no Firebase access. Run from repo root with server running."""
from playwright.sync_api import sync_playwright
import json
URL='http://127.0.0.1:8000/'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
    page=ctx.new_page()
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route('https://**/*',lambda route:route.abort())
    page.goto(URL)
    page.wait_for_selector('.hero')
    assert page.get_by_text('0 Std. 00 Min.',exact=True).count()>0
    page.screenshot(path='/tmp/gemba-empty.png', full_page=True)
    page.locator('.top-actions [data-action=new]').click()
    page.locator('[name=taskDesc]').fill('Test <img src=x onerror=alert(1)>')
    page.locator('#edit-form button[type=submit]').click()
    assert page.locator('dialog').is_visible()
    page.locator('[name=colleague]').fill('Team Test')
    page.locator('[name=category]').select_option('2')
    page.locator('[name=details]').fill('Fiktives Excel-Problem')
    page.get_by_text('Zeitersparnis berechnen & bestätigen').click()
    page.locator('[name=before]').fill('30')
    page.locator('[name=after]').fill('5')
    page.locator('[name=people]').fill('3')
    page.get_by_role('button',name='Berechnung übernehmen').click()
    assert page.locator('[name=savedMins]').input_value()=='300'
    page.locator('#edit-form button[type=submit]').click()
    assert not page.locator('dialog').is_visible()
    assert page.locator('.item img').count()==0
    page.locator('nav [data-view=board]').click()
    page.wait_for_selector('.board')
    page.locator('#search').fill('Excel-Problem')
    assert page.locator('.item').count()==1
    page.locator('.item [data-action=edit]').click()
    page.locator('[name=status]').select_option('geloest')
    page.locator('[name=actualMins]').fill('240')
    page.locator('[name=confirmed]').check()
    page.locator('[name=kiSolution]').fill('Power Query')
    page.locator('[name=steps]').fill('1. Daten importieren')
    page.locator('[name=prompt]').fill('Fiktive Daten nutzen')
    page.locator('#edit-form button[type=submit]').click()
    page.locator('nav [data-view=dashboard]').click()
    assert page.locator('.hero .big').inner_text()=='4 Std. 00 Min.'
    page.locator('nav [data-view=bingo]').click()
    assert page.locator('.bingo-cell.complete').count()==1
    page.locator('.bingo-cell').first.click()
    assert page.locator('.bingo-cell.complete').count()==2
    page.locator('nav [data-view=library]').click()
    assert page.get_by_text('Power Query',exact=True).count()==1
    page.locator('nav [data-view=board]').click()
    page.locator('.item [data-action=edit]').click()
    page.locator('[name=meeting]').fill(page.evaluate("JSON.parse(localStorage.getItem('gemba-zf3-local')).settings.meetingDate"))
    page.locator('#edit-form button[type=submit]').click()
    page.locator('nav [data-view=meeting]').click()
    page.wait_for_selector('#present')
    page.get_by_role('button',name='Meine Stimme').click()
    assert page.get_by_text('1 Stimme(n)').count()==1
    page.locator('#timer-toggle').click()
    page.wait_for_timeout(1200)
    assert page.locator('#timer').inner_text()!='03:00'
    page.locator('#timer-toggle').click()
    page.locator('nav [data-view=board]').click()
    page.locator('.item [data-action=edit]').click()
    page.once('dialog',lambda d:d.accept())
    page.locator('#edit-form [data-action=archive]').click()
    page.locator('[data-action=toggle-archive]').click()
    page.locator('[data-action=restore]').click()
    page.locator('[data-action=toggle-archive]').click()
    assert page.locator('.item').count()==1
    page.locator('nav [data-view=tools]').click()
    with page.expect_download() as dl:
        page.get_by_role('button',name='JSON sichern').click()
    assert dl.value.suggested_filename.endswith('.json')
    page.locator('#import-file').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps({'logs':[{'id':222,'taskDesc':'Altbestand','savedMins':60,'status':'geloest'}]}).encode()})
    page.get_by_role('button',name='Zusammenführen').click()
    page.get_by_role('button',name='Demo mit Beispieldaten starten').click()
    page.wait_for_selector('.hero')
    assert page.locator('.hero .big').inner_text()=='1 Std. 45 Min.'
    page.screenshot(path='/tmp/gemba-desktop.png',full_page=True)
    page.get_by_role('button',name='Demo verlassen').click()
    assert page.locator('.hero .big').inner_text()=='4 Std. 00 Min.'
    page.reload()
    assert page.locator('.hero .big').inner_text()=='4 Std. 00 Min.'
    page.evaluate("navigator.serviceWorker.ready")
    ctx.set_offline(True)
    page.reload()
    page.wait_for_selector('.hero')
    assert page.locator('.hero .big').inner_text()=='4 Std. 00 Min.'
    ctx.set_offline(False)
    page.set_viewport_size({'width':390,'height':844})
    page.locator('nav [data-view=tools]').click()
    page.get_by_role('button',name='Demo mit Beispieldaten starten').click()
    page.wait_for_selector('.hero')
    page.screenshot(path='/tmp/gemba-mobile.png',full_page=True)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    page.locator('.launch-grid [data-action=people]').click()
    page.locator('[data-action=person-add]').click()
    page.locator('#person-form [name=name]').fill('Fiktive Kollegin')
    page.locator('#person-form [name=site]').select_option('Mannheim')
    page.locator('#person-form button[type=submit]').click()
    page.get_by_role('button',name='✓ GEMBA nachtragen').click()
    assert page.locator('#quick-form [name=colleague]').input_value()=='Fiktive Kollegin'
    page.locator('#quick-form [name=taskDesc]').fill('Externe Verbesserung')
    page.locator('#quick-form [name=kiSolution]').fill('Ablauf vereinfacht')
    page.locator('#quick-form button[type=submit]').click()
    page.get_by_role('button',name='Beiträge ansehen').click()
    assert page.locator('.item').count()==1
    assert page.locator('.item').get_by_text('Extern nachgetragen',exact=False).count()==1
    page.locator('.mobile-dock [data-action=dashboard]').click()
    page.locator('.launch-grid [data-action=quick-new]').click()
    page.locator('#quick-form [name=taskDesc]').fill('Mobile Meldung')
    page.locator('#quick-form [name=colleague]').fill('Fiktives Team')
    page.locator('#quick-form button[type=submit]').click()
    page.locator('nav [data-view=board]').click()
    page.locator('[data-action=reset-filters]').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert not errors,errors
    browser.close()
    print('Browser smoke test passed: desktop/mobile, CRUD, calculator, confirmation, bingo, library, agenda/vote/timer, archive/restore, import/export, demo isolation, reload and offline PWA')
