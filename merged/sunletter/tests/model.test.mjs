import test from 'node:test';
import assert from 'node:assert/strict';
import {places,examples} from '../web/config.mjs';
import {solar,design,project,atMinute,pattern,layout,resolveTime,windowMinutes,suggest,utcOffset,local,usable} from '../web/model.mjs';

const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b);
const halifax=design(resolveTime('2027-07-01','13:15','America/Halifax'),44.6488,-63.5752);

test('Solar position against the NREL SPA worked example, Colorado',()=>{
  // SPA report example includes pressure, temperature and elevation corrections.
  const sun=solar(Date.parse('2003-10-17T19:30:30Z'),39.742476,-105.1786);
  close(sun.altitude,90-50.11162,.03);
  close(sun.azimuth,194.34024,.03);
});
test('Templates fit the stock and the target ray reaches the centre in each example',()=>{
  for(const e of examples) {
    const [,lat,lon,tz]=places.find(p=>p[0]===e.city);
    const plan=design(resolveTime(e.date,e.time,tz),lat,lon);
    close(project(plan,plan.sun).error,0);
    close(plan.height/Math.tan(plan.sun.altitude*Math.PI/180),40);
    close((plan.north+plan.sun.azimuth)%360,180);
    assert.ok(plan.height+2*layout.tab+120<=258);
    assert.ok(plan.blur<layout.sub);
  }
  close(halifax.height,101.21,.02);
  close(halifax.sun.azimuth,178,.02);
  assert.ok(atMinute(halifax,10).shift.dx>4);
  assert.ok(atMinute(halifax,-10).shift.dx< -4);
  close(atMinute(halifax,0,90).shift.dx,-40);
  close(atMinute(halifax,0,0,1).shift.dy,-40/halifax.height);
  assert.equal(project(halifax,{altitude:-1}),null);
  assert.deepEqual(windowMinutes(halifax,1),[-2,2]);
});
test('Local noon honours half-hour offsets and summer time, detects a missing and repeated hour',()=>{
  const ms=resolveTime('2027-07-01','13:15','America/Halifax');
  assert.equal(new Date(ms).toISOString(),'2027-07-01T16:15:00.000Z');
  assert.equal(utcOffset(ms,'America/St_Johns'),'UTC−02:30');
  assert.equal(local(ms,'Asia/Kathmandu').time,'22:00');
  assert.throws(()=>resolveTime('2027-03-14','02:30','America/Toronto'),/skip/);
  assert.throws(()=>resolveTime('2027-11-07','01:30','America/Toronto'),/twice/);
  assert.throws(()=>resolveTime('2027-02-29','02:30','UTC'),/date/);
  assert.throws(()=>resolveTime('2027-01-01','25:00','UTC'),/date/);
  assert.throws(()=>resolveTime('2027-01-01','12:00','Atlantis'),/zone/);
});
test('Each sub-pattern has half ink. Only the letter pixels become fully dark',()=>{
  for(const message of ['A','NOVA','Y2K','2027','B',...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789']){
    const {card,film,pixels}=pattern(message);
    const sites=new Set([...card,...film].map(pair=>pair.join(',')));
    assert.equal(card.length,film.length);
    assert.equal(card.length,pixels.length*8);
    assert.equal(sites.size,card.length+8*pixels.filter(Boolean).length);
    assert.ok(pixels.some(Boolean));
    assert.equal((new Set(card.map(pair=>pair.join(',')))).size,card.length);
    assert.equal((new Set(film.map(pair=>pair.join(',')))).size,film.length);
  }
  assert.deepEqual(pattern('nOva'),pattern('NOVA'));
  for(const word of ['','SECRET','A A','<','💌']) assert.throws(()=>pattern(word));
});
test('A custom place outside the presets works. The Arctic winter offers no false time',()=>{
  const time=suggest('2027-06-21','Asia/Kathmandu',27.7,85.3);
  assert.ok(time);
  const sun=solar(resolveTime('2027-06-21',time,'Asia/Kathmandu'),27.7,85.3);
  assert.ok(usable(sun));
  close(sun.altitude,45,1);
  assert.equal(suggest('2027-12-21','America/Iqaluit',63.7467,-68.517),null);
  assert.throws(()=>design(resolveTime('2027-07-01','03:15','America/Halifax'),44.64,-63.57));
  assert.throws(()=>solar(0,NaN,77));
  assert.throws(()=>solar(0,75,181));
});
test('The clear film and wall lips leave the entire word open to an overhead viewer',()=>{
  const {cardY,filmY,wallDepth,width,tab,sub}=layout;
  const points=pattern('NOVA');
  for (const [x,y] of [...points.card,...points.film]) {
    assert.ok(cardY+y+sub < filmY-wallDepth/2);
    assert.ok(y > -wallDepth/2 && y+sub < wallDepth/2);
    assert.ok(x+width/2>tab && x+width/2+sub<width-tab);
  }
});
