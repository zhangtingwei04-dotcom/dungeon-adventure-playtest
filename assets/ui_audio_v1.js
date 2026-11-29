/* Short original UI feedback, independent of BGM, one reused audio context. */
(function(root){'use strict';
 let ctx=null,buffers={},last=-Infinity;
 const active=new Set(),policy=root.DungeonAudioCoreV1,gate=policy.channel({onStop:()=>{for(const src of active){try{src.stop();}catch{}}active.clear();}});
 function synth(kind='click',rate=22050){
  if(kind==='lock'){
   const pcm=new Float32Array(Math.ceil(rate*.17));let seed=38121;
   for(let i=0;i<pcm.length;i++){const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=seed/4294967296*2-1;
    let y=0;for(const [at,amp] of [[0,.12],[.065,.19]]){const d=t-at;if(d<0)continue;const e=Math.min(1,d/.002)*Math.exp(-d/.014);y+=amp*e*(.42*Math.sin(2*Math.PI*940*d)+.26*Math.sin(2*Math.PI*1580*d)+.32*n*Math.exp(-d/.009));}
    pcm[i]=y*Math.min(1,(.17-t)/.012);
   }return pcm;
  }
  // A dry wooden tap: irregular impact noise and quickly damped, inharmonic body resonances.
  const duration=kind==='select'?.095:.078,pcm=new Float32Array(Math.ceil(rate*duration));
  let seed=kind==='select'?82917:9271,low=0,slow=0;
  const modes=kind==='select'?[[255,.105,.024],[427,.065,.014],[783,.032,.008]]:[[205,.12,.022],[361,.075,.012],[649,.035,.007]];
  for(let i=0;i<pcm.length;i++){
   const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/4294967296*2-1;low+=.24*(noise-low);slow+=.055*(low-slow);
   const attack=Math.min(1,t/.0015),end=Math.max(0,Math.min(1,(duration-t)/.012));
   const impact=.25*(low-slow)*Math.exp(-t/.006)+.07*slow*Math.exp(-t/.014);
   let body=0;for(const [f,a,d] of modes)body+=a*Math.sin(2*Math.PI*f*t)*Math.exp(-t/d);
   pcm[i]=attack*end*(impact+body);
  }return pcm;
 }
 function unlock(){
  try{const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return Promise.resolve(false);ctx??=new AC();return ctx.state==='running'?Promise.resolve(true):ctx.resume().then(()=>ctx.state==='running').catch(()=>false);}catch{return Promise.resolve(false);}
 }
 async function play(kind='click'){
  const now=root.performance.now(),token=gate.begin();if(token===null||now-last<65)return false;last=now;
  if(!await unlock()||!gate.valid(token)||root.performance.now()-now>200)return false;
  try{if(!buffers[kind]){const pcm=synth(kind);const b=ctx.createBuffer(1,pcm.length,22050);b.copyToChannel(pcm,0);buffers[kind]=b;}
   const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[kind];gain.gain.value=gate.gain(policy.levels.ui);src.connect(gain);gain.connect(ctx.destination);src.onended=()=>{active.delete(src);src.disconnect();gain.disconnect();};src.start();active.add(src);return true;
  }catch{return false;}
 }
 root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden)gate.invalidate();});
 root.addEventListener('pagehide',gate.invalidate);
 root.DungeonUIAudioV1=Object.freeze({unlock,play,synth,setEnabled:gate.setEnabled});
})(window);