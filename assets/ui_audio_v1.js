/* Short original UI feedback, independent of BGM, one reused audio context. */
(function(root){'use strict';
 let ctx=null,buffers={},last=-Infinity;
 function synth(kind='click',rate=22050){
  const duration=kind==='select'?.11:.075,pcm=new Float32Array(Math.ceil(rate*duration));let seed=9271;
  for(let i=0;i<pcm.length;i++){const t=i/rate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const noise=seed/4294967296*2-1,f=kind==='select'?690:470;
   const env=Math.min(1,t/.004)*Math.exp(-t/(kind==='select'?.026:.017))*Math.min(1,(duration-t)/.012);
   pcm[i]=env*(.23*Math.sin(2*Math.PI*(f*t-600*t*t))+.065*Math.sin(2*Math.PI*f*2.02*t)+.045*noise*Math.exp(-t/.008));
  }return pcm;
 }
 function unlock(){
  try{const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return Promise.resolve(false);ctx??=new AC();return ctx.state==='running'?Promise.resolve(true):ctx.resume().then(()=>ctx.state==='running').catch(()=>false);}catch{return Promise.resolve(false);}
 }
 async function play(kind='click'){
  const now=root.performance.now();if(root.document.hidden||now-last<65)return false;last=now;
  if(!await unlock()||root.document.hidden||root.performance.now()-now>200)return false;
  try{if(!buffers[kind]){const pcm=synth(kind);const b=ctx.createBuffer(1,pcm.length,22050);b.copyToChannel(pcm,0);buffers[kind]=b;}
   const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[kind];gain.gain.value=.32;src.connect(gain);gain.connect(ctx.destination);src.onended=()=>{src.disconnect();gain.disconnect();};src.start();return true;
  }catch{return false;}
 }
 root.DungeonUIAudioV1=Object.freeze({unlock,play,synth});
})(window);