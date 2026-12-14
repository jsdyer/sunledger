import { skyline, orionLink } from "./skyline.mjs";
import { dailyTotals, highlights, calculate, dateAt, timeAt, validDay } from "./model.mjs";
import { extent, pickMinute, plot } from "./chart.mjs";
import { custom } from "./terrain.mjs";
import { norm, label } from "../daylight/model.mjs";
const $ = (id) => document.getElementById(id);
const set = (id, text) => {
  $(id).textContent = text;
};
const el = (tag, text = "") =>
  Object.assign(document.createElement(tag), { textContent: text });
const query = new URLSearchParams(location.search);
let place, result, edition, active, cityRows, ranCustom;
const presets = new Map();
const minutes = (value) => Math.round(value) + " min";
function duration(value) {
  const n = Math.round(value);
  return Math.floor(n / 60) + " h " + String(n % 60).padStart(2, "0");
}
function clock(t) {
  if (t === undefined) return "—";
  if (t === result.samples.length - 1) return "24:00";
  return timeAt(result.start + t * 60000, place.zone);
}
function cursor(minute) {
  $("cursor").value = String(minute);
  const m = Number($("cursor").value);
  const { top, ridge, clear, azimuth } = result.samples[m];
  const direction = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][
    Math.round(azimuth / 45) % 8
  ];
  const phase =
    top < 0
      ? "Below the flat horizon"
      : clear > 0
        ? "Direct sun"
        : "Behind terrain";
  const words =
    clock(m) +
    " · " +
    phase +
    " · " +
    direction +
    " " +
    (Math.round(azimuth) % 360) +
    "° · Sun " +
    top.toFixed(1) +
    "° · Terrain " +
    ridge.toFixed(1) +
    "°";
  set("instant", words);
  $("cursor").setAttribute("aria-valuetext", words);
  plot($("path"), result, place.zone, m);
}
function showMonths(day) {
  const year = Number(day.slice(0, 4)),
    num = Number(day.slice(-2));
  set(
    "monthNote",
    "Compare day " +
      num +
      " of each month in " +
      year +
      " or its last day if shorter. Green shows direct sun, amber shows the time blocked by terrain. Select any month to see the path.",
  );
  const rows = [];
  for (let m = 0; m < 12; m++) {
    const date = new Date(
      Date.UTC(
        year,
        m,
        Math.min(num, new Date(Date.UTC(year, m + 1, 0)).getUTCDate()),
      ),
    );
    const iso = date.toISOString().slice(0, 10);
    let r;
    try {
      r = day === iso ? result : calculate(place, iso);
    } catch {
      continue;
    }
    rows.push({
      iso,
      r,
      mon: date.toLocaleDateString("en-CA", {
        month: "short",
        timeZone: "UTC",
      }),
    });
  }
  const scale = Math.max(1, ...rows.map((x) => x.r.flat.duration));
  $("months").replaceChildren(
    ...rows.map(({ iso, r, mon }) => {
      const b = el("button", mon),
        bars = el("i"),
        visible = el("b"),
        blocked = el("span");
      const desc =
        iso +
        " · " +
        duration(r.visible.duration) +
        " direct · " +
        minutes(r.blocked) +
        " blocked";
      b.setAttribute("aria-pressed", String(iso === day));
      b.setAttribute("aria-label", desc);
      b.title = desc;
      visible.style.height = (r.visible.duration / scale) * 100 + "%";
      blocked.style.height = (r.blocked / scale) * 100 + "%";
      bars.append(blocked, visible);
      b.append(bars, el("small", duration(r.visible.duration)));
      b.onclick = () => {
        loadDay(iso);
        $("point").scrollIntoView({ block: "center" });
      };
      return b;
    }),
  );
}
let scanPlace,scanYear,days,scanTask=0;
const selectedDay=$("annual-day");
function selectTotal(i) {
  const row=days[i];
  const label=row.day+(row.direct==null?" · Local date skipped":
    " · "+duration(row.blocked)+" blocked · "+duration(row.direct)+" direct sun");
  selectedDay.value=i;
  selectedDay.setAttribute("aria-valuetext",label);
  set("annual-note",label);
  $("open-day").disabled=row.direct==null;
  $("annual-plot").style.setProperty("--where",((i+.5)/days.length*100)+"%");
}
function buildYear() {
  const day=$("day").value,year=Number(day.slice(0,4));
  if(!$("scan").open || !validDay(day))return;
  if(scanPlace===place&&scanYear===year&&days){
    selectTotal(days.findIndex(r=>r.day===day));
    return;
  }
  const task=++scanTask, location=place;
  $("annual").hidden=true;
  days=null;
  set("scan-status","Calculating "+year+" for "+place.name+"…");
  const rows=[],iter=dailyTotals(location,year);
  function chunk() {
    if(task!==scanTask || location!==place || !$("scan").open)return;
    try {
      const stop=performance.now()+14;
      do {
        const next=iter.next();
        if(next.done){finish();return}
        rows.push(next.value);
      }while(performance.now()<stop);
      setTimeout(chunk,0);
    }catch{
      set("scan-status","Could not calculate this calendar. Try a different year or place.");
    }
  }
  function finish() {
    const {most,longest,total,count}=highlights(rows);
    scanPlace=place;scanYear=year;days=rows;
    const peak=Math.max(1,most.blocked);
    set("scan-status",place.name+" · "+year+" · "+count+" days · "+
      Math.round(total/60).toLocaleString("en-CA")+" hours blocked in total. "+
      (most.blocked<0.5?"Less than a minute blocked on any day.":
        "Largest loss on "+most.day+" ("+duration(most.blocked)+")."));
    $("annual-bars").replaceChildren(...rows.map(row=>{
      const bar=el("span");
      bar.style.height=(100*(row.blocked||0)/peak)+"%";
      return bar;
    }));
    $("annual-months").replaceChildren(...Array.from("JFMAMJJASOND",m=>el("span",m)));
    selectedDay.max=days.length-1;
    $("most").onclick=()=>selectTotal(days.indexOf(most));
    $("longest").onclick=()=>selectTotal(days.indexOf(longest));
    $("annual").hidden=false;
    selectTotal(days.findIndex(r=>r.day===day));
  }
  chunk();
}
$("scan").ontoggle=buildYear;
selectedDay.oninput=()=>selectTotal(+selectedDay.value);
$("annual-plot").onclick=e=>{
  const box=e.currentTarget.getBoundingClientRect();
  selectTotal(Math.max(0,Math.min(days.length-1,Math.floor((e.clientX-box.left)*days.length/box.width))));
};
$("open-day").onclick=()=>{
  loadDay(days[+selectedDay.value].day);
  $("headline").setAttribute("tabindex","-1");
  $("headline").focus({preventScroll:true});
  $("headline").scrollIntoView({block:"center"});
};
function loadDay(day) {
  $("day").value = day;
  set("message", "");
  try {
    result = calculate(place, day);
  } catch (e) {
    set("message", e.message);
    $("results").hidden = true;
    return;
  }
  $("results").hidden = false;
  const { flat, visible, blocked, samples, start } = result;
  const tick = Date.parse(day + "T12:00Z");
  const zone = new Intl.DateTimeFormat("en-CA", {
    timeZone: place.zone,
    timeZoneName: "longOffset",
  })
    .formatToParts(start + result.peak * 60000)
    .find((t) => t.type === "timeZoneName").value;
  const title = new Date(tick).toLocaleDateString("en-CA", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  set(
    "point",
    [place.name, place.region, place.zone + " (" + zone + " at solar noon)"]
      .filter(Boolean)
      .join(" · "),
  );
  set("dayHeading", title);
  for (const [p, v] of [
    ["f", flat],
    ["t", visible],
  ]) {
    set(p + "r", v.first === 0 ? "Up at 00h" : clock(v.first));
    set(p + "s", v.last === samples.length - 1 ? "Up at 24h" : clock(v.last));
    set(p + "d", duration(v.duration));
  }
  const lead = !flat.duration
    ? "The Sun stays below the horizon."
    : !visible.duration
      ? "Terrain blocks the Sun all day."
      : blocked < 0.5
        ? "The skyline changes the view by less than a minute."
        : (blocked < 59.5 ? minutes(blocked) : duration(blocked) + " min") + " of sunlight blocked by terrain";
  set("headline", lead);
  const changes = [];
  if (visible.duration) {
    if (flat.first > 0 && visible.first > 0)
      changes.push(
        minutes(visible.first - flat.first) + " later in the morning",
      );
    if (flat.last < samples.length - 1 && visible.last < samples.length - 1)
      changes.push(
        minutes(flat.last - visible.last) + " earlier in the evening",
      );
  }
  set(
    "delta",
    changes.length
      ? changes.join(" · ")
      : "The table covers the entire local date.",
  );
  set(
    "windows",
    visible.duration
      ? "Visible intervals · " +
          visible.intervals
            .map(([a, b]) => clock(a) + "–" + clock(b))
            .join(", ") +
          ". Times are estimates rounded to the nearest minute."
      : "No direct sun in the model.",
  );
  const { from, to } = extent(result);
  $("cursor").min = from;
  $("cursor").max = to;
  $("first").disabled = $("last").disabled = !visible.duration;
  cursor(visible.duration ? Math.ceil(visible.first) : result.peak);
  showMonths(day);
  buildYear();
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  if (place.id) {
    url.searchParams.set("place", place.id);
    url.searchParams.set("day", day);
    $("share").href = url.href;
  }
  $("share").hidden = !place.id;
  $("orion").href = orionLink(place, edition, day);
  set("orion", place.id
    ? "Try Orion over " + place.name + " in Sky Geometry"
    : "Open Sky Geometry to load this file");
  set("skyline-note", place.id
    ? "See if the ridge blocks the Orion Nebula that evening. The link includes the full 48-point skyline."
    : "The skyline file includes your exact coordinates and 360 terrain heights. Open it locally to check a star or nebula against this ridge.");
  history.replaceState(null, "", url);
  const loc =
    place.lat.toFixed(4) +
    "°, " +
    place.lon.toFixed(4) +
    "° · " +
    Math.round(place.elevation) +
    " m. ";
  const source = $("source");
  if (place.id) {
    const a = el("a", "Open this PVGIS profile");
    a.href = place.source;
    source.replaceChildren(
      loc +
        "Saved " +
        edition +
        ". The skyline interpolates 48 compass directions 7.5° apart. ",
      a,
      ".",
    );
  } else {
    const a = el("a", "Terrain credits");
    a.href = "#credits";
    a.onclick = () => ($("credits").open = true);
    source.replaceChildren(
      loc +
        "Mapzen terrain on AWS, accessed " +
        ranCustom +
        ". Local scan radius about " +
        place.radius +
        " km at 1° intervals. ",
      a,
      ".",
    );
  }
}
function save() {
  const csv = [
    "utc,local_date,zone,local_time,latitude,longitude,bearing_deg,solar_upper_edge_deg,skyline_deg,visible",
  ];
  for (const [i, v] of result.samples.slice(0, -1).entries()) {
    csv.push(
      [
        new Date(result.start + i * 60000).toISOString(),
        $("day").value,
        place.zone,
        clock(i),
        place.lat,
        place.lon,
        v.azimuth.toFixed(3),
        v.top.toFixed(3),
        v.ridge.toFixed(3),
        v.clear > 0,
      ].join(","),
    );
  }
  const url = URL.createObjectURL(
    new Blob([csv.join("\r\n") + "\r\n"], { type: "text/csv" }),
  );
  const a = el("a");
  a.download =
    "sunledger-" + (place.id || "custom") + "-" + $("day").value + ".csv";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function search() {
  const terms = norm($("query").value).split(" ").filter(Boolean);
  const matches = [];
  if (terms.length && cityRows) {
    for (const [key, c] of cityRows) {
      if (terms.every((t) => key.includes(t))) matches.push(c);
      if (matches.length === 50) break;
    }
  }
  $("city-options").replaceChildren(
    new Option(
      matches.length
        ? "Select a city"
        : terms.length
          ? "No match. Enter coordinates."
          : "Or enter coordinates below",
      "",
    ),
    ...matches.map((c) => new Option(label(c), [c[2], c[3]].join(","))),
  );
}
function cancel() {
  active?.abort();
  active = null;
  $("load").disabled = false;
  set("notice", "");
}
async function openCustom() {
  const panel = $("custom");
  panel.hidden = !panel.hidden;
  $("other").setAttribute("aria-expanded", String(!panel.hidden));
  if (panel.hidden) {
    cancel();
    return;
  }
  if (!$("zone").options.length) {
    const browser = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = new Set([
      "UTC",
      browser,
      ...[...presets.values()].map((p) => p.zone),
      ...(Intl.supportedValuesOf?.("timeZone") || []),
    ]);
    for (const z of [...zones].sort())
      $("zone").add(new Option(z.replaceAll("_", " "), z));
    $("zone").value = browser;
    $("lat").value = place.lat;
    $("lon").value = place.lon;
  }
  if (!cityRows) {
    set(
      "placeNote",
      "Loading the city index. You can already enter coordinates.",
    );
    try {
      const r = await fetch("/weatherarchive/climate/cities/places.json", {
        signal: AbortSignal.timeout(20000),
      });
      if (!r.ok) throw Error();
      cityRows = (await r.json()).map((c) => [norm(label(c)), c]);
      set(
        "placeNote",
        "The time zone defaults to your browser. Check it when exploring another region. City coordinates represent a single point.",
      );
      search();
    } catch {
      set(
        "placeNote",
        "City search is unavailable. Enter coordinates and choose the time zone.",
      );
    }
  }
}
async function fetchLocation(e) {
  e.preventDefault();
  cancel();
  const controller = new AbortController();
  active = controller;
  const lat = $("lat").valueAsNumber,
    lon = $("lon").valueAsNumber,
    zone = $("zone").value;
  $("load").disabled = true;
  set("notice", "Loading 18 elevation tiles for the selected point…");
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const data = await custom(lat, lon, controller.signal);
    if (active !== controller) return;
    if (data.elevation < -450) throw Error("Select land.");
    ranCustom = new Date().toISOString().slice(0, 10);
    place = {
      ...data,
      zone,
      name: lat.toFixed(4) + "°, " + lon.toFixed(4) + "°",
    };
    presets.set("custom", place);
    if (!$("place").querySelector('option[value="custom"]'))
      $("place").add(new Option("Custom coordinates", "custom"));
    $("place").value = "custom";
    set(
      "notice",
      "Loaded the custom terrain. Change dates above without reloading the tiles.",
    );
    loadDay($("day").value);
  } catch {
    if (active === controller)
      set(
        "notice",
        "Could not load the full terrain for that point. Choose a location on land and try again. Previous results remain below.",
      );
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (active === controller) {
      active = null;
      $("load").disabled = false;
    }
  }
}
async function init() {
  const r = await fetch("../data/horizons.json");
  if (!r.ok) throw Error();
  const { places, retrieved } = await r.json();
  edition = retrieved;
  for (const p of places.sort((a, b) =>
    a.name.localeCompare(b.name, "en-CA"),
  )) {
    presets.set(p.id, p);
    $("place").add(new Option(p.name + ", " + p.region, p.id));
  }
  place = presets.get(query.get("place")) || presets.get("banff");
  $("place").value = place.id;
  $("place").onchange = () => {
    cancel();
    place = presets.get($("place").value);
    loadDay($("day").value);
  };
  $("day").onchange = () => loadDay($("day").value);
  $("today").onclick = () => loadDay(dateAt(Date.now(), place.zone));
  for (const b of document.querySelectorAll("[data-md]"))
    b.onclick = () =>
      loadDay(
        (validDay($("day").value)
          ? $("day").value.slice(0, 4)
          : new Date().getFullYear()) +
          "-" +
          b.dataset.md,
      );
  $("cursor").oninput = () => cursor($("cursor").value);
  $("path").onpointerdown = (e) =>
    cursor(pickMinute($("path"), e.clientX, result));
  $("path").onpointermove = (e) => {
    if (e.buttons === 1) cursor(pickMinute($("path"), e.clientX, result));
  };
  $("first").onclick = () => cursor(Math.ceil(result.visible.first));
  $("last").onclick = () => cursor(Math.floor(result.visible.last));
  $("high").onclick = () => cursor(result.peak);
  $("save").onclick = save;
  $("save-skyline").onclick = () => {
    const data = skyline(place, place.id ? edition : ranCustom);
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"],
      { type: "application/json" }));
    const a = el("a");
    a.download = "sunledger-" + (place.id || "custom") + "-skyline.json";
    a.href = url;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };
  $("other").setAttribute("aria-controls", "custom");
  $("other").setAttribute("aria-expanded", "false");
  $("other").onclick = openCustom;
  $("locate").onsubmit = fetchLocation;
  $("locate").oninput = cancel;
  $("query").oninput = search;
  $("city-options").onchange = () => {
    if ($("city-options").value) {
      [$("lat").value, $("lon").value] = $("city-options").value.split(",");
    }
  };
  $("tool").hidden = false;
  $("init").hidden = true;
  loadDay(
    validDay(query.get("day"))
      ? query.get("day")
      : new Date().getFullYear() + "-12-21",
  );
  new ResizeObserver(() => {
    if (result) cursor($("cursor").value);
  }).observe($("path"));
}
init().catch(() => {
  $("init").hidden = false;
  set(
    "init",
    "The terrain profiles could not load. Reload this page to try again.",
  );
});
