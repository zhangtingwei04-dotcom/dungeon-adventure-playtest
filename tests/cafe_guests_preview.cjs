const {guestsAt,untilPartyLeaves}=require('../assets/cafe-guests/preview.js'),a=require('node:assert/strict');
let stats={empty:0,pairs:0,meals:0,visits:0};
for(let s=0;s<42;s++)for(let m=0;m<2880;m++){
 const r=guestsAt(s,m),t=m%1440;
 a(r.length<=10);a.equal(r.length,new Set(r.map(g=>g.table*2+g.chair)).size);
 if(t<420||t>=1200)a.equal(r.length,0);
 if(t>=1170)a(r.every(g=>g.start<1170));
 if(m%97===0)a.deepEqual(guestsAt(s,m),r);
 for(const g of r){
  a(g.start<=t&&g.end>t);a.equal(g.food,t>=g.served);
  if(g.food)stats.meals++;
  const next=guestsAt(s,m+1).find(p=>p.table===g.table&&p.chair===g.chair&&p.start===g.start);
  if(next&&t+1<g.end){a.equal(g.meal,next.meal);a.equal(g.type,next.type);}
 }
 if(t>=420&&t<1170&&!r.length)stats.empty++;
 if(new Set(r.map(g=>g.table)).size<r.length)stats.pairs++;
 stats.visits+=r.length;
}
a(stats.empty&&stats.pairs&&stats.meals&&stats.visits);
a.notDeepEqual(guestsAt(904,752),guestsAt(100,752));
console.log('PASS',stats);
const start=752,seed=936,all=guestsAt(seed,start);
a.equal(all.filter(g=>g.table===4).length,2);
a.equal(all.filter(g=>g.table===4&&g.food).length,2);
const seated=guestsAt(seed,start,{seated:true});
a.deepEqual(seated,all.filter(g=>g.table!==4));
const from=start,until=untilPartyLeaves(seed,start);
a(until>from);for(let t=from;t<until;t++)a.deepEqual(guestsAt(seed,t,{from,until}),guestsAt(seed,t).filter(g=>g.table!==4));
a.deepEqual(guestsAt(seed,until,{from,until}),guestsAt(seed,until));
console.log('PASS fifth: open pool, exclusive player seat, suppress existing party until departure');
