import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {directions,examples,estimate,faceName,csv} from '../web/rooftop/model.mjs';
const {places,retrieved}=JSON.parse(readFileSync(new URL('../web/data/pvgis.json',import.meta.url)));
const city=id=>places.find(p=>p.id===id);

test('the reference is complete and the annual kWh agree with the rounded months',()=>{
  for(const [,a,b] of examples) assert.ok(city(a)&&city(b));
  for(const p of places) for(const face of directions){
    const r=estimate(p,face,1);
    assert.equal(r.series.length,12);
    assert.ok(r.series.every(x=>x.sd>=0 && x.mean>=0));
    assert.ok(Math.abs(r.series.reduce((sum,v)=>sum+v.mean,0)-r.annual.mean)<.1);
    assert.ok(r.series.every(x=>x.mean<=r.series[r.peak].mean));
    assert.equal(new URL(r.source).searchParams.get('raddatabase'),'PVGIS-ERA5');
  }
});
test('scales kWh and dispersion and exports the two roofs with credit',()=>{
  const a=estimate(city('langley'),'equator',5);
  const b=estimate(city('glasgow'),'equator',5);
  assert.equal(a.annual.mean,1151.02*5);
  assert.equal(b.annual.mean,880.65*5);
  assert.equal(a.series[2].sd,city('langley').equator.months[2][1]*5);
  assert.equal(faceName(city('sydney'),'equator'),'North');
  assert.equal(faceName(city('glasgow'),'equator'),'South');
  assert.throws(()=>estimate(city('langley'),'east',-1));
  const out=csv([a,b],5,retrieved);
  assert.equal(out.split('\r\n').length,27);
  assert.match(out,/Joint Research Centre/);
  assert.ok(out.includes(b.source));
});

import {tilts,bestRoof} from '../web/rooftop/model.mjs';
test('all roof options agree with PVGIS, including the south-of-equator azimuth convention',()=>{
  for(const p of places) for(const f of directions) for(const t of tilts) {
    const r=estimate(p,f,2,t);
    assert.equal(+new URL(r.source).searchParams.get('angle'),t);
    assert.equal(r.series.length,12);
    assert.ok(Math.abs(r.series.reduce((a,v)=>a+v.mean,0)-r.annual.mean)<.21);
    assert.ok(r.series.every(({mean,sd})=>Number.isFinite(mean)&&mean>=0&&Number.isFinite(sd)&&sd>=0));
    const expected=f==='equator'?(p.lat<0?180:0):f==='east'?-90:90;
    assert.equal(+new URL(r.source).searchParams.get('aspect'),expected);
  }
  assert.throws(()=>estimate(city('langley'),'east',2,30));
});
test('shallow and steep Langley roofs trade places seasonally',()=>{
  const base=estimate(city('langley'),'equator',5,10);
  const winter=bestRoof(base,5,11);
  assert.equal(winter.best.tilt,60);
  assert.equal(bestRoof(base,5,5).best.tilt,10);
  assert.equal(bestRoof(base,5).best.tilt,35);
  assert.ok(winter.gain>0);
  assert.equal(bestRoof(winter.best,5,11).gain,0);
  assert.match(csv([base,winter.best],5,retrieved),/"South","60"/);
});
