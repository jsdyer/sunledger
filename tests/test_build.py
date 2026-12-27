import json
from pathlib import Path
import shutil
import sys
import tempfile
import unittest
from xml.etree import ElementTree as ET
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from build import ROOT, build, metadata


class BuildTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary.cleanup)
        self.root = Path(self.temporary.name)
        shutil.copytree(ROOT / "web", self.root / "web")
        shutil.copyfile(ROOT / "tool.json", self.root / "tool.json")
        shutil.copyfile(ROOT / "README.md", self.root / "README.md")

    def edit(self, **changes):
        tool = json.loads((self.root / "tool.json").read_text())
        tool.update(changes)
        (self.root / "tool.json").write_text(json.dumps(tool))

    def test_build_is_scoped_to_web_and_escapes_metadata(self):
        (self.root / "private.txt").write_text("must not publish")
        self.edit(title='<img src=x onerror="bad()">')
        build(self.root)
        page = (self.root / "dist/index.html").read_text()
        self.assertIn('&lt;img', page)
        self.assertNotIn('<img', page)
        self.assertNotIn('{{', page)
        self.assertIn('href="./style.css"', page)
        self.assertFalse((self.root / "dist/private.txt").exists())
        self.assertTrue((self.root / "dist/.nojekyll").exists())

    def test_generated_city_pages_match_snapshot_and_sitemap(self):
        build(self.root)
        dist = self.root / 'dist'
        data = json.loads((dist / 'data/solar.json').read_text())
        urls = {e.text for e in ET.parse(dist / 'sitemap.xml').findall('.//{*}loc')}
        directory = (dist / 'cities/index.html').read_text()
        for name, site in data['sources'].items():
            path = 'cities/' + site['slug'] + '/'
            page = (dist / path / 'index.html').read_text()
            self.assertIn('href="./' + site['slug'] + '/"', directory)
            self.assertIn('https://coolcode.ca/sunledger/' + path, urls)
            self.assertIn('first=' + site['slug'], page)
            self.assertIn('Monthly solar energy in ' + name, page)
            self.assertEqual(page.count('<th scope="row">'), 12)
        self.assertEqual(len(urls), len(data['sources']) + 4)
        self.assertIn('https://coolcode.ca/sunledger/rooftop/', urls)
        self.assertIn('https://coolcode.ca/sunledger/horizon/', urls)

    def test_opening_comparison_preserves_the_static_answer(self):
        build(self.root)
        page = (self.root / 'dist/index.html').read_text()
        self.assertIn('Halifax gets 68% more solar energy', page)
        self.assertIn('December · 2001–2020 average', page)
        self.assertIn('<b>0.68</b>', page)
        self.assertIn('<b>1.14</b>', page)

    def test_url_matches_tool_id(self):
        self.edit(url="/different/")
        with self.assertRaises(ValueError): metadata(self.root)

    def test_requires_a_source_sentence_and_a_guide_note(self):
        (self.root / "README.md").write_text("# A tool")
        with self.assertRaisesRegex(ValueError, "README note"):
            metadata(self.root)
        self.edit(data_info={"mode": "local", "detail": ""})
        with self.assertRaisesRegex(ValueError, "homepage card"):
            metadata(self.root)

    def test_browser_access_is_explicit(self):
        self.edit(access="install")
        with self.assertRaisesRegex(ValueError, "immediately usable"):
            metadata(self.root)

    def test_failed_build_keeps_existing_output(self):
        build(self.root)
        existing = (self.root / "dist/index.html").read_bytes()
        self.edit(source="javascript:bad()")
        with self.assertRaises(ValueError): build(self.root)
        self.assertEqual((self.root / "dist/index.html").read_bytes(), existing)


if __name__ == "__main__": unittest.main()
