import {directions,months,examples,estimate,faceName,csv} from './model.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
const fmt=n=>n.toLocaleString('en-CA',{maximumFractionDigits:1});
const params=new URLSearchParams(location.search);
const link=url=>{
  const u=new URL(url);
  if(u.origin!=='https://re.jrc.ec.europa.eu') throw Error('Unexpected source');
  return u.href;
};
function main({places,retrieved}) {
  let pair;
  const menu=places.slice().sort((a,b)=>a.name.localeCompare(b.name));
  let month=Number(params.get('month'))-1;
  if(!Number.isInteger(month)||month<0||month>11) month=new Date().getMonth();
  const size=$('size');
  if(params.get('kw')) size.value=params.get('kw');
  $('status').textContent=menu.length+' saved locations · PVGIS-ERA5 · retrieved '+retrieved;
  const controls=['a','b'].map((id,i)=>{
    const panel=el('div');
    const city=el('select'),face=el('select'),annual=el('strong'),peak=el('small');
    city.id='city-'+id;face.id='face-'+id;
    for (const p of menu) city.add(new Option(p.name+', '+p.region,p.id));
    for (const [name,control] of [['Location',city],['Panels face',face]]) {
      const label=el('label',id.toUpperCase()+' · '+name);
      label.append(control);
      panel.append(label);
      control.onchange=draw;
    }
    panel.append(annual,peak);
    $('roofs').append(panel);
    city.value=menu.find(p=>p.id===params.get(id))?.id||menu.find(p=>p.id===examples[0][i+1])?.id||menu[i].id;
    face.add(new Option('Initial',directions.includes(params.get(id+'f'))?params.get(id+'f'):'equator'));
    return {city,face,annual,peak,id};
  });
  for(const [caption,a,b,af,bf] of examples) {
    if (![a,b].every(id=>menu.some(p=>p.id===id))) continue;
    const btn=el('button',caption);
    btn.onclick=()=>{
      controls[0].city.value=a;controls[1].city.value=b;
      controls[0].face.value=af;controls[1].face.value=bf;
      draw();
    };
    $('presets').append(btn);
  }
  const buttons=months.map((title,i)=>{
    const btn=el('button');
    btn.onclick=()=>{month=i;detail();if(matchMedia('(max-width:690px)').matches) $('detail').focus();};
    $('plot').append(btn);
    return btn;
  });
  function detail(){
    buttons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===month)));
    const box=$('detail');
    box.replaceChildren(el('h2',months[month]));
    for(const [i,r] of pair.entries()){
      const {mean,sd}=r.series[month];
      box.append(el('h3',(i?'B':'A')+' · '+r.title),el('strong',fmt(mean)+' kWh'),
        el('p',fmt(100*mean/r.annual.mean)+'% of annual estimate · standard deviation '+fmt(sd)+' kWh'));
    }
    const q=new URLSearchParams({month:month+1,kw:size.value});
    for (const c of controls) {q.set(c.id,c.city.value);q.set(c.id+'f',c.face.value);}
    $('share').href='?'+q;
    history.replaceState(null,'','?'+q);
  }
  function draw(){
    $('power').value=size.value+' kWp';
    $('sources').replaceChildren('Source responses · ');
    pair=controls.map(({city,face,annual,peak},i)=>{
      const p=menu.find(item=>item.id===city.value), f=face.value;
      face.replaceChildren(...directions.map(d=>new Option(faceName(p,d),d)));
      face.value=f;
      const r=estimate(p,f,Number(size.value));
      annual.textContent=fmt(r.annual.mean)+' kWh per year';
      peak.textContent='Peak month · '+months[r.peak]+' · '+fmt(r.series[r.peak].mean)+' kWh';
      const a=el('a',r.title+' ('+p.region+' · '+p.lat+', '+p.lon+')');
      a.href=link(r.source);
      a.referrerPolicy='no-referrer';
      $('sources').append(i?' / ':'',a);
      return r;
    });
    const gap=pair[0].annual.mean-pair[1].annual.mean;
    $('lead').textContent=gap===0?'Both estimates match.':pair[gap>0?0:1].title+' produces about '+fmt(Math.abs(gap))+' kWh more per year in this model.';
    const max=Math.max(...pair.flatMap(p=>p.series.map(d=>d.mean)));
    buttons.forEach((btn,i)=>{
      const lines=el('span');
      const values=pair.map((r,j)=>{
        const bar=el('i');
        bar.style.width=100*r.series[i].mean/max+'%';
        lines.append(bar);
        return (j?'B ':'A ')+fmt(r.series[i].mean);
      });
      btn.replaceChildren(el('b',months[i].slice(0,3)),lines,el('small',values.join(' / ')));
      btn.setAttribute('aria-label',months[i]+' · '+values.join(' kWh, ')+' kWh');
    });
    detail();
  }
  $('save').onclick=()=>{
    const a=el('a');
    a.href=URL.createObjectURL(new Blob([csv(pair,Number(size.value),retrieved)],{type:'text/csv;charset=utf-8'}));
    a.download='sun-ledger-roofs.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  };
  size.oninput=draw;
  draw();$('desk').hidden=false;
}
fetch('../data/pvgis.json').then(r=>r.json()).then(main).catch(()=>{
  $('status').textContent='Saved solar estimates are unavailable. Reload to try again.';
});
