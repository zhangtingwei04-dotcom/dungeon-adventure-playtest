/* Shared audio policy; individual engines retain original samples and contexts. */
(function(root){'use strict';
 const levels=Object.freeze({ui:.32,furniture:.65,music:.32,rain:.16,wind:.19});
 const clamp=(value,fallback=1)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
 const audible=(enabled=true,hidden=!!root.document?.hidden)=>!!enabled&&!hidden;
 function channel({enabled=true,volume=1,hidden=()=>!!root.document?.hidden,onStop=()=>{}}={}){
  let active=!!enabled,level=clamp(volume),epoch=0;
  const allowed=()=>audible(active,hidden());
  function invalidate(){epoch++;onStop();}
  function setEnabled(value){value=!!value;if(value===active)return;active=value;if(!active)invalidate();}
  function setVolume(value){level=clamp(value,level);}
  const begin=()=>allowed()?epoch:null;
  const valid=token=>token!==null&&token===epoch&&allowed();
  return Object.freeze({allowed,begin,valid,invalidate,setEnabled,setVolume,gain:base=>clamp(base)*level});
 }
 root.DungeonAudioCoreV1=Object.freeze({version:'1.0.0',levels,clamp,audible,channel});
 root.DungeonEngineV1.register({id:'audio.policy',version:'1.0.0',requires:['engine.registry']});
})(window);
