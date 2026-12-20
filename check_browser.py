"""Exercise the real UI with isolated databases and capture README images."""
import tempfile
import threading
import time
from pathlib import Path

import uvicorn
from playwright.sync_api import sync_playwright, expect
import main

images = Path("docs/screenshots")
images.mkdir(exist_ok=True, parents=True)


def check(browser, width, height, label):
    page = browser.new_page(viewport={"width": width, "height": height})
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(4000)
    page.goto("http://127.0.0.1:18761")
    loc = page.locator
    click = page.click
    expect(loc("#products tr")).to_have_count(7)
    expect(loc("#special")).to_contain_text("Водка")
    expect(loc(".day")).to_contain_text("Утро")
    expect(loc("#sign")).to_have_text("ЛАРЁК")
    expect(loc(".order h2")).to_have_text("У прилавка тихо…")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=images / f"{label}.png", full_page=True)
    page.fill("#find","МОЛ")
    expect(loc("#products tr")).to_have_count(1)
    page.select_option("#availability","yes")
    expect(loc("#products")).to_contain_text("не найдено")
    page.select_option("#availability","")
    page.fill("#find","")
    click("[data-cmd=invite]")
    click("[data-cmd=sale]")
    expect(loc("#toast")).to_contain_text("Не хватает товара")
    click("#products tr:first-child [data-cmd=buy]")
    click("#ok")
    expect(loc("#metrics")).to_contain_text("600 ₽")
    click("[data-cmd=sale]")
    expect(loc("#metrics")).to_contain_text("740 ₽")
    click("[data-cmd=withdraw]")
    click("#ok")
    expect(loc("#metrics")).to_contain_text("640 ₽")
    click("[data-tab=ledger]")
    expect(loc("#report")).to_contain_text("-360 ₽")
    click("[data-tab=auto]")
    page.check("#enabled")
    page.fill("#limit","7")
    click("#settings button")
    expect(loc("#toast")).to_contain_text("Правило сохранено")
    click("[data-cmd=invite]")
    click("[data-cmd=sale]")
    expect(loc("#events")).to_contain_text("Заказано 5")
    click("[data-cmd=expand]")
    expect(loc("#progress")).to_contain_text("Этап 2")
    expect(loc("#sign")).to_have_text("МАГАЗИН")
    expect(loc("#special")).to_contain_text("5 из 10 вместо 3")
    expect(loc("#sku option").last).to_have_text("Кофе")
    click("#special button")
    expect(loc("#qty")).to_have_value("4")
    click("#ok")
    expect(loc("#special")).to_contain_text("Кофе · 4 шт.")
    click("[data-cmd=invite]")
    expect(loc(".order h2")).to_have_text("Кофе × 1")
    click("[data-cmd=sale]")
    expect(loc("#special")).to_contain_text("Кофе · 3 шт.")
    if label=="desktop":
        loc(".scene").screenshot(path=images / "center.png")
    click("#sim")
    page.fill("#qty","4")
    click("#ok")
    expect(loc(".day")).to_contain_text("День 5")
    click("[data-cmd=expand]")
    expect(loc("#progress")).to_contain_text("Этап 3")
    expect(loc("#sign")).to_have_text("ПАРК")
    expect(loc("#sku option").last).to_have_text("Мороженое")
    expect(loc("#special")).to_contain_text("Мороженое · 0 шт.")
    expect(loc("#special")).to_contain_text("5 из 10 вместо 2")
    expect(loc(".weather")).to_contain_text("Жара")
    click("[data-cmd=advance]")
    expect(loc(".day")).to_contain_text("К вечеру")
    if label=="desktop":
        loc(".scene").screenshot(path=images / "park.png")
    click("#network button:first-child")
    expect(loc("#shop")).to_have_value("1")
    expect(loc("#sku option").last).to_have_text("Водка")
    click("[data-cmd=invite]")
    expect(loc(".order h2")).to_have_text("Водка × 1")
    click("[data-cmd=advance]")
    expect(loc(".day")).to_contain_text("Вечер")
    expect(loc("#special")).to_contain_text("3 из 10 вместо 1")
    expect(loc(".order h2")).to_have_text("Водка × 1")
    expect(loc("[data-cmd=sale]")).to_be_visible()
    click("[data-tab=ledger]")
    expect(loc("#entries tr").first).to_be_visible()
    expect(loc("#entries tbody tr")).to_have_count(20)
    click("[data-cmd=next]")
    expect(loc("#entries")).to_contain_text("Стр. 2")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    if label=="desktop":
        page.wait_for_selector("#toast",state="hidden",timeout=6000)
        page.screenshot(path=images / "network.png",full_page=True)
    click("#closeDay")
    click("#ok")
    expect(loc(".day")).to_contain_text("День 6")
    visitors = set()
    for i in range(5):
        click("[data-cmd=invite]")
        expect(loc("[data-cmd=sale]")).to_be_visible()
        visitors.add(loc("#street").screenshot())
        click("[data-cmd=skip]")
        expect(loc("[data-cmd=invite]")).to_be_visible()
    assert len(visitors)==5
    for day in [7,8]:
        click("#closeDay")
        click("#ok")
        expect(loc(".day")).to_contain_text(f"День {day}")
    expect(loc(".weather")).to_contain_text("Дождь")
    if label=="desktop":
        loc(".scene").screenshot(path=images / "rain.png")
    assert not errors, errors
    page.close()
    print(label, "OK")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        for size in [(1440,960,"desktop"), (390,844,"mobile")]:
            with tempfile.TemporaryDirectory() as tmp:
                main.DATABASE = str(Path(tmp) / "game.db")
                server = uvicorn.Server(uvicorn.Config(main.app, host="127.0.0.1", port=18761,
                                                       log_level="error"))
                thread = threading.Thread(target=server.run, daemon=True)
                thread.start()
                try:
                    for _ in range(100):
                        if server.started:
                            break
                        time.sleep(.05)
                    assert server.started
                    check(browser, *size)
                finally:
                    server.should_exit = True
                    thread.join(5)
        browser.close()
