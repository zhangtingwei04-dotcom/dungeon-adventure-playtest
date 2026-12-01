(function (root) {
  'use strict';

  const files = {
    'door-open': 'door-open-recording-preview.mp3',
    'door-close': 'door-close-recording-preview.mp3',
    'wardrobe-open': 'wardrobe-open-recording-preview.mp3',
    'wardrobe-close': 'wardrobe-close-recording-preview.wav'
  };
  const buffers = new Map();
  const pending = new Map();
  const active = new Map();
  let context;
  const policy=root.DungeonAudioCoreV1,gate=policy.channel({onStop:()=>stopAll()});

  function curtainSamples(short) {
    const rate = 24000;
    const duration = short ? .38 : .64;
    const samples = new Float32Array(Math.round(rate * duration));
    let state = short ? 20261130 : 20261129;
    let low = 0;
    let middle = 0;
    for (let i = 0; i < samples.length; i++) {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      const noise = state / 2147483648 - 1;
      low += .045 * (noise - low);
      middle += .31 * (noise - middle);
      const t = i / (samples.length - 1);
      const envelope = Math.sin(Math.PI * t) ** 1.4;
      const folds = .70 + .18 * Math.sin(2 * Math.PI * (2.1 * t + t * t));
      samples[i] = .31 * (middle - low) * envelope * folds;
    }
    return { samples, rate };
  }

  // Original synthesis: folded cloth friction plus subtle curtain-ring chatter.
  // Keep duration in sync with the washroom presentation adapter.
  function stallCurtainSamples(open) {
    const rate=24000,duration=open?1:1.1,samples=new Float32Array(Math.round(rate*duration));
    let seed=open?73193:91631,low=0,mid=0;
    const rings=open?[.10,.27,.44,.60,.77]:[.12,.30,.48,.66,.84];
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const noise=seed/2147483648-1;
      low+=.045*(noise-low);mid+=.25*(noise-mid);
      const t=i/rate,u=t/duration,env=Math.sin(Math.PI*u)**1.2;
      const fold=.76+.20*Math.sin(2*Math.PI*(3.2*u+1.4*u*u));
      let ring=0;
      for(let j=0;j<rings.length;j++){
        const age=t-rings[j]*duration;
        if(age>=0&&age<.095){
          const attack=Math.min(1,age/.004),decay=Math.exp(-age*49);
          ring+=attack*decay*(.012*Math.sin(2*Math.PI*(1030+j*87)*age)+.008*Math.sin(2*Math.PI*(1580+j*61)*age)+.021*(noise-mid));
        }
      }
      samples[i]=(.53*(mid-low)+.13*low)*env*fold+ring*env;
    }
    return {samples,rate};
  }

  // Original, short material sounds; intentionally softer than door and water audio.
  const lifeProfiles=Object.freeze({
    'lamp-on':{duration:.21,seed:21,kind:'metal',amp:.17},
    'lamp-off':{duration:.25,seed:27,kind:'metal',amp:.13},
    'desk-lamp-on':{duration:.20,seed:35,kind:'metal',amp:.12},
    'desk-lamp-off':{duration:.24,seed:41,kind:'metal',amp:.10},
    'cloth-take':{duration:.53,seed:51,kind:'cloth',amp:.21},
    'cloth-store':{duration:.53,seed:57,kind:'cloth',amp:.23},
    'shoes-take':{duration:.52,seed:63,kind:'leather',amp:.23},
    'shoes-store':{duration:.55,seed:69,kind:'leather',amp:.25},
    'bag-take':{duration:.73,seed:75,kind:'leather',amp:.24},
    'bag-store':{duration:.92,seed:81,kind:'leather',amp:.27},
    'drawer-open':{duration:.38,seed:87,kind:'wood',amp:.25},
    'drawer-close':{duration:.42,seed:93,kind:'wood',amp:.25},
    'mirror-wipe':{duration:.9,seed:99,kind:'glass',amp:.16},
    'bed-make':{duration:.62,seed:105,kind:'cloth',amp:.23}
  });
  function lifeSamples(id){
    const p=lifeProfiles[id];if(!p)throw Error('Unknown life sound '+id);
    const rate=24000,samples=new Float32Array(Math.round(p.duration*rate));
    let seed=p.seed,low=0,mid=0;
    for(let i=0;i<samples.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const n=seed/2147483648-1,t=i/rate,u=t/p.duration;
      low+=.05*(n-low);mid+=.29*(n-mid);
      const env=Math.sin(Math.PI*u)**1.25,fold=.68+.32*Math.sin(2*Math.PI*(2.6*u+.6*u*u));
      let v=0;
      if(p.kind==='metal'){
        const d=Math.max(0,t-.025),tap=t>.025?Math.min(1,d/.002)*Math.exp(-d*42):0;
        v=tap*(.35*(n-mid)+.28*Math.sin(2*Math.PI*790*d)+.17*Math.sin(2*Math.PI*1240*d));
      }else if(p.kind==='cloth'){
        v=(mid-low)*env*fold*.85+low*env*.28;
      }else if(p.kind==='leather'){
        const at=id.endsWith('store')?p.duration*.72:p.duration*.13,d=t-at;
        const impact=d>0?Math.min(1,d/.006)*Math.exp(-d*32)*(.55*Math.sin(2*Math.PI*105*d)+.35*low):0;
        v=(.65*(mid-low)+.44*low)*env*fold+impact*.7;
      }else if(p.kind==='wood'){
        const at=id.endsWith('close')?p.duration*.82:p.duration*.12,d=t-at;
        const impact=d>0?Math.min(1,d/.004)*Math.exp(-d*36)*(.53*Math.sin(2*Math.PI*160*d)+.4*(n-mid)):0;
        v=(.58*low+.55*(mid-low))*env*fold+impact*.55;
      }else{
        const friction=.75+.25*Math.sin(2*Math.PI*3.1*u);
        v=(.65*(mid-low)+.15*(n-mid))*env*friction;
      }
      samples[i]=p.amp*v*Math.min(1,t/.008,(p.duration-t)/.018);
    }
    return {samples,rate};
  }
  function getBuffer(id) {
    if (!buffers.has(id)) {
      const filename = files[id];
      const work = filename ? fetch('assets/audio/' + filename)
        .then(response => {
          if (!response.ok) throw new Error('Furniture audio unavailable');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes)) : Promise.resolve().then(() => {
        const clip = Object.hasOwn(lifeProfiles,id)?lifeSamples(id):id.startsWith('movement-')
          ? root.DungeonMovementAudioV1.synth(id.slice(9))
          : id.startsWith('stall-curtain-')
          ? stallCurtainSamples(id==='stall-curtain-open')
          : id.startsWith('curtain-')
          ? curtainSamples(id === 'curtain-short') : root.DungeonFurnitureSoundsV4.synth(id + '-v4');
        const buffer = context.createBuffer(1, clip.samples.length, clip.rate);
        buffer.copyToChannel(clip.samples, 0);
        return buffer;
      });
      buffers.set(id, work);
      work.catch(() => buffers.delete(id));
    }
    return buffers.get(id);
  }

  function stop(item) {
    pending.delete(item);
    const previous = active.get(item);
    if (!previous) return;
    active.delete(item);
    const now = context.currentTime;
    previous.gain.gain.setTargetAtTime(0, now, .012);
    previous.source.stop(now + .05);
  }

  function stopAll() {
    for (const item of new Set([...pending.keys(), ...active.keys()])) stop(item);
  }

  function unlock() {
    const AudioContext = root.AudioContext || root.webkitAudioContext;
    if (!AudioContext) return Promise.resolve(false);
    try {
      context ??= new AudioContext();
      for (const id of Object.keys(files)) getBuffer(id).catch(() => {});
      return (context.state === 'running' ? Promise.resolve() : context.resume()).then(() => true, () => false);
    } catch {
      return Promise.resolve(false);
    }
  }

  async function playClip(item, id) {
    const epoch=gate.begin();if(epoch===null)return;
    stop(item);
    const token = Symbol();
    pending.set(item, token);
    try {
      if (!await unlock() || pending.get(item) !== token || !gate.valid(epoch)) return;
      const buffer = await getBuffer(id);
      if (pending.get(item) !== token || !gate.valid(epoch)) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = gate.gain(policy.levels.furniture);
      source.connect(gain);
      gain.connect(context.destination);
      source.onended = () => {
        if (active.get(item)?.source === source) active.delete(item);
        source.disconnect();
        gain.disconnect();
      };
      active.set(item, { source, gain });
      source.start();
    } catch (error) {
      console.warn('Unable to play furniture audition', error);
    } finally {
      if (pending.get(item) === token) pending.delete(item);
    }
  }

  function play(item, opened) {
    const id=item==='lamp'||item==='desk-lamp'?item+(opened?'-on':'-off'):item.startsWith('desk-drawer')?'drawer-'+(opened?'open':'close'):item+(opened?'-open':'-close');
    return playClip(item,id);
  }
  function playLife(id){if(!Object.hasOwn(lifeProfiles,id))return Promise.resolve(false);return playClip('life:'+id.split('-')[0],id);}

  function playCurtain(short) {
    return playClip('curtain', short ? 'curtain-short' : 'curtain-long');
  }

  function playStallCurtain(open){return playClip('stall-curtain',open?'stall-curtain-open':'stall-curtain-close');}
  function stopStallCurtain(){stop('stall-curtain');}

  function playMovement(kind) {
    return playClip('movement','movement-'+kind);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) gate.invalidate();
  });
  root.addEventListener('pagehide', gate.invalidate);
  root.DungeonRoomFurnitureAudioPreview = Object.freeze({ unlock, play, playCurtain, playStallCurtain, stopStallCurtain, playMovement, playLife, lifeSamples, lifeProfiles, stopAll, setEnabled:gate.setEnabled });
})(window);
