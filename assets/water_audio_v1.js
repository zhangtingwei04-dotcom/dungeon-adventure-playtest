/* Original procedural water sound. No external recordings or gameplay mutations. */
(function(root){'use strict';
function create({volume=.42,enabled=true,hidden=()=>!!root.document?.hidden,contextFactory=()=>{const C=root.AudioContext||root.webkitAudioContext;return C?new C():null;}}={}){
 let ctx=null,buffer=null,showerBuffer=null,loop=null,master=null,flow=null,count=0,epoch=0,closed=false,clicks=new Set(),profile='basin';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));let level=Number.isFinite(volume)?clamp(volume,0,1):.42;
 function ramp(param,value,t=.08){const now=ctx.currentTime;param.cancelScheduledValues(now);param.setTargetAtTime(value,now,t);}
 function prepare(){if(ctx)return true;ctx=contextFactory();if(!ctx)return false;
  master=ctx.createGain();master.gain.value=level;master.connect(ctx.destination);flow=ctx.createGain();flow.gain.value=0;flow.connect(master);
  const n=Math.floor(ctx.sampleRate*2.8);buffer=ctx.createBuffer(1,n,ctx.sampleRate);const a=buffer.getChannelData(0);let low=0,mid=0;for(let i=0;i<n;i++){const white=Math.random()*2-1;low=low*.94+white*.06;mid=mid*.62+white*.38;a[i]=(mid-low)*.75+white*.075;}const seam=Math.min(512,n>>2);for(let i=0;i<seam;i++){const t=i/seam;a[n-seam+i]=a[n-seam+i]*(1-t)+a[i]*t;}return true;}
 // Original shower spray with randomized individual water impacts.
 function makeShower(){
  const rate=ctx.sampleRate,n=Math.floor(rate*5.2),b=ctx.createBuffer(1,n,rate),a=b.getChannelData(0);
  let fast=0,slow=0,drift=0;
  for(let i=0;i<n;i++){const w=Math.random()*2-1;fast+=.24*(w-fast);slow+=.045*(w-slow);drift+=.00035*(Math.random()*2-1-drift);a[i]=(.28*(fast-slow)+.055*(w-fast))*(.92+drift*3);}
  for(let t=0;t<n;){t+=Math.max(1,Math.round(-Math.log(Math.max(1e-7,Math.random()))*rate/410));
   const duration=.009+Math.random()*.033,span=Math.floor(duration*rate),amp=.04+Math.pow(Math.random(),2)*.19,freq=650+Math.random()*2300,decay=4.5/duration;let lp=0;
   for(let j=0;j<span;j++){const sec=j/rate,w=Math.random()*2-1;lp+=.38*(w-lp);const env=Math.min(1,sec/.0016)*Math.exp(-sec*decay);a[(t+j)%n]+=amp*env*(.75*(w-lp)+.25*Math.sin(2*Math.PI*freq*sec*(1-.3*sec/duration)));}
  }
  const dry=new Float32Array(a),d1=Math.round(rate*.019),d2=Math.round(rate*.037);
  for(let i=0;i<n;i++)a[i]=Math.max(-.9,Math.min(.9,a[i]+.13*dry[(i+n-d1)%n]+.07*dry[(i+n-d2)%n]));
  const seam=Math.min(1024,n>>2);for(let i=0;i<seam;i++){const t=i/seam;a[n-seam+i]=a[n-seam+i]*(1-t)+a[i]*t;}
  return b;
 }
 function stopLoop(){if(!loop)return;const node=loop;loop=null;try{node.stop();node.disconnect();}catch{}}
 function target(){if(!ctx||ctx.state!=='running'||!enabled||hidden()||closed)return;if(count>0){if(!loop){loop=ctx.createBufferSource();loop.buffer=profile==='bath'?(showerBuffer||(showerBuffer=makeShower())):buffer;loop.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=profile==='bath'?5600:2600;filter.Q.value=.2;let spread=null;if(profile==='bath'){spread=ctx.createBiquadFilter();spread.type='highpass';spread.frequency.value=280;spread.Q.value=.4;loop.connect(spread);spread.connect(filter);}else loop.connect(filter);filter.connect(flow);loop.onended=()=>{try{spread?.disconnect();filter.disconnect();}catch{}};loop.start();}ramp(flow.gain,(profile==='bath'?.9:.48)*Math.sqrt(count/3));}else{ramp(flow.gain,0,.045);if(loop){const node=loop;loop=null;try{node.stop(ctx.currentTime+.25);}catch{}}}}
 async function unlock(){if(closed||!enabled||hidden())return false;const token=epoch;try{if(!prepare())return false;if(ctx.state!=='running')await ctx.resume();if(token!==epoch||closed||hidden()||!enabled)return false;target();return ctx.state==='running';}catch{return false;}}
 function click(open){if(!ctx||ctx.state!=='running'||!enabled||hidden()||closed)return;const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;o.type='sine';o.frequency.setValueAtTime(open?530:370,now);o.frequency.exponentialRampToValueAtTime(open?190:135,now+.045);g.gain.setValueAtTime(.045,now);g.gain.exponentialRampToValueAtTime(.0001,now+.085);o.connect(g);g.connect(master);clicks.add(o);o.onended=()=>{clicks.delete(o);try{o.disconnect();g.disconnect();}catch{}};o.start(now);o.stop(now+.09);}
 // Separate original, finite hygiene sounds. No recordings or continuing loops.
 const hygieneBuffers=new Map();
 function makeHygieneSound(kind){
  const rate=ctx.sampleRate,duration=kind==='brush'?2.35:1.65,n=Math.floor(rate*duration),b=ctx.createBuffer(1,n,rate),a=b.getChannelData(0);
  let low=0,mid=0,wet=0,phase=0;
  for(let i=0;i<n;i++){const t=i/rate,w=Math.random()*2-1;low+=.035*(w-low);mid+=.29*(w-mid);wet+=.012*(w-wet);let v=0;
   if(kind==='brush'){
    const beat=t*4.3+.04*Math.sin(t*5),f=beat-Math.floor(beat),stroke=Math.pow(Math.sin(Math.PI*f),1.5);
    const strength=.75+.25*Math.sin(Math.floor(beat)*1.71+1);v=(.54*(mid-low)+.16*(w-mid))*stroke*strength;
   }else{
    const swish=Math.pow(Math.abs(Math.sin(2*Math.PI*1.75*t+.4*Math.sin(t*8))),1.6);
    phase+=2*Math.PI*(115+100*swish+65*wet)/rate;
    const body=(.95*(mid-low)+.34*Math.sin(phase)*(low+.2*wet))*swish;
    const spit=t>1.22?Math.exp(-(t-1.22)*12)*Math.min(1,(t-1.22)*60)*(.48*(w-mid)+.65*(mid-low)):0;
    v=body*(t<1.22?1:Math.exp(-(t-1.22)*12))+spit;
   }
   a[i]=Math.max(-.95,Math.min(.95,v*Math.min(1,t/.025,(duration-t)/.045)));
  }return b;
 }
 function playHygiene(kind){
  if(!['brush','rinse'].includes(kind)||!ctx||ctx.state!=='running'||!enabled||hidden()||closed)return false;
  if(!hygieneBuffers.has(kind))hygieneBuffers.set(kind,makeHygieneSound(kind));
  const source=ctx.createBufferSource();source.buffer=hygieneBuffers.get(kind);const oralGain=ctx.createGain();oralGain.gain.value=kind==='brush'?.12:.10;source.connect(oralGain);oralGain.connect(master);clicks.add(source);
  source.onended=()=>{clicks.delete(source);try{source.disconnect();oralGain.disconnect();}catch{}};source.start();return true;
 }
 function setCount(n){if(!Number.isFinite(n))return;count=clamp(Math.round(n),0,3);target();}
 function stop(){epoch++;count=0;if(ctx&&flow){flow.gain.cancelScheduledValues(ctx.currentTime);flow.gain.setValueAtTime(0,ctx.currentTime);}stopLoop();for(const o of clicks){try{o.stop();}catch{}}clicks.clear();}
 function setEnabled(v){enabled=!!v;if(!enabled)stop();}
 function setVolume(v){if(!Number.isFinite(v))return;level=clamp(v,0,1);if(master)ramp(master.gain,level);}
 function destroy(){stop();closed=true;if(ctx)try{void ctx.close();}catch{}}
 function setProfile(value){const next=value==='bath'?'bath':'basin';if(next!==profile){stop();profile=next;}}
 return Object.freeze({unlock,click,playHygiene,setCount,setProfile,setEnabled,setVolume,stop,destroy,snapshot:()=>({count,enabled,volume:level,profile,running:!!loop})});
}
root.DungeonWaterAudioV1=Object.freeze({version:'1.3.1',create});
})(typeof window!=='undefined'?window:globalThis);