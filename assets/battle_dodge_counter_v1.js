/* 燈火｜苔棘鬃獸後跳閃避與撲咬反擊 V1.19（獨立測試版）
 * Reuse original quadruped jump and bite; no production game/save changes.
 */
(function(root){'use strict';
 const D=root.DungeonBattleDefenseV1;
 const odds=Object.freeze({dodge:.25,counter:.35});
 const clamp=n=>Math.max(0,Math.min(1,Number.isFinite(n)?n:1));
 function eligible(s,action){
  return action==='attack'&&!s?.result&&s?.distance===0&&s?.intent==='watch'
   &&s?.enemyHp>3&&(s?.enemyDefense?.balance??0)<75;
 }
 function decide(s,action,{random=Math.random,force=null}={}){
  if(!eligible(s,action)&&!['dodge','counter'].includes(force))return Object.freeze({eligible:false,dodged:false,counter:false});
  if(force==='miss')return Object.freeze({eligible:true,dodged:false,counter:false});
  const dodged=['dodge','counter'].includes(force)||clamp(random())<odds.dodge;
  const counter=dodged&&(force==='counter'||force!=='dodge'&&clamp(random())<odds.counter);
  return Object.freeze({eligible:true,dodged,counter});
 }
 function plan(choice,{jump=1500,pounce=1580,bite=650}={}){
  if(!choice?.dodged)return [];
  const steps=[{mode:'dodge-back',duration:jump,target:'mid'}];
  if(choice.counter)steps.push({mode:'stand',duration:220,target:null},{mode:'counter-hop',duration:pounce,target:'near'},{mode:'bite',duration:bite,target:null});
  return steps;
 }
 function resolve(state,hp,action,ground={},technique=null,options={}){
  const choice=decide(state,action,options);
  if(!choice.dodged)return {...D.resolve(state,hp,action,ground,technique),dodgeCounter:choice};
  const damage=choice.counter?3:0,life=Math.max(0,hp-damage);
  const heroDefense=damage?D.contact(state.heroDefense,{damage}):D.recover(state.heroDefense);
  const enemyDefense=D.recover(state.enemyDefense);
  const next={...state,turn:state.turn+1,enemyHp:state.enemyHp,
   distance:choice.counter?0:1,intent:choice.counter?'watch':'pounce',
   focused:false,braced:false,heroDefense,enemyDefense,
   feedback:choice.counter?'牠後跳閃避，落地後突然撲回來撕咬反擊。':'牠向後跳開，你的攻擊落空。'};
  if(life===0)next.result='defeat';
  if(damage)next.feedback+=' 受到 '+damage+' 點傷害。';
  return {state:next,hp:life,damage:0,hit:damage,enemyAction:choice.counter?'counter-bite':'dodge-back',
   defense:{hero:damage?heroDefense:null,enemy:null},dodgeCounter:choice,skipped:false};
 }
 root.DungeonBattleDodgeCounterV1=Object.freeze({odds,eligible,decide,plan,resolve});
})(typeof window==='undefined'?globalThis:window);
