// Angles in degrees. Clock times are instants expressed in UTC milliseconds.
const D = Math.PI / 180;
const sin = (x) => Math.sin(D * x),
  cos = (x) => Math.cos(D * x);
const cycle = (x) => ((x % 360) + 360) % 360;
const formatters = new Map();
function formatter(zone, date) {
  const k = zone + date;
  if (!formatters.has(k))
    formatters.set(
      k,
      new Intl.DateTimeFormat(date ? "sv-SE" : "en-GB", {
        timeZone: zone,
        ...(date
          ? { year: "numeric", month: "2-digit", day: "2-digit" }
          : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
      }),
    );
  return formatters.get(k);
}
export const dateAt = (instant, zone) => formatter(zone, true).format(instant);
export const timeAt = (instant, zone) =>
  formatter(zone, false).format(Math.round(instant / 60000) * 60000);

export function validDay(value) {
  if (!/^(19[1-9]\d|20\d\d)-\d\d-\d\d$/.test(value)) return false;
  const d = Date.parse(value + "T00:00Z");
  return Number.isFinite(d) && new Date(d).toISOString().slice(0, 10) === value;
}
// A local date need not contain precisely 24 hours. Locate the start and
// end by actual date transitions, even when daylight saving changes.
function dayStart(day, zone) {
  const utc = Date.parse(day + "T00:00Z") / 60000;
  let low = utc - 24 * 60,
    high = utc + 24 * 60;
  while (high - low > 1) {
    const mid = Math.floor((low + high) / 2);
    if (dateAt(mid * 60000, zone) < day) low = mid;
    else high = mid;
  }
  return high * 60000;
}

// NOAA Solar Calculator / Meeus apparent solar longitude, declination and
// equation of time. Compass bearings increase eastwards from true north.
export function position(instant, lat, lon) {
  const t = (instant / 86400000 - 10957.5) / 36525;
  const l = cycle(280.46646 + t * (36000.76983 + t * 0.0003032));
  const m = 357.52911 + t * (35999.05029 - t * 0.0001537);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c =
    sin(m) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    sin(2 * m) * (0.019993 - 0.000101 * t) +
    sin(3 * m) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l + c - 0.00569 - 0.00478 * sin(omega);
  const ob =
    23 +
    (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 +
    0.00256 * cos(omega);
  const decl = Math.asin(sin(ob) * sin(lambda)) / D;
  const y = Math.tan((ob * D) / 2) ** 2;
  const eq =
    (4 / D) *
    (y * sin(2 * l) -
      2 * e * sin(m) +
      4 * e * y * sin(m) * cos(2 * l) -
      0.5 * y * y * sin(4 * l) -
      1.25 * e * e * sin(2 * m));
  const ha = (instant % 86400000) / 240000 + eq / 4 + lon - 180;
  const altitude =
    Math.asin(
      Math.max(
        -1,
        Math.min(1, sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(ha)),
      ),
    ) / D;
  const azimuth = cycle(
    Math.atan2(sin(ha), cos(ha) * sin(lat) - Math.tan(decl * D) * cos(lat)) /
      D +
      180,
  );
  return { altitude, azimuth };
}

// NOAA's published refraction polynomial and tangent approximation for
// positive altitude. Below zero, blend to the standard flat sunrise at
// -50 arc minutes (34' refraction and 16' solar radius).
export function limb(alt) {
  let arcsec = 0;
  if (alt < 0) arcsec = 1735 + 305 * Math.min(1, (-alt * 60) / 50);
  else if (alt <= 5)
    arcsec =
      1735 + alt * (-518.2 + alt * (103.4 + alt * (-12.79 + alt * 0.711)));
  else if (alt < 85) {
    const x = 1 / Math.tan(alt * D);
    arcsec = 58.1 * x - 0.07 * x ** 3 + 0.000086 * x ** 5;
  }
  return alt + (arcsec + 960) / 3600;
}

export function horizon(angles, azimuth) {
  const a = (cycle(azimuth) / 360) * angles.length;
  const i = Math.floor(a),
    t = a - i;
  return angles[i] * (1 - t) + angles[(i + 1) % angles.length] * t;
}

export function windows(samples, key) {
  const intervals = [];
  let start = samples[0][key] > 0 ? 0 : null;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1][key],
      b = samples[i][key];
    if (a > 0 === b > 0) continue;
    const minute = i - 1 + a / (a - b);
    if (b > 0) start = minute;
    else {
      intervals.push([start, minute]);
      start = null;
    }
  }
  if (start !== null) intervals.push([start, samples.length - 1]);
  return {
    intervals,
    first: intervals.at(0)?.[0],
    last: intervals.at(-1)?.[1],
    duration: intervals.reduce((total, [a, b]) => total + b - a, 0),
  };
}

export function calculate(place, day) {
  if (!validDay(day))
    throw Error("Choose a valid date from 1910 through 2099.");
  const { lat, lon, zone, angles } = place;
  const next = new Date(Date.parse(day + "T00:00Z") + 86400000)
    .toISOString()
    .slice(0, 10);
  const start = dayStart(day, zone),
    end = dayStart(next, zone);
  if (end <= start)
    throw Error(
      "This date was skipped in the selected time zone. Choose another day.",
    );
  const samples = [];
  let peak = 0;
  for (let t = start; t <= end; t += 60000) {
    const { altitude, azimuth } = position(t, lat, lon);
    const top = limb(altitude),
      ridge = horizon(angles, azimuth);
    if (samples.length && top > samples[peak].top) peak = samples.length;
    samples.push({ azimuth, top, ridge, clear: top - ridge });
  }
  const flat = windows(samples, "top"),
    visible = windows(samples, "clear");
  return {
    start,
    end,
    peak,
    samples,
    flat,
    visible,
    blocked: flat.duration - visible.duration,
  };
}

// Retain only the daily totals. Do not hold a full year of minute observations.
export function* dailyTotals(place, year) {
  for(let stamp=Date.UTC(year,0,1);stamp<Date.UTC(year+1,0,1);stamp+=86400000){
    const day=new Date(stamp).toISOString().slice(0,10);
    try {
      const r=calculate(place,day);
      yield {day,blocked:r.blocked,direct:r.visible.duration};
    } catch (err) {
      if(!err.message.startsWith("This date was skipped"))throw err;
      yield {day,blocked:null,direct:null};
    }
  }
}
export function highlights(days) {
  const usable=days.filter(r=>r.direct!=null);
  const best=key=>usable.reduce((a,b)=>b[key]>a[key]?b:a);
  return {most:best('blocked'),longest:best('direct'),
    total:usable.reduce((sum,row)=>sum+row.blocked,0),count:usable.length};
}
