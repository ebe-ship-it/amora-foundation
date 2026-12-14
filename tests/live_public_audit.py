"""Read-only Playwright checks against the live build or a Worker preview."""
import asyncio
import json
import os
import shutil
from pathlib import Path

from playwright.async_api import async_playwright

BASE = os.getenv("AMORA_BASE_URL", "https://amora-foundation.amorafoundation-tz.workers.dev").rstrip("/")
SCREENS = [(320, 568), (360, 640), (390, 844), (768, 1024), (853, 384), (1440, 900)]
if os.getenv("AMORA_A11Y_ONLY") == "1":
    SCREENS = [(390, 844)]
PAGES = {
    "/": "There’s a place for you here.",
    "/events": "Events",
    "/guest": "Come as you are.",
    "/gallery": "Moments that matter.",
    "/verify": "Verify a document",
    "/guide": "Your guide to AMORA",
    "/credits": "Design & motion credits",
    "/setup": "Activate foundation ownership",
    "/member": "Welcome to AMORA.",
    "/admin": "Welcome to AMORA.",
    "/treasurer": "Welcome to AMORA.",
    "/staff": "Welcome to AMORA.",
    "/it": "Welcome to AMORA.",
}
AXE = Path(os.environ["AMORA_AXE_PATH"]).read_text() if os.getenv("AMORA_AXE_PATH") else None
SHOTS = Path(os.environ["AMORA_SCREENSHOTS"]) if os.getenv("AMORA_SCREENSHOTS") else None
LOGIN_ROUTES = {"/member", "/admin", "/treasurer", "/staff", "/it"}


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
                            assert await page.get_by_role("main").get_by_role("link",name="Member sign-in",exact=True).is_visible()
                            assert await page.get_by_role("main").get_by_role("link",name="Guest access",exact=True).first.is_visible()
                            await toggle.click()
                            menu_sign_in = page.get_by_role("navigation").get_by_role("link",name="Member sign-in",exact=True)
                            assert await menu_sign_in.is_visible()
                            assert await page.get_by_role("link", name="Administrator", exact=True).is_visible()
                            await page.keyboard.press("Escape")
                            assert not await menu_sign_in.is_visible()
                            assert await toggle.evaluate("(node) => node === document.activeElement"), "Menu did not restore focus"
                        elif route in LOGIN_ROUTES:
                            assert await page.locator('input[name="id"]').is_visible()
                            assert await page.locator('input[name="password"]').is_visible()
                            assert not await page.locator('input[type="email"]').count()
                        elif route == "/guest":
                            assert await page.get_by_label("AMORA ticket code").is_visible()
                            assert await page.get_by_text("It is not your M-Pesa transaction ID or your private conversation code", exact=False).is_visible()
                            assert await page.get_by_role("button",name="Send to AMORA",exact=True).is_visible()
                            assert not await page.get_by_role("button",name="Upload M-Pesa screenshot",exact=True).count()
                            assert not await page.locator('input[name="id"], input[name="password"]').count()
                            assert await page.get_by_role("button",name="Message AMORA administration",exact=True).is_visible()
                            if width==390:
                                await page.get_by_role("button",name="Show me around",exact=True).click()
                                assert await page.locator("dialog.page-guide").evaluate("node => getComputedStyle(node, '::backdrop').backdropFilter === 'none'")
                                assert await page.locator(".page-guide-spotlight").is_visible()
                                await page.keyboard.press("Escape")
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
                        if SHOTS and route == "/" and theme == "light" and width in [390, 1440]:
                            SHOTS.mkdir(parents=True, exist_ok=True)
                            await page.evaluate("document.fonts.ready")
                            await page.evaluate("document.activeElement?.blur()")
                            await page.screenshot(path=str(SHOTS / f"after-home-{'mobile' if width == 390 else 'desktop'}.png"))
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
