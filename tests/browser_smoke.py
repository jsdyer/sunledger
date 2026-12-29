"""Exercise the solar ledger at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
from urllib.parse import parse_qs, urlsplit
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator('#work').wait_for(state='visible')
                assert page.locator('#chosen').inner_text() == 'December'
                assert page.locator('#first-energy').inner_text() == '0.68'
                assert page.locator('#second-energy').inner_text() == '1.14'
                assert page.locator('#months button').count() == 12
                assert page.locator('#next-month').is_disabled()
                assert page.get_attribute('#sun-letter','href') == '/sunledger/sunletter/'
                assert 'Halifax gets 68%' in page.inner_text('#solar-answer')
                assert page.inner_text('#flip-month') == 'Try July →'
                assert page.locator('#flip-month').get_attribute('data-coolcode-action') is not None
                assert page.locator('#months [aria-pressed=true]').get_attribute('data-coolcode-action') is None
                page.locator('#flip-month').press('Enter')
                assert 'Langley gets 14%' in page.inner_text('#solar-answer')
                assert page.locator('.solar-row b').all_text_contents() == ['6.19', '5.45']
                assert 'month=7' in page.url
                assert page.inner_text('#chosen') == 'July'
                page.reload()
                page.wait_for_selector('#work')
                assert page.inner_text('#flip-month') == 'Try December →'
                page.click('#flip-month')
                assert page.inner_text('#chosen') == 'December'
                page.locator('#widest').click()
                assert page.inner_text('#chosen') == 'March' and 'month=3' in page.url
                page.locator('#closest').click()
                assert page.inner_text('#chosen') == 'June'
                page.locator('#prev-month').click()
                assert page.inner_text('#chosen') == 'May'
                page.locator('#next-month').click()
                assert page.inner_text('#months [aria-pressed=true]') == 'Jun'
                page.locator('#months [aria-label="January"]').click()
                assert page.locator('#prev-month').is_disabled()
                page.locator('#month').select_option('6')
                assert page.locator('#flip-month').is_hidden()
                assert page.locator('#flip-month').get_attribute('data-coolcode-action') is None
                assert 'almost equal' in page.inner_text('#solar-answer')
                assert page.locator('#first-energy').inner_text() == '5.52'
                assert page.locator('#second-energy').inner_text() == '5.53'
                page.locator('#period').select_option('2024')
                assert page.locator('#first-energy').inner_text() != '5.52'
                page.locator('#benchmark').uncheck()
                assert not page.locator('#first-energy-ref').is_visible()
                page.locator('#month-summary').click()
                assert page.locator('#history tr.current th').inner_text() == '2024'
                assert page.locator('#history tr.current td').first.inner_text() == page.locator('#first-energy').inner_text()
                page.locator('#month-summary').click()
                page.get_by_text('Annual means by year', exact=True).click()
                assert page.locator('#annual tr.current td').first.inner_text() != '—'
                page.get_by_text('Annual means by year', exact=True).click()
                page.locator('#benchmark').check()
                page.locator('#period').select_option('2001–2020')
                page.locator('#month').select_option('12')
                page.screenshot(path=str(screenshots / 'desktop.png'), full_page=True)
                page.set_viewport_size({'width': 375, 'height': 812})
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.locator('#months [aria-label="July"]').click()
                assert page.inner_text('#chosen') == 'July'
                page.reload()
                page.wait_for_selector('#work')
                assert page.inner_text('#chosen') == 'July'
                page.locator('#chart rect[cursor]').nth(5).click()
                assert page.locator('#chosen').inner_text() == 'June'
                page.screenshot(path=str(screenshots / 'mobile.png'), full_page=True)
                page.locator('#first').select_option('Winnipeg')
                page.locator('#second').select_option('Toronto')
                page.locator('#month').select_option('12')
                assert page.locator('#first-energy').inner_text() == '1.00'
                assert page.locator('#second-energy').inner_text() == '1.17'
                assert 'Toronto gets 17%' in page.inner_text('#solar-answer')
                assert page.locator('.solar-row b').all_text_contents() == ['1.00', '1.17']
                assert page.locator('#first-profile').get_attribute('href') == './cities/winnipeg/'
                assert 'Toronto' in page.locator('#thead').text_content()
                assert 'first=winnipeg' in page.url
                page.reload()
                page.locator('#work').wait_for(state='visible')
                assert page.locator('#first-energy').inner_text() == '1.00'
                page.locator('#first-profile').click()
                page.get_by_role('heading', name='Monthly solar energy in Winnipeg, Manitoba').wait_for()
                page.get_by_role('link', name='See this month in the chart').click()
                page.locator('#work').wait_for(state='visible')
                assert page.locator('#first').input_value() == 'Winnipeg'
                # Offline fixture for a year, a directory outage and a replacement city.
                import datetime
                day_calls=[]
                def days(route):
                    query=parse_qs(urlsplit(route.request.url).query)
                    if 'date' in query:
                        day_calls.append((query['lat'][0],query['date'][0]))
                        # A mismatched date must clear the comparison.
                        row=dict(date='2007-02-19',sunrise='08:22:07',sunset='18:07:05',day_length='9:44:58')
                        route.fulfill(json=dict(status='OK',results=row),headers={'Access-Control-Allow-Origin':'*'})
                        return
                    year=int(query['date_start'][0][:4])
                    if year==2007 and query['lat']==['60.71611']:
                        route.fulfill(status=503,body='',headers={'Access-Control-Allow-Origin':'*'})
                        return
                    times=[dict(date=str(datetime.date(year,1,1)+datetime.timedelta(days=i)),
                                sunrise='08:00:00',sunset='16:00:00',day_length='8:00:00')
                           for i in range(365)]
                    route.fulfill(json=dict(status='OK',results=times),headers={'Access-Control-Allow-Origin':'*'})
                page.route('https://api.sunrisesunset.io/**',days)
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/daylight/?day=2026-02-01")
                page.locator('#lead').wait_for()
                assert 'Glasgow' in page.inner_text('#cards')
                page.fill('#q1','Edinburg')
                page.click('#go')
                page.get_by_text('June 21',exact=True).click()
                assert 'Edinburgh' in page.inner_text('#cards')
                assert 'day=2026-06-21' in page.url
                base=f"http://127.0.0.1:{server.server_port}/example-tool/daylight/"
                target=base+'?a=6180550&b=6185377&day=2007-02-19'
                page.goto(target)
                page.locator('#lead').wait_for(timeout=5000)
                assert day_calls==[('60.71611','2007-02-19')]
                assert 'Whitehorse' in page.inner_text('#lead') and 'Yellowknife' in page.inner_text('#cards')
                assert 'only' in page.inner_text('#status')
                assert not any(page.locator('#'+i).is_visible() for i in ('plot','slider','change','download'))
                assert page.locator('#share').get_attribute('href')=='?a=6180550&b=6185377&day=2007-02-19'
                page.fill('#date','2007-02-20')
                page.wait_for_function("document.getElementById('status').textContent.includes('unavailable for Whitehorse')",timeout=5000)
                assert page.locator('#results').is_hidden()
                page.fill('#date','2026-02-19')
                page.locator('#slider').wait_for(timeout=5000)
                assert page.locator('#download').is_visible()
                page.goto(target.replace('2007-02-19','2007-02-29'))
                page.wait_for_function("document.getElementById('status').textContent.includes('valid date')",timeout=5000)
                assert page.locator('#results').is_hidden()
                page.goto(target.replace('6180550','999999999'))
                page.wait_for_function("document.getElementById('status').textContent.includes('could not find')",timeout=5000)
                assert page.locator('#results').is_hidden()
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                assert not errors, errors
                page.get_by_role('link', name='Rooftop solar').click()
                page.locator('#desk').wait_for()
                assert page.locator('#plot button').count() == 12
                assert page.locator('#city-b').input_value() == 'glasgow'
                page.get_by_text('Turn a roof',exact=True).click()
                assert page.locator('#city-b').input_value() == 'langley'
                assert page.locator('#face-b').input_value() == 'west'
                page.select_option('#tilt-b','60')
                page.locator('#plot button').nth(10).click()
                assert page.locator('#detail h2').inner_text() == 'November'
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.reload()
                page.locator('#desk').wait_for()
                assert page.locator('#detail h2').inner_text() == 'November'
                assert page.locator('#face-b').input_value() == 'west'
                assert page.locator('#tilt-b').input_value() == '60'
                page.get_by_text('Shallow vs steep',exact=True).click()
                assert page.locator('#tilt-a').input_value() == '10'
                page.locator('#plot button').nth(11).click()
                page.get_by_text('Compare for the year',exact=True).click()
                assert page.locator('#tilt-b').input_value() == '35'
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                assert not errors, errors
                page.get_by_role('link', name='Terrain sunrise').click()
                page.locator('#months button').first.wait_for()
                assert page.locator('#place').input_value() == 'banff'
                assert page.locator('#months button').count() == 12
                assert page.locator('#tr').inner_text() > page.locator('#fr').inner_text()
                assert page.locator('#ts').inner_text() < page.locator('#fs').inner_text()
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                with page.expect_download() as file:
                    page.click('#save-skyline')
                profile=json.loads(file.value.path().read_text())
                assert profile["samples"][12] == [90,13.4]
                link=page.get_attribute('#orion','href')
                assert link.startswith('https://coolcode.ca/skygeometry/#')
                assert json.loads(parse_qs(urlsplit(link).fragment)['skyline'][0]) == profile
                page.click('#scan summary')
                page.wait_for_selector('#annual-day')
                assert page.locator('#annual-bars span').count() in (365,366)
                page.click('#most')
                selected=page.inner_text('#annual-note')[:10]
                assert selected in page.inner_text('#scan-status')
                page.click('#open-day')
                assert page.input_value('#day') == selected
                page.click('#scan summary')
                page.click('[data-md="12-21"]')
                page.click('#high')
                assert 'Direct sun' in page.inner_text('#instant')
                page.click('#last')
                page.select_option('#place', 'langley')
                page.locator('#months button').nth(5).click()
                assert 'place=langley' in page.url and '-06-21' in page.url
                page.reload()
                page.locator('#months button').first.wait_for()
                assert page.locator('#place').input_value() == 'langley'
                assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
                page.screenshot(path=str(screenshots / 'terrain-mobile.png'), full_page=True)
                page.set_viewport_size({'width':1280,'height':980})
                page.route('**/weatherarchive/climate/cities/places.json', lambda r: r.fulfill(json=[[6049429,'Langley',49.10107,-122.65883,'CA','British Columbia']]))
                page.route('https://s3.amazonaws.com/elevation-tiles-prod/**', lambda r: r.abort())
                page.click('#other')
                page.fill('#query','Langley')
                page.locator('#city-options').select_option(index=1)
                assert float(page.locator('#lat').input_value()) == 49.10107
                page.click('#load')
                page.get_by_text('Could not load the full terrain', exact=False).wait_for()
                assert 'Langley' in page.inner_text('#point')
                page.click('#other')
                page.screenshot(path=str(screenshots / 'terrain.png'), full_page=True)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: month, year, benchmark, source rows and mobile chart")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
