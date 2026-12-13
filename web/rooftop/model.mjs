export const directions=['equator','east','west'];
export const tilts=[10,35,60];
export const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const examples=[
  ['Langley + Glasgow','langley','glasgow','equator','equator'],
  ['Halifax + Vancouver','halifax','vancouver','equator','equator'],
  ['Turn a roof','langley','langley','equator','west'],
  ['Shallow vs steep','langley','langley','equator','equator',10,60],
  ['Opposite seasons','edinburgh','sydney','equator','equator']
];
export const faceName=(place,face)=>face==='equator'?(place.lat>=0?'South':'North'):face==='east'?'East':'West';
export function estimate(place,face,size,tilt=35) {
  if (!tilts.includes(tilt)||!directions.includes(face)||!Number.isFinite(size)||size<=0) throw Error('Check array settings.');
  const data=tilt===35?place[face]:place.slopes[tilt][face];
  const scale=([mean,sd])=>({mean:mean*size,sd:sd*size});
  const series=data.months.map(scale);
  const peak=series.findIndex(item=>item.mean===Math.max(...series.map(row=>row.mean)));
  return {place,face,tilt,title:place.name+' · '+faceName(place,face)+' '+tilt+'°',source:data.source,annual:scale(data.annual),series,peak};
}
export function csv(pair,size,stamp) {
  const lines=[['Month','Site','Latitude','Longitude','Orientation','Tilt (degrees)','kWp','Mean kWh','Standard deviation kWh','Period','Retrieved','Credit','Source']];
  for(const {place,face,tilt,series,annual,source} of pair) {
    [...series,annual].forEach(({mean,sd},i)=>lines.push([months[i]||'Year',place.name,place.lat,place.lon,faceName(place,face),tilt,
      size,mean.toFixed(3),sd.toFixed(3),'2005–2023',stamp,'Data and calculations based on PVGIS – © European Union, Joint Research Centre',source]));
  }
  return lines.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}

// Only compare the nine retrieved PVGIS configurations. Keep the current
// roof on a tie so a tie never suggests unnecessary adjustments.
export function bestRoof(current,size,month=null) {
  if (month!==null && (!Number.isInteger(month)||month<0||month>11)) throw Error('Invalid month');
  const kwh=r=>month===null?r.annual.mean:r.series[month].mean;
  let best=current;
  for (const tilt of tilts) for (const face of directions){
    const candidate=estimate(current.place,face,size,tilt);
    if(kwh(candidate)>kwh(best)) best=candidate;
  }
  return {best,gain:kwh(best)-kwh(current)};
}
