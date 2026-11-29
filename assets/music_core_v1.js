/* Original score: Morning Lantern / 晨間燈火. All notes and synthesis authored for this game. */
(function(root){'use strict';
 const rate=22050,beat=.50,bar=3,measures=16,duration=bar*measures;
 const chords=[[50,57,62,65],[46,53,58,62],[48,55,60,64],[53,60,65,69],[50,57,62,65],[43,50,55,58],[46,53,58,62],[45,52,57,64],[50,57,62,65],[53,60,65,69],[48,55,60,64],[43,50,55,58],[46,53,58,62],[48,55,60,65],[45,52,57,64],[50,57,62,65]];
 const melody=[
 [[0,69,1.4],[3,65,1.2]],[[1,67,1.3],[4,65,.8]],[[0,64,1.2],[3,67,1.4]],[[0,69,1.9],[5,72,.45]],
 [[0,74,1.4],[3,72,.9],[5,69,.45]],[[0,70,1.3],[4,67,.9]],[[0,65,1.6],[4,62,.8]],[[1,64,1.2],[4,69,1]],
 [[0,65,1.5],[4,69,.8]],[[0,72,1.6],[4,69,.9]],[[0,67,1.3],[3,64,1.2]],[[1,62,1.4],[4,67,.9]],
 [[0,70,1.3],[3,69,1.2]],[[0,67,1.2],[4,65,1]],[[0,64,1.5],[4,67,.8]],[[0,65,1.6],[4,62,.9]]
 ];
 const pitch=n=>440*Math.pow(2,(n-69)/12);
 function synth(){
  const pcm=new Float32Array(rate*duration);
  function note(start,midi,length,amp,voice){
   const f=pitch(midi),offset=Math.round(start*rate),n=Math.ceil(length*rate);
   for(let i=0;i<n;i++){
    const t=i/rate,phase=2*Math.PI*f*t;
    let env,wave;
    if(voice==='pad'){env=Math.min(1,t/.45)*Math.min(1,(length-t)/.6);wave=.78*Math.sin(phase)+.14*Math.sin(phase*2)+.08*Math.sin(phase*1.003);}
    else{env=Math.min(1,t/.014)*Math.exp(-t*(voice==='lead'?2.2:3.8))*Math.min(1,(length-t)/.16);wave=.72*Math.sin(phase)+.21*Math.sin(phase*2)*Math.exp(-t*5)+.07*Math.sin(phase*3)*Math.exp(-t*8);}
    pcm[(offset+i)%pcm.length]+=amp*env*wave;
   }
  }
  chords.forEach((c,i)=>{
   const start=i*bar;
   note(start,c[0]-12,3.25,.085,'pad');note(start,c[1],3.25,.035,'pad');note(start,c[2],3.25,.024,'pad');
   [0,1,2,1,3,2].forEach((j,k)=>note(start+k*beat,c[j]+12,1.15,k===0?.062:.044,'harp'));
   melody[i].forEach(([at,p,len])=>{note(start+at*beat,p,len+.35,.092,'lead');note(start+at*beat+.23,p,len+.3,.012,'lead');});
  });
  return {pcm,rate,duration};
 }
 const key='dungeon_bgm_settings_v1';
 const policy=root.DungeonAudioCoreV1;
 let settings={enabled:true,volume:policy.levels.music},ctx=null,source=null,gain=null,buffer=null;
 try{const v=JSON.parse(root.localStorage.getItem(key)||'null');if(v&&typeof v.enabled==='boolean')settings.enabled=v.enabled;if(Number.isFinite(v?.volume))settings.volume=Math.max(0,Math.min(1,v.volume));}catch{}
 const gate=policy.channel({enabled:settings.enabled,volume:settings.volume,onStop:()=>stop()});
 function persist(){try{root.localStorage.setItem(key,JSON.stringify(settings));}catch{}}
 function stop(){if(!source)return;const old=source,oldGain=gain;source=null;gain=null;try{oldGain.gain.cancelScheduledValues(ctx.currentTime);oldGain.gain.setTargetAtTime(0,ctx.currentTime,.06);old.stop(ctx.currentTime+.25);}catch{}}
 function updateGain(){if(gain){gain.gain.cancelScheduledValues(ctx.currentTime);gain.gain.setTargetAtTime(gate.gain(1),ctx.currentTime,.09);}}
 async function unlock(){
  const token=gate.begin();if(token===null)return false;
  try{
   const AC=root.AudioContext||root.webkitAudioContext;if(!AC)return false;
   ctx??=new AC();if(ctx.state!=='running')await ctx.resume();
   if(!gate.valid(token)||ctx.state!=='running')return false;
   if(source)return true;
   if(!buffer){const a=synth();buffer=ctx.createBuffer(1,a.pcm.length,a.rate);buffer.copyToChannel(a.pcm,0);}
   source=ctx.createBufferSource();gain=ctx.createGain();source.buffer=buffer;source.loop=true;gain.gain.value=0;
   source.connect(gain);gain.connect(ctx.destination);const old=source,oldGain=gain;
   old.onended=()=>{old.disconnect();oldGain.disconnect();if(source===old){source=null;gain=null;}};
   source.start();updateGain();return true;
  }catch(e){stop();console.warn('BGM unavailable',e);return false;}
 }
 function setEnabled(v){settings.enabled=!!v;gate.setEnabled(settings.enabled);persist();if(settings.enabled)void unlock();else stop();}
 function setVolume(v){settings.volume=policy.clamp(Number(v)||0);gate.setVolume(settings.volume);persist();updateGain();}
 root.document.addEventListener('visibilitychange',()=>{if(root.document.hidden){gate.invalidate();if(ctx?.state==='running')void ctx.suspend().catch(()=>{});}});
 root.addEventListener('pagehide',gate.invalidate);
 root.DungeonMusicV1=Object.freeze({synth,unlock,setEnabled,setVolume,settings:()=>({...settings}),title:'晨間燈火',duration});
})(window);
