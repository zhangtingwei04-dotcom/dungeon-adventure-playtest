/* Original procedural water sound. No external recordings or gameplay mutations. */
(function(root){'use strict';
function create({volume=.42,enabled=true,hidden=()=>!!root.document?.hidden,contextFactory=()=>{const C=root.AudioContext||root.webkitAudioContext;return C?new C():null;}}={}){
 let ctx=null,buffer=null,loop=null,master=null,flow=null,count=0,epoch=0,closed=false,clicks=new Set(),profile='basin';
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));let level=Number.isFinite(volume)?clamp(volume,0,1):.42;
 function ramp(param,value,t=.08){const now=ctx.currentTime;param.cancelScheduledValues(now);param.setTargetAtTime(value,now,t);}
 function prepare(){if(ctx)return true;ctx=contextFactory();if(!ctx)return false;
  master=ctx.createGain();master.gain.value=level;master.connect(ctx.destination);flow=ctx.createGain();flow.gain.value=0;flow.connect(master);
  const n=Math.floor(ctx.sampleRate*2.8);buffer=ctx.createBuffer(1,n,ctx.sampleRate);const a=buffer.getChannelData(0);let low=0,mid=0;for(let i=0;i<n;i++){const white=Math.random()*2-1;low=low*.94+white*.06;mid=mid*.62+white*.38;a[i]=(mid-low)*.75+white*.075;}const seam=Math.min(512,n>>2);for(let i=0;i<seam;i++){const t=i/seam;a[n-seam+i]=a[n-seam+i]*(1-t)+a[i]*t;}return true;}
 function stopLoop(){if(!loop)return;const node=loop;loop=null;try{node.stop();node.disconnect();}catch{}}
 function target(){if(!ctx||ctx.state!=='running'||!enabled||hidden()||closed)return;if(count>0){if(!loop){loop=ctx.createBufferSource();loop.buffer=buffer;loop.loop=true;const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=profile==='bath'?4300:2600;filter.Q.value=.2;let spread=null;if(profile==='bath'){spread=ctx.createBiquadFilter();spread.type='highpass';spread.frequency.value=420;spread.Q.value=.4;loop.connect(spread);spread.connect(filter);}else loop.connect(filter);filter.connect(flow);loop.onended=()=>{try{spread?.disconnect();filter.disconnect();}catch{}};loop.start();}ramp(flow.gain,(profile==='bath'?.64:.48)*Math.sqrt(count/3));}else{ramp(flow.gain,0,.045);if(loop){const node=loop;loop=null;try{node.stop(ctx.currentTime+.25);}catch{}}}}
 async function unlock(){if(closed||!enabled||hidden())return false;const token=epoch;try{if(!prepare())return false;if(ctx.state!=='running')await ctx.resume();if(token!==epoch||closed||hidden()||!enabled)return false;target();return ctx.state==='running';}catch{return false;}}
 function click(open){if(!ctx||ctx.state!=='running'||!enabled||hidden()||closed)return;const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;o.type='sine';o.frequency.setValueAtTime(open?530:370,now);o.frequency.exponentialRampToValueAtTime(open?190:135,now+.045);g.gain.setValueAtTime(.045,now);g.gain.exponentialRampToValueAtTime(.0001,now+.085);o.connect(g);g.connect(master);clicks.add(o);o.onended=()=>{clicks.delete(o);try{o.disconnect();g.disconnect();}catch{}};o.start(now);o.stop(now+.09);}
 function setCount(n){if(!Number.isFinite(n))return;count=clamp(Math.round(n),0,3);target();}
 function stop(){epoch++;count=0;if(ctx&&flow){flow.gain.cancelScheduledValues(ctx.currentTime);flow.gain.setValueAtTime(0,ctx.currentTime);}stopLoop();for(const o of clicks){try{o.stop();}catch{}}clicks.clear();}
 function setEnabled(v){enabled=!!v;if(!enabled)stop();}
 function setVolume(v){if(!Number.isFinite(v))return;level=clamp(v,0,1);if(master)ramp(master.gain,level);}
 function destroy(){stop();closed=true;if(ctx)try{void ctx.close();}catch{}}
 function setProfile(value){const next=value==='bath'?'bath':'basin';if(next!==profile){stop();profile=next;}}
 return Object.freeze({unlock,click,setCount,setProfile,setEnabled,setVolume,stop,destroy,snapshot:()=>({count,enabled,volume:level,profile,running:!!loop})});
}
root.DungeonWaterAudioV1=Object.freeze({version:'1.1.0',create});
})(typeof window!=='undefined'?window:globalThis);