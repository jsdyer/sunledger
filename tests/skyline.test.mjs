import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { skyline, orionLink } from "../web/horizon/skyline.mjs";
import { dateAt } from "../web/horizon/model.mjs";
const {places, retrieved} = JSON.parse(readFileSync(new URL("../web/data/horizons.json", import.meta.url)));

test("Orion receives the exact exported skyline for every preset and the selected local date", () => {
  const day = "2026-12-21";
  for (const place of places) {
    const data = skyline(place, retrieved);
    const link = new URL(orionLink(place, retrieved, day));
    const params = new URLSearchParams(link.hash.slice(1));
    assert.equal(link.search, "");
    assert.equal(data.bearings, "degrees-clockwise-from-true-north");
    assert.deepEqual(JSON.parse(params.get("skyline")), data);
    assert.equal(+params.get("lat"), place.lat);
    assert.equal(+params.get("lon"), place.lon);
    assert.equal(dateAt(Date.parse(params.get("at")),place.zone),day);
    if (place.id === "banff") {
      assert.equal(params.get("at"), "2026-12-22T02:30:00.000Z");
      assert.deepEqual(data.samples[12], [90,13.4]);
      assert.equal(data.samples.length, 48);
    }
  }
});

test("a custom site stays out of links and preserves below-level terrain in the file", () => {
  const place = {name:"Private", lat:5, lon:4, zone:"UTC", angles:Array(360).fill(-.123), radius:22, elevation:1520};
  const data = skyline(place, retrieved);
  assert.deepEqual(data.samples[359], [359,-.123]);
  assert.equal(data.model,"Mapzen");
  assert.equal(data.latitude,5);
  assert.equal(data.radiusKm,22);
  assert.equal(orionLink(place,retrieved,"2026-12-21"),"https://coolcode.ca/skygeometry/#terrain");
});
