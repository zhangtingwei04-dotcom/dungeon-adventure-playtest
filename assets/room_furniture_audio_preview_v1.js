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

  function getBuffer(id) {
    if (!buffers.has(id)) {
      const filename = files[id];
      const work = filename ? fetch('assets/audio/' + filename)
        .then(response => {
          if (!response.ok) throw new Error('Furniture audio unavailable');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes)) : Promise.resolve().then(() => {
        const clip = id.startsWith('movement-')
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
    return playClip(item, item + (opened ? '-open' : '-close'));
  }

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
  root.DungeonRoomFurnitureAudioPreview = Object.freeze({ unlock, play, playCurtain, playStallCurtain, stopStallCurtain, playMovement, stopAll, setEnabled:gate.setEnabled });
})(window);
