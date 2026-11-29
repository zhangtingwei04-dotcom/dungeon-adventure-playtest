/* Original weather sound experiments, no sampled recordings. */
(function(root){'use strict';root.DungeonWeatherSoundsV2=(function makeWeatherV2(){
 const TAU=2*Math.PI,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const catalog=[
 ["rain-light-v2","細雨 V2",16,true,"不規則細雨、屋簷滴水與遠處雨幕"],
 ["rain-heavy-v2","大雨 V2",16,true,"密集雨滴、屋頂撞擊、遠近雨幕"],
 ["thunder-v2","雷鳴 V2",9,false,"瞬間爆響、多重延遲轟鳴及自然消散"]
 ].map(([id,name,duration,loop,description])=>Object.freeze({id,name,category:"天氣",duration,loop,description,source:"original-procedural",version:2,externalAssets:false}));
 function synth(id,{rate=24000,seed=20261129}={}){
 const item=catalog.find(x=>x.id===id);if(!item)throw Error("Unknown sound: "+id);
 rate=clamp(Math.floor(rate)||24000,8000,48000);
 let state=seed>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return (state+.5)/4294967296;},noise=()=>2*rand()-1;
 const coef=f=>1-Math.exp(-TAU*f/rate),n=Math.round(item.duration*rate),overlap=item.loop?Math.round(rate*.5):0,buf=new Float32Array(n+overlap);
 if(item.loop){
 const heavy=id==="rain-heavy-v2",length=buf.length/rate;
 // Independent Poisson arrivals model many small impacts, plus a few near drips.
 for(const layer of [{density:heavy?900:300,amp:heavy?.025:.021,flo:1000,fhi:5200,damp:110},{density:heavy?110:26,amp:heavy?.07:.055,flo:400,fhi:1700,damp:55},{density:heavy?14:5,amp:heavy?.10:.085,flo:260,fhi:950,damp:35}]){
 let t=-.15;while(t<length){t+=-Math.log(rand())/layer.density;const start=Math.floor(t*rate),freq=layer.flo+(layer.fhi-layer.flo)*rand(),decay=layer.damp*(.55+rand()),amp=layer.amp*(.25+rand()*.75),dur=Math.ceil(rate*Math.min(.16,6/decay));let band=0,slow=0;
 const a=coef(Math.min(6500,rate*.44)),b=coef(freq*.55),phase=rand()*TAU;
 for(let j=0;j<dur;j++){const k=start+j;const q=j/rate,w=noise();band+=a*(w-band);slow+=b*(band-slow);if(k>=0&&k<buf.length){const env=Math.min(1,q*2000)*Math.exp(-q*decay);buf[k]+=amp*env*(.77*(band-slow)+.23*Math.sin(phase+TAU*freq*q));}}
 }}
 // Distant, nonperiodic rain bed with independent frequency bands.
 let slow=0,mid=0,high=0,weather=0;const a=coef(170),b=coef(1450),c=coef(4600),d=coef(.65);
 for(let i=0;i<buf.length;i++){const w=noise();slow+=a*(w-slow);mid+=b*(w-mid);high+=c*(w-high);weather+=d*(w-weather);const gust=1+clamp(weather*9,-.22,.22);
 buf[i]+=gust*((heavy?.26:.14)*(mid-slow)+(heavy?.18:.12)*(high-mid)+(heavy?.13:.055)*slow);}
 // Loop seam: mix continuation into opening, then keep exactly 16 seconds.
 for(let i=0;i<overlap;i++){const u=i/overlap,a=Math.sin(u*Math.PI/2),b=Math.cos(u*Math.PI/2);buf[i]=buf[i]*a+buf[n+i]*b;}
 }else{
 // Model a branching discharge as correlated but distinct sound arrivals.
 const arrivals=[{t:.24,amp:1,decay:11,f:1800,attack:.007},{t:.36,amp:.57,decay:5.5,f:950,attack:.035}];
 for(let i=0;i<10;i++){const t=.6+i*.43+rand()*.40;arrivals.push({t,amp:(.65+rand()*.55)*Math.exp(-t*.40),decay:1.5+rand()*2.1,f:Math.max(100,820-t*110+rand()*180),attack:.07+rand()*.18});}
 for(const ev of arrivals){let lo=0,body=0,crackle=0,mod=0;const a=coef(70+ev.f*.04),b=coef(ev.f),c=coef(Math.min(3200,ev.f*2.4)),d=coef(7+rand()*12);const start=Math.floor(ev.t*rate);
 for(let i=start;i<buf.length;i++){const t=(i-start)/rate,env=(1-Math.exp(-t/ev.attack))*Math.exp(-t*ev.decay);if(t>.4&&env<.0005)break;const w=noise();lo+=a*(w-lo);body+=b*(w-body);crackle+=c*(w-crackle);mod+=d*(w-mod);const grain=clamp(.82+mod*3,.45,1.2);
 buf[i]+=ev.amp*env*grain*(.78*lo+.62*(body-lo)+.22*(crackle-body)*Math.exp(-t*8));}}
 // Quiet diffuse reflections; never repeat a discrete periodic pulse.
 for(const [seconds,weight] of [[.079,.16],[.163,.11],[.311,.08]]){const delay=Math.round(seconds*rate);for(let i=buf.length-1;i>=delay;i--)buf[i]+=buf[i-delay]*weight;}
 for(let i=0;i<buf.length;i++)buf[i]*=Math.min(1,(buf.length-1-i)/(rate*.6));
 }
 const samples=buf.slice(0,n);let peak=0,sum=0;for(const s of samples){peak=Math.max(peak,Math.abs(s));sum+=s*s;}
 const rms=Math.sqrt(sum/n),gain=item.loop?Math.min((id==="rain-heavy-v2"?.13:.075)/Math.max(rms,1e-8),.8/Math.max(peak,1e-8)):.82/Math.max(peak,1e-8);
 for(let i=0;i<n;i++)samples[i]=clamp(samples[i]*gain,-.85,.85);
 return {samples,rate,item};
 }
 return Object.freeze({version:"2.0.0",catalog:Object.freeze(catalog),synth});
})();})(typeof window!=='undefined'?window:globalThis);
