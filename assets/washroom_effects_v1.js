/* Washroom presentation adapter: no gameplay time or save mutations. */
(function(root){'use strict';
 const doc=root.document,scene=doc.getElementById('scene'),art=doc.getElementById('washroom');
 if(!scene||!art||!root.DungeonWaterFlowV1)return;
 let water=null,mode=null,token=0,active=false;
 const audio=root.DungeonWaterAudioV1?.create(),canvas=doc.createElement('canvas');
 canvas.width=1280;canvas.height=720;canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'3'});
 art.after(canvas);
 const reduced=()=>root.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const visible=()=>scene.dataset.scene==='rental-washroom'&&!doc.hidden;
 function setup(){const next=art.getAttribute('src').includes('art-trial-v1.svg')?'trial':'prototype';if(water&&mode===next)return;
  water?.destroy();mode=next;
  const s=5/6;
  const emitter=next==='trial'?{id:'near',x:159*s,y:100+396*s,endX:159*s,endY:100+416*s,width:3.5*s,rippleX:10*s,rippleY:3*s}:{id:'near',x:435*4/3,y:266*4/3,endX:435*4/3,endY:298*4/3,width:3,rippleX:9,rippleY:3};
  water=root.DungeonWaterFlowV1.create({canvas,width:1280,height:720,emitters:[emitter],reducedMotion:reduced});
 }
 function stop(immediate=true){token++;active=false;water?.stopAll({immediate});if(immediate){audio?.stop();canvas.hidden=true;}else{audio?.click(false);audio?.setCount(0);}}
 function start({sound=true}={}){if(!visible()||!art.complete||!art.naturalWidth)return false;stop(true);setup();const own=++token;active=true;canvas.hidden=false;water.set('near',1);
  audio?.setEnabled(sound);if(sound&&audio){audio.setCount(1);void audio.unlock().then(ok=>{if(ok&&token===own&&active&&visible())audio.click(true);});}return true;
 }
 function sync(sceneId,sound){if(sceneId!=='rental-washroom'||doc.hidden){stop(true);return;}audio?.setEnabled(!!sound);}
 doc.addEventListener('visibilitychange',()=>{if(doc.hidden)stop(true);});root.addEventListener('pagehide',()=>stop(true));art.addEventListener('error',()=>stop(true));
 root.DungeonWashroomEffectsV1=Object.freeze({start,stop,sync});
})(window);