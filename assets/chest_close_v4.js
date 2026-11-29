/* Original fitting and lid-contact synthesis. See docs/research/furniture-audio-v3.md. */
(function (root) {
  'use strict';
  const item = Object.freeze({
    id: 'chest-close-v4', name: '木箱關閉 V4', category: '家具', duration: .82,
    description: '先有輕微碰動，停頓一下才落蓋，餘震快速消退。',
    version: 4, loop: false, source: 'original-procedural', externalAssets: false
  });

  function synth(id, { rate = 24000, seed = 20261129 } = {}) {
    if (id !== item.id) throw new Error('Unknown chest sound ' + id);
    rate = Math.max(8000, Math.min(48000, Math.floor(rate) || 24000));
    let state = seed >>> 0;
    const samples = new Float32Array(Math.round(rate * item.duration));
    function noise() {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
      return state / 2147483648 - 1;
    }
    function contact(time, gain, bands, tail) {
      const start = Math.round(time * rate);
      const count = Math.min(samples.length - start, Math.round(tail * 5 * rate));
      for (const [frequency, bandwidth, weight] of bands) {
        const angle = 2 * Math.PI * frequency / rate;
        const radius = Math.exp(-Math.PI * bandwidth / rate);
        const a = 2 * radius * Math.cos(angle);
        const b = -radius * radius;
        let previous = 0;
        let older = 0;
        for (let i = 0; i < count; i++) {
          const t = i / rate;
          const y = (1 - radius) * noise() + a * previous + b * older;
          older = previous;
          previous = y;
          samples[start + i] += y * gain * weight *
            (1 - Math.exp(-t / .0015)) * Math.exp(-t / tail);
        }
      }
    }

    contact(.085, .085, [[150,100,1],[260,150,.35],[570,260,.17]], .023);
    contact(.475, 1, [[155,110,.5],[395,95,1],[645,155,.77],[990,370,.36],[2300,900,.28]], .028);
    contact(.495, .34, [[141,105,.66],[421,135,1],[710,235,.56]], .036);
    contact(.527, .12, [[155,125,.65],[390,120,1],[620,220,.68]], .049);

    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.min(1, (samples.length - 1 - i) / (.023 * rate));
      samples[i] *= fade * .62 / Math.max(peak, 1e-8);
    }
    return { samples, rate, item };
  }

  root.DungeonChestCloseV4 = Object.freeze({ catalog: Object.freeze([item]), synth });
})(typeof window !== 'undefined' ? window : globalThis);
