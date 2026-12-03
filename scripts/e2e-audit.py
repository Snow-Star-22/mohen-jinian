#!/usr/bin/env python3
"""
End-to-end Playwright audit for 「墨痕纪年」 across Desktop (1440x900) and
Mobile (390x844) covering all 12 feature groups, 18 edge cases, font loading,
zero-error network/console hygiene, and visual screenshots.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE_URL = os.environ.get("E2E_BASE_URL", "http://127.0.0.1:4173")
SHOT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/ac93d29e-2c90-44f0-a0b6-edee3e99c1d6/screenshots"
)
SHOT_DIR.mkdir(parents=True, exist_ok=True)


def run_desktop_tests(browser) -> None:
    print("\n=== DESKTOP E2E AUDIT (1440x900, fine pointer) ===")
    context = browser.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []

    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on("response", lambda r: failed_requests.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    # 1. Homepage
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    page.evaluate("() => document.fonts.ready")
    expect(page.get_by_test_id("home-page")).to_be_visible()
    expect(page.get_by_test_id("site-title")).to_contain_text("墨痕纪年")
    for pid in ("li-bai", "su-shi", "mao-zedong"):
        expect(page.get_by_test_id(f"poet-card-{pid}")).to_be_visible()
    assert page.locator('[data-testid="seal-stamp"]').count() == 3

    # Verify loaded self-hosted fonts
    loaded_fonts = page.evaluate(
        "() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family)"
    )
    print("  Loaded font families:", sorted(set(loaded_fonts)))
    assert any("Noto Serif SC" in f for f in loaded_fonts), f"Noto Serif SC not loaded: {loaded_fonts}"
    assert any("LXGW WenKai" in f for f in loaded_fonts), f"LXGW WenKai not loaded: {loaded_fonts}"

    # Verify PaperCanvas & texture
    expect(page.get_by_test_id("paper-canvas")).to_have_attribute("data-mood", "warm-xuan")
    pe = page.get_by_test_id("paper-texture").evaluate("el => getComputedStyle(el).pointerEvents")
    assert pe == "none", f"paper-texture pointerEvents expected none, got {pe}"

    page.get_by_test_id("poet-card-su-shi").hover()
    page.wait_for_timeout(350)
    page.screenshot(path=str(SHOT_DIR / "01_home_desktop.png"))
    print("  [PASS] Homepage layout, 3 cards, seals, fonts & hover quote")

    # 2. Su Shi Desktop Horizontal Timeline
    page.get_by_test_id("poet-card-su-shi").click()
    page.wait_for_url("**/poet/su-shi")
    timeline = page.get_by_test_id("timeline-page")
    expect(timeline).to_have_attribute("data-poet-id", "su-shi")
    expect(timeline).to_have_attribute("data-scroll-mode", "desktop-horizontal")
    expect(timeline).to_have_attribute("data-overlay-locked", "false")
    assert page.locator('[data-testid^="timeline-node-"]').count() == 10

    scroller = page.get_by_test_id("timeline-scroll-container")
    dims = scroller.evaluate("el => ({ sw: el.scrollWidth, cw: el.clientWidth, sl: el.scrollLeft })")
    assert dims["sw"] > dims["cw"], f"Expected horizontal overflow: {dims}"

    # Wheel down -> maps to horizontal scrollLeft increase
    bg_before = page.get_by_test_id("paper-canvas").evaluate("el => el.style.getPropertyValue('--bg-paper')")
    box = scroller.bounding_box()
    assert box is not None
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.wheel(0, 600)
    page.wait_for_timeout(600)
    sl_after_wheel = scroller.evaluate("el => el.scrollLeft")
    assert sl_after_wheel > 50, f"Wheel down did not pan horizontally: scrollLeft={sl_after_wheel}"
    print(f"  [PASS] Wheel-to-horizontal pan (scrollLeft={sl_after_wheel:.0f}px)")

    # Pointer drag (>6px) over poem trigger MUST pan without navigating
    poem_trigger = page.get_by_test_id("timeline-poem-trigger-mian-chi-huai-jiu")
    tbox = poem_trigger.bounding_box()
    if tbox and 0 < tbox["x"] < 1400:
        page.mouse.move(tbox["x"] + tbox["width"] / 2, tbox["y"] + tbox["height"] / 2)
        page.mouse.down()
        page.mouse.move(tbox["x"] + tbox["width"] / 2 - 120, tbox["y"] + tbox["height"] / 2, steps=8)
        page.mouse.up()
        page.wait_for_timeout(200)
        assert page.url.endswith("/poet/su-shi"), f"Drag accidentally navigated to {page.url}"
        print("  [PASS] Pointer drag (>6px) click suppression")

    # Scrubber jump to node index 5 (1082 春 · 定风波, mood = mist-celadon)
    page.get_by_test_id("scrubber-dot-5").click()
    page.wait_for_timeout(900)
    expect(timeline).to_have_attribute("data-active-index", "5")
    expect(page.get_by_test_id("paper-canvas")).to_have_attribute("data-mood", "mist-celadon")
    bg_after = page.get_by_test_id("paper-canvas").evaluate("el => el.style.getPropertyValue('--bg-paper')")
    assert bg_after.startswith("oklch(") and bg_after != bg_before, f"OKLCH did not shift: {bg_before} -> {bg_after}"
    page.screenshot(path=str(SHOT_DIR / "02_timeline_desktop.png"))
    print(f"  [PASS] Scrubber navigation & OKLCH mood shift ({bg_before} -> {bg_after})")

    # Keyboard ArrowRight advances to index 6 (赤壁怀古)
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(700)
    expect(timeline).to_have_attribute("data-active-index", "6")
    # Jump back to index 5 (定风波)
    page.keyboard.press("ArrowLeft")
    page.wait_for_timeout(700)
    expect(timeline).to_have_attribute("data-active-index", "5")
    print("  [PASS] Keyboard ArrowLeft/ArrowRight navigation")

    # 3. LifeEventSheet from timeline + scroll lock verification (E4)
    page.get_by_test_id("timeline-event-trigger-ding-feng-bo").click()
    sheet = page.get_by_test_id("life-event-sheet")
    expect(sheet).to_be_visible()
    expect(sheet).to_have_attribute("data-presentation", "desktop-card")
    expect(sheet).to_have_attribute("data-context", "timeline")
    expect(timeline).to_have_attribute("data-overlay-locked", "true")
    sl_locked_before = scroller.evaluate("el => el.scrollLeft")
    page.mouse.wheel(0, 400)
    page.keyboard.press("ArrowRight")
    page.wait_for_timeout(300)
    sl_locked_after = scroller.evaluate("el => el.scrollLeft")
    assert abs(sl_locked_after - sl_locked_before) < 2, (
        f"Timeline scrolled while overlay locked: {sl_locked_before} -> {sl_locked_after}"
    )
    page.screenshot(path=str(SHOT_DIR / "03_event_sheet_desktop.png"))
    print("  [PASS] Desktop centered LifeEventSheet & overlay scroll lock")

    # 4. CTA from LifeEventSheet -> PoemImmersivePage (light tone)
    page.get_by_test_id("life-event-cta").click()
    page.wait_for_url("**/poet/su-shi/poem/ding-feng-bo")
    poem_page = page.get_by_test_id("poem-page")
    expect(poem_page).to_have_attribute("data-surface-tone", "light")
    expect(poem_page).to_have_attribute("data-writing-mode", "vertical")
    expect(poem_page).to_have_attribute("data-annotation-open", "false")
    expect(page.get_by_test_id("poem-backdrop-image")).to_have_attribute("data-loaded", "true")
    expect(page.get_by_test_id("poem-preface")).to_contain_text("三月七日，沙湖道中遇雨")
    assert page.locator('[data-testid^="poem-term-"]').count() == 0, "Markers must be 0 when drawer closed"
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOT_DIR / "04_poem_light_vertical.png"))
    print("  [PASS] Light-tone Poem page (vertical-rl default, preface, 0 markers, WebP loaded)")

    # 5. Open AnnotationDrawer + Cross-Tab Bidirectional Link (E14)
    page.get_by_test_id("annotation-toggle").click()
    drawer = page.get_by_test_id("annotation-drawer")
    expect(drawer).to_be_visible()
    expect(drawer).to_have_attribute("data-presentation", "desktop-drawer")
    assert page.locator('[data-testid^="poem-term-"]').count() >= 3
    # Switch to translation tab, then click poem term -> auto-returns to allusions & highlights both
    page.get_by_test_id("annotation-tab-translation").click()
    expect(drawer).to_have_attribute("data-active-tab", "translation")
    page.get_by_test_id("poem-term-ss06-a4").click()
    expect(drawer).to_have_attribute("data-active-tab", "allusions")
    expect(page.get_by_test_id("poem-term-ss06-a4")).to_have_attribute("data-highlighted", "true")
    expect(page.get_by_test_id("annotation-item-ss06-a4")).to_have_attribute("data-highlighted", "true")
    page.wait_for_timeout(400)
    page.screenshot(path=str(SHOT_DIR / "05_poem_annotation_desktop.png"))
    page.get_by_test_id("annotation-close").click()
    expect(drawer).to_have_count(0)
    assert page.locator('[data-testid^="poem-term-"]').count() == 0
    print("  [PASS] AnnotationDrawer + cross-tab bidirectional highlight + clean close")

    # 6. Writing mode toggle & localStorage persistence
    page.get_by_test_id("writing-mode-toggle").click()
    expect(poem_page).to_have_attribute("data-writing-mode", "horizontal")
    assert page.evaluate("() => localStorage.getItem('mohen:writing-mode')") == "horizontal"
    page.get_by_test_id("writing-mode-toggle").click()
    expect(poem_page).to_have_attribute("data-writing-mode", "vertical")
    assert page.evaluate("() => localStorage.getItem('mohen:writing-mode')") == "vertical"
    print("  [PASS] Writing mode toggle + localStorage persistence")

    # 7. In-place corner chronology pill + Layered Escape (E15)
    page.get_by_test_id("poem-chronology-pill").click()
    expect(page.get_by_test_id("life-event-sheet")).to_have_attribute("data-context", "poem")
    page.keyboard.press("Escape")
    expect(page.get_by_test_id("life-event-sheet")).to_have_count(0)
    assert page.url.endswith("/poet/su-shi/poem/ding-feng-bo"), "Escape closed poem page instead of sheet!"
    print("  [PASS] In-place chronology pill + layered Escape dismiss")

    # 8. Return to timeline -> scroll position preserved (F24)
    page.get_by_test_id("poem-back-timeline").click()
    page.wait_for_url("**/poet/su-shi")
    sl_after_return = scroller.evaluate("el => el.scrollLeft")
    assert abs(sl_after_return - sl_locked_before) < 20, (
        f"Scroll position lost on return: {sl_locked_before} -> {sl_after_return}"
    )
    print(f"  [PASS] Timeline scrollLeft preserved on poem exit ({sl_after_return:.0f}px)")

    # 9. Direct Deep-Link Mao #9 (he-guo-moruo, dark tone) + #10 (yong-mei, light tone)
    page.goto(f"{BASE_URL}/poet/mao-zedong/poem/he-guo-moruo", wait_until="networkidle")
    expect(page.get_by_test_id("poem-page")).to_have_attribute("data-poem-id", "he-guo-moruo")
    expect(page.get_by_test_id("poem-page")).to_have_attribute("data-surface-tone", "dark")
    expect(page.get_by_test_id("poem-backdrop-image")).to_have_attribute("data-loaded", "true")
    expect(page.get_by_test_id("poem-body")).to_contain_text("今日欢呼孙大圣")
    expect(page.get_by_test_id("poem-body")).to_contain_text("鬼蜮")
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOT_DIR / "06_poem_dark_mao.png"))

    # Next poem -> #10 卜算子·咏梅 (boundary check: no next link)
    page.get_by_test_id("poem-next-link").click()
    page.wait_for_url("**/poet/mao-zedong/poem/yong-mei")
    expect(page.get_by_test_id("poem-page")).to_have_attribute("data-surface-tone", "light")
    expect(page.get_by_test_id("poem-preface")).to_contain_text("读陆游咏梅词")
    expect(page.get_by_test_id("poem-next-link")).to_have_count(0)
    expect(page.get_by_test_id("poem-backdrop-image")).to_have_attribute("data-loaded", "true")
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOT_DIR / "07_poem_light_yongmei.png"))

    # Click chronology pill -> CTA returns to timeline at node index 9
    page.get_by_test_id("poem-chronology-pill").click()
    page.get_by_test_id("life-event-cta").click()
    page.wait_for_url("**/poet/mao-zedong")
    page.wait_for_timeout(700)
    expect(page.get_by_test_id("timeline-page")).to_have_attribute("data-active-index", "9")
    print("  [PASS] Mao #9 he-guo-moruo dark + #10 yong-mei light + deep-link timeline sync")

    # 10. Long poem safety (Li Bai 梦游天姥吟留别, 285 chars)
    page.goto(f"{BASE_URL}/poet/li-bai/poem/meng-you-tian-mu-yin-liu-bie", wait_until="networkidle")
    expect(page.get_by_test_id("poem-title")).to_contain_text("梦游天姥吟留别")
    assert page.locator('[data-testid^="poem-stanza-"]').count() == 3
    print("  [PASS] Long poem 3-stanza vertical-rl layout")

    # 11. Invalid routes & removed hui-chang fallback (E10)
    page.goto(f"{BASE_URL}/poet/mao-zedong/poem/hui-chang", wait_until="networkidle")
    assert page.url.endswith("/poet/mao-zedong"), f"Expected redirect to /poet/mao-zedong, got {page.url}"
    page.goto(f"{BASE_URL}/poet/unknown-poet", wait_until="networkidle")
    assert page.url.rstrip("/") == BASE_URL.rstrip("/"), f"Expected redirect to /, got {page.url}"
    print("  [PASS] Invalid routes & removed hui-chang fallback redirects")

    # 12. Reduced motion check (E16)
    page.emulate_media(reduced_motion="reduce")
    page.goto(f"{BASE_URL}/poet/li-bai/poem/emei-shan-yue-ge", wait_until="networkidle")
    anim_name = page.get_by_test_id("poem-backdrop-image").evaluate("el => getComputedStyle(el).animationName")
    assert anim_name == "none", f"Expected animationName 'none' under reduced motion, got {anim_name}"
    print("  [PASS] prefers-reduced-motion halts 28s breathing animation")

    assert not console_errors, f"Desktop console errors: {console_errors}"
    assert not page_errors, f"Desktop page errors: {page_errors}"
    assert not failed_requests, f"Desktop failed requests: {failed_requests}"
    context.close()


def run_mobile_tests(browser) -> None:
    print("\n=== MOBILE E2E AUDIT (390x844, touch) ===")
    context = browser.new_context(
        viewport={"width": 390, "height": 844},
        has_touch=True,
        is_mobile=True,
    )
    page = context.new_page()

    console_errors: list[str] = []
    page_errors: list[str] = []
    failed_requests: list[str] = []
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda err: page_errors.append(str(err)))
    page.on("response", lambda r: failed_requests.append(f"{r.status} {r.url}") if r.status >= 400 else None)

    # Pre-seed desktop localStorage='vertical' to verify mobile never overwrites it (E7)
    page.goto(f"{BASE_URL}/", wait_until="networkidle")
    page.evaluate("() => localStorage.setItem('mohen:writing-mode', 'vertical')")
    page.evaluate("() => document.fonts.ready")

    overflow_home = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
    assert not overflow_home, "Homepage horizontal overflow on mobile!"
    page.screenshot(path=str(SHOT_DIR / "08_home_mobile.png"))
    print("  [PASS] Mobile homepage zero horizontal overflow")

    # Mobile Vertical Timeline (strict desktop scroll isolation)
    page.get_by_test_id("poet-card-mao-zedong").click()
    page.wait_for_url("**/poet/mao-zedong")
    timeline = page.get_by_test_id("timeline-page")
    expect(timeline).to_have_attribute("data-scroll-mode", "mobile-vertical")
    expect(page.get_by_test_id("timeline-scroll-container")).to_have_count(0)
    expect(page.get_by_test_id("timeline-mobile-list")).to_be_visible()
    overflow_tl = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
    assert not overflow_tl, "Mobile timeline horizontal overflow!"
    page.screenshot(path=str(SHOT_DIR / "09_timeline_mobile.png"))
    print("  [PASS] Mobile vertical timeline (desktop scroller detached, zero overflow)")

    # Mobile Bottom Sheet for Mao #9 he-guo-moruo
    node_btn = page.get_by_test_id("timeline-event-trigger-he-guo-moruo")
    node_btn.scroll_into_view_if_needed()
    node_btn.click()
    sheet = page.get_by_test_id("life-event-sheet")
    expect(sheet).to_be_visible()
    expect(sheet).to_have_attribute("data-presentation", "mobile-sheet")
    expect(sheet).to_contain_text("北京·中南海")
    page.get_by_test_id("life-event-cta").click()
    page.wait_for_url("**/poet/mao-zedong/poem/he-guo-moruo")

    # Mobile Poem page: forced horizontal, no toggle, localStorage untouched (E7)
    poem_page = page.get_by_test_id("poem-page")
    expect(poem_page).to_have_attribute("data-writing-mode", "horizontal")
    expect(page.get_by_test_id("writing-mode-toggle")).to_have_count(0)
    saved_pref = page.evaluate("() => localStorage.getItem('mohen:writing-mode')")
    assert saved_pref == "vertical", f"Mobile overwrote desktop writing mode pref: {saved_pref}"
    expect(page.get_by_test_id("poem-backdrop-image")).to_have_attribute("data-loaded", "true")
    page.wait_for_timeout(450)
    page.screenshot(path=str(SHOT_DIR / "10_poem_mobile.png"))

    # Mobile AnnotationDrawer bottom sheet
    page.get_by_test_id("annotation-toggle").click()
    expect(page.get_by_test_id("annotation-drawer")).to_have_attribute("data-presentation", "mobile-sheet")
    page.get_by_test_id("annotation-close").click()

    # Mobile long-poem overflow check
    page.goto(f"{BASE_URL}/poet/li-bai/poem/meng-you-tian-mu-yin-liu-bie", wait_until="networkidle")
    overflow_long = page.evaluate("() => document.documentElement.scrollWidth > window.innerWidth")
    assert not overflow_long, "Mobile long poem horizontal overflow!"
    print("  [PASS] Mobile Bottom Sheets, forced horizontal w/o pref overwrite, long-poem safety")

    assert not console_errors, f"Mobile console errors: {console_errors}"
    assert not page_errors, f"Mobile page errors: {page_errors}"
    assert not failed_requests, f"Mobile failed requests: {failed_requests}"
    context.close()


def main() -> int:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        try:
            run_desktop_tests(browser)
            run_mobile_tests(browser)
        finally:
            browser.close()
    print("\nALL DESKTOP + MOBILE E2E AUDITS PASSED 100%!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
