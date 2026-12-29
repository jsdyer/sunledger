import {examples,places,limits} from './config.mjs';
import {local,utcOffset,resolveTime,solar,usable,design,pattern,atMinute,windowMinutes,suggest,layout,locationCheck} from './model.mjs';
import {artwork,field,marks,sideView,svgTag} from './art.mjs';

const el=id=>document.getElementById(id);
const set=(id,value)=>{el(id).textContent=value;};
const value=id=>el(id).value;
const on=(id,event,fn)=>el(id).addEventListener(event,fn);
const sunText=s=>s.altitude.toFixed(1)+'° high · '+s.azimuth.toFixed(1)+'° true bearing';
const custom='Other coordinates';
const modes=document.querySelectorAll('[data-mode]');
const printButtons=['printAll','cardFile','filmFile'];
const step=limits.previewMinutes;
let plan,tiles,zone,mode='light',sheets;
function setMode(name) {
  mode=name;
  for(const button of modes) button.setAttribute('aria-pressed',String(name===button.dataset.mode));
}
function resetPreview(){
  for (const key of ['offset','turn','rise']) el(key).value='0';
  setMode('light');
}
function getPlace() {
  if(value('place')!==custom) return places.find(p=>p[0]===value('place'));
  const lat=el('lat').valueAsNumber,lon=el('lon').valueAsNumber;
  locationCheck(lat,lon);
  return [lat.toFixed(4)+'°, '+lon.toFixed(4)+'°',lat,lon,value('zone').trim()];
}
function adaptPlace(){
  el('custom').hidden=value('place')!==custom;
  if (el('custom').hidden) {
    const [,lat,lon,tz]=getPlace();
    el('lat').value=lat;
    el('lon').value=lon;
    el('zone').value=tz;
  }
}
function invalidate(message) {
  plan=null;
  sheets=null;
  el('sheets').replaceChildren();
  el('side').replaceChildren();
  el('picture').replaceChildren();
  el('live').hidden=true;
  el('empty').hidden=false;
  set('status',message);
  set('empty',message);
  set('badge','Check inputs');
  set('blur','A usable card needs a clear view of direct sunlight.');
  set('kitInfo','Choose a valid design to prepare two fitted print sheets.');
  set('lamp','Check the layers on a tabletop before folding.');
  for(const key of printButtons) el(key).disabled=true;
}
function prepare() {
  set('zoneInfo','');
  try {
    const [name,lat,lon,tz]=getPlace();
    zone=tz;
    const date=value('date'),time=value('time');
    const ms=resolveTime(date,time,tz);
    const offset=utcOffset(ms,tz);
    set('zoneInfo',tz+'  ·  '+offset);
    tiles=pattern(value('word'));
    const sun=solar(ms,lat,lon);
    if(!usable(sun)) {
      const alternative=suggest(date,tz,lat,lon);
      const reason=sun.altitude<=0?'The Sun is below the horizon.':'The Sun is '+sun.altitude.toFixed(1)+'° high. This frame needs '+limits.minAltitude+'° to '+limits.maxAltitude+'°.';
      return invalidate(reason+' '+(alternative?'Try '+alternative+' or use “Find a good time”.':'Try a different date. No suitable time found in five-minute steps.'));
    }
    plan=design(ms,lat,lon);
    resetPreview();
    el('live').hidden=false;
    el('empty').hidden=true;
    set('status','');
    set('caption',name);
    set('when',date);
    set('start',local(ms-step*60000,tz).time);
    set('centre',time+' target');
    set('end',local(ms+step*60000,tz).time);
    const [a,b]=windowMinutes(plan,.5);
    set('timing','Within 0.5 mm of alignment from '+local(ms+a*60000,tz).time+' to '+local(ms+b*60000,tz).time+'. Drag the clock to see the pattern change.');
    set('kitInfo','Target '+time+' · '+sunText(sun)+'. Fold the walls to '+plan.height.toFixed(1)+' mm.');
    set('blur','Estimated solar blur at the target is '+plan.blur.toFixed(2)+' mm across a '+layout.sub.toFixed(2)+' mm square. The preview uses sharp edges.');
    set('lamp','For a rough indoor test, place a small lamp on the sunward side. For each metre of horizontal distance from the word, raise it '+(plan.height*100/plan.throwMM).toFixed(0)+' cm above the base. A nearby lamp enlarges the shadow. Use the flat overlay test for a reliable check.');
    el('side').replaceChildren(sideView(plan));
    const stamp={place:name,clock:date+'   ·   '+time+'   '+offset};
    sheets=artwork(plan,tiles,stamp);
    el('sheets').replaceChildren(...sheets);
    for(const key of printButtons) el(key).disabled=false;
    preview();
  } catch(error) {
    invalidate(error.message);
  }
}
function preview() {
  if(!plan) return;
  const m=+value('offset'),turn=+value('turn'),rise=+value('rise');
  const {ms,sun,shift}=atMinute(plan,m,turn,rise);
  const {time,date}=local(ms,zone);
  const pic=el('picture');
  pic.replaceChildren();
  const ink='#18212e';
  const shadow='#18212e';
  if(mode!=='film') {
    field(pic,tiles.card,84,26,ink);
    marks(pic,26,false,ink);
  }
  if(mode==='film' || mode==='light'&&shift) {
    const isolated=mode==='film';
    const dx=isolated?0:shift.dx,dy=isolated?0:shift.dy;
    const group=svgTag(pic,'g',{transform:'translate('+dx+' '+dy+')',opacity:isolated?1:.96});
    field(group,tiles.film,84,26,isolated?ink:shadow);
    marks(group,26,true,isolated?ink:shadow);
  }
  const displacement=shift?shift.error.toFixed(2)+' mm off':'Sun down';
  const isolated=mode==='film'?'Film, ink down':'Card only';
  set('when',date);
  set('clock',time+' local'+(m?'  ·  '+(m>0?'+':'−')+Math.abs(m)+' min':'  ·  Target'));
  set('badge',mode==='light'?(shift?.error<=.5?'Aligned':'Off target'):isolated);
  set('degrees',turn+'°');
  set('mm',rise+' mm');
  set('distance',mode==='light'?displacement:'50% ink');
  set('layerInfo',mode==='light'?sun.altitude.toFixed(1)+'° elevation':isolated);
  el('offset').setAttribute('aria-valuetext',time+' local, '+displacement);
  pic.setAttribute('aria-label',mode==='light'?value('word').toUpperCase()+' shadow model at '+time+', '+displacement+'.':isolated+' pattern before projection');
}
function example(choice) {
  for(const key of ['date','time','word']) el(key).value=choice[key];
  el('place').value=choice.city;
  adaptPlace();
  prepare();
}
for(const [name] of places) el('place').add(new Option(name,name));
el('place').add(new Option(custom,custom));
for(const tz of new Set(['UTC',...places.map(p=>p[3]),...(Intl.supportedValuesOf?.('timeZone')??[])])) {
  const option=document.createElement('option');
  option.value=tz;
  el('zones').append(option);
}
el('date').min=limits.firstYear+'-01-01';
el('date').max=limits.lastYear+'-12-31';
el('offset').min=-step;
el('offset').max=step;
for(const key of ['word','lat','lon','date','time','zone']) on(key,'input',prepare);
on('place','change',()=>{adaptPlace();prepare();});
for(const key of ['offset','turn','rise']) on(key,'input',()=>{setMode('light');preview();});
on('reset','click',()=>{resetPreview();preview();});
for(const button of modes) button.addEventListener('click',()=>{setMode(button.dataset.mode);preview();});
for(const choice of examples) {
  const link=document.createElement('button');
  link.textContent=choice.name;
  link.addEventListener('click',()=>example(choice));
  el('examples').append(link);
}
on('today','click',()=>{
  try {
    const [,,,tz]=getPlace();
    el('date').value=local(Date.now(),tz).date;
    prepare();
  } catch {prepare();}
});
on('best','click',()=>{
  try {
    const [,lat,lon,tz]=getPlace();
    const time=suggest(value('date'),tz,lat,lon);
    if (time) el('time').value=time;
    prepare();
  } catch(error){invalidate(error.message);}
});
on('printAll','click',()=>{if(sheets) window.print();});
for (const [index,name] of ['card','film'].entries()) on(name+'File','click',()=>{
  if (!sheets) return;
  const data=new XMLSerializer().serializeToString(sheets[index]);
  const href=URL.createObjectURL(new Blob([data],{type:'image/svg+xml;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=href;
  link.download='Sun-Letter-'+name+'.svg';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(href),15000);
});
example(examples[0]);
