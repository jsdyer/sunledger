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
