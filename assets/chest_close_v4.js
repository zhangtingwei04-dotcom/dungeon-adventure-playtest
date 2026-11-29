/* Original fitting and lid-contact synthesis. See docs/research/furniture-audio-v3.md. */
(function (root) {
  'use strict';
  const close = Object.freeze({
    id: 'chest-close-v4', name: '木箱關閉 V4', category: '家具', duration: .82,
    description: '先有輕微碰動，停頓一下才落蓋，餘震快速消退。',
    version: 4, review: 'accepted', loop: false, source: 'original-procedural', externalAssets: false
  });

  const open = Object.freeze({
    id: 'chest-open-v4', name: '木箱開啟 V4', category: '家具', duration: 1.32,
    description: '先有輕微木響，接著短促扣聲，掀蓋時帶出幾次較細的摩擦聲。',
    version: 4, review: 'accepted', loop: false, source: 'original-procedural', externalAssets: false
  });
  const wardrobeClose = Object.freeze({
    id: 'wardrobe-close-v4', name: '衣櫃關閉 V4', category: '家具', duration: .60,
    description: '門板先輕擦轉動，再短促碰合，隨後有一聲更輕、更低的櫃體回響。',
    version: 4, review: 'pending', loop: false, source: 'original-procedural', externalAssets: false
  });
  const catalog = Object.freeze([close, open, wardrobeClose]);

  function synth(id, { rate = 24000, seed = 20261129 } = {}) {
    const item = catalog.find(sound => sound.id === id);
    if (!item) throw new Error('Unknown chest sound ' + id);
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
        if (frequency + bandwidth / 2 >= rate / 2) continue;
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

    if (item === close) {
      contact(.085, .085, [[150,100,1],[260,150,.35],[570,260,.17]], .023);
      contact(.475, 1, [[155,110,.5],[395,95,1],[645,155,.77],[990,370,.36],[2300,900,.28]], .028);
      contact(.495, .34, [[141,105,.66],[421,135,1],[710,235,.56]], .036);
      contact(.527, .12, [[155,125,.65],[390,120,1],[620,220,.68]], .049);
    } else if (item === open) {
      const wood = [[150,100,1],[260,150,.35],[570,260,.17]];
      const latch = [[990,370,1],[1900,630,.84],[3100,930,.59],[4850,1400,.85]];
      const rub = [[545,110,.83],[925,160,.48],[1700,530,.28]];
      contact(.115, .09, wood, .030);
      contact(.375, .84, latch, .010);
      contact(.398, .30, latch, .016);
      contact(.585, .065, rub, .024);
      contact(.802, .42, latch, .012);
      contact(.882, .26, latch, .017);
      contact(.935, .35, latch, .012);
      contact(1.008, .18, rub, .024);
      contact(1.135, .18, wood, .027);
    } else {
      contact(.051, .036, [[265,175,.7],[555,360,.48]], .038);
      contact(.119, .047, [[310,135,.72],[645,335,.53]], .042);
      contact(.189, .049, [[285,145,.61],[590,310,.41]], .035);
      contact(.249, .066, [[260,150,.8],[530,290,.32]], .021);
      contact(.310, 1, [[105,95,.28],[440,185,.40],[820,360,.38],
        [2210,920,1.28],[2650,1120,1.14],[4200,1400,.62]], .012);
      contact(.324, .34, [[220,125,.59],[595,220,.91],[1170,390,.48]], .019);
      contact(.377, .083, [[105,83,.84],[225,124,.34],[720,270,.27]], .036);
    }

    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const level = item === close ? .62 : item === open ? .35 : .43;
    for (let i = 0; i < samples.length; i++) {
      const fade = Math.min(1, (samples.length - 1 - i) / (.023 * rate));
      samples[i] *= fade * level / Math.max(peak, 1e-8);
    }
    return { samples, rate, item };
  }

  root.DungeonFurnitureSoundsV4 = Object.freeze({ catalog, synth });
})(typeof window !== 'undefined' ? window : globalThis);
