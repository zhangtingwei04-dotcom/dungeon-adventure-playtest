(function (root) {
  'use strict';

  // Pixel bounds refer to the 456 × 349 rental-room window sprite.
  // Keep the tree, roof peak, mullions, curtains and hanging plant out of the sky pass.
  function paneAt(x, y) {
    if (y < 50 || y > 135) return null;
    if (x >= 98 && x <= 222 && x >= 216 - (y - 50) * 1.52) return 0;
    if (x < 248 || x > 348 + (y - 50) * 0.17) return null;
    if (x >= 293 && x <= 314 && y < 72) return null;
    if (y >= 88 && Math.abs(x - 328) < 3 + (y - 88) * 0.26) return null;
    return 1;
  }

  function canvas(width, height) {
    const layer = document.createElement('canvas');
    layer.width = width;
    layer.height = height;
    layer.setAttribute('aria-hidden', 'true');
    return layer;
  }

  // Patch the original raster before any weather layers sample it.
  // Explicit source and destination sizes avoid Safari SVG drawImage sizing quirks.
  function prepareWindow(image, url) {
    const source = new Image();
    source.onload = () => {
      try {
        const width = 456, height = 349;
        if(source.naturalWidth !== width || source.naturalHeight !== height) throw Error('Unexpected window size');
        const result = canvas(width, height);
        const ctx = result.getContext('2d');
        if(!ctx) throw Error('No canvas context');
        ctx.drawImage(source, 0, 0, width, height, 0, 0, width, height);
        ctx.clearRect(425, 297, 31, 52);
        ctx.save();
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(source, 0, 297, 31, 52, 0, 297, 31, 52);
        ctx.restore();
        image.src = result.toDataURL('image/png');
      } catch(error) {
        console.warn('Window raster patch unavailable', error);
        image.src = url;
      }
    };
    source.onerror = () => { image.src = url; };
    source.src = url;
  }

  function separate(image, motion) {
    const width = 456;
    const height = 349;
    if (image.naturalWidth !== width || image.naturalHeight !== height) return;
    const base = canvas(width, height);
    const cloud = canvas(width, height);
    const ctx = base.getContext('2d', { willReadFrequently: true });
    const cloudCtx = cloud.getContext('2d');
    if (!ctx || !cloudCtx) return;

    ctx.drawImage(image, 0, 0, width, height, 0, 0, width, height);
    const frame = ctx.getImageData(0, 0, width, height);
    const clouds = cloudCtx.createImageData(width, height);
    const pixels = frame.data;

    for (let y = 50; y <= 135; y++) {
      const samples = [[], []];
      for (let x = 98; x <= 363; x++) {
        const pane = paneAt(x, y);
        if (pane === null) continue;
        const i = (y * width + x) * 4;
        const [r, g, b] = pixels.subarray(i, i + 3);
        if (g > r + 18 && b > g + 8) samples[pane].push(i);
      }
      const background = samples.map(row => {
        row.sort((a, b) => pixels[a] - pixels[b]);
        const i = row[Math.floor(row.length * 0.25)];
        return i === undefined ? null : [...pixels.subarray(i, i + 3)];
      });

      for (let x = 98; x <= 363; x++) {
        const pane = paneAt(x, y);
        const sky = pane === null ? null : background[pane];
        if (!sky) continue;
        const i = (y * width + x) * 4;
        const [r, g, b] = pixels.subarray(i, i + 3);
        if (r <= sky[0] + 4 || g < 166 || b < 193 || b + 4 < r || b + 8 < g) continue;
        // Feather a single cloud bank before it moves away from the painted window.
        const edge = Math.max(0, Math.min(1, (x - 270) / 15, (357 - x) / 12,
          (y - 50) / 8, (89 - y) / 10));
        const amount = Math.max(0, Math.min(1, (r - sky[0] - 4) / 13));
        const alpha = Math.min(1, (r - sky[0]) / (255 - sky[0]));
        for (let c = 0; c < 3; c++) {
          clouds.data[i + c] = sky[c] + (pixels[i + c] - sky[c]) / alpha;
          pixels[i + c] += (sky[c] - pixels[i + c]) * amount;
        }
        clouds.data[i + 3] = Math.round(alpha * amount * edge * 255);
      }
    }

    ctx.putImageData(frame, 0, 0);
    cloudCtx.putImageData(clouds, 0, 0);
    base.className = 'window-sky-base';
    cloud.className = 'window-cloud';
    image.after(base);
    motion.prepend(cloud);
  }

  function addFoliageSnow(image, ctx) {
    const width = 456;
    const height = 349;
    if (image.naturalWidth !== width || image.naturalHeight !== height) return;
    const foliage = canvas(width, height);
    const source = foliage.getContext('2d', { willReadFrequently: true });
    if (!source) return;
    source.drawImage(image, 0, 0, width, height, 0, 0, width, height);
    const frame = source.getImageData(0, 0, width, height);
    const original = frame.data;
    const mask = source.createImageData(width, height);
    const pixels = mask.data;
    for (let y = 50; y < 304; y++) {
      for (let x = 92; x < 368; x++) {
        // Upper-left canopy, then the shrubs visible below the roofs.
        if (y < 135 ? x > 222 : y < 260 || (x > 222 && x < 248)) continue;
        const i = (y * width + x) * 4;
        const r = original[i], g = original[i + 1], b = original[i + 2];
        const green = Math.min((g - r - 3) / 22, (g - b - 12) / 35);
        if (green <= 0 || g < 62) continue;
        const light = Math.min(1, (g - 62) / 124);
        const white = Math.round(142 + light * 99);
        pixels[i] = white;
        pixels[i + 1] = white + 7;
        pixels[i + 2] = white + 13;
        pixels[i + 3] = Math.round(255 * Math.min(1, green) * (.68 + light * .32));
      }
    }
    source.putImageData(mask, 0, 0);
    ctx.drawImage(foliage, 0, 0);
  }

  function createRoofSnow(image) {
    const layer = canvas(456, 349);
    layer.className = 'window-roof-snow';
    const ctx = layer.getContext('2d');
    // Roof planes in the painted town, excluding the window bars and walls.
    const roofs = [
      [[119,174],[135,152],[148,170],[138,176],[133,174],[128,180]],
      [[132,190],[142,174],[154,190],[147,193],[142,190],[138,195]],
      [[166,183],[180,156],[194,183],[187,184],[180,178],[174,185]],
      [[171,205],[184,184],[199,204],[191,206],[184,201],[179,208]],
      [[199,213],[211,194],[222,207],[222,214],[211,208],[206,215]],
      [[308,188],[329,154],[347,183],[361,184],[361,190],[332,183],[320,190]],
      [[273,214],[291,190],[311,212],[304,217],[292,209],[285,218]],
      [[311,218],[328,193],[350,212],[340,217],[329,212],[322,219]],
      [[288,259],[303,241],[318,256],[310,262],[302,256],[296,262]],
      [[322,258],[342,239],[359,252],[359,259],[343,252],[332,260]]
    ];
    if (ctx) {
      for (const roof of roofs) {
        ctx.beginPath();
        roof.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
        ctx.closePath();
        ctx.fillStyle = '#eaf2f8';
        ctx.fill();
        ctx.strokeStyle = '#a3bfdb';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    if (ctx) {
      const load = () => addFoliageSnow(image, ctx);
      if (image.complete && image.naturalWidth) load();
      else image.addEventListener('load', load, { once: true });
    }
    layer.style.opacity = '0';
    return layer;
  }

  // Actual painted openings, in 456 × 349 sprite coordinates.
  // Offset starts and bedtimes are game minutes, including after midnight.
  const townWindows = [
    {x:120, y:182, w:4.1, h:7.0, on:1114, off:1301, strength:.76, color:'#ffd99b'},
    {x:144, y:220, w:5.2, h:7.5, on:1101, off:1435, strength:.94, color:'#ffe4aa'},
    {x:141, y:251, w:4.2, h:6.7, on:1135, off:1388, strength:.78, color:'#ffcd8c'},
    {x:172, y:222, w:5.3, h:7.2, on:1148, off:1510, strength:.83, color:'#ffe2af'},
    {x:171, y:250, w:5.3, h:9.0, on:1122, off:1332, strength:.92, color:'#ffdb9f'},
    {x:332, y:211, w:3.7, h:5.1, on:1160, off:1448, strength:.68, color:'#ffd397'},
    {x:333, y:267, w:5.5, h:8.3, on:1173, off:1545, strength:.88, color:'#ffe1aa'},
    {x:178, y:209, w:3.4, h:6.5, on:1120, off:1305, strength:.65, color:'#ffe0a8'},
    {x:315, y:206, w:4.0, h:7.4, on:1133, off:1370, strength:.74, color:'#ffd6a2'},
    {x:334, y:202, w:5.2, h:8.6, on:1154, off:1327, strength:.63, color:'#ffe3b5'},
    {x:348, y:245, w:4.2, h:5.6, on:1164, off:1463, strength:.69, color:'#ffcd92'},
    {x:358, y:272, w:4.8, h:7.3, on:1184, off:1345, strength:.77, color:'#ffda9c'},
    {x:391, y:219, w:4.1, h:6.8, on:1143, off:1395, strength:.67, color:'#ffe6ba'}
  ];

  // Lights along the far quay, with short reflections on the water below.
  // Keep each light local: there is no lift to the sky or whole pane.
  const marketStalls = [
    {x:275,y:276,s:.72,water:[271,286],on:1128,off:1300},
    {x:285,y:278,s:.83,water:[281,290],on:1137,off:1321},
    {x:296,y:281,s:.93,water:[290,295],on:1144,off:1329},
    {x:307,y:284,s:1.00,water:[297,298],on:1150,off:1345}
  ];

  function mountTownLights(host, before, panes, artwork) {
    const ns='http://www.w3.org/2000/svg';
    const node=(tag,attrs={})=>{
      const el=host.ownerDocument.createElementNS(ns,tag);
      for(const [key,val] of Object.entries(attrs))el.setAttribute(key,val);
      return el;
    };
    const layer=node('svg',{class:'rental-town-lights',viewBox:'0 0 456 349',preserveAspectRatio:'none','aria-hidden':'true'});
    const clip=node('clipPath',{id:'rental-town-lights-pane-clip'});
    clip.append(node('path',{d:panes}));
    const glow=node('radialGradient',{id:'rental-town-lights-glow'});
    glow.append(node('stop',{'stop-color':'#ffc078','stop-opacity':.43}),
      node('stop',{offset:'.5','stop-color':'#f6a75f','stop-opacity':.19}),
      node('stop',{offset:'1','stop-color':'#eb914f','stop-opacity':0}));
    const defs=node('defs');
    const marketGlow=node('radialGradient',{id:'rental-market-light-glow'});
    marketGlow.append(node('stop',{'stop-color':'#ffc77c','stop-opacity':.48}),
      node('stop',{offset:'.42','stop-color':'#dfa063','stop-opacity':.22}),
      node('stop',{offset:'1','stop-color':'#c5793e','stop-opacity':0}));
    // Reveal only the existing wall and quay texture beneath the lights.
    // This layer is clipped to the glass and uses no window-wide brightness boost.
    const spillMask=node('mask',{id:'rental-town-spill-mask',maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse',x:0,y:0,width:456,height:349});
    const falloff=node('radialGradient',{id:'rental-town-spill-falloff'});
    falloff.append(node('stop',{'stop-color':'white','stop-opacity':.91}),
      node('stop',{offset:'.42','stop-color':'white','stop-opacity':.60}),
      node('stop',{offset:'.73','stop-color':'white','stop-opacity':.25}),
      node('stop',{offset:'1','stop-color':'white','stop-opacity':0}));
    const grade=node('filter',{id:'rental-town-spill-grade','color-interpolation-filters':'sRGB'});
    grade.append(node('feColorMatrix',{type:'matrix',values:
      '.58 0 0 0 .02  0 .43 0 0 .01  0 0 .30 0 .003  0 0 0 1 0'}));
    defs.append(clip,glow,marketGlow,spillMask,falloff,grade);
    const group=node('g',{'clip-path':'url(#rental-town-lights-pane-clip)'});
    if(artwork){
      group.append(node('image',{href:artwork,x:0,y:0,width:456,height:349,
        mask:'url(#rental-town-spill-mask)',filter:'url(#rental-town-spill-grade)',class:'rental-town-spill-art'}));
    }
    const spill=(x,y,rx,ry,tilt)=>{
      const el=node('ellipse',{cx:x,cy:y,rx,ry,transform:`rotate(${tilt} ${x} ${y})`,
        fill:'url(#rental-town-spill-falloff)',opacity:0,class:'rental-town-spill'});
      spillMask.append(el);
      return el;
    };
    const marketSpill=marketStalls.map(({x,y,s})=>spill(x,y+5*s,13*s,5.0*s,14));
    const wallSpill=townWindows.map(({x,y,w,h})=>spill(x,y+h*.58,w*2.35,h*.92,-4));
    const market=marketStalls.map(({x,y,s,water:[rx,ry]})=>{
      const lamp=node('g',{class:'rental-town-light rental-market-light',opacity:0});
      const stall=node('g',{transform:`translate(${x} ${y}) scale(${s})`});
      stall.append(
        node('ellipse',{rx:5.9,ry:5.2,fill:'url(#rental-market-light-glow)'}),
        node('path',{d:'M-2 -1.25H2L1.6 1.15H-1.6Z',fill:'#ffbd71'}),
        node('rect',{x:-1.02,y:-.82,width:2.04,height:1.65,fill:'#ffe5ad'})
      );
      const reflection=node('g',{transform:`translate(${rx} ${ry}) scale(${s})`,class:'rental-market-reflection'});
      reflection.append(
        node('ellipse',{rx:3.6,ry:6,fill:'url(#rental-market-light-glow)',opacity:.41}),
        node('path',{d:'M-1.2 -3.1h2.45 M-.65 0h2.6 M-1.45 3h2.2',stroke:'#eab982','stroke-width':.74,'stroke-linecap':'round',opacity:.49})
      );
      lamp.append(reflection,stall);
      group.append(lamp);
      return lamp;
    });
    const lamps=townWindows.map(({x,y,w,h,color})=>{
      const lamp=node('g',{class:'rental-town-light',transform:`translate(${x} ${y})`,opacity:0});
      lamp.append(node('ellipse',{rx:w*1.6,ry:h*1.29,fill:'url(#rental-town-lights-glow)'}),
        node('path',{d:`M${-w/2} ${h/2}V0 Q${-w/2} ${-h/2} 0 ${-h/2} Q${w/2} ${-h/2} ${w/2} 0 V${h/2}Z`,fill:color}),
        node('path',{d:`M${-w/2} ${h*.09}h${w}`,stroke:'#82552e','stroke-width':.65,opacity:.62}));
      group.append(lamp);
      return lamp;
    });
    layer.append(defs,group);
    host.insertBefore(layer,before);
    return {lamps,market,wallSpill,marketSpill};
  }

  function paintTownLights({lamps,market,wallSpill,marketSpill}, minute, weather, curtain){
    const day=((minute%1440)+1440)%1440;
    const time=day<360?day+1440:day;
    const clamp=n=>Math.max(0,Math.min(1,n));
    const ease=n=>{const t=clamp(n);return t*t*(3-2*t);};
    const visibility=(curtain==='closed'?0:1)
      *(1-clamp((weather.fog||0)*.45+(weather.rain||0)*.15+(weather.snow||0)*.19)*.65);
    const set=(node,alpha)=>{
      const opacity=alpha.toFixed(3);
      if(node.getAttribute('opacity')!==opacity)node.setAttribute('opacity',opacity);
    };
    lamps.forEach((lamp,i)=>{
      const {on,off,strength}=townWindows[i];
      const level=strength*visibility*ease((time-on)/14)*ease((off-time)/17);
      set(lamp,level);
      set(wallSpill[i],level*.66);
    });
    market.forEach((lamp,i)=>{
      const {on,off}=marketStalls[i];
      const level=.84*visibility*ease((time-on)/11)*ease((off-time)/14);
      set(lamp,level);
      set(marketSpill[i],level*.86);
    });
  }

  root.DungeonRentalWindowSkyV1 = Object.freeze({
    mountTownLights,
    paintTownLights,
    prepareWindow,
    createRoofSnow,
    mount(image, motion) {
      function load() {
        try {
          separate(image, motion);
        } catch {
          // Keep the original window sprite if canvas pixel access is unavailable.
        }
      }
      if (image.complete && image.naturalWidth) load();
      else image.addEventListener('load', load, { once: true });
    }
  });
})(window);
