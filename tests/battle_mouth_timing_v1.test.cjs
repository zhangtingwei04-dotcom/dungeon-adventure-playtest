// Prevent mouth snapping in the independent moss-beast battle preview.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};new Function('window',fs.readFileSync(path.join(__dirname,'../assets/battle_mouth_timing_v1.js'),'utf8'))(window);
const M=window.DungeonBattleMouthTimingV1;let count=0;function ck(v,label){assert(v,label);count++;}
ck(M.idleCycleMs===6800,'idle period');
ck(M.biteDurationMs===650,'attack length unchanged');
ck(M.idleJaw(0)===0&&M.idleJaw(1200)===0,'neutral resting mouth');
ck(M.idleJaw(2600)>11.5,'gentle opening is visible');
ck(M.idleJaw(3900)===0&&M.idleJaw(6200)===0,'closes rather than holding open');
ck(M.idleJaw(2000,{reduced:true})===0,'reduced-motion support');
ck(M.idleJaw(2600,{tense:true})<M.idleJaw(2600),'tensed breathing stays subtle');
ck(M.idleJaw(-20)===0&&M.idleJaw(NaN)===0,'invalid times safe');
let maxIdleJump=0,minIdle=99,maxIdle=-99;let comparisons=0;
for(let t=0;t<5*M.idleCycleMs;t+=16){
 const a=M.idleJaw(t),b=M.idleJaw(t+16);
 maxIdleJump=Math.max(maxIdleJump,Math.abs(a-b));minIdle=Math.min(minIdle,a);maxIdle=Math.max(maxIdle,a);comparisons++;
 ck(a>=0&&a<=12&&Number.isFinite(a),'jaw remains bounded');
}
ck(maxIdleJump<.35,'no abrupt 16ms idle mouth snap');
ck(M.idleJaw(1199.9)<.01&&M.idleJaw(1200.1)<.01,'former 1200ms reset removed');
ck(M.biteJaw(0)===0&&M.biteJaw(65)===0,'jaw closed before bite');
ck(M.biteJaw(225)>21.9&&M.biteJaw(285)===0,'bite reaches apex then closes');
ck(M.biteJaw(269)<M.biteJaw(240)&&M.biteJaw(650)===0,'bite closes during contact without plateau');
ck(M.biteJaw(200)>M.biteJaw(130)&&M.biteJaw(245)<M.biteJaw(230),'continuous open and close');
ck(M.biteJaw(NaN)===0&&M.biteJaw(-1)===0,'invalid bite time safe');
const html=fs.readFileSync(path.join(__dirname,'../wreck-battle-integration-preview.html'),'utf8');
ck(html.includes('DungeonBattleMouthTimingV1')&&html.includes('MOUTH.idleJaw(idleAge'),'preview actually uses smooth mouth');
ck(html.includes('MOUTH.biteJaw(time)'),'counter bite uses smooth bite timing');
ck(!html.includes('idleAge%1200'),'old mouth time hard-reset removed');
console.log('PASS: '+count+' mouth continuity and bite-timing assertions, '+comparisons+' animation samples; max idle jump '+maxIdleJump.toFixed(3)+' degrees');
