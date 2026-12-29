import {limits} from './config.mjs';
const rad = Math.PI / 180;
const circle = x => ((x % 360) + 360) % 360;
const pad = n => String(n).padStart(2,'0');
const formatters = new Map();
export function local(ms, zone) {
  if (!formatters.has(zone)) {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    });
    if (formatters.size > 100) formatters.clear();
    formatters.set(zone,formatter);
  }
  const parts = {};
  for (const {type,value} of formatters.get(zone).formatToParts(ms)) parts[type] = value;
  return {date:parts.year+'-'+parts.month+'-'+parts.day,time:parts.hour+':'+parts.minute};
}
function wallTime({date,time}) {
  return Date.parse(date+'T'+time+':00Z');
}
export function utcOffset(ms,zone) {
  const offset = (wallTime(local(ms,zone)) - ms)/60000;
  return 'UTC'+(offset>=0?'+':'−')+pad(Math.floor(Math.abs(offset)/60))+':'+pad(Math.abs(offset)%60);
}
// Try the distinct UTC offsets on either side. Reject both skipped and repeated wall times.
export function resolveTime(date,time,zone) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) ||
    +date.slice(0,4)<limits.firstYear || +date.slice(0,4)>limits.lastYear)
    throw Error('Choose a date from '+limits.firstYear+' to '+limits.lastYear+' and a local time.');
  const wall = wallTime({date,time});
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0,10)!==date) throw Error('Choose a valid calendar date.');
  if (!zone) throw Error('Enter a time zone such as America/Halifax or UTC.');
  const candidates = new Set();
  try {
    for (const day of [-1,0,1]) {
      const t = wall+day*86400000;
      const proposed = wall-(wallTime(local(t,zone))-t);
      if (wallTime(local(proposed,zone))===wall) candidates.add(proposed);
    }
  } catch {
    throw Error('Choose a time zone your browser knows, such as America/Halifax or UTC.');
  }
  if (!candidates.size) throw Error('The clocks skip this local time. Choose a different hour.');
  if (candidates.size>1) throw Error('This hour occurs twice. Select a different hour or enter coordinates and UTC.');
  return [...candidates][0];
}
export function locationCheck(lat,lon) {
  if (![lat,lon].every(v=>typeof v==='number' && Number.isFinite(v)) || Math.abs(lat)>=90 || Math.abs(lon)>180)
    throw Error('Enter latitude between −90 and 90 (excluding the poles) and longitude from −180 to 180.');
}
// USNO "Computing Approximate Solar Coordinates", then rotate to a local east/north/up basis.
// UTC approximates UT1. A NOAA refraction correction is included for daylight above 5°.
export function solar(ms,lat,lon) {
  locationCheck(lat,lon);
  const days = (ms-Date.UTC(2000,0,1,12))/86400000;
  const g = circle(357.529+0.98560028*days)*rad;
  const q = circle(280.459+0.98564736*days);
  const lambda = (q + 1.915*Math.sin(g) + 0.020*Math.sin(2*g))*rad;
  const epsilon = (23.439-0.00000036*days)*rad;
  const ra = Math.atan2(Math.cos(epsilon)*Math.sin(lambda),Math.cos(lambda))/rad;
  const dec = Math.asin(Math.sin(epsilon)*Math.sin(lambda));
  const H = (360*days+lon+q-ra)*rad;
  const phi = lat*rad;
  const east = -Math.cos(dec)*Math.sin(H);
  const north = Math.cos(phi)*Math.sin(dec)-Math.sin(phi)*Math.cos(dec)*Math.cos(H);
  const up = Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(H);
  const geometric = Math.atan2(up,Math.hypot(east,north))/rad;
  const t = Math.tan(geometric*rad);
  const refraction = geometric>5 && geometric<85 ? (58.1/t-.07/t**3+.000086/t**5)/3600 : 0;
  const distance = 1.00014-0.01671*Math.cos(g)-0.00014*Math.cos(2*g);
  return {altitude:geometric+refraction,azimuth:circle(Math.atan2(east,north)/rad),diameter:.5332/distance};
}
export function usable({altitude}) {
  return altitude>=limits.minAltitude && altitude<=limits.maxAltitude;
}
// The short side with the elevated film is sunward (+y). Looking down, positive x is right.
// Cut edges at y=0 and 100. Grid centres at y=30 and 70 leave the word unobstructed.
export const layout = {width:168,depth:100,cardY:30,filmY:70,tab:10,wallDepth:40,cell:5,sub:1.25,marks:[17,151]};
export function design(ms,lat,lon) {
  const sun = solar(ms,lat,lon);
  if (!usable(sun)) throw Error('The Sun needs to be between '+limits.minAltitude+'° and '+limits.maxAltitude+'° above the horizon.');
  const throwMM = layout.filmY-layout.cardY;
  const height = throwMM*Math.tan(sun.altitude*rad);
  // Finite solar disk. Full length of the transition along the shadow direction.
  const blur = height*(1/Math.tan((sun.altitude-sun.diameter/2)*rad)-1/Math.tan((sun.altitude+sun.diameter/2)*rad));
  return {sun,ms,lat,lon,height,throwMM,blur,north:circle(180-sun.azimuth)};
}
export function project(plan,sun,turn=0,extraHeight=0) {
  if (sun.altitude<=0) return null;
  const distance = (plan.height+extraHeight)/Math.tan(sun.altitude*rad);
  const angle = (sun.azimuth-plan.sun.azimuth-turn)*rad;
  const dx = Math.sin(angle)*distance;
  const dy = plan.throwMM-Math.cos(angle)*distance;
  return {dx,dy,error:Math.hypot(dx,dy)};
}
export function atMinute(plan,minutes,turn=0,extraHeight=0) {
  const ms = plan.ms+minutes*60000;
  const sun = solar(ms,plan.lat,plan.lon);
  return {ms,sun,shift:project(plan,sun,turn,extraHeight)};
}
export function windowMinutes(plan,tolerance=1) {
  return [-1,1].map(direction=>{
    for(let m=1;m<=limits.previewMinutes;m++) {
      const {shift} = atMinute(plan,m*direction);
      if (!shift || shift.error>tolerance) return (m-1)*direction;
    }
    return limits.previewMinutes*direction;
  });
}
export function suggest(date,zone,lat,lon) {
  const centre=resolveTime(date,'12:00',zone);
  let best=null;
  for(let i=-900;i<=900;i+=5) {
    const ms=centre+i*60000;
    const sun=solar(ms,lat,lon);
    if (!usable(sun)) continue;
    const score=Math.abs(sun.altitude-45);
    if ((!best||score<best.score) && local(ms,zone).date===date)
      best={score,time:local(ms,zone).time};
  }
  return best?.time ?? null;
}
// Each row is five pixels in a hand-drawn seven-row alphabet.
const alphabet = {
  A:[14,17,17,31,17,17,17], B:[30,17,17,30,17,17,30], C:[15,16,16,16,16,16,15],
  D:[30,17,17,17,17,17,30], E:[31,16,16,30,16,16,31], F:[31,16,16,30,16,16,16],
  G:[15,16,16,23,17,17,14], H:[17,17,17,31,17,17,17], I:[31,4,4,4,4,4,31],
  J:[7,2,2,2,2,18,12], K:[17,18,20,24,20,18,17], L:[16,16,16,16,16,16,31],
  M:[17,27,21,21,17,17,17], N:[17,25,25,21,19,19,17], O:[14,17,17,17,17,17,14],
  P:[30,17,17,30,16,16,16], Q:[14,17,17,17,21,18,13], R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30], T:[31,4,4,4,4,4,4], U:[17,17,17,17,17,17,14],
  V:[17,17,17,17,17,10,4], W:[17,17,17,21,21,27,17], X:[17,17,10,4,10,17,17],
  Y:[17,17,10,4,4,4,4], Z:[31,1,2,4,8,16,31],
  0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
  3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
  6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],
  9:[14,17,17,15,1,1,14]
};
export function pattern(word,seed=1024) {
  if (!/^[a-zA-Z0-9]{1,4}$/.test(word)) throw Error('Use one to four letters A–Z or digits 0–9.');
  const chars=word.toUpperCase();
  const width=25,height=7;
  const start=(4-chars.length)*3+1;
  const card=[],film=[],pixels=[];
  // Four diagonal pairs per cell. The second pattern fills the gaps only on letter strokes.
  let state=seed;
  for(let row=0;row<height;row++) for(let col=0;col<width;col++) {
    const offset=col-start, index=Math.floor(offset/6), bit=offset%6;
    const ink=index>=0 && index<chars.length && bit<5 && (alphabet[chars[index]][row] & (16>>bit))!==0;
    pixels.push(ink);
    for(let a=0;a<2;a++) for(let b=0;b<2;b++) {
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      const bits=state>2**31?6:9;
      for(let k=0;k<4;k++) {
        const piece=[(col*4+a*2+k%2-2*width)*layout.sub,(row*4+b*2+Math.floor(k/2)-2*height)*layout.sub];
        const on=Boolean(bits & (1<<k));
        if(on) card.push(piece);
        if(ink!==on) film.push(piece);
      }
    }
  }
  return {card,film,pixels};
}
