/* V1.22 single V3 beast in the old wreck test. Original ground anchors; no save writes. */
(function(root){'use strict';
 const slots=Object.freeze([{rest:{x:54,y:65,w:12},via:[{x:57,y:72,w:13.5}],fight:{x:59,y:83,w:16},delay:0}]),p=slots[0];
 const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 const reduce=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const lerp=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,w:a.w+(b.w-a.w)*u});
 function restObjects(){return [{id:'wreck-trial-monster-0',kind:'creature',x:p.rest.x,y:p.rest.y,width:p.rest.w,label:'苔棘鬃獸',trialIndex:0}];}
 function destination(i,distance){const d=distance===0?1:distance===2?-1:0;return {x:p.fight.x,y:Math.min(93,p.fight.y+3*d),w:p.fight.w*(1+.12*d)};}
 function position(n,v){
  Object.assign(n.style,{left:v.x+'%',top:v.y+'%',width:v.w+'%'});n._ground={...v};
  const art=new Map((root.DUNGEON_WRECK_CURRENT_LAYOUT?.scenes?.wreck||[]).map(o=>[o.id,o.assetId]));
  const nodes=Array.from(n.parentElement?.querySelectorAll('.forest-v4-object')||[]);
  const grass=nodes.filter(k=>/^forest4_(grass|bush|fern)(_|$)/.test(art.get(k.dataset.objectId)||''));
  const z=Math.max(10,...grass.map(k=>Number(k.style.zIndex)||0))+1;n.style.zIndex=String(z);
  for(const k of nodes)if(art.get(k.dataset.objectId)==='forest4_wagon'&&Number(k.style.zIndex)<=z)k.style.zIndex=String(z+1);
 }
 function canvasFor(n){
  let c=n.querySelector('canvas[data-wreck-v3]');if(c)return c;
  c=document.createElement('canvas');c.width=256;c.height=208;c.dataset.wreckV3='true';c.className='forest-monster-art';c.setAttribute('aria-hidden','true');
  Object.assign(c.style,{width:'114.2857%',height:'auto',maxWidth:'none',marginBottom:'-15.1786%',animation:'none',imageRendering:'pixelated'});
  const old=n.querySelector('img');if(old)old.replaceWith(c);else n.prepend(c);
  n.dataset.monsterArt='v3';n.dataset.naturalBreath='true';return c;
 }
 function stop(n){if(n)n._wreckAnimation=(n._wreckAnimation||0)+1;}
 function idle(n,mode='rest',intent='watch'){
  stop(n);const token=n._wreckAnimation,c=canvasFor(n),V=root.DungeonMossBeastLiveV3,dir=mode==='rest'?7:0;
  let age=0,breathClock=0,prev=null,last=-Infinity,rate=1,blend=0;
  V.draw(c,dir,mode,0);if(reduce())return;
  const tick=now=>{
   if(!n.isConnected||n.hidden||token!==n._wreckAnimation)return;
   const dt=prev===null?0:Math.min(80,Math.max(0,now-prev));prev=now;
   if(!document.hidden){age+=dt;const target=intent==='heavy'?1.32:intent==='pounce'?1.15:1;
    rate+=(target-rate)*Math.min(1,dt/1800);breathClock+=dt*rate;blend=Math.min(1,blend+dt/380);
    if(now-last>=50){const q=root.DungeonBattleIdleFeintV1.behavior(age,{enabled:mode!=='rest'&&intent!=='heavy'&&intent!=='exposed',reduced:reduce()});V.draw(c,dir,mode,age,'basic','left',{motion:q,age,breathClock,blend});last=now;}
   }root.requestAnimationFrame(tick);
  };root.requestAnimationFrame(tick);
 }
 async function previewRest(n){
  const V=root.DungeonMossBeastLiveV3;if(!V||!n?.isConnected||n.dataset.encounterPose!=='rest'||n.dataset.wreckOwned==='true')return false;
  if(!await V.load()||!n.isConnected||n.dataset.wreckOwned==='true'||n.dataset.encounterPose!=='rest')return false;
  position(n,p.rest);idle(n);return true;
 }
 function trialResolve(resolve,state,hp,action,ground={}){
  const q=root.DungeonBattleDodgeCounterV1?.decide(state,action);
  if(!q?.dodged)return resolve(state,hp,action,ground);
  const hit=q.counter?3:0,life=Math.max(0,hp-hit);
  return {state:{...state,turn:state.turn+1,distance:q.counter?0:1,intent:q.counter?'watch':'pounce',focused:false,braced:false,result:life===0?'defeat':null,feedback:q.counter?'牠後跳閃避，接著向前撲咬反擊。':'牠後跳避開了攻擊。'},hp:life,damage:0,hit,enemyAction:q.counter?'counter-bite':'dodge-back',dodgeCounter:q};
 }
 function create(host){
  let generation=0,actor=null,started=false,wildlife=[],animations=[],currentIntent='watch';
  function clear(){
   generation++;started=false;stop(actor);if(actor)delete actor.dataset.wreckOwned;
   for(const a of animations)a.cancel?.();animations=[];for(const n of wildlife)delete n.dataset.encounterFled;wildlife=[];actor=null;
  }
  async function bind(){
   const token=++generation,nodes=Array.from(host.querySelectorAll('[data-trial-monster]'));actor=nodes.find(n=>n.dataset.trialMonster==='0')||null;
   for(const n of nodes)if(n!==actor){stop(n);n.hidden=true;}
   if(!actor)return false;stop(actor);actor.hidden=false;actor.dataset.wreckOwned='true';actor.dataset.encounterPose='rest';
   delete actor.dataset.encounterResolved;delete actor.dataset.encounterSelected;position(actor,p.rest);
   const V=root.DungeonMossBeastLiveV3;if(!V||!await V.load()||token!==generation||!actor?.isConnected)return false;
   idle(actor);return true;
  }
  function fleeWildlife(){
   wildlife=Array.from(host.querySelectorAll('.forest-v4-object[data-motion="animal"]')).filter(n=>!n.hidden&&!n.classList.contains('env-leaving'));const rect=host.getBoundingClientRect();
   for(const n of wildlife){const kind=n.dataset.liveKind||'',dir=(parseFloat(n.style.left)||50)<50?-1:1,bird=/bird|butterfly/.test(kind),beetle=/beetle/.test(kind),dx=dir*rect.width*(beetle?.08:.48),dy=rect.height*(bird?-.6:beetle?.02:.12);n.dataset.encounterFled='moving';
    if(!reduce()&&n.animate){const a=n.animate([{translate:'0 0',opacity:1},{translate:dx+'px '+dy+'px',opacity:0}],{duration:beetle?700:900,easing:'ease-in',fill:'forwards'});animations.push(a);a.finished.then(()=>{if(wildlife.includes(n))n.dataset.encounterFled='true';}).catch(()=>{});}else n.dataset.encounterFled='true';
   }
  }
  function clip(mode,duration,{to=null,via=[],dir=0,progress=null,side='left',variant='basic'}={}){
   const n=actor,token=generation;if(!n||!n.isConnected)return Promise.resolve(false);
   stop(n);n.dataset.encounterPose=mode;const c=canvasFor(n),V=root.DungeonMossBeastLiveV3,from=n._ground||p.rest,points=to?[from,...via,to]:[from];
   const draw=t=>{if(to){const u=clamp(progress?progress(t):t/duration),s=u*(points.length-1),i=Math.min(points.length-2,Math.floor(s));position(n,lerp(points[i],points[i+1],s-i));}V.draw(c,dir,mode,t,variant,side);};
   if(reduce()){if(to)position(n,to);V.draw(c,dir,'stand',0);return Promise.resolve(true);}
   return new Promise(resolve=>{let start=null;const tick=now=>{
    if(token!==generation||actor!==n||!n.isConnected){resolve(false);return;}
    if(start===null)start=now;const t=Math.min(duration,now-start);
    try{draw(t);}catch(e){console.warn('Wreck V3 animation',e);resolve(false);return;}
    if(t<duration)root.requestAnimationFrame(tick);else{if(to)position(n,to);resolve(true);}
   };root.requestAnimationFrame(tick);});
  }
  function ready(intent='watch'){if(!actor?.isConnected||actor.dataset.encounterResolved==='true')return;currentIntent=intent;actor.dataset.encounterPose=intent==='heavy'?'alert':intent==='exposed'?'exposed':'ready';idle(actor,intent==='heavy'?'charge':intent==='pounce'?'alert':'stand',intent);}
  async function enter(){clear();if(!await bind())return false;const token=generation;started=true;fleeWildlife();if(!await clip('rise',850,{dir:7})||token!==generation)return false;if(!await clip('walk',1450,{to:destination(0,1),via:p.via,dir:1})||token!==generation)return false;ready('pounce');return true;}
  async function onTurn(result,before,action){
   if(!started||!actor?.isConnected)return;
   const token=generation,M=root.DungeonCreatureMotionV1.create(),C=root.DungeonCreatureCloseAttackV1,P=root.DungeonPlayerAttackV1;
   const valid=()=>token===generation&&actor?.isConnected,jump=M.jumpTiming,attack=M.attackProfiles.pounce,to=destination(0,result.state.distance);
   const run=(mode,ms,options)=>clip(mode,ms,options),leap=(mode,timing,target)=>run(mode,timing.end,{to:target,progress:t=>ease((t-timing.push)/(timing.airEnd-timing.push))});
   if(result.dodgeCounter?.dodged){
    if(!await leap('jump',jump,destination(0,1))||!valid())return;
    if(result.dodgeCounter.counter){if(!await run('stand',220)||!valid())return;if(!await leap('pounce',attack,destination(0,0))||!valid())return;if(!await run('bite',C.timings.bite.duration)||!valid())return;}
   }else{
    if(result.damage&&!await run('player-strike',Math.max(P.timing.duration,P.timing.impact+650),{variant:result.damage>=5?'heavy':'basic'}))return;
    if(!valid())return;
    if(!result.state.result&&result.enemyAction==='pounce'){if(!await leap('pounce',attack,to))return;}
    else if(!result.state.result&&result.enemyAction==='heavy'){const mode=before.distance===0&&result.state.distance===0?'claw':'slam';if(!await run(mode,mode==='claw'?C.timings.claw.duration:M.attackProfiles.slam.end,{side:result.state.turn%2?'right':'left'}))return;}
    else if(!result.state.result&&before.distance!==result.state.distance){if(!await run('walk',650,{to,dir:result.state.distance<before.distance?0:4}))return;}
   }
   if(valid()&&!result.state.result){position(actor,to);ready(result.state.intent);}
  }
  function sync(foes,selected){
   if(!started||!actor?.isConnected)return;const m=foes[0];if(!m)return;actor.dataset.encounterSelected=String(selected===0&&!m.result);
   if(m.result==='victory'||m.result==='retreat'){
    if(actor.dataset.encounterResolved==='true')return;const n=actor,token=generation;n.dataset.encounterResolved='true';void(async()=>{if(!await clip('run',900,{to:p.rest,dir:5})||token!==generation)return;n.hidden=true;stop(n);})();return;
   }
   if(!m.result){position(actor,destination(0,m.distance));if(currentIntent!==m.intent||!['ready','alert','exposed'].includes(actor.dataset.encounterPose))ready(m.intent);}
  }
  return {bind,enter,sync,clear,onTurn};
 }
 root.DungeonEncounterMotionV1=Object.freeze({slots,restObjects,destination,create,previewRest,trialResolve});
})(typeof window!=='undefined'?window:globalThis);
