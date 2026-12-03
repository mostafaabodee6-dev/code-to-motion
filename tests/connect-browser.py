"""Public connect flow: real Worker, no login, responsive RTL/LTR, failures and clipboard."""
import sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright
BASE=(sys.argv[1] if len(sys.argv)>1 else 'http://localhost:8799').rstrip('/')
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH') or None,args=['--no-sandbox'])
 context=browser.new_context(permissions=['clipboard-read','clipboard-write'])
 page=context.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(BASE+'/connect/',wait_until='networkidle')
 page.locator('#connect-health').filter(has_text='الخادم والكتالوج استجابوا').wait_for()
 assert page.locator('#connect-cli').get_attribute('aria-disabled')=='false'
 # Verify the inherited theme control works in both modes.
 page.locator('[data-theme-toggle]:visible').first.click()
 page.locator('[data-theme-toggle]:visible').first.click()
 assert page.evaluate('document.documentElement.classList.contains("dark")')
 page.locator('[data-theme-toggle]:visible').first.click()
 assert not page.locator('input[type=password]').count()
 for width in [375,768,1440]:
  for lang in ['ar','en']:
   page.set_viewport_size({'width':width,'height':1000})
   page.evaluate("lang=>{document.documentElement.lang=lang; document.documentElement.dir=lang==='ar'?'rtl':'ltr'}",lang)
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),f'overflow {width} {lang}'
   assert page.locator('a[href="/connect/"]:visible').count()>0
 for client in ['claude-code','codex','cursor','copilot','claude','windsurf','cline','gemini-cli','other']:
  page.locator(f'[data-client="{client}"]').click()
  assert page.locator(f'[data-client-panel="{client}"]').is_visible()
 page.locator('[data-client="cursor"]').click()
 page.locator('[data-client-panel="cursor"] [data-copy]').click()
 assert 'mcpServers' in page.evaluate('navigator.clipboard.readText()')
 page.locator('[name=frameworks]').fill('React, Next.js')
 page.locator('[name=languages]').fill('TypeScript')
 page.locator('[name=requirements]').fill('testing')
 page.locator('#autoskills-form [type=submit]').click()
 page.locator('#auto-results article').first.wait_for()
 assert 0<page.locator('#auto-results article').count()<=5
 page.locator('#auto-results article button').first.click()
 page.locator('#auto-results article pre').first.wait_for()
 assert 'approval_required' in page.locator('#auto-results article pre').first.inner_text()
 page.screenshot(path=str(Path(os.environ.get('SCREENSHOT_DIR','/tmp'))/'skilo-connect-desktop.png'),full_page=True)
 if os.environ.get('AXE_PATH'):
  page.add_script_tag(path=os.environ['AXE_PATH'])
  violations=page.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa']}})).violations.filter(v=>['critical','serious'].includes(v.impact)).map(v=>v.id+': '+v.nodes.map(n=>n.target.join(' ')).join(', '))")
  assert not violations,violations
 # A failed health request must disable actions, even following a previous success.
 page.route('**/mcp/health',lambda route: route.fulfill(status=503,content_type='application/json',body='{"status":"unavailable"}'))
 page.locator('#connect-check').click()
 page.locator('#connect-health').filter(has_text='Could not verify').wait_for()
 assert page.locator('#connect-cli').get_attribute('aria-disabled')=='true'
 assert page.locator('[data-one-click][aria-disabled="false"]').count()==0
 page.unroute('**/mcp/health')
 page.locator('#connect-check').click()
 page.locator('#connect-health').filter(has_text='Server and catalog responded').wait_for()
 page.set_viewport_size({'width':375,'height':900})
 page.evaluate("document.documentElement.lang='ar';document.documentElement.dir='rtl'")
 page.screenshot(path=str(Path(os.environ.get('SCREENSHOT_DIR','/tmp'))/'skilo-connect-mobile.png'),full_page=True)
 page.goto(BASE+'/',wait_until='domcontentloaded')
 assert page.locator('.skilo-hero a[href="/connect/"]').is_visible()
 page.goto(BASE+'/docs/autoskills/',wait_until='domcontentloaded')
 assert page.locator('h1').count()==1
 assert not errors,errors
 print('PASS Connect browser: no login; 3 sizes × RTL/LTR; 9 clients; clipboard; real recommendations; plan; failed-health recovery; homepage CTA; docs; no page errors')
 browser.close()
