import {test} from 'node:test';
import assert from 'node:assert/strict';
import {requests,readYear,dayRequest,readDay,iso,duration,crossings,norm} from '../web/daylight/model.mjs';

test('one request for an ordinary year and no missing leap day',()=>{
 const city=[123,'Glasgow',55.8,-4.3];
 assert.equal(requests(city,2026).length,1);
 assert.match(requests(city,2028)[1],/date_start=2028-07-01/);
 const days=Array.from({length:366},(_,i)=>({date:iso(new Date(Date.UTC(2028,0,i+1))),day_length:'7:42:01'}));
 days[0].sun_status='polar_night';
 days[170].sun_status='midnight_sun';
 days[200].day_length=null;
 const r=readYear(days,2028);
 assert.equal(r[59].date,'2028-02-29');
 assert.equal(r[0].seconds,0);
 assert.equal(r[170].seconds,86400);
 assert.equal(r[200].seconds,null);
 assert.equal(duration(r[1].seconds),'7 h 42 min');
 assert.throws(()=>readYear(days.slice(1),2028));
});
test('exact ties and gaps do not introduce spurious switches',()=>{
 const rows=l=>l.map(seconds=>({seconds}));
 assert.deepEqual(crossings([rows([6,5,4,null,6]),rows([5,5,5,5,5])]),[2]);
 assert.equal(norm('Tromsø'),'tromso');
});

test('Single-date requests use city coordinates and require the requested calendar day',()=>{
 const day='2007-02-19',row={date:day,sunrise:'08:22:07',sunset:'18:07:05',day_length:'9:44:58'};
 const url=new URL(dayRequest([6180550,'Whitehorse',60.71611,-135.05375],day));
 assert.deepEqual(Object.fromEntries(url.searchParams),{lat:'60.71611',lng:'-135.05375',date:day,time_format:'24'});
 assert.deepEqual(readDay(row,day),{date:day,seconds:35098,polar:'',rise:'08:22',set:'18:07'});
 assert.throws(()=>readDay(row,'2007-02-20'));
 assert.throws(()=>readDay({...row,day_length:'24:01:00'},day));
 assert.equal(readDay({...row,day_length:null},day).seconds,null);
 assert.equal(readDay({...row,sun_status:'midnight_sun',day_length:null},day).seconds,86400);
});
