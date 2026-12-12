export const directions=['equator','east','west'];
export const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
export const examples=[
  ['Langley + Glasgow','langley','glasgow','equator','equator'],
  ['Halifax + Vancouver','halifax','vancouver','equator','equator'],
  ['Turn a roof','langley','langley','equator','west'],
  ['Opposite seasons','edinburgh','sydney','equator','equator']
];
export const faceName=(place,face)=>face==='equator'?(place.lat>=0?'South':'North'):face==='east'?'East':'West';
export function estimate(place,face,size) {
  if (!directions.includes(face)||!Number.isFinite(size)||size<=0) throw Error('Check array settings.');
  const data=place[face];
  const scale=([mean,sd])=>({mean:mean*size,sd:sd*size});
  const series=data.months.map(scale);
  const peak=series.findIndex(item=>item.mean===Math.max(...series.map(row=>row.mean)));
  return {place,face,title:place.name+' · '+faceName(place,face),source:data.source,annual:scale(data.annual),series,peak};
}
export function csv(pair,size,stamp) {
  const lines=[['Month','Site','Latitude','Longitude','Orientation','kWp','Mean kWh','Standard deviation kWh','Period','Retrieved','Credit','Source']];
  for(const {place,title,series,annual,source} of pair) {
    [...series,annual].forEach(({mean,sd},i)=>lines.push([months[i]||'Year',title,place.lat,place.lon,title.split(' · ')[1],
      size,mean.toFixed(3),sd.toFixed(3),'2005–2023',stamp,'Data and calculations based on PVGIS – © European Union, Joint Research Centre',source]));
  }
  return lines.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
}
