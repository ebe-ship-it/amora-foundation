"""Read-only Playwright checks against the live build or a Worker preview."""
import asyncio
import json
import os
import shutil
from pathlib import Path

from playwright.async_api import async_playwright

BASE = os.getenv("AMORA_BASE_URL", "https://amora-foundation.amorafoundation-tz.workers.dev").rstrip("/")
SCREENS = [(320, 568), (360, 640), (390, 844), (430, 932), (768, 1024), (853, 384), (1024, 768), (1440, 900), (1920, 1080)]
if os.getenv("AMORA_A11Y_ONLY") == "1":
    SCREENS = [(390, 844)]
PAGES = {
    "/": "Together, for a kinder world.",
    "/events": "Events",
    "/guest": "Guest tickets",
    "/gallery": "Moments that matter.",
    "/verify": "Verify a document",
    "/guide": "Your guide to AMORA",
    "/credits": "Design & motion credits",
    "/setup": "Activate foundation ownership",
    "/member": "Welcome to AMORA.",
    "/admin": "Welcome to AMORA.",
    "/treasurer": "Welcome to AMORA.",
    "/staff": "Welcome to AMORA.",
}
AXE = Path(os.environ["AMORA_AXE_PATH"]).read_text() if os.getenv("AMORA_AXE_PATH") else None
SHOTS = Path(os.environ["AMORA_SCREENSHOTS"]) if os.getenv("AMORA_SCREENSHOTS") else None
LOGIN_ROUTES = {"/member", "/admin", "/treasurer", "/staff"}


async def audit():
    issues, contrast, passed = [], [], 0
    async with async_playwright() as playwright:
        proxy_url = os.getenv("AMORA_TEST_PROXY")
        browser = await playwright.chromium.launch(
            executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),
            proxy={"server": proxy_url, "bypass": "localhost,127.0.0.1"} if proxy_url else None,
        )
        limit = asyncio.Semaphore(4)

        async def run(width, height, theme):
            nonlocal passed
            async with limit:
                context = await browser.new_context(
                    viewport={"width": width, "height": height},
                    reduced_motion="reduce",
                    color_scheme=theme,
                )
                await context.add_init_script(
                    f"try {{ localStorage.setItem('amora-appearance', '{theme}'); }} catch {{}}"
                )
                if AXE and width == 390:
                    await context.add_init_script(script=AXE)
                page = await context.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                for route, title in PAGES.items():
                    errors.clear()
                    try:
                        response = await page.goto(BASE + route, wait_until="domcontentloaded", timeout=20000)
                        assert response and response.ok, f"HTTP {response.status if response else 'missing'}"
                        await page.get_by_role("heading", level=1, name=title, exact=True).wait_for(timeout=12000)
                        assert await page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Horizontal overflow"
                        assert await page.locator("html").get_attribute("data-theme") == theme, "Theme mismatch"
                        assert not errors, " / ".join(errors)
                        if route == "/":
                            await page.locator(".event-editorial").wait_for(timeout=10000)
                            toggle = page.get_by_role("button", name="Open navigation menu")
                            skip=page.locator(".skip-link")
                            assert await skip.evaluate("n => getComputedStyle(n).opacity === '0'")
                            await skip.focus()
                            assert await skip.evaluate("n => getComputedStyle(n).opacity === '1'")
                            await skip.evaluate("n => n.blur()")
                            hero=page.locator(".amora-home-hero")
                            assert await hero.get_by_role("link",name="Member sign in",exact=True).get_attribute("href") == "/member"
                            assert await hero.locator(".amora-home-actions a").count() == 2
                            assert await hero.get_by_role("link",name="Guest access",exact=True).is_visible()
                            assert await page.locator(".amora-home-content > section").count() == 3
                            assert await page.get_by_role("heading",name="Small acts. Shared purpose.",exact=True).is_visible()
                            header=page.locator(".live-header")
                            assert await header.get_by_role("link").count() == 1
                            assert await header.get_by_role("button").count() == 1
                            footer=page.locator(".amora-home-footer")
                            assert await footer.get_by_role("link",name="My tickets",exact=True).get_attribute("href") == "/member#Tickets"
                            assert await hero.evaluate("""n => {const h=n.getBoundingClientRect(),a=n.querySelector('.amora-home-actions').getBoundingClientRect(),b=n.querySelector('.amora-home-scene').getBoundingClientRect();return b.left<=h.left+1&&b.top<=h.top+1&&b.right>=h.right-1&&b.bottom>=h.bottom-1&&a.left>=h.left-1&&a.top>=h.top-1&&a.right<=h.right+1&&a.bottom<=h.bottom+1;}"""), "Hero actions or image do not fit the viewport section"
                            assert await hero.evaluate("""n => {const bottom=n.getBoundingClientRect().bottom;return bottom >= innerHeight-2 && (innerHeight < 480 || bottom <= innerHeight+4);}"""), "Landing did not fit first screen"
                            assert await footer.get_by_role("link",name="amorafoundation.tz@gmail.com").get_attribute("href") == "mailto:amorafoundation.tz@gmail.com"
                            assert await page.locator("#home-gallery").is_visible()
                            assert await footer.locator('nav a').count() == 4
                            assert await page.locator(".amora-home-scene img").evaluate("img => img.decode().then(() => img.naturalWidth > 0 && img.currentSrc.includes('garden-avenue'))")
                            await toggle.click()
                            menu_sign_in = page.locator("#workspace-navigation").get_by_role("link",name="Member sign in",exact=True)
                            assert await menu_sign_in.is_visible()
                            assert await page.locator("#workspace-navigation").get_by_role("link",name="Administration",exact=True).is_visible()
                            await page.keyboard.press("Escape")
                            assert not await menu_sign_in.is_visible()
                            assert await toggle.evaluate("(node) => node === document.activeElement"), "Menu did not restore focus"
                            await toggle.click()
                            assert await page.locator("#workspace-navigation").get_by_role("link").count() == 5
                            assert await page.locator("#workspace-navigation").get_by_role("link",name="Treasurer",exact=True).get_attribute("href") == "/treasurer"
                            await page.keyboard.press("Escape")
                            appearance=footer.get_by_role("button",name="Toggle light and dark appearance")
                            await appearance.focus()
                            await page.keyboard.press("Space")
                            assert await appearance.evaluate("(node) => node === document.activeElement"), "Theme toggle lost focus"
                            await page.keyboard.press("Space")
                        elif route == "/events":
                            open_event=page.get_by_role("button",name="Event details",exact=True)
                            if await open_event.count():
                                await open_event.first.click()
                                dialog=page.get_by_role("dialog",name="Event details",exact=True)
                                assert await dialog.is_visible()
                                assert await dialog.evaluate("node => node.scrollWidth <= node.clientWidth+1")
                                for control in await dialog.locator(".event-details-actions > *").all():
                                    assert await control.evaluate("el => el.getBoundingClientRect().height >= 44")
                                await page.keyboard.press("Escape")
                                assert await open_event.first.evaluate("node => node === document.activeElement")
                        elif route in LOGIN_ROUTES:
                            assert await page.locator('input[name="id"]').is_visible()
                            assert await page.locator('input[name="password"]').is_visible()
                            assert not await page.locator('input[type="email"]').count()
                        elif route == "/guest":
                            access_key = page.get_by_label("Private access key", exact=True)
                            assert await access_key.is_visible()
                            assert await page.get_by_label("Or upload saved key file").is_visible()
                            assert not await page.locator('input[name="id"], input[name="password"]').count()
                            assert await page.locator("#guest-contact").is_visible()
                            retrieve = page.get_by_role("button", name="Retrieve my ticket", exact=True)
                            await retrieve.click()
                            assert await access_key.evaluate("node => node === document.activeElement")
                            pay = page.get_by_role("button", name="Make a payment", exact=True)
                            booking = page.locator("#guest-proof")
                            assert await pay.count() == await booking.count()
                            if await pay.count():
                                await pay.click()
                                event = booking.get_by_label("1. Choose an event")
                                assert await event.evaluate("node => node === document.activeElement")
                            if width==390:
                                await page.get_by_role("button",name="Show me around",exact=True).click()
                                assert await page.locator("dialog.page-guide").evaluate("node => getComputedStyle(node, '::backdrop').backdropFilter === 'none'")
                                assert await page.locator(".page-guide-spotlight").is_visible()
                                await page.get_by_role("button",name="Skip",exact=True).click()
                                replay=page.get_by_role("button",name="Replay page tour",exact=True)
                                await replay.wait_for(timeout=3000)
                                assert await replay.evaluate("node => node === document.activeElement")
                                assert not await page.locator("dialog.page-guide").count()
                        if AXE and width == 390:
                            violations = await page.evaluate("""async () => {
                              const result = await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}});
                              return result.violations.map(v => ({
                                id:v.id, impact:v.impact, nodes:v.nodes.map(n=>({target:n.target, summary:n.failureSummary}))
                              }));
                            }""")
                            if violations:
                                contrast.append({"route": route, "theme": theme, "violations": violations})
                        if SHOTS and route == "/" and theme == "light" :
                            SHOTS.mkdir(parents=True, exist_ok=True)
                            await page.evaluate("document.fonts.ready")
                            await page.evaluate("document.activeElement?.blur()")
                            await page.screenshot(path=str(SHOTS / f"home-{width}x{height}.png"))
                        passed += 1
                    except Exception as error:
                        issues.append({"route": route, "width": width, "theme": theme, "error": str(error).splitlines()[0]})
                await context.close()

        await asyncio.gather(*(run(width, height, theme) for width, height in SCREENS for theme in ["light", "dark"]))
        await browser.close()
    print(json.dumps({"browser_cases_passed": passed, "failed": len(issues), "issues": issues, "accessibility": contrast}, indent=2))
    return bool(issues or contrast)


if __name__ == "__main__":
    raise SystemExit(asyncio.run(audit()))
