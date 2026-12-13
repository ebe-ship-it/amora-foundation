# Optional test harness: Python Playwright + Chromium. No network required.
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="assets/app.css">','<style>'+ (root/'assets/app.css').read_text()+'</style>').replace('<link rel="manifest" href="manifest.webmanifest">','')
for f in ['qr','app']:html=html.replace(f'<script src="assets/{f}.js"></script>','<script>'+ (root/f'assets/{f}.js').read_text().replace('</script','<\\/script')+'</script>')
html=html.replace('<script>', '<script>Object.defineProperty(window,"localStorage",{value:{data:{},getItem(k){return this.data[k]??null},setItem(k,v){this.data[k]=String(v)}}});</script><script>',1)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox']);page=b.new_page(viewport={'width':1366,'height':900});page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html)
 assert page.locator('h1').inner_text()=='Hey, Amina.'
 assert page.locator('.carousel article').last.inner_text().find('Suggest an event')>=0
 page.locator('.nav [data-act="page:giving"]').click();assert '85,000' in page.locator('.balance').inner_text()
 page.locator('[data-act="ticket:DEMO-TICKET-AMINA-001"]').click();assert page.locator('#passqr').count()==1;assert 'Download and save' in page.locator('dialog').inner_text()
 with page.expect_download() as d:page.locator('[data-act^="dl:pdf:"]').click()
 assert Path(d.value.path()).read_bytes().startswith(b'%PDF-1.4')
 with page.expect_download() as d:page.locator('[data-act^="dl:png:"]').click()
 assert Path(d.value.path()).read_bytes().startswith(b'\x89PNG')
 page.locator('[data-act="close"]').first.click()
 page.locator('[data-act="pay"]').click();page.locator('input[name=amount]').fill('1000');page.locator('input[name=reference]').fill('DEMO0');page.locator('form[data-form=pay] button').click();assert 'already exists' in page.locator('.formerror').inner_text();page.locator('input[name=reference]').fill('TEST-UNIQUE');page.locator('form[data-form=pay] button').click();assert '85,000' in page.locator('.balance').inner_text()
 page.locator('#role').select_option('treasurer');page.locator('[data-act="review:P6"]').click();page.locator('[data-act="approve:P6"]').click();page.locator('#role').select_option('guest');page.locator('.nav [data-act="page:giving"]').click();assert page.locator('[data-act^="ticket:"]').count()==1;assert '25,000' in page.locator('.balance').inner_text()
 page.locator('.nav [data-act="page:join"]').click();page.locator('textarea[name=reason]').fill('Volunteer');page.locator('textarea[name=skills]').fill('Photography');page.locator('form[data-form=join] button').click();assert 'Pending' in page.locator('#content').inner_text()
 page.locator('#role').select_option('admin');page.locator('[data-act="tab:applications"]').click();page.locator('[data-act^="approveapp:"]').click();page.locator('#role').select_option('converted member');page.locator('.nav [data-act="page:giving"]').click();assert '25,000' in page.locator('.balance').inner_text()
 page.locator('#role').select_option('staff');page.locator('input[name=code]').fill('DEMO-TICKET-AMINA-001');page.locator('form[data-form=scan] button').click();page.locator('[data-act="checkin:DEMO-TICKET-AMINA-001"]').click();page.locator('input[name=code]').fill('DEMO-TICKET-AMINA-001');page.locator('form[data-form=scan] button').click();assert 'already used' in page.locator('dialog').inner_text();page.locator('[data-act="close"]').first.click()
 page.locator('#role').select_option('member');page.locator('.nav [data-act="page:membership"]').click();assert page.locator('.membership').count()==1;assert 'Rewards & achievements' in page.locator('#content').inner_text();page.locator('.switch .slider').click();assert page.locator('html').get_attribute('data-theme')=='dark'
 page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth');assert page.locator('.mobile').is_visible();assert not errors,errors
 print('PASS: home, carousel, totals, QR, PDF/PNG, duplicate references, pending exclusion, treasurer verification, guest ticket, application approval, retained history, duplicate check-in, membership, theme, mobile overflow. Browser executed with in-memory storage shim; not a hosted or live backend test.')
 b.close()
