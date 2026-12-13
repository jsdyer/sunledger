import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {dailyTotals,highlights,calculate,position,limb,horizon,windows,timeAt,validDay} from "../web/horizon/model.mjs";
import {gridFor,decode,surface,scan} from "../web/horizon/terrain.mjs";

const {places} = JSON.parse(fs.readFileSync(new URL("../web/data/horizons.json",import.meta.url)));
const flat={lat:0,lon:0,zone:"UTC",angles:[0,0,0,0]};

test("flat sky uses a solar limb and wraps the north seam",()=>{
 assert.ok(Math.abs(limb(-50/60))<1e-9);
 assert.equal(horizon([0,10,20,30],45),5);
 assert.equal(horizon([0,10,20,30],-45),15);
 assert.equal(horizon([0,10,20,30],360),0);
 const eq=calculate(flat,"2026-03-20");
 assert.ok(eq.flat.first>360&&eq.flat.first<370);
 assert.ok(eq.flat.last>1085&&eq.flat.last<1095);
 assert.equal(eq.blocked,0);
 assert.ok(position(Date.parse("2026-03-20T06:00Z"),0,0).azimuth>89);
});
test("time zones and daylight saving apply to the chosen local calendar day",()=>{
 const p={...flat,zone:"America/New_York",lat:40.7,lon:-74};
 assert.equal(calculate(p,"2024-03-10").samples.length,1381);
 assert.equal(calculate(p,"2024-11-03").samples.length,1501);
 assert.equal(timeAt(calculate(p,"2024-11-03").start,p.zone),"00:00");
 assert.equal(validDay('2024-02-29'),true);
 assert.equal(validDay('2023-02-29'),false);
 assert.throws(()=>calculate(p,"2024-02-30"));
});
test("a broken skyline can divide direct sun into multiple windows",()=>{
 const w=windows([-1,1,-1,1,1].map(top=>({top})),"top");
 assert.deepEqual(w.intervals,[[0.5,1.5],[2.5,4]]);
 assert.equal(w.duration,2.5);
 const winter=calculate({...flat,lat:75},"2026-12-21");
 const summer=calculate({...flat,lat:75},"2026-06-21");
 assert.equal(winter.flat.duration,0);
 assert.equal(summer.visible.duration,1440);
 const valley=calculate({...flat,lat:60,angles:[25,25]},"2026-12-21");
 assert.equal(valley.visible.duration,0);
 assert.ok(valley.flat.duration>0);
});
test("PVGIS reference profiles are complete and terrain cannot create extra daylight",()=>{
 assert.ok(places.length>=39);
 assert.equal(new Set(places.map(p=>p.id)).size,places.length);
 for(const p of places){
   assert.equal(p.angles.length,48);
   assert.ok(p.angles.every(a=>Number.isFinite(a)&&a>=0&&a<90));
   assert.equal(new URL(p.source).host,'re.jrc.ec.europa.eu');
   const r=calculate(p,"2026-12-21");
   assert.ok(r.visible.duration<=r.flat.duration);
   if(p.id==='banff'){
     assert.ok(r.visible.first-r.flat.first>50 && r.visible.first-r.flat.first<60);
     assert.ok(r.blocked>235&&r.blocked<245);
   }
 }
});
test("Mapzen tile decoding, wrapping and azimuth on a synthetic ramp",()=>{
 assert.equal(decode(128,2,128),2.5);
 const grid=gridFor(49.1,179.99,10);
 assert.equal(grid.urls.length,9);
 assert.match(grid.urls[5],/\/10\/0\//);
 const field=surface(grid,Array.from({length:9},()=>new Float32Array(65536).fill(100)));
 assert.ok(Math.abs(field(-110,120)-100)<1e-6);
 const slope=(x,y)=>100+0.1*x;
 const p=scan(slope,slope,30);
 assert.ok(p.angles[90]>5&&p.angles[90]<6);
 assert.equal(p.angles[270],0);
 assert.equal(p.angles.length,360);
});

test("calendar handles leap day and retains minute model totals",()=>{
  const site=places.find(p=>p.id==="banff");
  const iter=dailyTotals(site,2024);
  const rows=Array.from({length:60},()=>iter.next().value);
  const day=calculate(site,"2024-02-29");
  assert.deepEqual(rows.at(-1),{day:"2024-02-29",blocked:day.blocked,direct:day.visible.duration});
  const chart=highlights([...rows,{direct:null,blocked:null}]);
  assert.equal(chart.count,60);
  assert.equal(chart.most.blocked,Math.max(...rows.map(r=>r.blocked)));
  assert.equal(chart.longest.direct,Math.max(...rows.map(r=>r.direct)));
});
