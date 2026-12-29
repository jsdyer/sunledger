# Sun Ledger

[Open Sun Ledger](https://coolcode.ca/sunledger/) to compare the mean daily solar energy reaching a horizontal square metre in six Canadian grid areas across six provinces. Choose two cities on the chart or [open a monthly city profile](https://coolcode.ca/sunledger/cities/).

<!-- coolcode:guide -->
Halifax received about 68% more solar energy than Langley in December. Choose **Try July** and Langley leads by 14%. The bars show how much energy reached a square metre of level ground each day on average from 2001 to 2020, including the effects of clouds. Change the cities or choose a single year to find other reversals. In December the 2001–2020 daily mean was 1.00 kWh/m² in Winnipeg and 1.17 in Toronto. Each city profile includes all twelve monthly averages and compares its latest available reading with the same calendar month in the baseline.
The Daylight worldwide tab compares two cities on any date. Jump between June and December or find when Glasgow overtakes Vancouver. If the full year is unavailable, check the selected date and use Compare to retry the chart.
Rooftop solar compares monthly electricity from two cities or panel directions. Try Shallow vs steep in Langley. Pick December and June to see how the best of the nine angles can change with the season.
In Terrain sunrise, try Banff on December 21 and June 21. Open the year comparison below the monthly bars to find the day that loses the most direct sunlight to terrain. Drag the time slider to see which ridges block direct sun. Pick another place or enter coordinates and choose its time zone.
Choose **Try Orion over Banff in Sky Geometry** to follow the nebula over the same ridge. **Save skyline JSON** exports the full circle of terrain heights for another target or a custom site.
Choose **Make a sun card** to print a hidden message in Sun Letter. Try NOVA in Halifax at 1:15 pm on Canada Day 2027, then move the preview ten minutes forward to see the shadows shift.
<!-- /coolcode:guide -->

The opening comparison uses the same NASA record as the full chart. The **Try** button finds the month in which the other city leads by the largest percentage, skipping missing months, ties, gaps that round to zero and zero denominators. When no month qualifies, use the dial to explore the available readings. The two bars start at zero and the largest value fills its row. Compare the printed readings to check changes between months.

On the Canadian comparison, select a month on the sun dial, chart or menu. The arrows step through available months in the chosen period. **Closest match** and **Largest gap** use the absolute difference between the two unrounded all-sky means, in kWh/m²/day. They skip missing months and select the earliest month on a tie. The clear-sky benchmark has no effect on these shortcuts.

## Reading the chart

The bars show all-sky surface shortwave energy, including the effects of clouds. Toggle the clear-sky markers to see POWER’s corresponding cloud-free estimates. Each city is represented by the NASA grid area at the coordinates shown on its profile. Both city selectors, month and period can be shared using the comparison URL. A rooftop installation also depends on tilt, shading, snow and panel efficiency.

The default view averages each calendar month across 2001–2020, giving all 20 years equal weight. Select a year for its own monthly values. The first table compares a selected month across every available year. The annual table weights monthly means by the number of calendar days in that month, including leap days. Incomplete years have a dash in the annual table. Percent differences use the lower all-sky value as the reference and are calculated before the energy values are rounded for display.

## Source and refresh

The [NASA POWER Monthly and Annual API](https://power.larc.nasa.gov/docs/services/api/temporal/monthly/) provides the Renewable Energy community fields `ALLSKY_SFC_SW_DWN` and `CLRSKY_SFC_SW_DWN` in kWh/m²/day. POWER supplies satellite-derived gridded estimates. The [source methodology](https://power.larc.nasa.gov/docs/faqs/data/) describes the spatial and temporal resolution. Data were obtained from the NASA Langley Research Center POWER Project funded through the NASA Earth Science Directorate Applied Science Program.

The public [snapshot](https://coolcode.ca/sunledger/data/solar.json) gives the retrieval date, start and end dates, coordinates, source URLs, NASA dataset codes, column order and all paired monthly values in source precision. Coverage begins in January 2001. A month appears only after its calendar month has ended and NASA has published both parameters for all six places. New months may arrive with a lag. The refresh checks coordinates, units, missing-data flags, baseline completeness and continuity with the last good edition before publication. NASA's special month 13 is an annual aggregate and is excluded. Monthly refresh runs on the 7th at 14:36 UTC and can be triggered manually.

The Canadian energy view downloads one static file from CoolCode. Changing a city, month, year or benchmark runs locally. The page stores no visitor input. The per-location NASA source links make direct requests only when opened.

## Daylight worldwide

[Compare Vancouver with Glasgow](https://coolcode.ca/sunledger/daylight/?a=6173331&b=2648579&day=2026-12-21). Search for any city in Weather Archive’s [GeoNames city index](https://coolcode.ca/weatherarchive/climate/cities/places.json), adapted from [GeoNames](https://www.geonames.org/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Matching stays local. Ten places, including the Whitehorse and Yellowknife pair from Weather Archive, are bundled for use if the index is offline. A link with an unknown city asks the reader to choose a pair.

The browser sends only city coordinates and the requested dates to [SunriseSunset.io](https://sunrisesunset.io/api/) for the calculation. GET https://api.sunrisesunset.io/json uses lat, lng, date_start, date_end and time_format=24 with no registration. A year takes one request per city, two for leap years. Previously fetched city-years are reused in memory. URLs carry GeoNames IDs and date. The export preserves the selected IDs, local date, local clock times and duration in seconds.

When a full year fails to load or dates are missing from a response, the browser retries only the affected city with `date=YYYY-MM-DD`. Both cities must have records for the requested local date. In this view the year chart, weekly changes and CSV are unavailable. Choose Compare to retry. [Compare Whitehorse with Yellowknife on February 19, 2007](https://coolcode.ca/sunledger/daylight/?a=6180550&b=6185377&day=2007-02-19).

Use the date slider or select a point on the plot. A change in lead is the first reported day when the longer day switches cities. Ties do not count. Day length comes directly from the provider, with explicit polar night and midnight sun represented as 0 and 24 hours respectively. Gaps remain missing. These are calculated daylight windows, independent of clouds and the energy estimates on the other tab.

## Build and verify

The repository includes a working snapshot for offline builds. Refreshing it requires a connection to the public NASA endpoint and no key.

```sh
python3 scripts/refresh.py  # optional network refresh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server --directory dist 8000
```

CI installs the pinned browser-test dependency, builds at a project subpath, checks desktop and mobile interactions, and deploys tested main builds using GitHub Pages. Run `python3 tests/browser_smoke.py` after installing Playwright and Chromium to repeat the check locally.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/sunledger/actions) with the [published freshness data](https://coolcode.ca/sunledger/data/solar.json).
<!-- /schedule-reliability -->

## Rooftop solar

[Compare Langley with Glasgow](https://coolcode.ca/sunledger/rooftop/?a=langley&b=glasgow&kw=5&month=12). With 5 kWp facing south at the default 35° tilt, modelled annual production averages about 5,755 kWh in Langley and 4,403 kWh in Glasgow. Try setting both locations to Vancouver and changing one panel direction. Select a month for its share of the year and historical variability. The link preserves the settings and the CSV includes the source query for each roof.

Data and calculations based on PVGIS – © European Union, Joint Research Centre. [API reference](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/using-pvgis-5/api-non-interactive-service_en) · [Usage conditions](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/general-information/usage-conditions-data-protection_en).

The Python collector requests PVGIS 5.3 PVcalc once per location, direction and tilt (10°, 35° or 60° up from horizontal). Try another angle ranks those nine estimates by mean electricity for the year or selected month at A, with no interpolation. Compare loads that setting into B. Earlier URLs default to 35°. Browsers load only the saved file for calculations. The fixed 2005–2023 PVGIS-ERA5 reference period does not move with the monthly NASA POWER refresh. The model uses a terrain horizon, 14% system losses, and building-integrated crystalline silicon modules. The equator-facing case uses south in the Northern Hemisphere and approximately north in the Southern Hemisphere (PVGIS returns −179° for a requested 180°). The other cases face east and west. Local obstructions or different equipment can change results.

Each record stores monthly [E_m, SD_m] and annual [E_y, SD_y] estimates in kWh per 1 kWp. The app scales the average and interannual standard deviation linearly by peak capacity. The model's annual average can differ from a sum of rounded months. This historical reference requires no rolling update. To add a location, extend scripts/roofs.json and run `python3 scripts/pvgis.py` outside the browser. The script validates all locations and replaces the snapshot only on full success. Run the tests and build before publishing.

## Terrain sunrise

[Watch the Sun cross the ridge at Banff](https://coolcode.ca/sunledger/horizon/?place=banff&day=2026-12-21). The flat comparison estimates first and last contact with a level horizon. The terrain comparison interpolates the skyline along the changing solar bearing and includes every interval when the Sun’s upper edge clears it. Tap the timeline or use its time slider. Monthly bars show the same local day of the month, falling back to the last day of shorter months. The CSV gives each minute, including UTC and local times, viewpoint, compass bearing, upper-edge angle, terrain angle and visibility.

**Save skyline JSON** downloads the whole site profile independently of the solar path. Each pair contains a bearing in degrees clockwise from true north and a height in degrees above horizontal. The file includes exact coordinates, time zone, elevation, source model and retrieval date. At Banff the pair at 90° gives a 13.4° ridge due east. The 48 PVGIS bearings are spaced 7.5° apart. Custom Mapzen profiles contain 360 one-degree samples. Nearby obstacles may be missing.

Select **Try Orion over Banff in Sky Geometry** on December 21, 2026. The link carries the public preset and skyline in the URL fragment, starting at 02:30 UTC on December 22. Orion begins behind the ridge. By 03:00 UTC it clears the terrain by about 2°. Presets start in the evening at approximately 18:30 solar time, using longitude rounded to the nearest 15°. A custom point opens [Sky Geometry](https://coolcode.ca/skygeometry/#terrain) without coordinates. Choose **Load skyline JSON**, then **Use skyline location** if the coordinates differ. Files are read in the browser.

The optional annual comparison runs the minute model in short batches in the browser, retains only the daily totals and highlights the largest loss and longest duration of direct sun. It counts every real local calendar date, omitting dates skipped by time-zone transitions. The bars show minutes blocked relative to the maximum for that place and year. Select a date to review the underlying skyline and minute-level CSV.

The snapshot contains 39 reference points. The European Commission Joint Research Centre’s [PVGIS horizon profile](https://joint-research-centre.ec.europa.eu/photovoltaic-geographical-information-system-pvgis/using-pvgis-5/pvgis-5-tools/horizon-profile_en) supplies one elevation angle per 7.5°, starting at north. Reproduce this static terrain edition using `python3 scripts/horizons.py` and [the location list](scripts/horizons.csv). It requests `GET https://re.jrc.ec.europa.eu/api/v5_3/printhorizon` with lat, lon and outputformat=json. Each source URL and the retrieval date are in [the snapshot](web/data/horizons.json). The script checks coordinates, angle order, bounds and wraparound before replacing the file. Data and calculations based on PVGIS – © European Union, Joint Research Centre.

Optional custom locations use a separate keyless source, [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/). When the visitor requests terrain, the browser retrieves 18 Terrarium PNGs from `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png`. The requested tiles reveal the approximate area to AWS. It bilinearly interpolates two 3×3 tile mosaics in local Mercator scale, samples 360 radial profiles, allows for spherical Earth curvature and uses a 2 m eye height. The precise coordinates remain in memory and in any CSV or skyline file the visitor downloads. The custom form searches the same GeoNames index as Daylight worldwide locally. Select a valid land point within 80° of the equator and choose its IANA time zone. Saved references remain available if a live lookup fails. [Elevation credits and source terms](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) also appear in the tool.

Local clock calculations use the browser’s zone rules, including short and long dates. The time model follows [NOAA solar geometry](https://gml.noaa.gov/grad/solcalc/calcdetails.html), with a 16 arcminute solar radius, NOAA refraction above horizontal and a linear transition to 34 arcminutes of refraction at standard sunrise. One-minute samples with linearly interpolated crossings can miss shorter openings. Total direct sun sums visible intervals, excluding periods of shade between ridges. These estimates ignore weather and cannot reliably resolve nearby vegetation, structures or detailed terrain. The comparison is independent of the PVGIS rooftop estimates.

## Expand or customize

To add a reference skyline, append a unique site to `scripts/horizons.csv`, run `python3 scripts/horizons.py`, inspect the resulting coordinates and bearings and repeat the build and browser checks above. The selector and exports use the refreshed snapshot. To change the `sunledger-skyline-v1` format, update the exporter in `web/horizon/skyline.mjs` and extend `tests/skyline.test.mjs`. Publish the compatible reader in Sky Geometry first, then deploy Sun Ledger through the existing main workflow.

## Sun Letter section

[Open Sun Letter](https://coolcode.ca/sunledger/sunletter/) · [Source, inputs and refresh instructions](merged/sunletter/README.md) · [Original revision](https://github.com/jsdyer/sunletter/tree/48ddf1db79e816c5ef18edc9fcdf0bb9eecf6bfc)

Maintain this section in `merged/sunletter/`. The host build runs its offline build before publishing both tools together. Existing URLs under `/sunletter/` redirect to the same relative paths in the section. Keep its original counter ID, saved settings and data filenames so Sun Ledger can report the two sections separately and together. The archived repository holds earlier commits. This section has no scheduled collector.

```sh
(cd merged/sunletter && node --test tests/*.test.mjs && python3 -m unittest discover -s tests && python3 scripts/build.py && python3 tests/browser_smoke.py)
python3 scripts/build.py
```
