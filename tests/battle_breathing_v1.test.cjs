// Independent V1.21 breath tempo transitions and grounded pose isolation checks.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};new Function('window',fs.readFileSync(path.join(__dirname,'../assets/battle_breathing_v1.js'),'utf8'))(window);
const B=window.DungeonBattleBreathingV1;let n=0;const ck=(ok,msg)=>{assert(ok,msg);n++};
ck(B.periods.length===12,'multiple breathing cycles');
ck(new Set(B.periods).size>7,'nonuniform breathing rhythm');
ck(B.periods.every(p=>p>=3200&&p<=5600),'bounded breath duration');
ck(B.sample(0).dy===0,'neutral starting position');
ck(B.sample(2500).dy<0,'chest rises on inhale and exhale');
ck(B.sample(10000,{reduced:true}).dy===0,'reduced motion supported');
ck(B.sample(-5).dy===0&&B.sample(NaN).dy===0,'invalid time safe');
const base={mode:'stand',dy:4,pitch:0,head:0,legs:[{key:'left',foot:[33,152]}]};
const before=JSON.stringify(base);
const posed=B.applyPose(base,B.sample(2500),1);
ck(posed.dy!==base.dy&&posed.legs===base.legs,'chest motion without foot sliding');
ck(B.applyPose(base,B.sample(2500),0)===base,'zero blend leaves pose unchanged');
ck(JSON.stringify(base)===before,'input pose unmodified');
let maxJump=0,minDy=0,maxDy=-10,phases=new Set(),periods=new Set();
for(let t=0;t<5*B.motifDuration;t+=16){
 const a=B.sample(t),b=B.sample(t+16);
 maxJump=Math.max(maxJump,Math.abs(a.dy-b.dy));
 minDy=Math.min(minDy,a.dy);maxDy=Math.max(maxDy,a.dy);
 phases.add(a.stage);periods.add(a.period);
 ck(Number.isFinite(a.dy)&&a.dy>=-2.5&&a.dy<=0,'breath bounds');
}
ck(maxJump<.08,'smooth changes at cycle boundaries');
ck(phases.has('inhale')&&phases.has('exhale'),'inhale and exhale alternate');
ck(periods.size>=10,'varied speeds actually sampled');
ck(B.sample(B.motifDuration-0.001).dy>-0.001&&B.sample(B.motifDuration).dy===0,'seamless motif repeat');
const html=fs.readFileSync(path.join(__dirname,'../wreck-battle-integration-preview.html'),'utf8');
ck(html.includes('DungeonBattleBreathingV1')&&html.includes('BREATH.applyPose('),'real preview applies breathing');
ck(html.includes('breathClock+=dt*breathRate'),'breathing clock is independent of attack time');
ck(html.includes('breathRate+=(targetRate-breathRate)'),'breath rate changes gradually');
ck(html.includes('!clip&&!busy&&!awaitingEncounter&&!state.result&&!hidden'),'only idle creature breath is visible');
console.log('PASS: '+n+' breath rhythm, smoothing and foot-anchoring assertions; peak frame change '+maxJump.toFixed(4));
