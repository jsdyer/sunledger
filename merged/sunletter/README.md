**[This section now runs in Sun Ledger](https://coolcode.ca/sunledger/sunletter/).** Run the commands below from `merged/sunletter/`. Publish through the [host build](../../README.md). The original address remains a permanent shortcut.

# Sun Letter

By Jeffrey Dyer · [Open the browser tool](https://coolcode.ca/sunletter/) · [CoolCode](https://coolcode.ca/)

Design a short message, preview its shadow and print two custom sheets. The paper walls lift a transparency above a level base. At the chosen Sun angle a word appears in the open half of the card. The two layers also work as a tabletop puzzle.

<!-- coolcode:guide -->
Try NOVA in Halifax at 13:15 local time on July 1, 2027. Its 101.2 mm walls put the shadow 40 mm from the film pattern. Move the preview ten minutes later to see about 4.37 mm of drift. Before folding anything, lay the film ink-side down and centre the crosses inside the rings to check that the two patterns reveal the word.
<!-- /coolcode:guide -->

## Make a card

1. Enter one to four letters A–Z or digits. Pick a city or enter latitude, longitude and an IANA time zone under **Other coordinates**. Use positive degrees north and east, negative south and west. Enter the date and time shown by a local clock at that location. Time zones are independent of the computer’s location.
2. If the Sun is too low or too high, choose **Find a good time** for a five-minute sample near 45° elevation on that local date. Polar night can require another date. Nonexistent and repeated clock times are rejected.
3. Compare **Card**, **Film** and **Sunlight**. Use the clock to move up to an hour from the target. The alignment controls also model rotation and a uniform change in height. **Return to target** clears those changes. Preview adjustments leave the print files unchanged.
4. Print both pages at 100% on Letter or A4. Disable scaling, headers, footers and duplex printing. Use white cardstock for page one and compatible clear printer film for page two. Check that each ruler is 50 mm. Use SVG downloads for separate print jobs. Each SVG has a physical page size of 182 × 258 mm.
5. Cut the base, walls and film on the solid outlines. Flip the mirrored film left to right, ink down. Place the crosses directly on the rings to check the pattern indoors before assembly.
6. Fold the walls into C shapes. Tape the 10 mm feet to the indicated side zones with the walls at the outer edges. Stiffen the film by folding its near lip up and sunward lip down. Tape the flat ends to the upper tabs directly over the two feet. Use rigid, square folds and keep the film taut.
7. On level ground in direct sun, point the compass arrow to true north. The sunward edge should face the indicated true bearing. At the target time, rotate the whole card slightly to centre the shadows of both crosses inside the rings. Read the word from above. Look only at the card, never at the Sun.

## What the model predicts

The city presets use approximate centre coordinates. The browser resolves the selected wall clock with its installed time zone rules. Check for recent or planned civil time changes. A UTC option with custom coordinates lets you supply a known instant directly.

The local calculation uses the [US Naval Observatory solar approximation](https://aa.usno.navy.mil/faq/sun_approx), including its apparent diameter estimate. UTC approximates UT1. The program rotates the solar direction to local east, north and up and uses [NOAA atmospheric refraction](https://gml.noaa.gov/grad/solcalc/calcdetails.html) for geometric elevations between 5° and 85°. The Colorado example from the [NREL Solar Position Algorithm](https://midcdmz.nlr.gov/spa/) provides an independent test with a 0.03° tolerance for that single example. The tool uses its own JavaScript implementation and no remote data APIs.

The base is 168 × 100 mm. With the open edge at the top, the pattern centres are at (84, 30) and (84, 70) mm. The word grid is 35 mm deep. A 40 mm deep elevated film leaves 2.5 mm of clearance beyond the far edge of the word. Its ink faces down. A chosen solar elevation α requires walls of height h = 40 tan(α) mm. For another elevation β the shadow projects h / tan(β) mm along the direction opposite the Sun. The preview subtracts the desired displacement and resolves the difference using the change in bearing. Its 0.5 mm window samples whole minutes, assuming exact assembly.

Each 5 mm square comprises four smaller blocks. In each block the card fills two opposite 1.25 mm squares and the film either repeats that pair or fills the other two. At perfect alignment the background is half covered and the letter strokes are fully covered. The same alignment can occur on other days. The design is a puzzle and offers no confidentiality.

**Accuracy limits.** The SVG preview uses a sharp shadow. A separate estimate of the full transition width uses the rays from opposite edges of the solar disk along the shadow direction. Natural blur, diffuse daylight, ink transmission, print tolerances, nearby obstructions and sag can reduce contrast. The height control approximates sag as a uniform shift. A close lamp also enlarges the shadow. Use the flat overlay for an indoor check. The software and generated sheets have been tested digitally. Physical readability and timing still need a real print and sunlight trial.

## Privacy

The word, location, local time and generated artwork remain in the tab until a visitor prints or downloads them. The app stores no inputs, requests no device location and needs no account. Downloaded designs include the chosen place and date. The hosted site includes [CoolCode’s aggregate measurement](https://coolcode.ca/about/#our-commitments) and site navigation.

## Self-host

Use Python 3.11+ and Node 22+ for the checks. The static build uses only Python’s standard library. A modern browser with JavaScript modules, SVG and Intl time zone support runs the app.

```sh
git clone https://github.com/jsdyer/sunletter.git
cd sunletter
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Open [localhost](http://localhost:8000/). The official build references a shared script on the CoolCode host. For an independent copy, run the following **before** building, replacing OWNER with your own account. This omits the shared script and official domain metadata. Copy the generated contents of dist/ to any static server that serves .mjs files as JavaScript.

```sh
python3 scripts/init.py sunletter --owner OWNER --title 'Sun Letter' --description 'Print a shadow message for a chosen date and place.'
python3 scripts/build.py
```

Optional browser checks use Playwright in an isolated Python environment.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r tests/browser-requirements.txt
.venv/bin/python -m playwright install chromium
.venv/bin/python tests/browser_smoke.py
```

Set CHROMIUM_PATH to a compatible local browser executable to override the Playwright default. The smoke test checks a project subpath, examples, mobile widths, custom coordinates, recovery from night, SVG download and two-page Letter and A4 PDFs.

## Expand or customize

Edit [web/config.mjs](web/config.mjs) to append a city tuple such as `['Kathmandu, Nepal',27.7,85.3,'Asia/Kathmandu']`. Names must be unique. Add a matching item in `examples` to give it a one-click word, date and time. The `limits` object controls the year range, printable elevation range and preview duration. The 15° to 71° range keeps the walls tall enough for the downturned 10 mm lip and short enough to print. Check both extremes after any change. The 5 × 7 alphabet, optics and mechanical dimensions are in [web/model.mjs](web/model.mjs). The artwork is in [web/art.mjs](web/art.mjs). Change both files and the corresponding tests together if changing the physical design.

There is no scheduled collection, external place lookup, stored capture or refresh job. Update presets directly, run the test and build commands above, preview the generated pages and check both rulers and film orientation. Existing exported files are independent of future configuration.

## Publication

Publish only dist/ through the checked-in GitHub Pages workflow. Pull requests run validation and build. Successful main pushes or a manual workflow run on main deploy the site. Enable Pages with GitHub Actions in repository settings. Keep dist/ and browser-checks/ uncommitted. Keep the final navigation pass after page generation. The shared metrics script already supplies site navigation on the official tool page.

For CoolCode releases, follow the [tool lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md). Verify the deployed URL, sync tool.json and the guide excerpt, rebuild the catalogue, audit, sitemap and static registry, reconcile the visitor Worker and confirm live access. This browser tool uses local calculations and needs no scheduled source refresh.
