"""Exercise the two-sheet maker in Chromium under a project path."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import re
import shutil
import tempfile
import threading
import xml.etree.ElementTree as ET
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "sunletter")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/sunletter/")
                assert page.locator("#badge").inner_text().lower() == "aligned"
                assert "101.2 mm" in page.locator("#kitInfo").inner_text()
                assert "13:14" in page.locator("#timing").inner_text()
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                for paper in ("Letter", "A4"):
                    pdf = page.pdf(format=paper)
                    assert len(re.findall(rb"/Type\s*/Page\b", pdf)) == 2, paper
                for name in ("card", "film"):
                    with page.expect_download() as export:
                        page.locator("#" + name + "File").click()
                    svg = ET.parse(export.value.path()).getroot()
                    assert svg.attrib["width"] == "182mm" and svg.attrib["height"] == "258mm"
                    assert svg.find(".//{*}path[@transform]") is not None
                    if name == "film":
                        assert svg.find(".//{*}g[@transform='translate(175 18) scale(-1 1)']") is not None
                page.locator("#offset").fill("10")
                assert "4.37 mm" in page.locator("#distance").inner_text()
                page.locator("#reset").click()
                page.locator("[data-mode=film]").click()
                assert "50%" in page.locator("#distance").inner_text()
                page.locator("#accuracy summary").click()
                page.locator("#turn").fill("3")
                assert "2.09 mm" in page.locator("#distance").inner_text()
                page.locator("#reset").click()
                page.locator("#time").fill("00:15")
                assert page.locator("#printAll").is_disabled()
                assert not page.locator("#sheets svg").count()
                page.locator("#best").click()
                assert page.locator("#printAll").is_enabled()
                page.locator("#word").fill("<b>")
                assert page.locator("#printAll").is_disabled()
                assert not page.locator("#status b").count()
                page.locator("#word").fill("HEY")
                page.locator("#place").select_option(label="Other coordinates")
                page.locator("#lat").fill("27.7")
                page.locator("#lon").fill("85.3")
                page.locator("#zone").fill("Asia/Kathmandu")
                page.locator("#best").click()
                assert page.locator("#printAll").is_enabled()
                assert "UTC+05:45" in page.locator("#zoneInfo").inner_text()
                for w in (320, 390, 768):
                    page.set_viewport_size({"width": w, "height": 844})
                    assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.set_viewport_size({"width": 390, "height": 844})
                page.get_by_role("button", name="Winter noon").click()
                assert "TORONTO" in page.locator("#caption").inner_text().upper()
                assert page.locator("#printAll").is_enabled()
                page.locator("#offset").fill("45")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                assert not errors, errors
                browser.close()
            print("Passed desktop, mobile, alternate zone, night guard, optical offsets, SVG and PDF checks")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
