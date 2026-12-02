/* V1.23: transfer V1.21 calibrated wreck preview values verbatim. No save writes. */
(function(root){'use strict';
 const slots=Object.freeze([{rest:{x:54,y:65,w:12},via:[{x:57,y:72,w:13.5}],fight:{x:59,y:83,w:16},delay:0}]),p=slots[0];
 const calibration=Object.freeze({width:480,height:270,positions:Object.freeze([{x:325,y:235,scale:.65},{x:325,y:216,scale:.56},{x:325,y:190,scale:.46}].map(Object.freeze)),restPoint:Object.freeze({x:p.rest.x*4.8,y:p.rest.y*2.7,scale:.43}),viaPoints:Object.freeze(p.via.map(v=>Object.freeze({x:v.x*4.8,y:v.y*2.7,scale:.43*v.w/p.rest.w}))),restDirection:6,rise:850,alert:350});
 const fromPreview=v=>({x:v.x/4.8,y:v.y/2.7,w:256*v.scale/4.8,scale:v.scale});
 const rest=fromPreview(calibration.restPoint),via=calibration.viaPoints.map(fromPreview);
 const distancePx=(a,b)=>Math.hypot((a.x-b.x)*4.8,(a.y-b.y)*2.7);
 const directionTo=(a,b)=>(Math.round(Math.atan2((b.x-a.x)*4.8,(b.y-a.y)*2.7)/(Math.PI/4))+8)%8;
 const clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)};
 const reduce=()=>!!root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
 const lerp=(a,b,u)=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,w:a.w+(b.w-a.w)*u,scale:a.scale+(b.scale-a.scale)*u});
 function restObjects(){return [{id:'wreck-trial-monster-0',kind:'creature',x:rest.x,y:rest.y,width:rest.w,label:'苔棘鬃獸',trialIndex:0}];}
 function destination(i,distance){return fromPreview(calibration.positions[distance]||calibration.positions[1]);}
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
  Object.assign(c.style,{width:'100%',height:'auto',maxWidth:'none',marginBottom:'-13.28125%',animation:'none',imageRendering:'pixelated'});
  const old=n.querySelector('img');if(old)old.replaceWith(c);else n.prepend(c);
  n.dataset.monsterArt='v3';n.dataset.naturalBreath='true';return c;
 }
 function stop(n){if(n)n._wreckAnimation=(n._wreckAnimation||0)+1;}
 function idle(n,mode='rest',intent='watch'){
  stop(n);const token=n._wreckAnimation,c=canvasFor(n),V=root.DungeonMossBeastLiveV3,dir=mode==='rest'?calibration.restDirection:0;
  let age=0,breathClock=0,prev=null,rate=1,blend=0;const scale=n._ground.scale;
  V.draw(c,dir,mode,0,'basic','left',null,{scale});if(reduce())return;
  const tick=now=>{
   if(!n.isConnected||n.hidden||token!==n._wreckAnimation)return;
   const dt=prev===null?0:Math.min(50,Math.max(0,now-prev));prev=now;
   if(!document.hidden){age+=dt;const target=intent==='heavy'?1.32:intent==='pounce'?1.15:1;
    rate+=(target-rate)*Math.min(1,dt/1800);breathClock+=dt*rate;blend+=((mode==='rest'?0:1)-blend)*Math.min(1,dt/380);
    const q=root.DungeonBattleIdleFeintV1.behavior(intent==='heavy'||mode==='rest'?0:age,{enabled:mode!=='rest'&&intent!=='heavy',reduced:reduce()});V.draw(c,dir,mode,age,'basic','left',{motion:q,age,breathClock,blend,rest:mode==='rest'},{scale});
   }root.requestAnimationFrame(tick);
  };root.requestAnimationFrame(tick);
 }
 async function previewRest(n){
  const V=root.DungeonMossBeastLiveV3;if(!V||!n?.isConnected||n.dataset.encounterPose!=='rest'||n.dataset.wreckOwned==='true')return false;
  if(!await V.load()||!n.isConnected||n.dataset.wreckOwned==='true'||n.dataset.encounterPose!=='rest')return false;
  position(n,rest);idle(n);return true;
 }
 function trialResolve(resolve,state,hp,action,ground={}){
  const q=root.DungeonBattleDodgeCounterV1?.decide(state,action);
  if(!q?.dodged)return resolve(state,hp,action,ground);
  const hit=q.counter?3:0,life=Math.max(0,hp-hit);
  return {state:{...state,turn:state.turn+1,distance:q.counter?0:1,intent:q.counter?'watch':'pounce',focused:false,braced:false,result:life===0?'defeat':null,feedback:q.counter?'牠後跳閃避，接著向前撲咬反擊。':'牠後跳避開了攻擊。'},hp:life,damage:0,hit,enemyAction:q.counter?'counter-bite':'dodge-back',dodgeCounter:q};
 }
 function create(host){
  let generation=0,actor=null,started=false,wildlife=[],animations=[],currentIntent='watch',heading=calibration.restDirection;
  function clear(){
   generation++;started=false;heading=calibration.restDirection;stop(actor);if(actor)delete actor.dataset.wreckOwned;
   for(const a of animations)a.cancel?.();animations=[];for(const n of wildlife)delete n.dataset.encounterFled;wildlife=[];actor=null;
  }
  async function bind(){
   const token=++generation,nodes=Array.from(host.querySelectorAll('[data-trial-monster]'));actor=nodes.find(n=>n.dataset.trialMonster==='0')||null;
   for(const n of nodes)if(n!==actor){stop(n);n.hidden=true;}
   if(!actor)return false;stop(actor);actor.hidden=false;actor.dataset.wreckOwned='true';actor.dataset.encounterPose='rest';
   delete actor.dataset.encounterResolved;delete actor.dataset.encounterSelected;position(actor,rest);
   const V=root.DungeonMossBeastLiveV3;if(!V||!await V.load()||token!==generation||!actor?.isConnected)return false;
   idle(actor);return true;
  }
  function fleeWildlife(){
   wildlife=Array.from(host.querySelectorAll('.forest-v4-object[data-motion="animal"]')).filter(n=>!n.hidden&&!n.classList.contains('env-leaving'));const rect=host.getBoundingClientRect();
   for(const n of wildlife){const kind=n.dataset.liveKind||'',dir=(parseFloat(n.style.left)||50)<50?-1:1,bird=/bird|butterfly/.test(kind),beetle=/beetle/.test(kind),dx=dir*rect.width*(beetle?.08:.48),dy=rect.height*(bird?-.6:beetle?.02:.12);n.dataset.encounterFled='moving';
    if(!reduce()&&n.animate){const a=n.animate([{translate:'0 0',opacity:1},{translate:dx+'px '+dy+'px',opacity:0}],{duration:beetle?700:900,easing:'ease-in',fill:'forwards'});animations.push(a);a.finished.then(()=>{if(wildlife.includes(n))n.dataset.encounterFled='true';}).catch(()=>{});}else n.dataset.encounterFled='true';
   }
  }
  function clip(mode,duration,{to=null,dir=heading,progress=null,side='left',variant='basic',route=null,returnRun=false}={}){
   const n=actor,token=generation;if(!n||!n.isConnected)return Promise.resolve(false);
   stop(n);n.dataset.encounterPose=mode;const c=canvasFor(n),V=root.DungeonMossBeastLiveV3,from=n._ground||rest,target=to||from;
   const draw=t=>{const u=clamp(progress?progress(t):mode==='stand'?ease(t/duration):t/duration);if(to)position(n,lerp(from,target,u));const q=route?root.DungeonCreatureDirectionV1.sample(route,t):null;const E=root.DungeonBattleExitV1,time=returnRun?E.returnProgress(t,duration)*duration*1.4:t;const visual=E.visual(mode,time,duration);c.style.opacity=String(visual.opacity);V.draw(c,q?.direction??dir,mode,time,variant,side,null,{scale:n._ground.scale,route:q,visual});};
   if(reduce()){if(to)position(n,to);heading=dir;V.draw(c,dir,'stand',0,'basic','left',null,{scale:n._ground.scale});return Promise.resolve(true);}
   return new Promise(resolve=>{let start=null;const tick=now=>{
    if(token!==generation||actor!==n||!n.isConnected){resolve(false);return;}
    if(start===null)start=now;const t=Math.min(duration,now-start);
    try{draw(t);}catch(e){console.warn('Wreck V3 animation',e);resolve(false);return;}
    if(t<duration)root.requestAnimationFrame(tick);else{if(to)position(n,to);heading=dir;resolve(true);}
   };root.requestAnimationFrame(tick);});
  }
  function ready(intent='watch'){if(!actor?.isConnected||actor.dataset.encounterResolved==='true')return;currentIntent=intent;actor.dataset.encounterPose=intent==='heavy'?'alert':intent==='exposed'?'exposed':'ready';idle(actor,intent==='exposed'?'stand':intent==='heavy'?'charge':'alert',intent);}
  async function face(dir){const route=root.DungeonCreatureDirectionV1.plan(heading,dir,{speed:'fast'});return route.duration?clip('turn',route.duration,{dir,route}):true;}
  async function enter(){clear();if(!await bind())return false;const token=generation;started=true;const M=root.DungeonCreatureMotionV1.create();
   if(!await clip('rise',calibration.rise)||token!==generation)return false;
   let first=true;for(const dest of [...via,destination(0,1)]){const dist=distancePx(actor._ground,dest);if(!await face(directionTo(actor._ground,dest))||token!==generation)return false;if(first){fleeWildlife();first=false;}if(dist>.1&&(!await clip('walk',Math.max(550,Math.round(dist/15)*M.gaits.walk.period),{to:dest})||token!==generation))return false;}
   if(!await face(0)||!await clip('alert',calibration.alert)||token!==generation)return false;ready('pounce');return true;
  }
  async function onTurn(result,before,action){
   if(!started||!actor?.isConnected)return;
   const token=generation,M=root.DungeonCreatureMotionV1.create(),C=root.DungeonCreatureCloseAttackV1,P=root.DungeonPlayerAttackV1;
   const valid=()=>token===generation&&actor?.isConnected,jump=M.jumpTiming,attack=M.attackProfiles.pounce,to=destination(0,result.state.distance);
   const run=(mode,ms,options)=>clip(mode,ms,options),leap=(mode,timing,target)=>run(mode,timing.end,{to:target,progress:t=>clamp((t-timing.push)/(timing.airEnd-timing.push))});
   if(result.dodgeCounter?.dodged){
    for(const step of root.DungeonBattleDodgeCounterV1.plan(result.dodgeCounter,{jump:jump.end,pounce:attack.end,bite:C.timings.bite.duration})){
     const dest=step.target==='mid'?destination(0,1):step.target==='near'?destination(0,0):null;
     const ok=step.mode==='dodge-back'?await leap('jump',jump,dest):step.mode==='counter-hop'?await leap('pounce',attack,dest):await run(step.mode,step.duration);
     if(!ok||!valid())return;
    }
   }else{
    if(result.damage&&!await run('player-strike',Math.max(P.timing.duration,P.timing.impact+(result.damage>=5?900:650)),{variant:result.damage>=5?'heavy':'basic'}))return;
    if(!valid())return;
    if(result.enemyAction==='pounce'){if(!await face(0)||!await leap('pounce',attack,result.state.result==='retreat'?destination(0,0):to))return;}
    else if(result.enemyAction==='heavy'){if(!await face(0))return;const mode=before.distance===0&&result.state.distance===0?'claw':'slam';if(!await run(mode,mode==='claw'?C.timings.claw.duration:M.attackProfiles.slam.end,{side:before.turn%2?'right':'left'}))return;}
    else if(result.enemyAction==='approach'){if(!await face(0))return;const dist=distancePx(actor._ground,to);if(dist>.1&&!await run('walk',Math.max(1,Math.round(dist/12))*M.gaits.walk.period,{to}))return;}
    else if(result.enemyAction!=='withdraw'&&!await run('stand',300))return;
    if(result.hit&&result.enemyAction==='withdraw'){if(!await face(0)||!await run(before.intent==='heavy'?'slam':'pounce',before.intent==='heavy'?M.attackProfiles.slam.end:attack.end))return;}
   }
   if(valid()&&!result.state.result){if(distancePx(actor._ground,to)>.1&&!await run('stand',450,{to}))return;if(!await face(0)||!valid())return;ready(result.state.intent);}
  }
  function sync(foes,selected){
   if(!started||!actor?.isConnected)return;const m=foes[0];if(!m)return;actor.dataset.encounterSelected=String(selected===0&&!m.result);
   if(m.result==='victory'||m.result==='retreat'){
    if(actor.dataset.encounterResolved==='true')return;const n=actor,token=generation;n.dataset.encounterResolved='true';void(async()=>{const E=root.DungeonBattleExitV1;let from=actor._ground;const route=[];for(const dest of [...via.slice().reverse(),rest]){route.push({...dest,dir:directionTo(from,dest),mode:'run'});from=dest;}for(const step of E.plan('flee',{route,arrivalFade:true})){if(step.to){if(!await face(step.dir)||token!==generation)return;const duration=E.sprintDuration(distancePx(actor._ground,step.to),{speed:150,min:550,max:1400});if(!await clip(step.mode,duration,{to:step.to,dir:step.dir,returnRun:true,progress:t=>E.returnProgress(t,duration)})||token!==generation)return;}else if(!await clip(step.mode,step.duration)||token!==generation)return;}n.hidden=true;stop(n);})();return;
   }
   if(!m.result){position(actor,destination(0,m.distance));if(currentIntent!==m.intent||!['ready','alert','exposed'].includes(actor.dataset.encounterPose))ready(m.intent);}
  }
  return {bind,enter,sync,clear,onTurn};
 }
 root.DungeonEncounterMotionV1=Object.freeze({slots,calibration,restObjects,destination,create,previewRest,trialResolve});
})(typeof window!=='undefined'?window:globalThis);
