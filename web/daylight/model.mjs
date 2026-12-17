export const iso = d => d.toISOString().slice(0,10);
export const norm = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replaceAll('ø','o').replace(/[^\p{L}\d]/gu,' ').trim();
export const label = c => [c[1], c[5], c[4]].filter(Boolean).join(', ');

export function requests(city,year){
  const leap = new Date(Date.UTC(year,1,29)).getUTCDate()===29;
  // Split leap years into two inclusive ranges within the provider's 365-day limit.
  return (leap?[['01-01','06-30'],['07-01','12-31']]:[['01-01','12-31']]).map(([start,end])=>
    'https://api.sunrisesunset.io/json?'+new URLSearchParams({
      lat:city[2],lng:city[3],date_start:year+'-'+start,date_end:year+'-'+end,time_format:'24'
    }));
}
export function readYear(rows,year){
  const day=Date.UTC(year,0,1);
  if(rows.length!==(Date.UTC(year+1,0,1)-day)/86400000) throw Error('Missing dates');
  return rows.map((r,i)=>{
    return readDay(r,iso(new Date(day+i*86400000)));
  });
}
export function dayRequest(city,day){
  return 'https://api.sunrisesunset.io/json?'+new URLSearchParams({
    lat:city[2],lng:city[3],date:day,time_format:'24'
  });
}
export function readDay(r,day){
  if(!r || r.date!==day) throw Error('Unexpected date');
  const match=typeof r.day_length==='string'?/^(\d{1,2}):([0-5]\d):([0-5]\d)$/.exec(r.day_length):null;
  const polar=r.sun_status==='polar_night'?'Polar night':r.sun_status==='midnight_sun'?'Midnight sun':'';
  const seconds=polar?(polar==='Midnight sun'?86400:0):match?3600*Number(match[1])+60*Number(match[2])+Number(match[3]):null;
  if(seconds>86400) throw Error('Invalid day length');
  const clock=t=>typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(t)?t.slice(0,5):'—';
  return {date:r.date,seconds,polar,rise:clock(r.sunrise),set:clock(r.sunset)};
}
export function duration(s){
  if(s===null) return 'Unavailable';
  const m=Math.round(Math.abs(s)/60);
  return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';
}
export function crossings([a,b]){
  let last=0;
  const dates=[];
  a.forEach(({seconds},i)=>{
    if(seconds===null||b[i].seconds===null){last=0;return;}
    const winner=Math.sign(seconds-b[i].seconds);
    if(winner && last && winner!==last) dates.push(i);
    if(winner) last=winner;
  });
  return dates;
}
