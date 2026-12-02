/* Shared render resource helpers: bounded image cache, one-shot deferred loads. */
(function(root){
 'use strict';
 function onceLoad(start){
  let started=false;
  return function(){if(started)return false;started=true;start();return true;};
 }
 function imageCache(limit=24,create=()=>new Image()){
  const cache=new Map();limit=Math.max(1,Math.floor(limit)||1);
  return Object.freeze({
   get(src){if(!src)return null;let img=cache.get(src);
    if(img){cache.delete(src);cache.set(src,img);}
    else{img=create();img.decoding='async';img.src=src;cache.set(src,img);
     while(cache.size>limit)cache.delete(cache.keys().next().value);}
    return img.complete&&img.naturalWidth?img:null;
   },
   clear(){cache.clear();},size(){return cache.size;}
  });
 }
 // Shared frame cache: scene-owned; only callers with an exact visual key may opt in.
 // No creature state, scene time, shadows or world transforms are stored here.
 function frameCache(capacity=64){
  if(!Number.isInteger(capacity)||capacity<1||capacity>64)throw RangeError('invalid frame capacity');
  const cache=new Map();let hits=0,misses=0;
  function get(key,make){
   if(typeof key!=='string'||!key||typeof make!=='function')throw TypeError('invalid frame key or factory');
   if(cache.has(key)){const value=cache.get(key);cache.delete(key);cache.set(key,value);hits++;return value;}
   misses++;const value=make();
   if(value==null)throw Error('frame factory returned no value');
   cache.set(key,value);while(cache.size>capacity)cache.delete(cache.keys().next().value);
   return value;
  }
  return Object.freeze({get,clear(){cache.clear();hits=0;misses=0;},stats(){return {hits,misses,size:cache.size,capacity};}});
 }
 // A caller supplies an exact local-pose key and a verified bounding rectangle.
 // Unshareable poses (IK, blends, instance-specific effects) draw directly.
 function sharedFrames({capacity=64,createCanvas=()=>document.createElement('canvas')}={}){
  const cache=frameCache(capacity);
  function draw(ctx,{key,shareable=false,width,height,offsetX=0,offsetY=0,paint}){
   if(typeof paint!=='function')throw TypeError('missing painter');
   const safe=shareable===true&&typeof key==='string'&&key.length>0&&Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width*height<=224*160&&Number.isFinite(offsetX)&&Number.isFinite(offsetY);
   if(!safe){paint(ctx);return 'direct';}
   const frame=cache.get(JSON.stringify([key,width,height,offsetX,offsetY]),()=>{
    const canvas=createCanvas();canvas.width=width;canvas.height=height;
    const local=canvas.getContext('2d');if(!local)throw Error('missing frame context');
    local.imageSmoothingEnabled=false;local.translate(-offsetX,-offsetY);paint(local);return canvas;
   });
   ctx.drawImage(frame,offsetX,offsetY);return 'shared';
  }
  return Object.freeze({draw,clear:cache.clear,stats:cache.stats});
 }
 function entryTarget(search='',hash=''){return search&&search!=='?'?'game.html'+search+hash:null;}
 function launchTarget(mode){return ({city:'game.html?campaign=city',newCity:'game.html?campaign=city&start=new',forest:'game.html?launch=new',continueForest:'game.html?launch=continue',saveTools:'game.html',residence:'city-opening-playtest.html'})[mode]||null;}
 function savePresence(storage){const has=key=>{try{return storage.getItem(key)!==null;}catch{return false;}};return {city:has('dungeon_city_campaign_v1'),forest:has('dungeon_adventure_ch1_v01'),previous:has('dungeon_adventure_ch1_v01.previous-v1')};}
 function shouldLoadForestArt(cityNative){return !cityNative;}
 // Dynamic feature loading: share in-flight and successful requests; retry failures.
 function scriptLoader(doc=document){
  const pending=new Map();
  function load(src){
   const url=new URL(src,doc.baseURI).href;
   if(pending.has(url))return pending.get(url);
   const promise=new Promise((resolve,reject)=>{
    const tag=doc.createElement('script');tag.src=url;tag.async=false;
    tag.onload=()=>resolve(url);tag.onerror=()=>{tag.remove();reject(Error('Resource failed: '+url));};
    doc.head.appendChild(tag);
   });
   pending.set(url,promise);promise.catch(()=>{if(pending.get(url)===promise)pending.delete(url);});return promise;
  }
  async function sequence(sources){for(const src of sources)await load(src);}
  return Object.freeze({load,sequence,size:()=>pending.size});
 }
 // Pure artwork packages are campaign-scoped. Keep the parser-time order of
 // legacy forest globals; the fixed manifest is never populated from URL input.
 const forestArtGroups=Object.freeze({opening:Object.freeze(["./assets/approved_wagon_art_v1.js","./assets/wreck_empty_forest_preview_v1.js?v=20261124","./assets/forest_v4_background.js?v=1","./assets/forest_v5_neutral_background.js?v=1","./assets/forest_v4_assets_1.js?v=1","./assets/forest_v4_assets_2.js?v=1","./assets/forest_v4_assets_3.js?v=1","./assets/forest_v4_assets_4.js?v=1"]),trail:Object.freeze(["./assets/trail_forest_v1.js"])});
 function campaignProfile(search=''){const p=new URLSearchParams(search);return p.get('dev-preview')!=='1'&&p.get('campaign')==='city'?'city':'forest';}
 function forestArtSources(search,group){return campaignProfile(search)==='city'?[]:[...(forestArtGroups[group]||[])];}
 function insertForestArt(doc,search,group){
  if(doc.readyState!=='loading')throw Error('Forest artwork bootstrap must run during HTML parsing');
  const sources=forestArtSources(search,group);
  if(sources.length)doc.write(sources.map(src=>'<script src="'+src+'"><'+'/script>').join(''));
  return sources.length;
 }
 // Optional combat visuals preserve the original dependency order.
 const battleArtSources=Object.freeze(["./assets/monsters/moss_beast_art_v2.js?v=2-direct-png","./assets/creature_rig_math_v1.js?v=1","./assets/creature_motion_core_v1.js?v=1","./assets/monsters/moss_beast_v3_profile.js?v=2","./assets/creature_mouth_v1.js?v=3","./assets/monsters/moss_beast_v3_mouth_profile.js?v=2","./assets/creature_head_v1.js?v=3","./assets/monsters/moss_beast_v3_head_profile.js?v=1","./assets/monsters/moss_beast_v3_front_quarter_head_profiles.js?v=1","./assets/monsters/moss_beast_v3_rear_back_head_profiles.js?v=1","./assets/creature_secondary_v1.js?v=2","./assets/monsters/moss_beast_v3_secondary_profile.js?v=1","./assets/monsters/moss_beast_v3_directional_secondary_profiles.js?v=1","./assets/monsters/moss_beast_v3_adapter.js?v=prone-v126","./assets/monsters/moss_beast_v3_quarter_profile.js?v=1","./assets/monsters/moss_beast_v3_quarter_mouth_profile.js?v=2","./assets/monsters/moss_beast_v3_quarter_adapter.js?v=5","./assets/monsters/moss_beast_v3_axial_profiles.js?v=1","./assets/monsters/moss_beast_v3_front_mouth_profile.js?v=1","./assets/monsters/moss_beast_v3_axial_adapter.js?v=6","./assets/monsters/moss_beast_v3_rear_profile.js?v=1","./assets/monsters/moss_beast_v3_rear_mouth_profile.js?v=1","./assets/monsters/moss_beast_v3_rear_adapter.js?v=5","./assets/creature_direction_v1.js?v=3","./assets/battle_exit_v1.js?v=3","./assets/creature_close_attack_v1.js?v=2","./assets/battle_impact_v1.js?v=1","./assets/player_attack_v1.js?v=4","./assets/battle_breathing_v1.js?v=breath-v121","./assets/battle_idle_feint_v1.js?v=behavior-v118","./assets/battle_mouth_timing_v1.js?v=mouth-v120","./assets/battle_dodge_counter_v1.js?v=counter-v119","./assets/monsters/moss_beast_live_v3.js?v=v121-transfer"]);
 function featureLoader(loader,sources,ready){
  let current=null,complete=false;
  function load(){
   if(complete)return Promise.resolve(true);
   if(current)return current;
   current=Promise.resolve().then(()=>loader.sequence(sources)).then(()=>{
    if(!ready())throw Error('Feature loaded without required exports');
    complete=true;return true;
   }).catch(error=>{current=null;throw error;});
   return current;
  }
  return Object.freeze({load,ready:()=>complete,loading:()=>!!current&&!complete});
 }
 function battleVisualLoader(doc=document){return featureLoader(scriptLoader(doc),battleArtSources,()=>Boolean(root.DungeonMossBeastLiveV3&&root.DungeonMossBeastArtV2));}
 root.DungeonRenderResourcesV1=Object.freeze({onceLoad,imageCache,frameCache,sharedFrames,entryTarget,launchTarget,savePresence,shouldLoadForestArt,scriptLoader,campaignProfile,forestArtSources,insertForestArt,battleArtSources,featureLoader,battleVisualLoader});
})(window);
