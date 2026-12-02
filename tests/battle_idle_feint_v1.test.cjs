// Exercise the actual battle visual helper in isolation; no game save or battle state.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};new Function('window',fs.readFileSync(path.join(__dirname,'../assets/battle_idle_feint_v1.js'),'utf8'))(window);
const f=window.DungeonBattleIdleFeintV1;let n=0;function ck(ok,msg){assert(ok,msg);n++;}
ck(f.cycleMs===10500,'cycle');
ck(f.sample(0).x===0&&f.sample(1000).weight===0,'holds still first');
ck(f.sample(2000).phase==='step-aside'&&f.sample(3100).phase==='watch','side step then pause');
ck(f.sample(4600).phase==='change-side'&&f.sample(7000).phase==='return','side switch and re-center');
ck(f.sample(9300).x===0,'long rest');
ck(f.sample(2100,{enabled:false}).x===0,'test toggle off');
ck(f.sample(2100,{reduced:true}).weight===0,'prefers reduced motion');
ck(JSON.stringify(f.sample(4650))===JSON.stringify(f.sample(4650)),'deterministic');
const sides=new Set;for(let cycle=0;cycle<18;cycle++)sides.add(Math.sign(f.sample(cycle*f.cycleMs+3200).x));
ck(sides.has(1)&&sides.has(-1),'nonfixed left/right');
let bad=0;for(let t=0;t<175000;t+=31){const a=f.sample(t);if(!Number.isFinite(a.x)||!Number.isFinite(a.stepTime)||Math.abs(a.x)>12||a.y< -1.26||a.y>0||a.weight<0||a.weight>.48)bad++;}
ck(bad===0,'bounded offset and no NaN');
for(const edge of [1500,2500,3900,5050,6400,7350,10500]){const a=f.sample(edge-.001),b=f.sample(edge);ck(Math.abs(a.x-b.x)<.02&&Math.abs(a.y-b.y)<.02,'smooth join '+edge);}
const state={turn:5,monsterHp:40,playerHp:80,distance:1},before=JSON.stringify(state);f.sample(13000);ck(JSON.stringify(state)===before,'visual only');
console.log('PASS: '+n+' combat idle sidestep tests');
