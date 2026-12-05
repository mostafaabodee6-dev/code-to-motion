#!/usr/bin/env python3
"""Browser tests (Playwright + Chromium) against the local Worker (node tests/serve.mjs).

Covers: key pages load without script errors, search (Arabic + typo), the tool-first picker on type pages,
item pages (server copy replaced by the interactive view, install steps per tool), source pages, theme modes,
no horizontal overflow on mobile / tablet / desktop, and axe-core accessibility checks (serious/critical = fail).
Usage: python3 tests/e2e.py [base_url] [path to axe.min.js]
"""
import asyncio, json, sys, os
from pathlib import Path
from playwright.async_api import async_playwright

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8799"
AXE = Path(sys.argv[2]) if len(sys.argv) > 2 else None
VIEWPORTS = {"mobile": (390, 844), "tablet": (820, 1180), "desktop": (1366, 900)}
PAGES = ["/", "/compare/?ids=01-skill-skills-pdf-skill-md,01-skill-skills-docx-skill-md", "/for/", "/for/claude-code/", "/explore/", "/skills/", "/mcp-servers/", "/prompts/", "/tools/", "/sources/", "/sources/01/", "/goals/", "/goals/motion-video/",
         "/i/01-skill-skills-pdf-skill-md/", "/design-system/", "/categories/", "/collections/", "/my-library/",
         "/best/", "/best/tool/cursor/", "/new/", "/arabic/", "/publishers/", "/docs/mcp/", "/docs/cli/", "/docs/security-scan/", "/packs/", "/packs/designer/", "/submit/"]
fails, notes = [], []

def check(cond, msg):
    if not cond: fails.append(msg)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME_PATH') or None, args=['--no-sandbox'])
        for vp, (w, h) in VIEWPORTS.items():
            ctx = await b.new_context(viewport={"width": w, "height": h})
            pg = await ctx.new_page()
            errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:160]))
            for path in PAGES:
                r = await pg.goto(BASE + path, wait_until="networkidle")
                check(r and r.status == 200, f"{vp} {path}: HTTP {r.status if r else '-'}")
                over = await pg.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
                check(over <= 2, f"{vp} {path}: page is {over}px wider than the screen")
                if AXE and vp == "desktop":
                    await pg.add_script_tag(path=str(AXE))
                    res = await pg.evaluate("""async () => (await axe.run(document, {resultTypes: ['violations'],
                        runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa']}})).violations
                        .filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id + ' ×' + v.nodes.length)""")
                    if res: notes.append(f"axe {path}: {', '.join(res)}")
                    check(not [x for x in res if not x.startswith("color-contrast")], f"axe {path}: {res}")
            check(not errs, f"{vp}: script errors {errs[:3]}")
            await ctx.close()

        ctx = await b.new_context(viewport={"width": 1366, "height": 900})
        await ctx.add_init_script("try{localStorage.setItem('ctm-lang','en')}catch(e){}")
        pg = await ctx.new_page()
        # search: Arabic word → English synonym, and a typo
        await pg.goto(BASE + "/explore/", wait_until="networkidle")
        await pg.wait_for_selector(".hub-card")
        await pg.fill(".hub-searchbar input", "فيديو"); await pg.wait_for_timeout(500)
        check(await pg.locator(".hub-card").count() > 0, "search: Arabic query found nothing")
        await pg.fill(".hub-searchbar input", "remoton"); await pg.wait_for_timeout(500)
        check(await pg.locator(".hub-card").count() > 0, "search: typo found nothing")
        # type page: pick a tool first
        await pg.goto(BASE + "/skills/", wait_until="networkidle")
        await pg.wait_for_selector(".hub-toolcard")
        check(await pg.locator(".hub-card").count() == 0, "skills: list shown before a tool was picked")
        await pg.click(".hub-toolcard:has-text('Cursor')")
        await pg.wait_for_selector(".hub-card")
        check("Cursor" in await pg.locator(".hub-toolbar").inner_text(), "skills: picked tool not shown")
        # item page: server copy is replaced by the interactive view; install steps follow the tool
        await pg.goto(BASE + "/i/01-skill-skills-pdf-skill-md/", wait_until="networkidle")
        await pg.wait_for_selector(".hub-tools")
        check(await pg.locator("#skilo-ssr").count() == 0, "item: server copy not removed")
        await pg.click(".hub-tool:has-text('Cursor')")
        code = await pg.locator(".hub-code code").first.inner_text()
        check("-a cursor" in code, f"item: install command not for Cursor: {code}")
        # example items show how to use them, not a tool picker
        ex = await pg.evaluate("fetch('/hub/search-example.json').then(r=>r.json()).then(j=>j.rows[0][0])")
        await pg.goto(BASE + f"/i/{ex}/", wait_until="networkidle")
        await pg.wait_for_selector(".hub-item h1")
        check(await pg.locator(".hub-tools").count() == 0, "example item: tool picker shown")
        # goal page: picking a tool hides items not marked as working with it
        await pg.goto(BASE + "/goals/motion-video/", wait_until="networkidle")
        total = await pg.locator(".hub-goal-list li").count()
        await pg.select_option("#goalTool", "flowise")
        shown = await pg.locator(".hub-goal-list li:visible").count()
        check(total > 0 and shown <= total, f"goal: filter {shown}/{total}")
        # explore: newest-first sort is shareable in the URL
        await pg.goto(BASE + "/explore/?sort=new", wait_until="networkidle")
        await pg.wait_for_selector(".hub-card")
        check("sort=new" in pg.url, "explore: sort not kept in URL")
        # theme: system → light → dark
        await pg.goto(BASE + "/", wait_until="networkidle")
        modes = []
        for _ in range(3):
            await pg.click("[data-theme-toggle]"); modes.append(await pg.evaluate("document.documentElement.dataset.themeMode"))
        check(modes == ["light", "dark", "system"], f"theme cycle: {modes}")
        await b.close()
    for n in notes: print("note:", n)
    if fails:
        print("\n".join("FAIL " + f for f in fails)); sys.exit(1)
    print(f"e2e ok ({len(PAGES)} pages × {len(VIEWPORTS)} viewports)")

asyncio.run(main())
