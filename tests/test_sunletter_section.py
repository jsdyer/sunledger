"""Guard the published subpath, source tree and counter against host-only builds."""
from pathlib import Path
import subprocess
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]


class SectionTests(unittest.TestCase):
    def test_section(self):
        source = ROOT / "merged/sunletter"
        subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests"],
                       cwd=source, check=True)
        subprocess.run([sys.executable, "scripts/build.py"], cwd=ROOT, check=True)
        public = ROOT / "dist/sunletter"
        page = (public / "index.html").read_text()
        self.assertIn('href="https://coolcode.ca/sunledger/sunletter/"', page)
        self.assertIn("github.com/jsdyer/sunledger/tree/main/merged/sunletter", page)
        self.assertEqual(page.count("/assets/tool-metrics.js"), 1)
        self.assertIn('data-tool-id="sunletter"', page)
        self.assertIn('href="/sunledger/"', page)
        for asset in (source / "web").rglob("*"):
            if asset.is_file() and asset.suffix != ".html":
                self.assertEqual((public / asset.relative_to(source / "web")).read_bytes(),
                                 asset.read_bytes(), asset.name)
