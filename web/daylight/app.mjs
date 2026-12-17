import {iso,norm,label,requests,readYear,dayRequest,readDay,duration,crossings} from './model.mjs?v=day2';
const $ = id=>document.getElementById(id);
const node=(tag,t)=>Object.assign(document.createElement(tag),{textContent:t});
const today=new Date();
const params=new URLSearchParams(location.search);
const fallback=[
 [6173331,'Vancouver',49.24966,-123.11934,'CA','British Columbia'],
 [2648579,'Glasgow',55.86515,-4.25763,'GB','Scotland'],
 [2650225,'Edinburgh',55.95206,-3.19648,'GB','Scotland'],
 [6049429,'Langley',49.10107,-122.65883,'CA','British Columbia'],
 [6324729,'Halifax',44.64269,-63.57688,'CA','Nova Scotia'],
 [2147714,'Sydney',-33.86785,151.20732,'AU','New South Wales'],
 [184745,'Nairobi',-1.28333,36.81667,'KE','Nairobi County'],
 [6180550,'Whitehorse',60.71611,-135.05375,'CA','Yukon'],
 [6185377,'Yellowknife',62.45411,-114.37248,'CA','Northwest Territories'],
 [3133895,'Tromsø',69.6489,18.95508,'NO','Troms']
];
let cities=new Map(fallback.map(c=>[c[0],c])),index=[],pair,series,cursor,generation=0;
const memo=new Map();
const date=$('date');
date.value=params.get('day')||'';
if(!params.has('day')) date.value=iso(new Date(today.getTime()-60000*today.getTimezoneOffset()));
function valid(){return /^\d{4}-\d\d-\d\d$/.test(date.value) && Number(date.value.slice(0,4))>=100;}
const format = day=>new Date(day+'T12:00Z').toLocaleDateString('en-CA',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function search(i){
  const terms=norm($('q'+i).value).split(' ');
  const rows=index.filter(([key])=>terms.every(t=>key.includes(t)));
  const matches=rows.filter(([k])=>k.startsWith(terms[0])).concat(rows.filter(([k])=>!k.startsWith(terms[0]))).slice(0,100);
  const menu=$('s'+i);
  menu.replaceChildren(...matches.map(([,c])=>new Option(label(c),c[0])));
  if(!matches.length)menu.add(new Option('No matches. Try a shorter name.',''));
  $('status').textContent=rows.length>100?'First 100 matches. Add a province or country code to narrow the list.':'';
}
function choose(ids){
  if(ids.some(id=>id!==null) && !ids.every(id=>/^\d+$/.test(id)&&cities.has(Number(id)))){
    generation++;
    $('results').hidden=true;
    $('status').textContent='This link has a city we could not find. Choose two cities or try one of the pairs above.';
    return;
  }
  ids.forEach((id,i)=>{
    const c=cities.get(Number(id))||fallback[i];
    $('q'+i).value=c[1];
    search(i);
    const s=$('s'+i);
    if(![...s.options].some(o=>Number(o.value)===c[0])) s.add(new Option(label(c),c[0]));
    s.value=c[0];
  });
  compare();
}
async function get(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(20000),credentials:'omit',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('Unavailable');
  return r.json();
}
async function load(city,y){
  const k=city[0]+'-'+y;
  if(memo.has(k))return memo.get(k);
  const days=[];
  for(const url of requests(city,y)){
    const data=await get(url);
    if(data.status!=='OK'||!Array.isArray(data.results))throw Error('No results');
    days.push(...data.results);
  }
  const rows=readYear(days,y);
  if(memo.size>=20)memo.delete(memo.keys().next().value);
  memo.set(k,rows);
  return rows;
}
async function forDate(city,day,run){
  // A full year can be unavailable even when the service has the selected date.
  // Reuse a valid annual series and retry only the city whose year failed.
  try{
    return await load(city,Number(day.slice(0,4)));
  }catch{
    if(run!==generation)return [];
    $('status').textContent='The full year is unavailable. Checking '+format(day)+'…';
    const data=await get(dayRequest(city,day));
    if(data.status!=='OK')throw Error('Day unavailable');
    const result=readDay(data.results,day);
    if(result.seconds===null)throw Error('Missing day length');
    return [result];
  }
}
async function compare(){
  const run=++generation;
  const next=[0,1].map(i=>cities.get(Number($('s'+i).value)));
  $('results').hidden=true;
  if(!valid()||!next.every(Boolean)||next[0]===next[1]){
    $('status').textContent='Select two different cities and a valid date with a four-digit year.';
    return;
  }
  const day=date.value;
  $('status').textContent='Looking up daylight in '+next.map(c=>c[1]).join(' and ')+'…';
  const replies=await Promise.allSettled(next.map(c=>forDate(c,day,run)));
  if(run!==generation)return;
  const missing=next.filter((c,i)=>replies[i].status!=='fulfilled');
  if(missing.length){
    $('status').textContent='Daylight was unavailable for '+missing.map(c=>c[1]).join(' and ')+' on '+format(day)+'. Choose Compare to retry.';
    return;
  }
  pair=next;
  const data=replies.map(r=>r.value);
  const full=data.every(rows=>rows.length>1);
  $('year').hidden=$('download').hidden=!full;
  $('results').hidden=false;
  if(full){
    series=data;
    $('status').textContent='';
    plot();
    show(series[0].findIndex(d=>d.date===day));
  }else{
    series=null;
    $('status').textContent='Showing '+format(day)+' only. SunriseSunset.io could not supply both full years. Choose Compare to retry the annual chart.';
    display(data.map(rows=>rows.find(r=>r.date===day)));
  }
}
function svg(tag,attrs){
  const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  $('plot').append(el);
  return el;
}
const x=i=>730*i/(series[0].length-1);
function plot(){
  $('plot').replaceChildren();
  for(let y=0;y<=240;y+=60)svg('line',{x1:0,x2:730,y1:y,y2:y,stroke:'#d9d3bd'});
  series.forEach((rows,n)=>{
    let d='',pen='M';
    rows.forEach((r,i)=>{
      if(r.seconds===null){pen='M';return;}
      d+=pen+x(i).toFixed(2)+' '+(240-r.seconds/360).toFixed(2);
      pen='L';
    });
    svg('path',{d,fill:'none',stroke:n?'var(--east)':'var(--west)','stroke-width':3,'vector-effect':'non-scaling-stroke','stroke-dasharray':n?'7 4':'none'});
  });
  cursor=svg('line',{y1:0,y2:240,stroke:'var(--ink)','stroke-width':2,'vector-effect':'non-scaling-stroke'});
  $('slider').max=series[0].length-1;
  const switches=crossings(series);
  $('jumps').replaceChildren();
  function jump(title,i){
    const b=node('button',title);
    b.onclick=()=>show(i);
    $('jumps').append(b);
  }
  for(const [suffix,t] of [['06-21','June 21'],['12-21','December 21']])jump(t,series[0].findIndex(d=>d.date.endsWith(suffix)));
  for(const i of switches.slice(0,4))jump('Lead changes · '+format(series[0][i].date),i);
}
function show(i){
  const rows=series.map(list=>list[i]);
  date.value=rows[0].date;
  $('slider').value=i;
  $('slider').setAttribute('aria-valuetext',format(date.value));
  $('dateText').textContent=format(date.value);
  cursor.setAttribute('x1',x(i));cursor.setAttribute('x2',x(i));
  const names=display(rows);
  const k=i+7<series[0].length?7:-7;
  $('change').textContent=(k>0?'Over the next week, ':'Over the past week, ')+series.map((list,j)=>{
    const a=list[i].seconds,b=list[i+k].seconds;
    const delta=(b-a)*Math.sign(k);
    return names[j]+(a===null||b===null?' has missing times':Math.abs(delta)<30?' changes by less than a minute':(delta>0?' gains ':' loses ')+duration(delta));
  }).join(' and ')+'.';
}
function display(rows){
  const names=pair.map(c=>pair[0][1]===pair[1][1]?label(c):c[1]);
  const diff=rows[0].seconds-rows[1].seconds;
  $('lead').textContent=rows.some(r=>r.seconds===null)?'One or both day lengths are missing.':
    Math.abs(diff)<60?'Less than a minute separates these cities.':
    names[diff>0?0:1]+' gets '+duration(diff)+' more daylight on '+format(date.value)+'.';
  $('cards').replaceChildren(...rows.map((r,j)=>{
    const a=document.createElement('article');
    a.append(node('strong',label(pair[j])),node('b',duration(r.seconds)),
      node('span',r.polar||'Sunrise '+r.rise+' · Sunset '+r.set));
    return a;
  }));
  const q=new URLSearchParams({a:pair[0][0],b:pair[1][0],day:date.value});
  $('share').href='?'+q;
  history.replaceState(null,'','?'+q);
  return names;
}
$('slider').oninput=e=>show(Number(e.target.value));
$('plot').onclick=e=>{
  const box=$('plot').getBoundingClientRect();
  show(Math.round((series[0].length-1)*Math.max(0,Math.min(1,(e.clientX-box.left)/box.width))));
};
$('months').append(...'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map(m=>node('span',m)));
$('download').onclick=()=>{
  const lines=[['Date',...pair.flatMap(c=>['daylight seconds','local sunrise','local sunset'].map(s=>'GeoNames '+c[0]+' '+s))].join(',')];
  series[0].forEach((row,i)=>lines.push([row.date,...series.flatMap(a=>[a[i].seconds,a[i].rise,a[i].set])].join(',')));
  const a=node('a','');
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/csv'}));
  a.download='daylight-'+pair.map(c=>c[0]).join('-')+'-'+date.value.slice(0,4)+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
async function init(){
  try{
    const data=await get('/weatherarchive/climate/cities/places.json');
    if(!Array.isArray(data)||data.length<1000)throw Error();
    for(const c of data)if(Array.isArray(c)&&Number.isInteger(c[0])&&typeof c[1]==='string'&&Number.isFinite(c[2])&&Number.isFinite(c[3]))cities.set(c[0],c);
    $('cities').textContent=cities.size.toLocaleString('en-CA')+' places. Type a city and check the region in the list before comparing.';
  }catch{$('cities').textContent='The full city index is unavailable. The ten saved city choices remain available.';}
  index=[...cities.values()].map(c=>[norm(label(c)),c]);
  for(const i of [0,1]){
    $('q'+i).oninput=()=>{generation++;$('results').hidden=true;search(i);};
    $('q'+i).onkeydown=e=>{if(e.key==='Enter')compare();};
    $('s'+i).onchange=()=>{$('q'+i).value=cities.get(Number($('s'+i).value))?.[1]||'';compare();};
  }
  $('go').onclick=compare;
  date.onchange=compare;
  for(const b of document.querySelectorAll('[data-pair]'))b.onclick=()=>choose(b.dataset.pair.split(','));
  if(['a','b','day'].some(k=>params.getAll(k).length>1)){
    $('status').textContent='This link contains more than one choice for a city or date. Select a single pair and day to compare.';
    return;
  }
  choose([params.get('a'),params.get('b')]);
}
init();
