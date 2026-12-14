"""Read-only live website regression audit. No production account or payment submission.
Install: pip install playwright && python -m playwright install chromium
Run: python tests/live_public_audit.py
For protected flows use a dedicated staging fixture, never real financial records.
"""
import os, json
from playwright.sync_api import sync_playwright

BASE=os.environ.get("AMORA_BASE_URL","https://amora-foundation.amorafoundation-tz.workers.dev").rstrip("/")
PAGES=["/","/events","/guest","/gallery","/verify","/guide","/setup","/member","/admin","/treasurer","/staff"]
issues=[]; checks=0
with sync_playwright() as p:
    browser=p.chromium.launch()
    for width,height in [(320,568),(390,844),(1440,900)]:
        for theme in ["light","dark"]:
            ctx=browser.new_context(viewport={"width":width,"height":height}, reduced_motion="reduce")
            ctx.add_init_script("localStorage.setItem('amora-appearance',"+repr(theme)+")")
            page=ctx.new_page()
            errors=[]
            page.on("pageerror",lambda error:errors.append(str(error)))
            for route in PAGES:
                errors.clear()
                try:
                    response=page.goto(BASE+route,wait_until="domcontentloaded",timeout=30000)
                    assert response and response.ok, "HTTP failure"
                    page.locator("#content").wait_for()
                    page.locator(".pack-loading").wait_for(state="detached",timeout=30000)
                    assert not page.get_by_role("heading",name="Unable to load",exact=True).count(),"Error screen"
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"),"Horizontal overflow"
                    toggle=page.locator(".workspace-menu-toggle")
                    if toggle.count() and toggle.is_visible():
                        nav=page.locator("#workspace-navigation")
                        assert not nav.is_visible(),"Menu visible before opening"
                        toggle.click()
                        assert nav.is_visible() and toggle.get_attribute("aria-expanded")=="true","Menu did not open"
                        page.keyboard.press("Escape")
                        assert not nav.is_visible(),"Escape did not close menu"
                        toggle.click();toggle.click()
                        assert not nav.is_visible(),"Repeated toggle failed"
                    if route=="/guest":
                        assert not page.locator('input[name="id"]').count(),"Guest login required"
                    if route in ["/admin","/member"]:
                        assert not page.locator('input[type="email"]').count(),"Personal email login"
                    assert not errors,"; ".join(errors)
                    checks+=1
                except Exception as error:
                    issues.append({"route":route,"width":width,"theme":theme,"error":str(error)})
            ctx.close()
    browser.close()
print(json.dumps({"passed":checks,"failed":len(issues),"issues":issues},indent=2))
raise SystemExit(bool(issues))
