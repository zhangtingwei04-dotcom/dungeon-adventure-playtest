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

  function getBuffer(id) {
    if (!buffers.has(id)) {
      const filename = files[id];
      const work = filename ? fetch('assets/audio/' + filename)
        .then(response => {
          if (!response.ok) throw new Error('Furniture audio unavailable');
          return response.arrayBuffer();
        })
        .then(bytes => context.decodeAudioData(bytes)) : Promise.resolve().then(() => {
        const clip = root.DungeonFurnitureSoundsV4.synth(id + '-v4');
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

  async function play(item, opened) {
    if (document.hidden) return;
    stop(item);
    const token = Symbol();
    pending.set(item, token);
    try {
      if (!await unlock() || pending.get(item) !== token || document.hidden) return;
      const buffer = await getBuffer(item + (opened ? '-open' : '-close'));
      if (pending.get(item) !== token || document.hidden) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = .65;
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

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopAll();
  });
  root.addEventListener('pagehide', stopAll);
  root.DungeonRoomFurnitureAudioPreview = Object.freeze({ unlock, play, stopAll });
})(window);
