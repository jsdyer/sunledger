import {layout} from './model.mjs';
const NS='http://www.w3.org/2000/svg';
export function svgTag(parent,name,attrs={},content) {
  const element=document.createElementNS(NS,name);
  for(const [key,value] of Object.entries(attrs)) element.setAttribute(key,String(value));
  if(content!=null) element.textContent=content;
  if(parent) parent.append(element);
  return element;
}
const frame=(g,x,y,width,height,attrs={})=>svgTag(g,'rect',{x,y,width,height,fill:'none',stroke:'black','stroke-width':.22,...attrs});
const line=(g,x,y,x2,y2,dash=false)=>svgTag(g,'line',{x1:x,y1:y,x2,y2,stroke:'black','stroke-width':.22,...(dash?{'stroke-dasharray':'1.4 1'}:{})});
const label=(g,x,y,txt,size=3,anchor='start',attrs={})=>svgTag(g,'text',{x,y,'font-size':size,'text-anchor':anchor,...attrs},txt);
const group=(g,transform='')=>svgTag(g,'g',{transform});
export function field(g,blocks,x,y,colour='black',opacity=1) {
  const d=layout.sub;
  const path=blocks.map(([a,b])=>'M'+a+' '+b+'h'+d+'v'+d+'h-'+d+'Z').join('');
  return svgTag(g,'path',{d:path,transform:'translate('+x+' '+y+')',fill:colour,opacity});
}
export function marks(g,y,film=false,colour='black') {
  for(const x of layout.marks) {
    if(film) svgTag(g,'path',{d:'M'+(x-2.5)+' '+y+'h5M'+x+' '+(y-2.5)+'v5',stroke:colour,'stroke-width':.85});
    else svgTag(g,'circle',{cx:x,cy:y,r:3.5,stroke:colour,'stroke-width':.3,fill:'none'});
  }
}
function ruler(g,x,y) {
  line(g,x,y,x+50,y);
  for(let n=0;n<=50;n++) line(g,x+n,y,x+n,y-(n%10===0?3:n%5===0?2:1));
  label(g,x+25,y+4,'50 mm at actual size',2.8,'middle');
}
function compass(g,x,y,north) {
  const hub=group(g,'translate('+x+' '+y+') rotate('+north+')');
  svgTag(hub,'circle',{cx:0,cy:0,r:13,stroke:'black','stroke-width':.2,fill:'none'});
  svgTag(hub,'path',{d:'M0 -8 L3 4 L0 2 L-3 4 Z'});
  label(hub,0,-9,'N',3.8,'middle',{'font-weight':700});
}
export function sideView(plan) {
  const scale=Math.min(1,78/plan.height);
  const sx=60,sy=90,fx=sx+40*scale,fy=sy-plan.height*scale;
  const g=svgTag(null,'svg',{viewBox:'0 0 172 108',role:'img','aria-label':'Side view. Sunlight passes through the raised film, projecting 40 mm towards the open half of the base.','font-family':'Arial, sans-serif'});
  const a=svgTag(g,'g',{fill:'none',stroke:'currentColor','stroke-width':.8});
  svgTag(a,'path',{d:'M'+(sx-30*scale)+' 90h'+(100*scale)+'M'+(fx+layout.wallDepth/2*scale)+' 90V'+fy+'h-'+layout.wallDepth*scale});
  svgTag(a,'path',{d:'M'+(fx-layout.wallDepth/2*scale)+' 90V'+fy+'M'+fx+' '+fy+'V90','stroke-dasharray':'1 1.2','stroke-width':.35});
  svgTag(a,'path',{d:'M'+fx+' '+fy+'L60 90','stroke-width':1.5});
  svgTag(a,'path',{d:'M'+(sx-17.5*scale)+' 90h'+35*scale+'M'+(fx-17.5*scale)+' '+fy+'h'+35*scale,'stroke-width':2.6});
  const text=svgTag(g,'g',{fill:'currentColor','font-size':4});
  label(text,fx,fy-4,'Film',5,'middle');
  label(text,sx-2,85,'Word',5,'end');
  label(text,(sx+fx)/2,99,'40 mm',4.5,'middle');
  label(text,fx+30*scale,(sy+fy)/2+1,plan.height.toFixed(1)+' mm',4.5);
  label(text,fx+30*scale,(sy+fy)/2+7,'wall height',3.8);
  label(text,6,21,plan.sun.altitude.toFixed(1)+'°',7);
  label(text,6,27,'Sun elevation',4);
  return g;
}
function sheet(title) {
  const g=svgTag(null,'svg',{xmlns:NS,width:'182mm',height:'258mm',viewBox:'0 0 182 258','font-family':'Arial, sans-serif','font-size':3,role:'img','aria-label':title});
  svgTag(g,'title',{},title);
  label(g,7,5,title,3.45,'start',{'font-weight':'bold'});
  return g;
}
export function artwork(plan,pattern,stamp) {
  const {width:w,depth,wallDepth,tab,cardY,filmY}=layout;
  const h=plan.height;
  const base=sheet('SUN LETTER    /    1     White cardstock    ·    Print single-sided at 100%    ·    coolcode.ca/sunletter');
  const card=group(base,'translate(7 10)');
  frame(card,0,0,w,depth);
  label(card,84,6,'OPEN SIDE     /     VIEW FROM ABOVE',2.9,'middle');
  field(card,pattern.card,w/2,cardY);
  marks(card,cardY);
  for (let x of [0,w-tab]) {
    const side=filmY-wallDepth/2;
    frame(card,x,side,tab,wallDepth,{'stroke-dasharray':'1.4 1'});
    label(group(card,'translate('+(x+6)+' '+filmY+') rotate(-90)'),0,0,'Tape foot here',3.2,'middle');
  }
  compass(card,32,72,plan.north);
  label(card,32,91,'TRUE NORTH',2.7,'middle');
  label(card,51,60,'Sun Letter',5.8,'start',{'font-family':'Georgia,serif','font-weight':'bold'});
  label(card,51,67,stamp.place,3.4);
  label(card,51,73,stamp.clock,3.5);
  label(card,51,79,'Sun bearing '+plan.sun.azimuth.toFixed(1)+'° from true north',3.1);
  label(card,51,85,'Walls '+h.toFixed(1)+' mm high   /   Elevation '+plan.sun.altitude.toFixed(1)+'°',3.1);
  label(card,84,97,'SUNWARD EDGE     ↓',3.3,'middle');
  label(base,7,116,'Cut both solid rectangles. Fold dashed lines 90° to make two C shapes, tabs pointing inward.',3.1);
  for(const x of [7,62]) {
    const rail=group(base,'translate('+x+' 120)');
    frame(rail,0,0,wallDepth,h+2*tab);
    for(const y of [tab,h+tab]) line(rail,0,y,wallDepth,y,true);
    label(rail,wallDepth/2,6,'Tape to film',3.2,'middle');
    label(rail,wallDepth/2,tab+h/2+1,'Wall   /   '+h.toFixed(1)+' mm',3,'middle');
    label(rail,wallDepth/2,tab+h+6,'Tape to card',3.2,'middle');
  }
  ruler(base,121,125);
  ['Measure between end ticks.','Match the ruler on sheet 2.','','Each wall stands upright on','a 10 mm foot beside the','compass. Keep the corners','square and the film level.','','Use both small circles above','to check the cross shadows.','','Do not look at the Sun.'].forEach((s,i)=>label(base,120,141+i*5,s,3.1));
  const top=sheet('SUN LETTER    /    2     Printer-safe transparency    ·    Print single-sided at 100%');
  label(top,7,12,'Mirrored on purpose. After cutting, turn left to right so the ink faces the card.',3.25);
  const film=group(top,'translate(175 18) scale(-1 1)');
  const mid=tab+wallDepth/2;
  frame(film,0,0,w,wallDepth+2*tab);
  for(const y of [tab,wallDepth+tab]) line(film,0,y,w,y,true);
  for(const x of [0,w-tab]) {
    frame(film,x,tab,tab,wallDepth,{'stroke-dasharray':'1 1'});
    label(group(film,'translate('+(x+6)+' '+mid+') rotate(-90)'),0,0,'Tape',3,'middle');
  }
  label(film,84,6,'NEAR LIP    /    FOLD UP',3.3,'middle');
  label(film,84,wallDepth+tab+6,'SUNWARD LIP    /    FOLD DOWN',3.3,'middle');
  field(film,pattern.film,w/2,mid);
  marks(film,mid,true);
  ruler(top,8,98);
  label(top,67,100,stamp.clock+'   /   '+h.toFixed(1)+' mm walls',3.2);
  label(top,7,114,'Check the pattern first',4.4,'start',{'font-weight':700});
  ['Lay the cut film flat on the base, ink down. Centre the two crosses in the rings. You should see the word.',
   'Fold the long lips at right angles as marked to stiffen the film. Leave the two short tape zones flat.',
   'Tape the film to both walls directly above their feet. The printed crosses go exactly 40 mm closer',
   'to the sunward edge than the rings. Keep that half of the card under the film and the word in the open.'].forEach((s,i)=>label(top,7,121+5*i,s,3.1));
  const side=sideView(plan);
  side.setAttribute('x',0);side.setAttribute('y',139);side.setAttribute('width',142);side.setAttribute('height',89);
  top.append(side);
  ['Place the base on a flat, level surface with the compass arrow pointing to true north.',
   'At the target time, rotate the whole card until the two cross shadows sit inside the rings.',
   'If the two shadows fall short or long, check the wall height and film sag. Look only at the card.',
   'Assembly and troubleshooting   /   coolcode.ca/sunletter/'].forEach((s,i)=>label(top,7,233+6*i,s,3.2));
  return [base,top];
}
