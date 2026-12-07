/* Evening clerk action. The campaign clock and lamp schedule stay untouched. */
(()=>{
 'use strict';
 const ART={ 'braid-slate':new URL('lobby-trial-v2/nora-lamp-trial.webp',document.currentScript.src),
  'bun-moss':new URL('lobby-trial-v2/nora-lamp-bun-moss.webp',document.currentScript.src) };
 const TRIAL_KEY='lantern:nora-lamp-trial:v1:',LIVE_KEY='lantern:nora-lamp-evening:v1:';
 function mount({island,host,reduced,idle,refresh,showLamp,trial=false}){
  const doc=host.ownerDocument,win=doc.defaultView;
  const actor=doc.createElement('canvas');actor.className='lobby-nora-lamp-actor';actor.width=128;actor.height=204;actor.hidden=true;
  // Match the original counter-camera framing and mask at the open ledger.
  Object.assign(actor.style,{position:'absolute',left:'37.65%',top:'36.85%',width:'5.69%',height:'16.18%',pointerEvents:'none',zIndex:'2',
   clipPath:'polygon(0 0,100% 0,100% 98.5%,93.8% 97.5%,78.9% 94.6%,66.4% 94.6%,58.6% 95.6%,50.8% 94.6%,41.4% 94.1%,30.5% 94.6%,20.3% 96.6%,9.4% 98.5%,0 98.5%)'});
  island.append(actor);
  const ctx=actor.getContext('2d'),sheets=Object.create(null);
  let sheet=null,earlyLit=false;
  function sheetFor(look){
   if(!Object.hasOwn(ART,look))return null;
   if(sheets[look])return sheets[look];
   const img=new Image();sheets[look]=img;
   img.onload=img.onerror=()=>{if(sheet===img){cue();lamp();}};
   img.src=ART[look].href;
   return img;
  }
  let key=null,attempted=false,eligible=false,plan=false,timer=0,raf=0,playing=false,lit=false,start=0,waiter=null,runs=0;
  function stored(id){try{return win.localStorage.getItem(id)==='1';}catch{return false;}}
  function save(){if(key)try{win.localStorage.setItem(key,'1');}catch{}}
  const ready=()=>eligible&&!doc.hidden&&!reduced();
  const lamp=()=>showLamp(plan&&(!ready()||(!playing&&attempted)||lit||!sheet||(sheet.complete&&!sheet.naturalWidth)));
  function stopTimer(){if(timer)win.clearTimeout(timer);timer=0;}
  function end(status){
   stopTimer();if(raf)win.cancelAnimationFrame(raf);raf=0;playing=false;actor.hidden=true;
   host.dataset.noraLampPose='idle';lamp();
   const resolve=waiter;waiter=null;resolve?.(status);
  }
  function cue(delay=2250){
   if(timer||playing||attempted||!ready()||!sheet?.naturalWidth)return;
   timer=win.setTimeout(()=>{
    timer=0;if(!ready()||attempted)return;
    if(stored(key)){attempted=true;lamp();return;}
    if(!idle()){cue(150);return;}
    // Consume on entry so turning away mid-action will not replay it.
    attempted=true;save();playing=true;lit=false;start=win.performance.now();
    host.dataset.noraLampRuns=String(++runs);draw(start);refresh();
   },delay);
  }
  function draw(now){
   raf=0;if(!ready()){end('canceled');refresh();return;}
   const t=now-start;
   if(t>=2140){end('ready');refresh();return;}
   const pose=t<380?0:t<920?1:t<1260?2:t<1730?1:0;
   const phase=t<920?'turn':t<1260?'ignite':'return';
   ctx.clearRect(0,0,128,204);
   const y=t<380?-3*Math.sin(Math.PI*t/380):0;
   ctx.drawImage(sheet,pose*128,0,128,204,0,y,128,204);
   actor.hidden=false;host.dataset.noraLampPose=phase;
   if(t>=1010&&!lit){lit=true;lamp();}
   raf=win.requestAnimationFrame(draw);
  }
  function sync({view,look,dialogue,minute,actualMinute,seed,counterLit}){
   const nextKey=(trial?TRIAL_KEY:LIVE_KEY)+String(seed??'default')+':'+Math.floor(actualMinute/1440);
   plan=counterLit;
   if(key!==nextKey){key=nextKey;attempted=stored(key);earlyLit=false;lit=false;end('canceled');}
   const clock=(actualMinute%1440+1440)%1440;
   if(!trial&&minute===actualMinute&&clock<1080)earlyLit=plan;
   const nextSheet=sheetFor(look);
   if(nextSheet!==sheet&&playing)end('canceled');
   sheet=nextSheet;
   eligible=view&&!!sheet&&!dialogue&&minute===actualMinute&&clock>=1080&&clock<(trial?1320:1140)&&plan&&(trial||!earlyLit);
   if(!ready()&&(timer||playing))end('canceled');
   cue();lamp();
  }
  return {sync,active:()=>playing,filter:value=>{actor.style.filter=value;},
   cancel(){if(timer||playing){end('canceled');refresh();}},
   beforeTalk(){stopTimer();if(!playing)return null;return new Promise(resolve=>{waiter=resolve;});}};
 }
 window.DungeonNoraLampTrialV1={mount};
})();
