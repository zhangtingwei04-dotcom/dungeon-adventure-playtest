// Test true planted-foot contact in the isolated battle idle trial, not saves.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};new Function('window',fs.readFileSync(path.join(__dirname,'../assets/battle_idle_feint_v1.js'),'utf8'))(window);
const F=window.DungeonBattleIdleFeintV1;
let n=0;const ck=(value,message)=>{assert(value,message);n++;};
ck(F.cycleMs===10500,'same resting loop');
ck(F.sample(500).x===0&&F.sample(9000).x===0,'long stillness');
ck(F.sample(2000).phase==='step-aside'&&F.sample(3100).phase==='watch','step and observe');
ck(F.sample(4600).phase==='change-side'&&F.sample(7000).phase==='return','switch and return');
ck(F.sample(2000,{enabled:false}).x===0&&F.sample(2000,{reduced:true}).active===false,'reduced motion and toggle');
ck(JSON.stringify(F.sample(2150))===JSON.stringify(F.sample(2150)),'deterministic');
const signs=new Set(Array.from({length:18},(_,i)=>Math.sign(F.sample(i*F.cycleMs+3200).x)));
ck(signs.has(1)&&signs.has(-1),'both directions');
let minX=0,maxX=0,bad=0,frames=0;
for(let t=0;t<175000;t+=29){const p=F.sample(t);minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);frames++;if(Math.abs(p.x)>10.001||Math.abs(p.y)>.751||!Number.isFinite(p.x)||p.paws.some(a=>!Number.isFinite(a.x)||a.lift<0||a.lift>3.81))bad++;}
ck(bad===0&&minX<0&&maxX>0,'bounded motion across loops');
for(const boundary of [1500,2500,3900,5050,6400,7350,10500]){
 const a=F.sample(boundary-.001),b=F.sample(boundary);
 ck(Math.abs(a.x-b.x)<.015&&Math.abs(a.y-b.y)<.015,'no snap at '+boundary);
}
const base={mode:'stand',legs:[0,1].map(i=>({key:i===0?'left':'right',hip:[i*25,9],knee:[i*25,19],ankle:[i*25,29],foot:[i*25,34],rows:Array.from({length:5},(_,j)=>({y:5+j*7,t:5+j*7,dx:0}))}))};
const scale=.56;let plantChecks=0;
for(let t=1510;t<7350;t+=23){
 const motion=F.sample(t);if(!motion.active)continue;
 const posed=F.plantPose(base,motion,scale);
 ck(posed!==base&&posed.mode==='feint-step','step pose drawn with planted feet');
 for(let i=0;i<2;i++){
  const foot=posed.legs[i].foot;
  ck(Math.abs(motion.x+foot[0]*scale-(base.legs[i].foot[0]*scale+motion.paws[i].x))<1e-8,'world-space paw anchor');
  ck(Math.abs(motion.y+foot[1]*scale-(base.legs[i].foot[1]*scale-motion.paws[i].lift))<1e-8,'paw lifts only when swinging');
  plantChecks++;
 }
}
ck(plantChecks>60,'contact verified across stepped frames');
const a=F.sample(1640),b=F.sample(1770);
ck(a.paws[1].x===b.paws[1].x&&a.x!==b.x,'support paw does not slide');
const midway=F.recenter(F.sample(2060),200),done=F.recenter(F.sample(2060),440);
ck(midway.active&&done.x===0&&!done.active,'recenter before attacks');
ck(F.plantPose(base,F.sample(400),scale)===base,'no mutation while resting');
const save={hp:100,enemyHp:60,turn:2,position:325},before=JSON.stringify(save);
F.sample(7000);F.plantPose(base,F.sample(2000),scale);
ck(JSON.stringify(save)===before,'does not touch game state');
const forward=F.frontApproachPose(base,225,.56),other=F.frontApproachPose(base,675,.56);
ck(base.legs[0].foot[1]-forward.legs[0].foot[1]>8,'first forepaw lift');
ck(Math.abs(base.legs[1].foot[1]-forward.legs[1].foot[1])<.001,'right forepaw holds ground');
ck(base.legs[1].foot[1]-other.legs[1].foot[1]>8,'right forepaw lifts next');
ck(F.frontApproachPose(base,225,.56,{enabled:false})===base,'approach modifier only when enabled');
const snapshot=JSON.stringify(base);F.frontApproachPose(base,225,.56);ck(JSON.stringify(base)===snapshot,'front effect is pure');
ck(F.behaviorPeriod===16000,'infrequent behavior block');
ck(F.behavior(100,{enabled:false}).x===0&&F.behavior(100,{reduced:true}).x===0,'no motion when disabled or reduced');
ck(F.behavior(1800,{demo:'side'}).phase==='sway','sway while watching');
ck(F.behavior(6500,{demo:'paw'}).phase==='paw-feint','test preview can raise a claw');
ck(F.behavior(6500,{demo:'side'}).phase==='side-step','test preview can step aside');
ck(F.behavior(8400,{demo:'side'}).phase==='side-watch','planted hold after step');
ck(F.behavior(8000,{demo:'lean'}).phase==='lean-forward','forward-weight test');
ck(F.behavior(8000,{demo:'watch'}).phase==='watch','stationary choice');
ck(F.behavior(12000,{demo:'side'}).phase==='sway','returns to watch instead of constantly stepping');
ck(F.behavior(8000,{demo:'side'}).active&&F.behavior(8000,{demo:'paw'}).active,'feet move only for chosen act');
ck(Math.abs(F.behavior(8000,{demo:'paw'}).x)<.001,'paw test never skates');
ck(F.dodgeBack(0).y===0&&F.dodgeBack(F.dodgeDuration).done,'dodge is a separate explicit event');
ck(F.dodgeBack(460).y< -10,'dodge moves backward only when invoked');
let naturalSide=0,naturalPaw=0,naturalSway=0,naturalStill=0;
for(let ms=0;ms<160000;ms+=31){
 const v=F.behavior(ms);
 if(v.phase.startsWith('side-'))naturalSide++;
 if(v.phase==='paw-feint')naturalPaw++;
 if(v.phase==='sway')naturalSway++;
 if(v.phase==='observe'||v.phase==='watch')naturalStill++;
 ck(Math.abs(v.x)<=9&&v.paws.every(p=>p.lift>=0&&p.lift<=4.01),'bounded natural motion');
}
ck(naturalSide>0&&naturalPaw>0&&naturalSway>0&&naturalStill>naturalSide,'non-repetitive behavior frequencies');
const styled=F.stylePose(base,{pitch:.01,head:.1,shoulder:.5});
ck(styled.pitch===.01&&styled.head===.1&&styled.dy===.5,'body sway independent of planted legs');
ck(F.stylePose(base,{pitch:0,head:0,shoulder:0})===base,'no needless transforms at rest');
console.log('PASS: '+n+' grounded, sparse behavior and dodge-gating checks across '+frames+' legacy frames');
