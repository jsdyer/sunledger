"""Reproduce Sun Ledger's fixed, credential-free PVGIS terrain profiles."""
import csv
import json
import math
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
API = 'https://re.jrc.ec.europa.eu/api/v5_3/printhorizon'
TARGET = ROOT / 'web/data/horizons.json'


def profile(data, lat, lon):
    inputs = data['inputs']
    site = inputs['location']
    rows = data['outputs']['horizon_profile']
    if (inputs['horizon_db'] != 'DEM-calculated' or abs(site['latitude'] - lat) > .001 or
            abs(site['longitude'] - lon) > .001 or not math.isfinite(site['elevation'])):
        raise ValueError('Unexpected location or horizon database')
    # -180° in the PVGIS south-based convention is north. +180 repeats it.
    if (len(rows) != 49 or rows[0]['H_hor'] != rows[-1]['H_hor'] or
            any(row['A'] != i * 7.5 - 180 or not 0 <= row['H_hor'] <= 90 for i, row in enumerate(rows))):
        raise ValueError('Unexpected PVGIS horizon')
    return dict(elevation=site['elevation'], angles=[r['H_hor'] for r in rows[:-1]])


def fetch(p):
    lat, lon = float(p['lat']), float(p['lon'])
    ZoneInfo(p['zone'])
    url = API + '?' + urlencode(dict(lat=lat, lon=lon, outputformat='json'))
    for attempt in range(3):
        try:
            with urlopen(Request(url, headers={'User-Agent': 'CoolCode Sun Ledger (https://coolcode.ca/sunledger/)'}), timeout=35) as r:
                values = profile(json.load(r), lat, lon)
            print(p['id'], max(values['angles']), flush=True)
            return dict(p, lat=lat, lon=lon, source=url, **values)
        except (OSError, ValueError) as exc:
            print(p['id'], str(exc), flush=True)
            if attempt == 2:
                raise
            time.sleep(2 ** attempt)


def main():
    with (ROOT / 'scripts/horizons.csv').open() as handle:
        places = list(csv.DictReader(handle))
    if len({p['id'] for p in places}) != len(places) or 'banff' not in {p['id'] for p in places}:
        raise ValueError('Missing reference location or duplicate ID')
    with ThreadPoolExecutor(max_workers=3) as executor:
        data = dict(credit='Data and calculations based on PVGIS – © European Union, Joint Research Centre',
                    retrieved=datetime.now(timezone.utc).date().isoformat(), places=list(executor.map(fetch, places)))
    path = TARGET.with_suffix('.tmp')
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    path.replace(TARGET)


if __name__ == '__main__':
    main()
