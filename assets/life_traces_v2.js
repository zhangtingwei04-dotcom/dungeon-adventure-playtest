/* Deterministic world-time life traces; no inventory, save or clock mutations. */
(function(root){'use strict';
 const hash=(seed,id,n,salt=0)=>{let h=2166136261;for(const ch of String(seed??0)+'|'+id+'|'+n+'|'+salt){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)/4294967296;};
 function sample(profile,seed,minute){
  const t=Math.max(0,Math.floor(Number(minute)||0)),span=profile.interval||20,slot=Math.floor(t/span),visits=[];
  for(let i=Math.max(0,slot-4);i<=slot;i++){
   const start=i*span,phase=profile.period(start%1440);
   if(hash(seed,profile.id,i)>phase.chance)continue;
   const from=start+Math.floor(hash(seed,profile.id,i,1)*4),until=Math.min(start+span,from+phase.min+Math.floor(hash(seed,profile.id,i,2)*(phase.max-phase.min+1)));
   if(t>=from)visits.push({from,until,kind:phase.kind,style:Math.floor(hash(seed,profile.id,i,3)*3)});
  }
  const active=visits.find(v=>t<v.until)||null,last=visits.filter(v=>t>=v.until).at(-1)||null;
  const age=last?t-last.until:Infinity,wet=Math.max(active?.kind==='bath'?.65:active?.kind==='wash'?.30:0,last?Math.max(0,1-age/(last.kind==='bath'?35:18))*(last.kind==='bath'?.75:.4):0);
  return {active,last,wet,age,slot,visits};
 }
 const washroom=Object.freeze({id:'rental-washroom-life',interval:20,period(minute){
  if(minute>=300&&minute<1020)return {kind:'wash',chance:.23,min:4,max:8};
  if(minute>=1020&&minute<1380)return {kind:'bath',chance:.78,min:11,max:18};
  return {kind:'bath',chance:.22,min:7,max:14};
 }});

 // A named resident is projected from the same world clock as the NPC core.
 // Ambient residents and manual previews remain separate. Never map unknown
 // gender to either of the existing male/female prop sets.
 function ambientBasinAt(seed,minute,claims=[]){
  const active=sample(washroom,seed,minute).active;
  return !!(active?.kind==='wash'&&active.from<minute&&!claims.some(v=>v.id==='entry-basin'&&v.from<active.from&&v.until>active.from));
 }

 // Stable player-first bath placement shared by schedule and visual projection.
 // This is a pure decision: no time, inventory, or save mutations.
 function bathSlotAt(seed,minute,claims=[]){
  const blocked=(Array.isArray(claims)?claims:[]).filter(v=>v.id==='wash-area'&&v.from<minute&&minute<v.until).map(v=>v.stall-1);
  const ambient=sample(washroom,seed,minute).active;
  if(ambient?.kind==='bath'&&ambient.from+2<minute&&minute<ambient.until-2){
   const slot=[ambient.style,(ambient.style+1)%3,(ambient.style+2)%3].find(s=>!blocked.includes(s));
   if(slot!==undefined)blocked.push(slot);
  }
  return [2,1,0].find(s=>!blocked.includes(s))??null;
 }
 // Start as soon as an actual stall is free, provided five minutes remain.
 function bathReservation(seed,from,until,claims=[]){
  if(!Number.isSafeInteger(from)||!Number.isSafeInteger(until)||until<=from)return null;
  for(let minute=from;minute<=until-5;minute++){
   const style=bathSlotAt(seed,minute,claims);
   if(style!==null)return {from:minute,style};
  }
  return null;
 }
 function scheduledResident(seed,minute,claims=[]){
  const core=root.DungeonNpcCoreV1,at=t=>core?.routineAt('aino',seed,t,claims);
  const now=at(minute);if(!now)return null;
  const entry=now.location==='rental-washroom-entry',inner=now.location==='rental-washroom'&&now.activity==='wash',bath=now.location==='rental-washroom'&&now.activity==='shower'&&core.canUseBath('aino','all');
  let last=null,probe=now;
  if(!bath)for(let n=0;n<12&&probe&&probe.from>0&&minute-probe.from<=80;n++){
   probe=at(probe.from-1);if(probe?.activity==='shower'&&probe.location==='rental-washroom'){last=probe;break;}
  }
  const age=last?Math.max(0,minute-last.until):Infinity;
  const towelWet=bath?0:Math.max(0,1-age/60);
  const visit=bath?now:last;
  const unavailable=visit?claims.filter(v=>v.id==='wash-area'&&v.from<visit.from&&v.until>visit.from).map(v=>v.stall-1):[];
  const other=visit?sample(washroom,seed,visit.from).active:null;
  if(other?.kind==='bath'&&other.from+2<visit.from&&visit.from<other.until-2){
   const blocked=claims.filter(v=>v.id==='wash-area'&&v.from<other.from+2&&v.until>other.from+2).map(v=>v.stall-1);
   const occupied=[other.style,(other.style+1)%3,(other.style+2)%3].find(s=>!blocked.includes(s));if(occupied!==undefined)unavailable.push(occupied);
  }
  const style=Number.isInteger(now.stall)?now.stall-1:Number.isInteger(last?.stall)?last.stall-1:([2,1,0].find(s=>!unavailable.includes(s))??2);
  return {id:'aino',entry,inner,bath,basin:inner?Number(now.facility?.split('-').at(-1))||1:null,activity:now.activity,towelWet,innerWater:inner&&minute>now.from&&minute<now.until-1,entryWater:entry&&now.activity==='wash'&&minute>now.from&&minute<now.until-1,style,steamResidual:Math.max(0,1-age/18),floorWet:bath?.78:Math.max(0,1-age/35)*.78,wet:bath?.65:entry&&now.activity==='wash'?.30:Math.max(0,1-age/35)*.75,visitId:'aino:'+(bath?now.from-5:entry&&now.activity==='return'?now.from-25:now.from)};
 }
 function mergeResident(result,seed,minute,claims=[]){
  const resident=scheduledResident(seed,minute,claims);if(!resident)return result;
  const {entry,inner,bath,activity,entryWater,innerWater,style,steamResidual,floorWet,wet,visitId}=resident;
  result.scheduledResidents=entry||inner||bath?[{id:resident.id,activity,location:entry?'rental-washroom-entry':'rental-washroom'}]:[];
  result.entry+=Number(entry);result.bath+=Number(bath);result.innerBasinBusy=!!inner;result.innerWater=!!innerWater;result.innerBasinSlots=inner?[resident.basin]:[];result.innerWaterSlots=innerWater?[resident.basin]:[];
  result.entryBasinBusy=!!result.entryBasinBusy||(entry&&activity==='wash');
  result.wet=Math.max(result.wet,wet);
  result.steamResidual=Math.max(result.steamResidual,steamResidual);
  if(floorWet>result.floorWet){result.floorWet=floorWet;result.steamStyle=style;}
  if(bath){
   const reserved=claims.filter(v=>v.id==='wash-area'&&v.from<=minute&&minute<v.until).map(v=>v.stall-1);
   result.bathroomSlots=[style,...result.bathroomSlots.filter(s=>s!==style&&!reserved.includes(s))];result.bath=result.bathroomSlots.length;
   result.steamStyle=style;
  }
  // The existing male-resident preview is the shared visual template only.
  // Named resident identity and ownership stay in NPC core, independent of art.
  const phase=bath?'bath':resident.towelWet>0?'return':'idle';
  result.props=root.DungeonWashroomNpcPropsV1.withResident(result.props,phase);
  if(!result.props.benchTowel)result.hangingWet=Math.max(result.hangingWet,resident.towelWet);
  result.entryWater=result.entryWater||entryWater;
  if(entry||inner||bath){result.activity=result.bath?'shower':activity;result.visitId=visitId;}
  return result;
 }
 // Existing visit timing is retained. Only the visual identity of simulated visits is derived from the seed.
 function washroomState(seed,minute,actual={},preview='natural'){
  const presets={empty:[0,0,'initial','away',0],wash:[1,0,'entry','away',.30],bath:[0,1,'bath','away',.65],departed:[0,0,'washed','away',.75],dry:[0,0,'washed','away',0],femaleEntry:[1,0,'initial','entry',0],femaleBath:[0,1,'initial','bath',.65],forgotten:[0,0,'initial','forgotten',0],chestAway:[0,0,'initial','away',0],laundryFull:[0,0,'initial','away',0],laundryAway:[0,0,'initial','away',0],playerBag:[0,0,'initial','away',0]};
  function finish(entry,bath,male,female,wet,simulated,style=0,steamResidual=0,steamStyle=style,floorWet=0,hangingWet=0){
   const manual=Object.hasOwn(presets,preview),chest=manual?preview!=='chestAway':actual.femaleChest!==false,laundry=manual?(preview==='laundryFull'?'full':preview==='laundryAway'?'away':'empty'):['empty','full','away'].includes(actual.laundry)?actual.laundry:'empty';
   const luggage=actual.luggage===true||(manual&&preview==='playerBag');
   const props=root.DungeonWashroomNpcPropsV1.resolve(male,female,luggage,chest);
   const bathroomSlots=Array.from({length:Math.min(3,Math.max(0,bath))},(_,i)=>(steamStyle+i)%3);
   return {entry,bath,wet,style,simulated,preview,props,laundry,steamResidual,steamStyle,floorWet,hangingWet,bathroomSlots,activity:bath?'shower':entry?'prepare':'idle',entryWater:false,entryBasinBusy:false,innerWater:false,innerBasinBusy:false,innerBasinSlots:[],innerWaterSlots:[],visitId:null};
  }
  if(Object.hasOwn(presets,preview)){const [entry,bath,male,female,wet]=presets[preview];const result=finish(entry,bath,male,female,wet,true,0,preview==='departed'?.48:0,0,bath?.78:preview==='departed'?.72:0,preview==='departed'?.85:0);if(preview==='wash'||preview==='femaleEntry'){result.activity='wash';result.entryWater=true;result.entryBasinBusy=true;}result.visitId='preview:'+preview;return result;}
  const claims=root.DungeonNpcCoreV1?.validClaims(actual.claims)?actual.claims:[];
  const trace=sample(washroom,seed,minute),original=trace.active;
  const namedAtArrival=original?.kind==='wash'?root.DungeonNpcCoreV1?.routineAt('aino',seed,original.from,claims):null;
  const active=original?.kind==='wash'&&(claims.some(v=>v.id==='entry-basin'&&v.from<original.from&&v.until>original.from)||namedAtArrival?.facility==='entry-basin'&&namedAtArrival.from<=original.from)?null:original,elapsed=active?minute-active.from:0;
  const real=Number.isSafeInteger(actual.entry)||Number.isSafeInteger(actual.bath),count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const entry=real?count(actual.entry):active&&(active.kind==='wash'||elapsed<2||minute>=active.until-2)?1:0;
  const bath=real?count(actual.bath):active&&active.kind==='bath'&&elapsed>=2&&minute<active.until-2?1:0;
  const isMale=v=>{if(!v)return false;const m=v.from%1440;if(v.kind==='bath'&&m>=1020&&m<1200)return false;if(v.kind==='bath'&&m>=1200&&m<1380)return true;return hash(seed,'washroom-resident',Math.floor(v.from/20))<.5;};
  let male='initial',female='away';
  if(!real&&active){if(isMale(active))male=bath?'bath':active.kind==='bath'&&elapsed>=2?'return':'entry';else female=bath?'bath':'entry';}
  if(male==='initial'&&!real&&isMale(trace.last))male='washed';
  if(['initial','entry','bath','return','washed'].includes(actual.male))male=actual.male;
  if(['away','entry','bath','forgotten'].includes(actual.female))female=actual.female;
  const lastBath=!real&&(active?.kind==='bath'&&!bath&&elapsed>=2?{until:active.until-2,style:active.style}:trace.last?.kind==='bath'?trace.last:null);
  const steamResidual=lastBath?Math.max(0,1-Math.max(0,minute-lastBath.until)/18):0;
  const floorWet=bath?.78:lastBath?Math.max(0,1-Math.max(0,minute-lastBath.until)/35)*.78:0;
  const lastMaleBath=!real?trace.visits.filter(v=>v.kind==='bath'&&isMale(v)&&minute>=v.until-2).at(-1):null;
  const hangingWet=lastMaleBath?Math.max(0,1-Math.max(0,minute-lastMaleBath.until+2)/60):0;
  const result=finish(entry,bath,male,female,real?(bath?.65:entry?.30:0):trace.wet,!real,active?.style??0,steamResidual,bath?active?.style??0:lastBath?.style??0,floorWet,hangingWet);
  if(real){result.entryBasinBusy=entry>0;result.entryWater=entry>0;result.activity=bath?'shower':entry?'wash':'idle';result.visitId='actual:'+entry+':'+bath;}
  else if(active){result.entryBasinBusy=entry>0&&active.kind==='wash';result.visitId=String(active.from);result.activity=bath?'shower':active.kind==='wash'?'wash':elapsed<2?'prepare':'return';result.entryWater=entry>0&&(active.kind==='wash'?elapsed>0&&minute<active.until-1:elapsed>=2&&minute<active.until-1);}
  if(!real&&bath){const blocked=claims.filter(v=>v.id==='wash-area'&&active&&v.from<active.from+2&&v.until>active.from+2).map(v=>v.stall-1);const named=active?scheduledResident(seed,active.from+2,claims):null;if(named?.bath)blocked.push(named.style);const slot=[result.steamStyle,(result.steamStyle+1)%3,(result.steamStyle+2)%3].find(i=>!blocked.includes(i));if(slot!==undefined){result.bathroomSlots=[slot];result.steamStyle=slot;}else{result.bath=0;result.bathroomSlots=[];result.activity='idle';result.wet=0;result.floorWet=0;result.steamResidual=0;result.visitId=null;result.props=root.DungeonWashroomNpcPropsV1.resolve('initial','away',actual.luggage===true,actual.femaleChest!==false);}}
  return real?result:mergeResident(result,seed,minute,claims);
 }

 // Common resource reservations, derived from world state, never from DOM/audio.
 // Add claims for new NPC activities here; a resource releases when its activity ends.
 function occupancy(actor,id,{stall=null,duration=0}={}){
  const scene=actor?.scene,minute=actor?.worldMinutes;
  if(!Number.isSafeInteger(minute)||minute<0)return {busy:false,reason:'',slots:[]};
  if(!['rental-washroom-entry','rental-washroom'].includes(scene))return {busy:false,reason:'',slots:[]};
  const claims=root.DungeonNpcCoreV1?.claimsFor(actor)??[];
  const actual={entry:actor.entryNpcCount??actor.flags?.entryNpcCountV1,bath:actor.washroomNpcCount??actor.flags?.washroomNpcCountV1,claims};
  const state=washroomState(actor.seed,minute,actual),resident=scheduledResident(actor.seed,minute,claims);
  const slots=[...state.bathroomSlots];
  const basin=scene==='rental-washroom-entry'&&['entry-basin','entry-mirror'].includes(id);
  const inner=scene==='rental-washroom'&&/^(washbasin|washroom-mirror)(-[123])?$/.test(id);
  const index=inner?Number(id.match(/-([123])$/)?.[1]||0):0;
  const bench=scene==='rental-washroom-entry'&&id==='entry-bench';
  const shower=scene==='rental-washroom'&&id==='wash-area';
  let busy=basin&&state.entryBasinBusy||inner&&(index?state.innerBasinSlots.includes(index):state.innerBasinSlots.length>=3)||bench&&resident?.entry&&['prepare','return'].includes(resident.activity)||shower&&(stall===null?slots.length>=3:slots.includes(stall-1));
  // First user wins: future arrivals yield rather than blocking a free resource.
  const label=inner?(id.startsWith('washroom-mirror')?'鏡子':'洗手盆'):basin?(id==='entry-mirror'?'鏡子':'洗手台'):bench?'置物長椅':shower?(stall===null?'盥洗隔間':'這個淋浴隔間'):'物件';
  return {busy:!!busy,reason:busy?label+'目前有人使用，請稍後再試。':'',slots,basinSlots:state.innerBasinSlots};
 }
 function mountEntry(entry){
  if(!entry)return null;
  const doc=entry.ownerDocument,layer=doc.createElement('div');layer.className='entry-traces';layer.setAttribute('aria-hidden','true');
  const water=doc.createElement('canvas');water.width=1280;water.height=720;water.className='trace-water';layer.append(water);entry.insertBefore(layer,entry.querySelector('.entry-opening'));
  const fixed=entry.querySelector('[data-entry-prop="original-decor"]'),door=entry.querySelector('.entry-opening'),nodes={},urls=[];
  const make=(name,src)=>{const img=doc.createElement('img');img.className='entry-prop entry-npc-prop';img.alt='';img.setAttribute('aria-hidden','true');img.hidden=true;img.dataset.entryProp=name;entry.insertBefore(img,door);nodes[name]=img;if(src)img.src=src;return img;};
  make('femaleChest','assets/interiors/washroom/entry-chest-game-v1.svg?v=1');
  make('basketFull');make('basketEmpty','assets/interiors/washroom/entry-laundry-empty-game-v1.svg?v=1');
  for(const id of ['hangingTowel','femalePouch','sinkTowel','luggage'])make(id);
  let previous='',latest=null,ready=false;
  const show=()=>{if(!ready||!latest)return;for(const name of ['femaleChest','hangingTowel','femalePouch','sinkTowel','luggage'])nodes[name].hidden=!latest.props[name];nodes.basketFull.hidden=latest.laundry!=='full';nodes.basketEmpty.hidden=latest.laundry!=='empty';const wet=Math.max(0,Math.min(1,latest.hangingWet||0));nodes.hangingTowel.style.filter=wet>.01?'brightness('+(1-.23*wet)+') saturate('+(1+.12*wet)+')':'';};
  const ns='http://www.w3.org/2000/svg';
  function crop(source,ids,part){
   const d=source.cloneNode(true),g=d.querySelector('#props g');if(!g)throw Error('Missing prop mask');
   for(const p of [...g.querySelectorAll('polygon')])if(!ids.includes(p.id))p.remove();
   if(part==='basket')g.querySelector('#basket-chest').setAttribute('points','137,727 153,716 178,708 200,699 223,695 245,699 261,709 267,732 267,779 257,793 222,819 191,842 148,848 137,832');
   if(part==='bag'){g.replaceChildren();const p=d.createElementNS(ns,'polygon');p.setAttribute('points','171,575 181,547 197,526 197,515 205,503 221,496 240,489 244,484 255,480 272,484 285,488 302,485 313,488 320,498 320,512 329,526 337,548 343,576 335,595 315,608 284,615 245,618 209,616 185,609 173,596');g.append(p);}
   const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(d)],{type:'image/svg+xml'}));urls.push(url);return url;
  }
  const load=(img,src)=>new Promise((resolve,reject)=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',reject,{once:true});img.src=src;});
  root.fetch('assets/interiors/washroom/entry-original-cropped-decor-v2.svg').then(async r=>{
   if(!r.ok)throw Error('Missing original artwork');const source=new DOMParser().parseFromString(await r.text(),'image/svg+xml');if(source.querySelector('parsererror'))throw Error('Invalid SVG');
   const jobs=[['basketFull',['basket-chest'],'basket'],['hangingTowel',['hanging-towel']],['femalePouch',['hanging-pouch']],['sinkTowel',['hand-towel']],['luggage',[],'bag']];
   const fixedUrl=crop(source,['upper-left','upper-right-plant','jars','towels','vase','bottle-soap']);
   await Promise.all([...jobs.map(([key,ids,part])=>load(nodes[key],crop(source,ids,part))),...['femaleChest','basketEmpty'].map(key=>{const img=nodes[key];return img.complete&&img.naturalWidth?Promise.resolve():load(img,img.src);})]);
   if(fixed)await load(fixed,fixedUrl);ready=true;show();
  }).catch(e=>console.warn('Washroom prop layers unavailable; original art retained',e));
  root.addEventListener('pagehide',e=>{if(!e.persisted)urls.forEach(URL.revokeObjectURL);});
  function paint(state){
   if(!state)return;latest=state;show();const key=JSON.stringify(state);if(key===previous)return;previous=key;
   const g=water.getContext('2d');g.clearRect(0,0,1280,720);if(state.wet<=.01){water.hidden=true;return;}water.hidden=false;
   const wet=state.wet;g.save();g.globalAlpha=wet*.38;
   for(const [x,y,rx,ry,a] of [[958,558,13,4,.4],[935,563,9,3,.6],[914,568,15,4,.5],[969,576,8,3,.3],[887,554,5,2,.6]]){
    g.fillStyle='rgba(45,36,29,'+a+')';g.beginPath();g.ellipse(x,y,rx,ry,-.10,0,Math.PI*2);g.fill();g.strokeStyle='rgba(215,210,184,.25)';g.lineWidth=.8;g.stroke();
   }
   for(const [x,y,angle] of [[909,551,-.6],[884,565,-.8],[855,548,-.8],[827,562,-.7]]){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(1,.56);g.fillStyle='rgba(50,39,30,.70)';g.beginPath();g.ellipse(0,0,4.5,10,0,0,Math.PI*2);g.ellipse(0,9,3.2,5,0,0,Math.PI*2);g.fill();g.restore();
   }
   g.restore();
  }

  return Object.freeze({paint,layers:()=>[water]});
 }
 root.DungeonLifeTracesV1=Object.freeze({sample,washroom,washroomState,mountEntry,scheduledResident,ambientBasinAt,bathSlotAt,bathReservation,occupancy});
})(window);