/* Regional weather V3. Deterministic game-time simulation, independent of device clock. */
window.DungeonWeatherV1=(function(){
 const kinds={
 clear:{name:'晴朗',icon:'☀',shade:0,fog:0,rain:0,wind:.15},
 cloudy:{name:'陰天',icon:'☁',shade:.20,fog:.035,rain:0,wind:.35,overcast:1},
 drizzle:{name:'細雨',icon:'☂',shade:.16,fog:.055,rain:.32,wind:.35},
 rain:{name:'降雨',icon:'☂',shade:.25,fog:.095,rain:.82,wind:.65},
 storm:{name:'雷雨',icon:'ϟ',shade:.31,fog:.12,rain:1,wind:.95},
 snow:{name:'降雪',icon:'❄',shade:.12,fog:.17,rain:0,wind:.38,snow:.78,snowSpeed:1,snowDrift:12},
 blizzard:{name:'暴風雪',icon:'❄',shade:.16,fog:.28,rain:0,wind:1,snow:1,snowSpeed:4.2,snowDrift:145},
 fog:{name:'薄霧',icon:'≋',shade:.06,fog:.31,rain:0,wind:.08},
 };
 const next={clear:[['clear',.50],['cloudy',.35],['fog',.15]],cloudy:[['clear',.23],['cloudy',.35],['drizzle',.27],['fog',.15]],drizzle:[['cloudy',.30],['drizzle',.40],['rain',.30]],rain:[['rain',.31],['drizzle',.43],['cloudy',.15],['storm',.11]],storm:[['rain',.65],['drizzle',.25],['storm',.10]],fog:[['fog',.24],['cloudy',.41],['clear',.35]]};
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function hash(seed,n){let h=2166136261;for(const ch of String(seed)+':'+n){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return(h>>>0)/4294967296;}
 const windNames=['無風','微風','輕風','強風','烈風','暴風'];
 const windRanges={clear:[0,.6],cloudy:[0,.6],fog:[0,.2],drizzle:[0,.4],rain:[.2,.8],storm:[.4,1],snow:[0,.6],blizzard:[.8,1]};
 function windLevel(w){return Math.round(clamp(w||0,0,1)*5);}
 function windLabel(w,dir){const n=windLevel(w);return windNames[n]+(n===0?'':dir<-.15?' ←':dir>.15?' →':' · 轉向');}
 function windAt(seed,minutes,kind){
  const t=Math.max(0,Number(minutes)||0)/60,i=Math.floor(t),q=t-i,e=q*q*(3-2*q),range=windRanges[kind]||windRanges.clear;
  const mix=(a,b)=>a+(b-a)*e;
  const strength=mix(hash(seed,'wind:'+i),hash(seed,'wind:'+(i+1)));
  // Direction is a signed screen-space component, smoothly crossing zero.
  const d=hash(seed,'direction:'+Math.floor(t/4)),next=hash(seed,'direction:'+(Math.floor(t/4)+1)),f=t/4-Math.floor(t/4),s=f*f*(3-2*f);
  return {wind:range[0]+(range[1]-range[0])*strength,windDir:clamp((d+(next-d)*s-.5)*3,-1,1)};
 }
 // Strong wind uses a nonlinear visual response; calm and light breeze stay restrained.
 function windVisual(w,dir=1){
  w=clamp(w||0,0,1);const strength=Math.pow(w,1.55);
  return {angle:(3*w+32*strength)*dir,duration:7.4-5.95*Math.pow(w,.9),strength,lean:strength*.22};
 }
 function gustAt(base,t){
  base=clamp(base||0,0,1);if(base<.025)return 0;
  const pulse=Math.pow(Math.max(0,Math.sin(t*.57+Math.sin(t*.17))),4);
  return clamp(base+(Math.sin(t*1.11)*.045+pulse*.32)*base,0,1);
 }
 const seasons=[{name:'春季',temp:19,wet:1.2},{name:'夏季',temp:28,wet:1.3},{name:'秋季',temp:18,wet:.78},{name:'冬季',temp:9,wet:.7}];
 function season(minutes){const day=Math.floor(Math.max(0,Number(minutes)||0)/1440);return {...seasons[Math.floor(day/30)%4],day:day%30+1};}
 function climate(seed,minutes,kind){
  const s=season(minutes),hour=(minutes%1440)/60;
  const cold=s.name==='冬季'?Math.max(0,(hash(seed,Math.floor(minutes/1440))-.55)*19):0;
  const temp=Math.round(s.temp-cold+5*Math.cos((hour-14)*Math.PI/12)+(kind==='clear'?1:kind==='storm'?-4:kind==='rain'?-3:kind==='fog'?-2:kind==='snow'?-3:kind==='blizzard'?-5:0));
  return {season:s.name,seasonDay:s.day,temperature:temp};
 }
 // Location profiles share regional weather but retain independent surface histories.
 const BASE=Object.freeze({rain:1,snow:1,wind:1,dry:1,drain:1,melt:1,temp:0});
 const profiles=Object.freeze(Object.fromEntries(Object.entries({
  wreck:{},trail:{rain:.62,snow:.70,wind:.55,dry:.65,drain:1.1,melt:.72,temp:-1},
  clearing:{rain:1,snow:1,wind:.93,dry:1.25,drain:.85,melt:1.2},
  ruin:{rain:.78,snow:.8,wind:.68,dry:.75,drain:1.25,melt:.85,temp:-1},
  gate:{rain:1,snow:.95,wind:1,dry:1.1,drain:1.45,melt:1.1},
  street:{rain:.95,snow:.85,wind:.72,dry:1.1,drain:1.55,melt:1.15},
  outskirts:{rain:1,snow:1,wind:1,dry:1.22,drain:.85,melt:1.15},
  inn:{rain:.95,snow:.85,wind:.72,dry:1.1,drain:1.55,melt:1.15},
  lobby:{rain:.95,snow:.85,wind:.72,dry:1.1,drain:1.55,melt:1.15},
  guild:{rain:.95,snow:.85,wind:.72,dry:1.1,drain:1.55,melt:1.15},
  home:{rain:.95,snow:.85,wind:.72,dry:1.1,drain:1.55,melt:1.15}
 }).map(([id,p])=>[id,Object.freeze({...BASE,...p})])));
 const cityScenes=new Set(['rental-room','rental-corridor','rental-lobby','rental-street','rental-cafe','rental-washroom']);
 const indoorScenes=new Set(['inn','lobby','guild','home','rental-room','rental-corridor','rental-lobby','rental-washroom','rental-washroom-entry']);
 const isIndoor=id=>indoorScenes.has(id);
 const profileFor=id=>profiles[cityScenes.has(id)?'home':id]||BASE;
 const seedFor=actor=>actor?.seed??(cityScenes.has(actor?.scene)?20261129:'world');
 const histories=new Map(),environmentHistory=new WeakMap();
 function snowStep(cover,kind,temp,minutes){
  const hours=Math.max(0,minutes)/60;
  const delta=kind==='blizzard'?hours/3:kind==='snow'?hours/6:-hours*(temp<=0?0:temp<=5?.045:temp<=12?.105:.19);
  return clamp(cover+delta,0,1);
 }
 // Water accumulates cold independently of ground frost.
 function waterFreezeStep(previous,temp,minutes,kind='clear'){
  const h=Math.max(0,minutes)/60,cold=clamp(-temp/8,0,1.7),warm=Math.max(0,temp);
  const change=(old,rate,thaw,threshold=0)=>clamp((old||0)+h*(temp<0?Math.max(0,cold-threshold)*rate:-warm*thaw),0,1);
  const poolIce=change(previous.poolIce,.27,.065),edgeIce=change(previous.edgeIce,.16,.045,.05),flowIce=change(previous.flowIce,.075,.055,.40);
  const snowRate=kind==='blizzard'?.36:kind==='snow'?.18:0;
  const iceSnow=clamp((previous.iceSnow||0)+h*(temp<0&&poolIce>.35?snowRate*poolIce:-warm*.08),0,poolIce);
  return {poolIce,edgeIce,flowIce,iceSnow};
 }
 function waterIceLabel(env={}){
  const p=env.poolIce||0,e=env.edgeIce||0,f=env.flowIce||0;
  return f>=.65&&p>=.85?'深度凍結':p>=.55||e>=.5?'局部凍結':p>=.15||e>=.12?'薄冰':Math.max(p,e)>.025?'初霜':'流動';
 }
 // Independent surface states; all transitions use elapsed game time.
 function environmentStep(previous,kind,temp,minutes,profile=BASE){
  const h=Math.max(0,minutes)/60,k=kinds[kind]||kinds.clear;
  const snowCover=snowStep(previous.snowCover||0,kind,temp,minutes*((kind==='snow'||kind==='blizzard')?profile.snow:profile.melt));
  const melt=Math.max(0,(previous.snowCover||0)-snowCover);
  const rain=(k.rain||0)*profile.rain, dry=kind==='clear'?.19:kind==='cloudy'?.065:kind==='fog'?.025:.045;
  const warmth=clamp((temp+5)/20,.18,1.5),evap=dry*warmth*(.8+k.wind*profile.wind*.45)*profile.dry;
  const soil=clamp((previous.soil||0)+h*(rain*.32-evap*.38)+melt*.68,0,1);
  const plantWet=clamp((previous.plantWet||0)+h*(rain*.56+(kind==='fog'?.075:0)-evap*.84)+melt*.32,0,1);
  const puddles=clamp((previous.puddles||0)+h*(rain*.30*(.35+.65*soil)-evap*.72-.025*profile.drain)+melt*.63,0,1);
  // Shallow overflow is fed by sustained storm rain and drains separately.
  // Ordinary rain can keep the main hollows wet but does not create storm overflow.
  const stormOverflow=Math.min(puddles,clamp((previous.stormOverflow||0)+h*
   (kind==='storm'?.58*profile.rain*(.35+.65*soil):-(.11*profile.drain+evap*.48)),0,1));
  const frost=clamp((previous.frost||0)+h*(temp<=0?.14*(.35+.65*plantWet)+(k.snow||0)*.08:-(.055+temp*.018)),0,1);
  return {snowCover,soil,plantWet,puddles,stormOverflow,frost,wet:clamp(soil*.7+puddles*.3,0,1),...waterFreezeStep(previous,temp,minutes,kind)};
 }
 const emptyEnvironment=()=>({snowCover:0,soil:0,plantWet:0,puddles:0,stormOverflow:0,frost:0,wet:0,poolIce:0,edgeIce:0,flowIce:0,iceSnow:0});
 function at(seed,minutes,locationId='wreck'){
  const block=Math.floor(Math.max(0,Number(minutes)||0)/180);
  const key=String(seed??'world');let history=histories.get(key);
  if(!history){history=['clear'];if(histories.size>8)histories.clear();histories.set(key,history);}
  // Normal saves use a modest number of blocks; bound pathological imported dates.
  const index=Math.min(block,80000);
  for(let i=history.length;i<=index;i++){
   let q=hash(key,i),kind=history[i-1],options=next[kind].map(([id,p])=>[id,p*(['rain','drizzle','storm'].includes(id)?season(i*180).wet:1)]);
   q*=options.reduce((sum,o)=>sum+o[1],0);
   for(const [id,p] of options){q-=p;if(q<=0){kind=id;break;}}
   history.push(kind);
  }
  const actual=j=>{const k=history[j];return kinds[k].rain>.05&&season(j*180).name==='冬季'&&climate(seed,j*180+90,k).temperature<=1?(k==='storm'?'blizzard':'snow'):k;};
  const kind=actual(index);
  const profile=profileFor(locationId);
  let byProfile=environmentHistory.get(history);if(!byProfile){byProfile=new Map();environmentHistory.set(history,byProfile);}
  let states=byProfile.get(profile);if(!states){states=[emptyEnvironment()];byProfile.set(profile,states);}
  for(let j=states.length-1;j<index;j++){const k=actual(j);states.push(environmentStep(states[j],k,climate(seed,j*180+90,k).temperature+profile.temp,180,profile));}
  const elapsed=clamp((Number(minutes)||0)-index*180,0,180);
  const env=environmentStep(states[index],kind,climate(seed,index*180+90,kind).temperature+profile.temp,elapsed,profile);
  const c=climate(seed,minutes,kind),w=windAt(key,minutes,kind);
  return {kind,...kinds[kind],snow:(kinds[kind].snow||0)*profile.snow,...c,temperature:c.temperature+profile.temp,...env,...w,wind:w.wind*profile.wind,rain:(kinds[kind].rain||0)*profile.rain,block,locationId};
 }
 let canvas=null,ctx=null,shown={shade:0,fog:0,rain:0,wind:0,wet:0,snow:0,snowCover:0,overcast:0,snowSpeed:0,snowDrift:0,soil:0,plantWet:0,puddles:0,frost:0,poolIce:0,edgeIce:0,flowIce:0,iceSnow:0,windDir:1},target=kinds.clear,last=0,hidden=true,reduced=false;
 const W=640,H=360,particles=Array.from({length:102},(_,i)=>({x:hash('x',i)*W,y:hash('y',i)*H,speed:150+hash('s',i)*190,len:7+hash('l',i)*11}));
 const snowParticles=Array.from({length:170},(_,i)=>({x:hash('snow-x',i)*W,y:hash('snow-y',i)*H}));
 const windDebris=Array.from({length:24},(_,i)=>({x:hash('wind-x',i)*W,y:H*(.36+hash('wind-y',i)*.59),size:1.4+hash('wind-size',i)*2.6,phase:hash('wind-phase',i)*6.28}));
 function snowVelocity(i,speed,drift){return {x:drift*(.8+(i%7)*.07),y:(13+i%12)*speed};}
 function bind(el){canvas=el;ctx=el?.getContext('2d');if(canvas){canvas.width=W;canvas.height=H;}}
 let scene='wreck',sound=false,audio=null,lastThunder=-1,sceneHost=null,snowPreview=false,weatherPreview=false,previewEnv=emptyEnvironment(),lastEnvironmentLabel=0,plantWindow=null,onPlantWindowChanged=null,windOverride=null,windDirectionOverride=null;
 let wetAudio=null,windAudio=null,audioWeather=kinds.clear,audioShelter=1,audioVisible=false;
 const pageHidden=()=>typeof document!=="undefined"&&document.hidden;
 const thunderVoices=new Set();
 let lastWeatherAudioUpdate=-Infinity;
 function weatherLoop(kind,level,cutoff,current){
  const now=audio.currentTime;
  if(!current&&level>0){
   const rate=audio.sampleRate,buffer=audio.createBuffer(1,rate*5,rate);
   const data=buffer.getChannelData(0),wind=kind==='wind';
   let smooth=0;
   for(let i=0;i<data.length;i++){
    const noise=Math.random()*2-1;
    smooth+=(noise-smooth)*(wind?.052:.28);
    data[i]=wind?.24*noise+.76*smooth:.52*noise+.48*smooth;
   }
   // Blend the loop seam over a short window to avoid repeated clicks.
   const blend=Math.round(rate*.025);
   for(let i=0;i<blend;i++){
    const index=data.length-blend+i, mix=i/(blend-1);
    data[index]=data[index]*(1-mix)+data[0]*mix;
   }
   const src=audio.createBufferSource(),hp=audio.createBiquadFilter(),lp=audio.createBiquadFilter(),gain=audio.createGain();
   src.buffer=buffer;src.loop=true;hp.type='highpass';hp.frequency.value=wind?60:240;
   lp.type='lowpass';lp.frequency.value=cutoff;gain.gain.value=0;
   src.connect(hp);hp.connect(lp);lp.connect(gain);gain.connect(audio.destination);src.start();
   current={src,hp,lp,gain};
  }
  if(!current)return null;
  current.lp.frequency.setTargetAtTime(cutoff,now,.18);
  current.gain.gain.setTargetAtTime(level,now,.16);
  if(level>0)return current;
  const fading=current;
  fading.src.onended=()=>{fading.src.disconnect();fading.hp.disconnect();fading.lp.disconnect();fading.gain.disconnect();};
  fading.src.stop(now+.65);
  return null;
 }
 function syncWeatherAudio(ms=performance.now()){
  if(!audio||audio.state!=='running')return;
  const enabled=window.DungeonAudioCoreV1?.audible(sound&&audioVisible,pageHidden())??(sound&&audioVisible&&!pageHidden());
  const rain=enabled?clamp(audioWeather.rain||0,0,1):0;
  const base=windOverride??audioWeather.wind??0;
  const wind=enabled?gustAt(base,ms/1000):0;
  try{
   wetAudio=weatherLoop('rain',rain*(window.DungeonAudioCoreV1?.levels.rain??.16)*audioShelter,900+1200*audioShelter,wetAudio);
   windAudio=weatherLoop('wind',Math.pow(wind,1.25)*(window.DungeonAudioCoreV1?.levels.wind??.19)*audioShelter,
    (390+wind*1200)*(.53+.47*audioShelter),windAudio);
  }catch{}
 }
 function unlockAudio(){
  try{
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
   audio??=new AC();
   if(audio.state==='running')syncWeatherAudio();
   else audio.resume().then(()=>syncWeatherAudio()).catch(()=>{});
  }catch{}
 }
 function stopThunder(){
  for(const voice of thunderVoices){try{voice.stop();}catch{}}
  thunderVoices.clear();
 }
 if(typeof document!=="undefined")document.addEventListener('visibilitychange',()=>{
  if(pageHidden())stopThunder();
  syncWeatherAudio();
 });
 function thunder(){if(!(window.DungeonAudioCoreV1?.audible(sound&&audioVisible,pageHidden())??(sound&&audioVisible&&!pageHidden()))||!audio||audio.state!=='running')return;try{
  const home=scene==='home',rate=audio.sampleRate,duration=home?3.2:2.7,buf=audio.createBuffer(1,Math.floor(rate*duration),rate),d=buf.getChannelData(0);
  let low=0,mid=0;for(let i=0;i<d.length;i++){const n=Math.random()*2-1,t=i/rate;low=.94*low+.06*n;mid=.72*mid+.28*n;d[i]=home?(.70*low+.40*mid+.19*n*Math.exp(-t*6))*(.88+.12*Math.sin(t*11)):low;}
  const src=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(),now=audio.currentTime;src.buffer=buf;f.type='lowpass';f.frequency.value=home?900:170;
  g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime((home?.56:.32)*Math.min(1,audioShelter/.66),now+(home?.08:.24));g.gain.exponentialRampToValueAtTime(.001,now+duration-.10);src.connect(f);f.connect(g);g.connect(audio.destination);src.start(now);src.stop(now+duration);
  thunderVoices.add(src);src.onended=()=>{thunderVoices.delete(src);src.disconnect();f.disconnect();g.disconnect();};
 }catch{}}
 let particleSize=1,stormStarted=null,onStormFlash=null;
 function set(weather,indoor,reduce=false,options={}){
  particleSize=clamp(options.particleSize||1,1,4);
  onStormFlash=typeof options.onStormFlash==='function'?options.onStormFlash:null;
  const nextScene=options.scene||'wreck',sceneChanged=nextScene!==scene;scene=nextScene;sound=Boolean(options.sound);sceneHost=options.sceneHost||sceneHost;onPlantWindowChanged=options.onPlantWindowChanged||null;windOverride=Number.isFinite(options.windOverride)?clamp(options.windOverride,0,5)/5:null;windDirectionOverride=Number.isFinite(options.windDirectionOverride)?clamp(options.windDirectionOverride,-1,1):null;
  const nextPreview=Boolean(options.snowPreview),nextWeatherPreview=Boolean(options.weatherPreview)||nextPreview;if(nextWeatherPreview&&(!weatherPreview||sceneChanged)){previewEnv=emptyEnvironment();for(const key of Object.keys(previewEnv))previewEnv[key]=clamp((sceneChanged?weather[key]:shown[key])||0,0,1);if(nextPreview)previewEnv.snowCover=Math.max(previewEnv.snowCover,options.previewStart??.04);}if(!nextWeatherPreview)previewEnv=emptyEnvironment();snowPreview=nextPreview;weatherPreview=nextWeatherPreview;
  if(nextScene==='home'&&(weather.kind!=='storm'||audioWeather.kind!=='storm')){stormStarted=null;lastThunder=-1;}
  hidden=Boolean(indoor);reduced=reduce;target=hidden?{...kinds.clear,wet:0,snow:0,snowCover:0}:{...weather,wet:weather.wet??weather.rain*.8,snow:weather.snow||0,snowCover:weather.snowCover||0,windDir:weather.windDir??(weatherPreview?-1:1)};
  if(sceneChanged){for(const key of Object.keys(emptyEnvironment()))shown[key]=target[key]||0;plantWindow=null;}
  audioWeather=options.audioWeather??weather;
  audioShelter=clamp(options.audioShelter??(scene==='home'?.66:1),0,1);
  audioVisible=options.audioVisible??!hidden;
  if(!sound||!audioVisible||audioWeather.kind!=='storm')stopThunder();
  syncWeatherAudio();
  if(weather.kind!=='storm'||!audioVisible||reduced||pageHidden())onStormFlash?.(0,0);
  if(canvas)canvas.hidden=hidden;
  if(hidden&&ctx)ctx.clearRect(0,0,W,H);if(hidden&&sceneHost){for(const key of ['snow-cover','plant-wet','frost','soil-wet','puddle-level'])sceneHost.style.setProperty('--'+key,'0');}
 }
 function stormFrame(ms){
  if(audioWeather.kind==='storm'&&(audioVisible||!hidden)){
   const atHome=scene==='home';
   const clock=atHome?(ms-(stormStarted??=ms))/1000+3:ms/1000;
   const cycle=clock%17.7, group=Math.floor(clock/17.7);
   // Alternate a pair of strikes with a single strike at the residence.
   const secondStrike=atHome&&group%2===0;
   const firstFlash=Math.max(0,1-Math.abs(cycle-5.1)/.24);
   const secondFlash=secondStrike?Math.max(0,1-Math.abs(cycle-6.65)/.2)*.8:0;
   const flash=Math.max(firstFlash,secondFlash);
   onStormFlash?.(reduced||pageHidden()?0:flash,group*2+(secondFlash>firstFlash?1:0));
   if(flash>0&&ctx&&!hidden&&!reduced){
    ctx.fillStyle='rgba(224,234,241,'+(flash*(atHome?.34:.12))+')';
    ctx.fillRect(0,0,W,H);
    if(atHome&&flash>.40){
     const x=W*(.40+.23*hash('storm-bolt',group*2+(secondFlash>firstFlash?1:0)));
     ctx.save();ctx.globalAlpha=flash*.67;ctx.strokeStyle='#e8f1ff';ctx.lineWidth=1.9;
     ctx.beginPath();ctx.moveTo(x,H*.12);ctx.lineTo(x-14,H*.22);ctx.lineTo(x+6,H*.21);ctx.lineTo(x-22,H*.39);ctx.stroke();
     ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(x-14,H*.22);ctx.lineTo(x-35,H*.26);ctx.lineTo(x-43,H*.32);ctx.stroke();ctx.restore();
    }
   }
   const strike=cycle>=6.2&&cycle<7.2?0:
    secondStrike&&cycle>=7.75&&cycle<8.75?1:-1;
   const id=group*2+strike;
   if(strike>=0&&id!==lastThunder){lastThunder=id;thunder();}
  }else onStormFlash?.(0,0);
 }
 function draw(ms,particleScale=1){
  if(ms-lastWeatherAudioUpdate>=100){
   lastWeatherAudioUpdate=ms;
   if(windAudio)syncWeatherAudio(ms);
  }
  if(!ctx||hidden){stormFrame(ms);return;}
  const density=Number.isFinite(particleScale)?clamp(particleScale,.5,1):1;
  const dt=last?clamp((ms-last)/1000,0,.1):.05;last=ms;
  if(weatherPreview){previewEnv=environmentStep(previewEnv,target.kind,target.temperature??(snowPreview?-3:12),dt*18,profileFor(scene));Object.assign(target,previewEnv);}
  for(const k of Object.keys(shown)){
   const value=k==='wind'?gustAt(windOverride??target.wind,ms/1000):k==='windDir'?(windDirectionOverride??target.windDir??1):(target[k]||0);
   shown[k]+=(value-shown[k])*(1-Math.exp(-dt*(k==='windDir'?1.25:3)));
  }
  const spawnWeather={kind:target.kind,snowCover:weatherPreview?shown.snowCover:target.snowCover};
  const wildlifeWeather={kind:target.kind,snowCover:Math.max(shown.snowCover,spawnWeather.snowCover||0),wind:windOverride??target.wind??0};
  const allowed=[plantSpawnAllowed(spawnWeather),...['rabbit','bird','beetle','butterfly'].map(k=>activity(k,wildlifeWeather))].join(':');
  if(plantWindow!==allowed){const before=plantWindow;plantWindow=allowed;if(before!==null)onPlantWindowChanged?.();}
  ctx.clearRect(0,0,W,H);
  if(shown.shade>.003){ctx.fillStyle='rgba(38,55,62,'+shown.shade.toFixed(3)+')';ctx.fillRect(0,0,W,H);}
  if(shown.overcast>.003){const a=shown.overcast,g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(130,150,158,'+(a*.15)+')');g.addColorStop(.6,'rgba(107,130,137,'+(a*.075)+')');g.addColorStop(1,'rgba(94,112,115,'+(a*.025)+')');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  if(shown.fog>.003){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'rgba(194,209,202,'+(shown.fog*.36)+')');g.addColorStop(.35,'rgba(190,207,201,'+(shown.fog*.82)+')');g.addColorStop(.68,'rgba(185,203,198,'+(shown.fog*.56)+')');g.addColorStop(1,'rgba(181,200,193,'+(shown.fog*.13)+')');ctx.fillStyle=g;ctx.fillRect(0,0,W,H);}
  // Ground glints are deliberately restricted to the lower foreground, no opaque puddles.
  if(shown.soil>.12){ctx.fillStyle='rgba(68,83,83,'+(shown.soil*.075)+')';ctx.fillRect(0,H*.72,W,H*.28);}
  if(sceneHost){
   const vars={'snow-cover':shown.snowCover,'plant-wet':shown.plantWet,'frost':shown.frost,'soil-wet':shown.soil,'puddle-level':shown.puddles};
   for(const [key,value] of Object.entries(vars))sceneHost.style.setProperty('--'+key,clamp(value,0,1).toFixed(3));
   const windMotion=windVisual(shown.wind,shown.windDir);
   sceneHost.style.setProperty('--weather-wind-angle',windMotion.angle.toFixed(2)+'deg');
   sceneHost.style.setProperty('--weather-wind-duration',windMotion.duration.toFixed(2)+'s');
   sceneHost.style.setProperty('--weather-wind-lean',windMotion.lean.toFixed(3));
   sceneHost.style.setProperty('--weather-wind',shown.wind.toFixed(3));
   if(ms-lastEnvironmentLabel>=350||ms<lastEnvironmentLabel){
    lastEnvironmentLabel=ms;
    const label=sceneHost.querySelector?.('.location-weather-info[data-weather-prefix]');
    if(label){const state=shown.snowCover>.85?'厚雪':shown.snowCover>.15?'薄雪':shown.puddles>.25?'積水':shown.soil>.15?'濕潤':shown.frost>.15?'覆霜':'偏乾';const next=label.dataset.weatherPrefix+state+' · '+windLabel(shown.wind,shown.windDir)+(label.dataset.waterStatus==='true'?' · 水域'+waterIceLabel(shown):'');if(label.textContent!==next)label.textContent=next;}
   }
  }
  // A few moving leaves or drifting loose snow show wind even without falling rain/snow.
  if(!reduced&&shown.wind>.30&&Math.abs(shown.windDir)>.08){
   const t=ms/1000,strong=clamp((shown.wind-.30)/.70,0,1),count=Math.ceil(24*strong*density),pow=windVisual(shown.wind).strength;
   const snowy=shown.snowCover>.18||shown.snow>.15;
   ctx.save();ctx.lineCap='round';
   for(let i=0;i<count;i++){
    const p=windDebris[i],vx=(35+210*pow)*(0.65+(i%5)*.12)*shown.windDir;
    p.x+=vx*dt;p.y+=Math.sin(t*2.4+p.phase)*dt*(3+pow*20);
    const left=-12,right=W+12;if(p.x<left||p.x>right){p.x=p.x<left?right:left;p.y=H*(.36+hash('wind-reset:'+i,Math.floor(t*3))*.59);}
    const q=Math.sin(t*(4+pow*3)+p.phase);
    if(snowy){ctx.strokeStyle='rgba(230,241,244,'+(.13+strong*.24)+')';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-shown.windDir*(3+pow*8),p.y+q*1.4);ctx.stroke();}
    else if(shown.rain<.45){ctx.fillStyle=i%3===0?'rgba(148,151,92,'+(.26+strong*.3)+')':'rgba(100,116,68,'+(.26+strong*.3)+')';ctx.beginPath();ctx.ellipse(p.x,p.y,p.size*(.45+.55*Math.abs(q)),.75,q*1.8,0,Math.PI*2);ctx.fill();}
   }ctx.restore();
  }
  if(shown.snow>.01&&!reduced){
   const t=ms/1000,storm=clamp((shown.snowSpeed-1)/3.2,0,1);
   const amount=Math.min(snowParticles.length,Math.ceil((75+85*storm)*shown.snow*density));
   ctx.fillStyle='rgba(235,244,246,'+(.42+shown.snow*.22)+')';ctx.beginPath();
   for(let i=0;i<amount;i++){const p=snowParticles[i],v=snowVelocity(i,shown.snowSpeed,(40*shown.wind+235*Math.pow(shown.wind,1.5))*shown.windDir);
    p.x=((p.x+(v.x+Math.sin(t*1.4+i)*(2+18*shown.wind))*dt)%W+W)%W;p.y=(p.y+v.y*dt)%H;
    const r=(.55+(i%4)*.24)*particleSize;if(shown.wind>.55&&i%3===0){const dx=shown.windDir*(2+shown.wind*4),dy=1+storm*1.8;ctx.moveTo(p.x-r,p.y-r);ctx.lineTo(p.x+dx,p.y+dy);ctx.lineTo(p.x+r,p.y+r);ctx.closePath();}else{ctx.moveTo(p.x+r,p.y);ctx.arc(p.x,p.y,r,0,Math.PI*2);}
   }ctx.fill();
  }
  stormFrame(ms);
  if(shown.rain>.008&&!reduced){
   const t=ms/1000,amount=Math.min(particles.length,Math.ceil(particles.length*shown.rain*density));
   ctx.lineCap='round';ctx.lineWidth=.75*particleSize;ctx.strokeStyle='rgba(209,228,239,'+Math.min(.9,(.26+shown.rain*.16)*Math.sqrt(particleSize))+')';ctx.beginPath();
   for(let i=0;i<amount;i++){const p=particles[i];p.x=((p.x+dt*(25*shown.wind+155*Math.pow(shown.wind,1.5))*shown.windDir)%(W+40)+W+40)%(W+40);p.y=(p.y+dt*p.speed)%(H+24);const x=p.x-20,y=p.y-12;ctx.moveTo(x,y);ctx.lineTo(x+(shown.wind*3+Math.pow(shown.wind,1.5)*11)*shown.windDir,y+p.len*Math.sqrt(particleSize));}
   ctx.stroke();
   // Tiny ground-level splashes; never mask the stream or foreground objects.
   ctx.strokeStyle='rgba(200,220,224,'+(shown.rain*.20)+')';ctx.beginPath();
   for(let i=0;i<12*shown.rain*density;i++){const q=(t*2.3+hash('splash',i))%1,x=hash('splash-x',i)*W,y=H*(.79+hash('splash-y',i)*.19);ctx.moveTo(x-2*q,y-q);ctx.lineTo(x+2*q,y-q);}
   ctx.stroke();
  }
 }
 // Draw on the background before DOM props, so water lies on the road.
 // Coordinates calibrated against the approved V5 1280x720 neutral forest.
 const pools=[
  {x:367,y:310,rx:31,ry:7,seed:1},
  {x:393,y:283,rx:24,ry:5.2,seed:2},
  {x:345,y:338,rx:22,ry:5.4,seed:3},
  {x:284,y:233,rx:22,ry:4.2,seed:4}
 ];
 function puddleLevel(wet,rain){return clamp(Math.max((wet-.10)/.65,rain*.62),0,1);}
 function drawGround(g,t,width,height,enabled=true,source=null){
  if(hidden||scene!=='wreck'||!enabled||!g)return;
  window.DungeonWinterV1?.ground(g,shown.snowCover,width,height,source,shown.frost);
  const amount=shown.puddles*(1-shown.snowCover*.85);if(amount<.035)return;
  g.save();g.scale(width/W,height/H);
  for(const p of pools){
   const {x,y,rx,ry,seed}=p;
   const size=.48+.52*amount,alpha=Math.min(1,amount*1.35);
   const shape=()=>{
    g.beginPath();for(let i=0;i<20;i++){const a=i/20*Math.PI*2,f=.82+.12*Math.sin(i*2.3+seed)+.09*Math.cos(i*1.7+seed);
     const px=x+Math.cos(a)*rx*size*f,py=y+Math.sin(a)*ry*size*f;
     if(i===0)g.moveTo(px,py);else g.lineTo(px,py);}
    g.closePath();
   };
   // Dark wet soil rim and restrained reflections of the cloudy sky.
   shape();g.fillStyle='rgba(47,43,31,'+(alpha*.74)+')';g.fill();g.strokeStyle='rgba(62,53,38,'+(alpha*.65)+')';g.lineWidth=1.5;g.stroke();
   g.save();shape();g.clip();
   const grad=g.createLinearGradient(x,y-ry,x,y+ry);
   grad.addColorStop(0,'rgba(57,79,72,'+(alpha*.88)+')');
   grad.addColorStop(.40,'rgba(119,151,151,'+(alpha*.80)+')');
   grad.addColorStop(.62,'rgba(158,181,179,'+(alpha*.72)+')');
   grad.addColorStop(1,'rgba(74,91,76,'+(alpha*.87)+')');
   g.fillStyle=grad;g.fillRect(x-rx-2,y-ry-2,rx*2+4,ry*2+4);
   g.strokeStyle='rgba(194,217,213,'+(alpha*.54)+')';g.lineWidth=.8;
   g.beginPath();g.moveTo(x-rx*.55*size,y+ry*.38*size);g.quadraticCurveTo(x,y+ry*.64*size,x+rx*.52*size,y+ry*.27*size);g.stroke();
   if(shown.rain>.08&&!reduced){
    for(let j=0;j<3;j++){const q=(t*(.9+j*.19)+seed*.27+j*.32)%1;
     const cx=x+(j-1)*rx*.34*size,cy=y+(j%2-.5)*ry*.55;
     g.beginPath();g.ellipse(cx,cy,.6+q*rx*.42*size,.25+q*ry*.55*size,0,0,Math.PI*2);
     g.strokeStyle='rgba(218,237,232,'+((1-q)*alpha*.68)+')';g.lineWidth=.75;g.stroke();
    }
   }
   g.restore();
  }
  g.restore();
 }
  function ambient(worldMinutes, kind) {
    const hour = ((worldMinutes % 1440 + 1440) % 1440) / 60;
    const keys = [
      [0, .025, [55,65,84]], [5, .025, [55,65,84]],
      [6, .12, [156,126,103]], [8, .25, [235,207,163]],
      [12, .32, [244,225,188]], [16, .26, [236,207,160]],
      [18, .14, [194,132,89]], [19, .05, [91,99,126]],
      [21, .025, [55,65,84]], [24, .025, [55,65,84]]
    ];
    let i=1;while(i<keys.length-1&&hour>keys[i][0])i++;
    const a=keys[i-1],b=keys[i],t=(hour-a[0])/(b[0]-a[0]);
    const factor=({clear:1,cloudy:.65,fog:.58,drizzle:.52,rain:.43,storm:.27,snow:.72,blizzard:.4})[kind]??.65;
    const base=window.DungeonGameTimeV1?.daylightAt?.(worldMinutes)??{strength:a[1]+(b[1]-a[1])*t,color:a[2].map((v,j)=>v+(b[2][j]-v)*t)};
    const strength=base.strength*factor;
    const color=base.color.map(v=>Math.round(v*(.52+.48*factor)));
    const daylight=Math.max(0,Math.min(1,(base.strength-.025)/.295));
    return {strength,color,edge:color.map(v=>Math.round(v*.46)),
      outsideBrightness:.10+.98*Math.sqrt(daylight)*factor,
      outsideOpacity:1,
      outsideSaturation:.40+.55*Math.sqrt(daylight),
      outsideBlur:kind==='fog'||kind==='blizzard'?.65:kind==='storm'||kind==='rain'?.2:0
    };
  }
 // Authoritative physical sample is separate from visual-only overrides.
 // Adapt the same natural-light sample to previously authored forest art.
 // A restrained minimum preserves readability; room rendering uses physical brightness directly.
 function sceneFilter(light){
  const level=clamp((light.outsideBrightness-.10)/.98,0,1);
  const brightness=.62+.38*level,saturation=.65+.35*clamp((light.outsideSaturation-.40)/.55,0,1);
  return 'brightness('+brightness.toFixed(3)+') saturate('+saturation.toFixed(3)+')';
 }
 // Microclimate profiles: tunable gameplay estimates, not a building physics solver.
 const microProfiles=Object.freeze(Object.fromEntries(Object.entries({
  'rental-room':{mass:.72,buffer:.32,ventilation:.12,humidity:54,solar:1.5},
  'rental-lobby':{mass:.52,buffer:.25,ventilation:.24,humidity:57,solar:.9},
  'rental-corridor':{mass:.48,buffer:.16,ventilation:.32,humidity:58,solar:.55},
  'rental-washroom':{mass:.65,buffer:.25,ventilation:.25,humidity:66,solar:.15},
  'inn':{mass:.68,buffer:.30,ventilation:.16,humidity:54,solar:.8},
  'lobby':{mass:.53,buffer:.23,ventilation:.26,humidity:56,solar:.6},
  'guild':{mass:.75,buffer:.30,ventilation:.18,humidity:53,solar:.6},
  'home':{mass:.65,buffer:.30,ventilation:.15,humidity:54,solar:1.0}
 }).map(([id,p])=>[id,Object.freeze(p)])));
 const heatKinds=Object.freeze({oilLamp:.14,deskLamp:.08,fireplace:4,magicHeat:5});
 const humidityAt=w=>clamp(45+(w.rain||0)*35+(w.fog||0)*60+(w.wet||0)*12-(w.temperature>25?5:0),25,99);
 // These are physical controls, never read from a visual preview. The existing
 // furniture flag "window" means CURTAIN, not an open window.
 function microControls(actor={},scene=actor.scene){
  const furniture=actor.flags?.furnitureOpen||{},extra=actor.flags?.microclimate?.[scene]||{};
  const room=scene==='rental-room';
  const curtain=room?(['open','half','closed'].includes(actor.flags?.curtainState)?actor.flags.curtainState:furniture.window?'open':'closed'):'half';
  return {curtain,doorOpen:room&&furniture.door===true,windowOpen:extra.windowOpen===true,
   oilLamp:room&&furniture.lamp===true,deskLamp:room&&furniture['desk-lamp']===true,
   fireplace:extra.fireplace===true,magicHeat:extra.magicHeat===true};
 }
 function localClimate(actual,earlier,light,scene,controls={}){
  const p=microProfiles[scene],outsideHumidity=humidityAt(actual);
  if(!p)return {...actual,indoor:false,humidity:Math.round(outsideHumidity),ventilation:1,draft:actual.wind||0,heatGain:0};
  const ventilation=clamp(p.ventilation+(controls.doorOpen?.30:0)+(controls.windowOpen?.55:0),0,1);
  const lag=actual.temperature*(1-p.mass)+earlier.temperature*p.mass;
  const base=lag+(19-lag)*p.buffer;
  const solar=(light.outsideBrightness-.1)/.98*p.solar*({open:1,half:.5,closed:.16}[controls.curtain]??.5);
  const heatGain=Object.entries(heatKinds).reduce((sum,[id,n])=>sum+(controls[id]===true?n:0),0);
  const temperature=Math.round((base+(actual.temperature-base)*ventilation*.55+solar+heatGain*(1-ventilation*.4))*10)/10;
  const humidity=Math.round(clamp(p.humidity+(outsideHumidity-p.humidity)*(.25+ventilation*.65)-heatGain*1.6,25,96));
  const draft=clamp((actual.wind||0)*ventilation*(controls.windowOpen?.7:controls.doorOpen?.35:.08),0,1);
  return {...actual,indoor:true,temperature,humidity,ventilation,draft,heatGain,wind:draft,rain:0,snow:0};
 }
 function environmentAt(seed,minutes,scene,controls={}){
  const actual=at(seed,minutes,scene),indoor=isIndoor(scene),light=ambient(minutes,actual.kind);
  const earlier=indoor?at(seed,Math.max(0,minutes-120),scene):actual;
  const local=localClimate(actual,earlier,light,scene,controls);
  return {actual,local,indoor,light};
 }
 function visualAt(seed,minutes,scene,options={}){
  const sample=environmentAt(seed,minutes,scene),actual=sample.actual,p=profileFor(scene),kind=options.kind;
  const visible={...actual};
  if(kind&&kinds[kind]){
   const k=kinds[kind],c=climate(seed,minutes,kind);
   Object.assign(visible,{snow:0,overcast:0},k,c,{kind,temperature:(kind==='blizzard'?-6:kind==='snow'?-2:Math.max(6,c.temperature))+p.temp,wind:k.wind*p.wind,rain:k.rain*p.rain,snow:(k.snow||0)*p.snow,windDir:-1});
  }
  if(Number.isFinite(options.wind))visible.wind=clamp(options.wind,0,1);
  if(Number.isFinite(options.windDir))visible.windDir=clamp(options.windDir,-1,1);
  const lightMinute=Number.isFinite(options.lightMinute)?options.lightMinute:minutes;
  const light=ambient(lightMinute,visible.kind);
  return {...sample,visible,light};
 }
 // Compatibility entry point only; character environment owns all character exposure rules.
 function exposure(s,indoor,event){
  const core=window.DungeonCharacterEnvironmentV1;
  return core?core.advance(s,indoor,(seed,minute,scene,controls)=>environmentAt(seed??seedFor(s),minute,scene,controls).local,event,microControls(s)):s.weatherExposure;
 }
 // Existing fixed scenery is not subject to spawning rules. Future species may opt into snow.
 function plantSpawnAllowed(weather,plant={}){
  const kind=typeof weather==='string'?weather:weather?.kind;
  const cover=typeof weather==='object'?(weather?.snowCover||0):0;
  const winter=kind==='snow'||kind==='blizzard'||cover>=.15;
  if(Array.isArray(plant.allowedWeather)&&!plant.allowedWeather.includes(kind))return false;
  return !winter||plant.winterHardy===true;
 }
 // Gameplay thresholds use sustained wind, never momentary visual gusts.
 function wildlifeWindMode(kind,wind=0){
  const level=windLevel(wind);
  if(kind==='rabbit')return level>=5?'hide':level>=4?'shelter':level>=3?'alert':'normal';
  if(kind==='bird')return level>=4?'hide':level>=3?'perch':'normal';
  if(kind==='beetle')return level>=5?'hide':level>=3?'ground':'normal';
  if(kind==='butterfly')return level>=3?'hide':level>=2?'shelter':'normal';
  return 'normal';
 }
 function activity(kind,weather){
  const type=typeof weather==='string'?weather:weather?.kind,cover=typeof weather==='object'?(weather?.snowCover||0):0;
  const wind=typeof weather==='object'?(weather?.wind||0):0;
  if(kind==='rabbit'&&(type==='snow'||type==='blizzard'||cover>=.15))return false;
  if(type==='storm'||type==='blizzard'||type==='snow')return false;
  const mode=wildlifeWindMode(kind,wind);if(mode==='hide'||(kind==='butterfly'&&mode==='shelter'))return false;
  if(type==='rain')return kind==='beetle'||kind==='rabbit';
  if(type==='drizzle')return kind!=='butterfly';return true;
 }
 return {kinds,at,profiles,profileFor,isIndoor,seedFor,ambient,sceneFilter,microProfiles,microControls,localClimate,environmentAt,visualAt,bind,set,draw,drawGround,puddleLevel,season,climate,exposure,activity,wildlifeWindMode,unlockAudio,snowVelocity,snowStep,environmentStep,plantSpawnAllowed,windAt,windLevel,windLabel,gustAt,windVisual,waterFreezeStep,waterIceLabel,environment:()=>({...shown,behaviorWind:windOverride??target.wind??0})};
})();