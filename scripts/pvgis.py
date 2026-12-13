"""Rebuild the reference climate from PVGIS without issuing any visitor requests."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from urllib.request import Request, urlopen
from urllib.parse import urlencode
import json, math, time
from datetime import datetime, timezone

ROOT = Path(__file__).resolve().parents[1]
SOURCE = 'https://re.jrc.ec.europa.eu/api/v5_3/PVcalc'
TARGET = ROOT / 'web/data/pvgis.json'
CONFIG = ROOT / 'scripts/roofs.json'
FACES = {'equator': 0, 'east': -90, 'west': 90}


TILTS = (10, 35, 60)

def query(lat, lon, face, tilt):
    return SOURCE + '?' + urlencode(dict(lat=lat, lon=lon, raddatabase='PVGIS-ERA5',
        peakpower=1, loss=14, angle=tilt, aspect=180 if lat<0 and face=='equator' else FACES[face],
        mountingplace='building', outputformat='json'))


def validate(d, lat, lon, face, tilt):
    i, o = d['inputs'], d['outputs']
    m, s, p = i['meteo_data'], i['mounting_system']['fixed'], i['pv_module']
    units = d['meta']['outputs']
    if (abs(i['location']['latitude']-lat) > .001 or abs(i['location']['longitude']-lon) > .001
        or m['radiation_db'] != 'PVGIS-ERA5' or not m['use_horizon']
        or [m['year_min'], m['year_max']] != [2005, 2023]
        or p['peak_power'] != 1 or p['system_loss'] != 14 or p['technology'] != 'c-Si'
        or s['slope']['value'] != tilt or s['type'] != 'building-integrated'
        or s['azimuth']['value'] != (-179 if lat<0 and face=='equator' else FACES[face])
        or units['monthly']['variables']['E_m']['units'] != 'kWh/mo'
        or units['totals']['variables']['E_y']['units'] != 'kWh/y'):
        raise ValueError('Unexpected PVGIS assumptions')
    rows, year = o['monthly']['fixed'], o['totals']['fixed']
    if [r['month'] for r in rows] != list(range(1,13)):
        raise ValueError('Expected twelve ordered months')
    values = [[r['E_m'], r['SD_m']] for r in rows]
    annual = [year['E_y'], year['SD_y']]
    if any(not math.isfinite(v) or v < 0 for pair in [*values, annual] for v in pair) or annual[0] <= 0 or abs(sum(r[0] for r in values)-annual[0]) > .1:
        raise ValueError('Invalid production totals')
    return dict(azimuth=s['azimuth']['value'],months=values, annual=annual, source=query(lat,lon,face,tilt))


def get(item):
    place, face, tilt = item
    lat, lon = place['lat'], place['lon']
    url = query(lat, lon, face, tilt)
    for attempt in range(3):
        try:
            with urlopen(Request(url,headers={'User-Agent':'CoolCode Sun Ledger (https://coolcode.ca/sunledger/)'}),timeout=40) as response:
                result = validate(json.load(response),lat,lon,face,tilt)
            print(place['id'],face,tilt,result['annual'][0],flush=True)
            return place['id'],face,tilt,result
        except OSError:
            if attempt == 2:
                raise
            time.sleep(3*(attempt+1))


def main():
    places = json.loads(CONFIG.read_text())
    by_id = {p['id']:p for p in places}
    if len(places) < 2 or len(by_id)!=len(places):
        raise ValueError('Use distinct cities')
    with ThreadPoolExecutor(max_workers=3) as pool:
        for code,face,tilt,data in pool.map(get, [(p,f,t) for p in places for f in FACES for t in TILTS]):
            if tilt == 35:
                by_id[code][face] = data
            else:
                by_id[code].setdefault('slopes', {}).setdefault(str(tilt), {})[face] = data
    data = dict(credit='Data and calculations based on PVGIS – © European Union, Joint Research Centre',retrieved=datetime.now(timezone.utc).date().isoformat(), places=places)
    temp = TARGET.with_suffix('.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
    temp.replace(TARGET)


if __name__ == '__main__':
    main()
