"""Public/unauthenticated AMORA UI smoke test. Requires Playwright and Chromium.
Run: AMORA_BASE_URL=https://amora-foundation.amorafoundation-tz.workers.dev python tests/live_responsive.py
Uses no real member credentials; intercepts backend reads for repeatable layout tests.
"""
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("AMORA_BASE_URL", "http://localhost:4173").rstrip("/")
SCREENS = [(320,568),(360,640),(390,844),(430,932),(768,1024),(1024,768),(1440,900),(853,384)]
PAGES = [("/", "For the youth"), ("/member","Welcome back"), ("/admin","Welcome back"),
         ("/treasurer","Welcome back"), ("/guest","Come as you are."), ("/staff","Welcome back"),
         ("/gallery","Moments that matter"), ("/verify","Verify a document"),
         ("/guide","Your guide to AMORA"), ("/setup","Activate foundation ownership")]

def intercept(route):
    if route.request.method == "OPTIONS":
        route.fulfill(status=204, headers={"access-control-allow-origin":"*","access-control-allow-methods":"GET,POST,OPTIONS","access-control-allow-headers":"apikey,authorization,content-type"})
        return
    route.fulfill(status=200, content_type="application/json", headers={"access-control-allow-origin":"*"}, body="false" if "/rpc/" in route.request.url else "[]")

def run():
    checks = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width,height in SCREENS:
            for color in ("light","dark"):
                ctx=browser.new_context(viewport={"width":width,"height":height}, color_scheme=color, reduced_motion="reduce")
                ctx.add_init_script("localStorage.setItem('amora-appearance', " + repr(color) + ")")
                ctx.route("https://fitmzulpckjxwkrowccz.supabase.co/**", intercept)
                page=ctx.new_page()
                errors=[]
                page.on("pageerror",lambda err:errors.append(str(err)))
                for path,heading in PAGES:
                    page.goto(BASE+path,wait_until="domcontentloaded")
                    page.get_by_role("heading",name=heading,exact=False).first.wait_for(timeout=15000)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (width,height,color,path,"horizontal overflow")
                    assert not errors, (path,errors)
                    if path=="/guest":
                        assert page.locator('input[name="id"]').count()==0
                        assert page.get_by_role("heading", name="Want to become an AMORA member?").count()==1
                        assert page.get_by_role("button", name="Request membership", exact=True).count()==1
                    if path=="/member":
                        assert page.locator('input[name="id"]').count()==1
                        assert page.locator('input[type="email"]').count()==0
                        page.get_by_role("button",name="Show password",exact=True).click()
                        assert page.locator('input[name="password"]').get_attribute("type")=="text"
                        page.get_by_role("button",name="Hide password",exact=True).click()
                        page.get_by_role("button",name="Help",exact=True).click()
                        page.get_by_role("dialog").get_by_text("Get your ID",exact=True).wait_for()
                        page.get_by_role("button",name="Close guide").click()
                    checks+=1
                ctx.close()
        browser.close()
    print(f"{checks} mocked public/role-login viewport cases passed. Real backend/auth not tested.")
if __name__=="__main__":
    run()
