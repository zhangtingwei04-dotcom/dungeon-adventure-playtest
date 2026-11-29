/* Original furniture synthesis. Measurements and provenance: docs/research/furniture-audio-v3.md. */
(function (root) {
  'use strict';

  // Contact tuples are time, strength, and material.
  const designs = [
    ['door-open', '木門開啟', 1.36, '門閂先鬆開，承重鉸鏈分段摩擦，尾段木板輕震。',
      [[.025,.21,'latch'],[.089,.16,'door'],[.99,.09,'door']],
      [[.19,.28,.27,170],[.46,.43,.34,345],[.88,.19,.18,205]]],
    ['door-close', '木門關閉', 1.16, '低沉的門板先撞門框，扣件緊接著入位。',
      [[.64,.62,'door'],[.662,.21,'door'],[.685,.25,'latch'],[.717,.1,'latch']],
      [[.04,.24,.18,164],[.26,.31,.24,285]]],
    ['wardrobe-open', '衣櫃開啟', 1.35, '輕碰釋放門板，櫃內有低鳴，鉸鏈短暫卡動。',
      [[.035,.18,'panel'],[.097,.09,'trim'],[.99,.11,'panel']],
      [[.14,.27,.15,110],[.42,.32,.19,205],[.76,.14,.09,175]]],
    ['wardrobe-close', '衣櫃關閉', .86, '輕薄門板碰合，短促扣聲相隔約 70 毫秒。',
      [[.44,.46,'trim'],[.46,.21,'panel'],[.51,.26,'trim']],
      [[.10,.22,.09,290]]],
    ['chest-open', '木箱開啟', 1.52, '箱扣抬起有數次細響，掀蓋摩擦，尾段輕碰。',
      [[.035,.24,'latch'],[.19,.14,'trim'],[.41,.11,'box'],[.88,.13,'latch'],[1.16,.2,'trim']],
      [[.43,.39,.24,510],[.86,.23,.15,395]]],
    ['chest-close', '木箱關閉', 1.08, '箱蓋落座後有短促低中頻共振，隨後輕觸箱體。',
      [[.48,.66,'box'],[.496,.22,'box'],[.515,.10,'trim'],[.87,.12,'box']],
      [[.105,.28,.1,330]]]
  ];
  const materials = {
    door: { modes: [[83,15,.8],[166,23,1],[305,30,.85],[398,38,.48],[780,60,.29]], cutoff: 880, grit: .37 },
    panel: { modes: [[92,19,.8],[155,27,.72],[277,37,.65],[560,54,.36]], cutoff: 1000, grit: .41 },
    box: { modes: [[147,24,.78],[257,32,.55],[399,32,1],[618,51,.63],[1033,70,.25]], cutoff: 930, grit: .48 },
    trim: { modes: [[225,43,.62],[475,52,.58],[930,78,.45],[2430,154,.49]], cutoff: 3600, grit: .88 },
    latch: { modes: [[570,51,.33],[1260,85,.62],[2550,138,.74],[4190,224,.45]], cutoff: 5600, grit: 1.02 }
  };
  const catalog = Object.freeze(designs.map(([base, name, duration, description]) =>
    Object.freeze({ id: base + '-v3', name: name + ' V3', category: '家具', duration,
      description, version: 3, loop: false, source: 'original-procedural', externalAssets: false })
  ));

  function synth(id, { rate = 24000, seed = 20261129 } = {}) {
    const index = catalog.findIndex(item => item.id === id);
    if (index < 0) throw new Error('Unknown furniture sound ' + id);
    const item = catalog[index];
    const [, , , , contacts, friction] = designs[index];
    rate = Math.max(8000, Math.min(48000, Math.floor(rate) || 24000));
    const samples = new Float32Array(Math.round(rate * item.duration));
    const tau = 2 * Math.PI;
    let state = (seed ^ Math.imul(index + 1, 2654435761)) >>> 0;
    function random() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }

    function strike(time, strength, material) {
      const start = Math.round(time * rate);
      const count = Math.min(samples.length - start, Math.ceil(rate * .25));
      const coefficient = 1 - Math.exp(-tau * material.cutoff / rate);
      let low = 0;
      for (let i = 0; i < count; i++) {
        const t = i / rate;
        low += coefficient * (2 * random() - 1 - low);
        samples[start + i] += strength * material.grit * low *
          Math.min(1, t * 4300) * Math.exp(-t * 165);
      }
      for (const [frequency, decay, amplitude] of material.modes) {
        const f = frequency * (.97 + .06 * random());
        if (f >= rate * .46) continue;
        for (let i = 0; i < count; i++) {
          const t = i / rate;
          samples[start + i] += strength * .44 * amplitude * Math.sin(tau * f * t) *
            Math.min(1, t * 1900) * Math.exp(-t * decay);
        }
      }
    }

    function rub(start, duration, strength, frequency) {
      let position = start;
      const skew = random() * 2 - 1;
      while (position < start + duration) {
        const progress = (position - start) / duration;
        const pressure = Math.sin(Math.PI * progress);
        position += (.006 + .032 * random()) / (.55 + pressure);
        if (position >= start + duration) break;
        const f = frequency * (.92 + .18 * pressure + skew * progress * .25 + .13 * random());
        strike(position, strength * pressure * (.08 + .18 * random()), {
          modes: [[f, 57, .8], [f * 2.04, 86, .38], [f * 3.11, 122, .17]],
          cutoff: 1050 + f * 1.6,
          grit: .86
        });
      }
    }

    for (const [time, strength, material] of contacts) {
      strike(time + .005 * random(), strength * (.94 + .12 * random()), materials[material]);
    }
    for (const segment of friction) rub(...segment);

    // Short, low-pass reflections represent an interior room.
    for (const [delay, gain] of [[.013,.105],[.031,.062],[.057,.027]]) {
      const offset = Math.round(rate * delay);
      for (let i = samples.length - 1; i > offset; i--) {
        samples[i] += gain * (.65 * samples[i - offset] + .35 * samples[i - offset - 1]);
      }
    }
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.min(1, i / (.008 * rate), (samples.length - 1 - i) / (.032 * rate));
      samples[i] = .84 * Math.tanh(samples[i] * 1.24) * fade;
    }
    return { samples, rate, item };
  }

  root.DungeonFurnitureSoundsV3 = Object.freeze({ version: '3.0.0', catalog, synth });
})(typeof window !== 'undefined' ? window : globalThis);
