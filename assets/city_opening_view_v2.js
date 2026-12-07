(function () {
  'use strict';

  const city = window.DungeonCityOpeningV1;
  const time = window.DungeonGameTimeV1;
  const catalog = window.DungeonInteriorFurnitureV1;
  const layout = window.DungeonInteriorLayoutV1;
  const dayFixture=new URLSearchParams(location.search).get('nora-day-test')==='1';
  const layoutFixture=dayFixture||['nora-mail-test','nora-shelf-test'].some(key=>new URLSearchParams(location.search).get(key)==='1');
  const storageKey = 'dungeon_rental_room_layout_v1';
  const get = id => document.getElementById(id);
  const editor = get('layoutEditor');
  const weather = window.DungeonWeatherV1;
  const weatherPicker = get('windowWeather');
  const thunderButton = get('windowThunder');
  let thunderSound = false;
  let parentPreview = null;
  const exterior = window.DungeonCityExteriorV1;
  const lighting=window.DungeonLightingV1;
  const doorMotion=window.DungeonDoorMotionV1;
  const lightPreview=get('lightingPreview');
  const previewTimes=Object.fromEntries(time.periods.map(p=>[p.id,p.preview]));
  lightPreview.replaceChildren(new Option('遊戲時間','auto'),...time.periods.map(p=>new Option(p.label+' '+String(Math.floor(p.preview/60)).padStart(2,'0')+':'+String(p.preview%60).padStart(2,'0'),p.id)));
  const corridorPreview=get('corridorLightingPreview');
  const otherDoorLightPreview=get('otherDoorLightPreview');
  const lightCanvas=get('roomLighting');
  const lightBeam=get('windowLightBeam');
  let lightState=null,lightTarget=null,lightFrame=0;
  const glassDryMinutes = 90;
  let lastWeatherPreview = 'auto';
  let previewRainEndedAt = null;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const portrait = matchMedia('(orientation:portrait) and (max-width:767px), (orientation:portrait) and (pointer:coarse)');
  for (const [kind, details] of Object.entries(weather.kinds)) {
    weatherPicker.add(new Option(details.name + '預覽', kind));
  }
  let weatherFrame = 0;
  let lastWeatherFrame = 0;
  const itemPicker = get('layoutItem');
  const labels = new Map(city.objects.map(item => [item.id, item.name]));labels.set('chair','椅子');
  const decorations = { chair: '椅子', rug: '地毯', shelves: '壁架', lamp: '吊燈', 'left-shelf': '左牆木架', 'wall-map': '左牆掛圖', 'right-wall-map': '右牆掛圖' };
  const detailFields = {
    mirror: {
      skewY: { label: '鏡面上下緣斜度 (°)', min: -35, max: 35, step: 0.5, initial: -16 },
      skewX: { label: '鏡面左右邊垂直度 (°)', min: -15, max: 15, step: 0.5, initial: 0 }
    },
    chest: {
      depth: { label: '景深：往內 + / 往外 − (%)', min: -20, max: 35, step: 0.5, initial: 19.5 },
      depthDirection: { label: '景深方向角度 (°)', min: -25, max: 65, step: 1, initial: 0 },
      pitch: { label: '箱身上下角度 (°)', min: -45, max: 45, step: 0.5, initial: 0 },
      yaw: { label: '箱身左右朝向 (°)', min: -25, max: 25, step: 0.5, initial: 0 },
      leftLean: { label: '左側邊線傾斜 (°)', min: -15, max: 15, step: 0.5, initial: 0 },
      rightLean: { label: '右側邊線傾斜 (°)', min: -15, max: 15, step: 0.5, initial: 0 },
      leftHeight: { label: '左側上緣高低 (%)', min: -15, max: 15, step: 0.5, initial: 0 },
      rightHeight: { label: '右側上緣高低 (%)', min: -15, max: 15, step: 0.5, initial: 0 },
      openX: { label: '開蓋 X (%箱寬)', min: -60, max: 60, step: 0.5, initial: 0 },
      openY: { label: '開蓋 Y (%箱高，向下)', min: -60, max: 60, step: 0.5, initial: 0 },
      openScale: { label: '開蓋大小 (倍)', min: 0.5, max: 2, step: 0.01, initial: 1 },
      openAngle: { label: '開蓋角度 (°)', min: -45, max: 45, step: 0.5, initial: 0 },
      openSkew: { label: '開蓋斜度 (°)', min: -30, max: 30, step: 0.5, initial: 0 },
      openWidth: { label: '開蓋橫向比例', min: 0.5, max: 1.5, step: 0.01, initial: 1 }
    }
  };
  const clamp = (n, field) => Math.max(field.min, Math.min(field.max, n));
  const detailValue = (id, key) => {
    const field = detailFields[id][key];
    const n = overrides[id]?.[key];
    return Number.isFinite(n) ? clamp(n, field) : field.initial;
  };
  let chestPreview = 'open';
  const viewParams=new URLSearchParams(location.search);
  const sceneOnly=viewParams.get('mode')==='scene';
  const windowTwilightTrial=sceneOnly&&viewParams.get('window-twilight')==='1';
  let rentalTownLights=null;
  const furniturePreview = sceneOnly || new URLSearchParams(location.search).get('furniture-audio') === '1';
  const furnitureAudio = furniturePreview ? window.DungeonRoomFurnitureAudioPreview : null;
  const movementAudio=window.DungeonRoomFurnitureAudioPreview;
  function playMovement(kind){
    if(!sceneOnly&&(furniturePreview||campaignMode))void movementAudio?.playMovement(kind);
  }
  const doorDuration = furniturePreview ? window.DungeonCityTransitionsV1.timing.door : 360;
  if (furniturePreview) {
    document.documentElement.style.setProperty('--room-door-duration', doorDuration + 'ms');
    document.documentElement.style.setProperty('--furniture-open-close-duration', '420ms');
  }
  const audibleFurniture = new Set(['door','wardrobe','chest','lamp','desk-lamp','desk-drawer','desk-drawer-middle','desk-drawer-bottom']);
  function actWithFurnitureAudio(item, key) {
    const audible = furnitureAudio && audibleFurniture.has(item);
    const before = audible && city.isOpen(game, item);
    const result = city.act(game, item, key);
    if (result.ok && audible) {
      const after = city.isOpen(game, item);
      if (before !== after) void furnitureAudio.play(item, after);
    }
    return result;
  }
  if(sceneOnly)document.documentElement.dataset.renderer='scene';
  const campaignMode=!sceneOnly&&new URLSearchParams(location.search).get('mode')==='game';
  const corridorTrial = !sceneOnly && !campaignMode && new URLSearchParams(location.search).get('corridor-turn') === '1';
  let corridorFacing = 'stairs';
  const campaign=window.DungeonCityCampaignSaveV1;
  document.documentElement.dataset.campaign=campaignMode?'game':'dev';
  const saveStatus=get('campaignSaveStatus');
  let saveBlocked=false;
  let game = city.create();
  if (corridorTrial) {
    city.act(game, 'door', 'leave');
  }
  if(campaignMode){
    saveStatus.hidden=false;
    let slot;
    try{slot=campaign.load(localStorage);}catch{slot={status:'unavailable'};}
    const params=new URLSearchParams(location.search);
    const newRun=params.get('start')==='new';
    const replace=newRun&&['ok','invalid'].includes(slot.status)&&confirm('開始新的城鎮旅程？目前城鎮存檔會保留一份備份。舊版森林存檔不受影響。');
    if(slot.status==='ok'&&!replace)game=slot.state;
    else if(slot.status==='invalid'&&!replace){saveBlocked=true;saveStatus.textContent='城鎮存檔無法讀取。暫不覆寫，重新開始需另行確認。';}
    else if(replace){try{saveBlocked=!campaign.write(localStorage,game,{replace:true});}catch{saveBlocked=true;}}
    if(slot.status==='unavailable')saveBlocked=true;
    if(newRun){params.delete('start');history.replaceState(null,'',location.pathname+'?'+params.toString()+location.hash);}
  }
  // Independent playtest owns time; embedded scene snapshots never advance exposure or save.
  if(!sceneOnly){
    game.seed=weather.seedFor(game);
    const engine=window.DungeonEngineV1;
    engine.register({id:'world.environment',version:'1.1',requires:['engine.time']});
    engine.onTime('world.environment',(actor,event)=>weather.exposure(actor,weather.isIndoor(event.fromScene),event));
    weather.exposure(game,weather.isIndoor(game.scene));
  }
  function saveCampaign(){
    if(!campaignMode||saveBlocked)return;
    try{saveStatus.textContent=campaign.write(localStorage,game)?'城鎮進度已儲存':'無法儲存城鎮進度';}
    catch{saveStatus.textContent='瀏覽器儲存不可用';}
  }
  if(campaignMode&&saveBlocked&&!saveStatus.textContent)saveStatus.textContent='儲存不可用；目前進度僅保留於此頁。';
  let selected = null;
  let observingWindow=false;
  let curtainAnimating=false;
  const curtainDuration=800;
  let doorTransit = false;
  let externalPassage=false;
  let overrides = {};

  if(!layoutFixture)try {
    overrides = JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    // The default room is usable when browser storage is unavailable.
  }
  // Restore the new front-facing chest defaults once, without resetting any other furniture.
  if(!layoutFixture)try {
    const restoreKey = 'dungeon_rental_room_chest_front_v1';
    if (localStorage.getItem(restoreKey) !== '1') {
      if (overrides && typeof overrides === 'object') delete overrides.chest;
      localStorage.setItem(storageKey, JSON.stringify(overrides));
      localStorage.setItem(restoreKey, '1');
    }
  } catch { if (overrides && typeof overrides === 'object') delete overrides.chest; }
  // Older saves wrote every field. Keep only fields changed from the previous layout.
  const previous = {
    bed: { x: 28, y: 92 }, wardrobe: { x: 18, y: 68 }, desk: { x: 63, y: 84 },
    window: { x: 46, y: 51 }, door: { x: 85, y: 74 }, mirror: { x: 69, y: 47 },
    rug: { x: 48, y: 96 }
  };
  overrides = Object.fromEntries(layout.rentalRoom.map(item => {
    const saved = overrides?.[item.id];
    const fields = Object.keys(layout.fields).filter(key => Number.isFinite(saved?.[key]));
    const edited = fields.filter(key => !Object.hasOwn(saved, 'width')
      || saved[key] !== (previous[item.id]?.[key] ?? item[key]));
    const values = Object.fromEntries(edited.map(key => [key, saved[key]]));
    for (const [key, field] of Object.entries(detailFields[item.id] || {})) {
      if (Number.isFinite(saved?.[key])) values[key] = clamp(saved[key], field);
    }
    return [item.id, values];
  }));
  if(campaignMode||sceneOnly)overrides={};
  let placements = layout.applyOverrides(layout.rentalRoom, overrides);

  function button(label, action) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.onclick = action;
    return element;
  }

  function select(id) {
    if(doorTransit||curtainAnimating||observingWindow)return;
    if(id==='chair')id='desk';
    if(!city.deskContext(id))city.leaveDesk(game);
    if(city.isWardrobeInteraction(selected)&&!city.isWardrobeInteraction(id)&&city.leaveWardrobe(game)){
      void furnitureAudio?.play('wardrobe', false);
    }
    if(city.isDrawer(selected)&&selected!==id)city.closeDrawers(game);
    selected = id;
    get('status').textContent = '';
    render();
  }

  // Independent, pre-aligned image layer; the original bed and hit area stay fixed.
  function createUnmadeBedding(){
    const image=document.createElement('img');image.className='bed-unmade-layer';
    image.alt='';image.setAttribute('aria-hidden','true');image.decoding='async';
    image.src='assets/interiors/furniture/bed-unmade-bedding-v1.webp';
    return image;
  }
  const furniture = new Map();
  for (const item of placements) {
    const interactive = labels.has(item.id);
    const label = labels.get(item.id) ?? decorations[item.id];
    const image = document.createElement('img');
    image.decoding='async';
    if(item.id!=='window')image.src = catalog[item.id];
    image.alt = '';
    const element = interactive
      ? button('', () => select(item.id))
      : document.createElement('div');
    if (interactive) {
      element.setAttribute('aria-label', label);
      element.title = label;
    } else {
      element.style.pointerEvents = 'none';
    }
    element.className = 'furniture';
    element.dataset.item = item.id;
    element.append(image);
    if(item.id==='bed'){element.dataset.bedMade='true';element.append(createUnmadeBedding());}
    if(item.id==='desk'){
      // The lamp is baked into the existing desk sprite. Reuse exactly the same
      // sprite in a clipped overlay so only its glass is dimmed when extinguished.
      const darkGlass=document.createElement('span');
      darkGlass.className='desk-lamp-glass';
      darkGlass.style.backgroundImage='url("'+catalog.desk+'")';
      darkGlass.setAttribute('aria-hidden','true');
      element.append(darkGlass);
      const hit=document.createElement('span');
      hit.className='desk-lamp-hit';
      hit.title='桌上油燈';
      hit.setAttribute('aria-hidden','true');
      hit.addEventListener('click',event=>{event.stopPropagation();select('desk-lamp');});
      element.append(hit);
      for(const [i,id] of city.drawerIds.entries()){
        const drawer=document.createElement('span');drawer.className='desk-drawer-motion';drawer.dataset.drawer=id;drawer.setAttribute('aria-hidden','true');
        drawer.style.top=[43.49,57.25,71.75][i]+'%';
        const cavity=document.createElement('span');cavity.className='desk-drawer-cavity';
        const box=document.createElement('span');box.className='desk-drawer-box';
        const face=document.createElement('span');face.className='desk-drawer-face';face.style.backgroundImage='url("'+catalog.desk+'")';face.style.backgroundPosition='89.298893% '+[49.787234,65.53,82.13][i]+'%';
        drawer.append(cavity,box,face);element.append(drawer);

      }
    }
    if (item.id === 'wardrobe') {
      const open = document.createElement('span');
      open.className = 'furniture-open-image';
      const openImage = document.createElement('img');
      openImage.alt = '';
      openImage.src = catalog['wardrobe-open'];
      const interior = document.createElement('span');
      interior.className = 'wardrobe-interior';
      for (let slot = 1; slot <= 4; slot++) {
        const hook = document.createElement('span');
        hook.className = 'wardrobe-hook';
        hook.dataset.hangerSlot = String(slot);
        interior.append(hook);
      }
      const stored=document.createElement('span');
      stored.className='wardrobe-stored-items';
      for(const item of city.wardrobeItems){
        const piece=document.createElement('span');
        piece.className='wardrobe-stored-item '+(item.home.startsWith('hanger')?'hanging':'shelf-item');
        piece.dataset.storedItem=item.id;piece.title=item.name;
        piece.style.left=((Number(item.home.split('-')[1])-.5)*25)+'%';
        const art=document.createElement('img');art.src=item.asset;art.alt='';
        piece.append(art);
        piece.addEventListener('click',event=>{event.stopPropagation();if(city.isOpen(game,'wardrobe'))select('wardrobe-item:'+item.id);});
        stored.append(piece);
      }
      interior.append(stored);
      open.append(openImage, interior);
      image.classList.add('furniture-closed-image');
      element.append(open);
    }
    if (item.id === 'chest') {
      const openImage = document.createElement('img');
      openImage.alt = '';
      openImage.className = 'chest-open-image';
      openImage.src = catalog['chest-open'];
      image.classList.add('furniture-closed-image');
      const group = document.createElement('span');
      group.className = 'chest-perspective';
      group.append(image, openImage);
      element.append(group);
      if (typeof ResizeObserver === 'function') {
        const observer = new ResizeObserver(() => renderChestPerspective(element));
        observer.observe(group);
      }
    }
    if (item.id === 'door') {
      const opening = document.createElement('span');
      opening.className = 'door-opening';
      // No corridor image; the shared light compositor controls doorway spill.
      // Keep the original frame, jamb and threshold geometry.
      const reveal = document.createElementNS('http://www.w3.org/2000/svg','svg');
      reveal.setAttribute('class','door-reveal');
      reveal.setAttribute('viewBox','0 0 100 100');
      reveal.setAttribute('preserveAspectRatio','none');
      reveal.setAttribute('aria-hidden','true');
      reveal.innerHTML = '<defs><linearGradient id="rentalJamb" x1="0" x2="1"><stop stop-color="#4b2e20"/><stop offset=".5" stop-color="#96623e"/><stop offset="1" stop-color="#523626"/></linearGradient><linearGradient id="rentalSill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#795136"/><stop offset=".55" stop-color="#68432c"/><stop offset="1" stop-color="#4a3020"/></linearGradient></defs>'
        + '<path d="M25 12L34 14L34 92.4L25 93Z" fill="url(#rentalJamb)"/>'
        + '<path d="M25 12L98 6L98 8.9L34 14Z" fill="#64412b"/>'
        + '<path d="M34 92.4L98 96.8L98 98L25 93Z" fill="url(#rentalSill)"/>'
        + '<path d="M34 14L34 92.4L98 96.8" fill="none" stroke="#38281e" stroke-width=".55" vector-effect="non-scaling-stroke"/>'
        + '<path class="jamb-light" d="M29 14L34 15L34 92.4L29 92.8Z"/>';
      opening.append(reveal);
      const frame = document.createElement('span');
      frame.className = 'door-frame';
      const leaf = document.createElement('span');
      leaf.className = 'door-swing';
      for (const part of [opening, frame, leaf]) part.setAttribute('aria-hidden', 'true');
      image.classList.add('door-leaf');
      element.prepend(opening);
      const seam=document.createElementNS('http://www.w3.org/2000/svg','svg');
      seam.setAttribute('class','door-seam');seam.setAttribute('viewBox','0 0 100 100');seam.setAttribute('preserveAspectRatio','none');seam.setAttribute('aria-hidden','true');
      seam.innerHTML='<path d="M34 92.4L98 96.8" fill="none" stroke="currentColor" stroke-width=".8" vector-effect="non-scaling-stroke"/>';
      element.append(frame,leaf,seam);
    }
    if (item.id === 'window') {
      const motion = document.createElement('span');
      motion.className = 'window-motion';
      motion.setAttribute('aria-hidden', 'true');
      const bird = document.createElement('span');
      bird.className = 'window-bird';
      motion.append(bird);
      element.append(motion);
      window.DungeonRentalWindowSkyV1.mount(image, motion);
      const glassWeather = document.createElement('canvas');
      glassWeather.className = 'window-weather';
      glassWeather.setAttribute('aria-hidden', 'true');
      element.append(window.DungeonRentalWindowSkyV1.createRoofSnow(image), glassWeather);
      weather.bind(glassWeather);
      const wetGlass = document.createElement('span');
      wetGlass.className = 'window-weather window-wet-glass';
      wetGlass.setAttribute('aria-hidden', 'true');
      for (const [x, y, length] of [[30, 29, 9], [39, 51, 12], [45, 76, 8],
        [58, 26, 10], [65, 51, 14], [72, 33, 7], [68, 75, 11], [27, 57, 8]]) {
        const drop = document.createElement('i');
        drop.style.left = x + '%';
        drop.style.top = y + '%';
        drop.style.setProperty('--drop-length', length + '%');
        wetGlass.append(drop);
      }
      element.append(wetGlass);
      // Trace individual panes in the original 456×349 sprite coordinates.
      // Slight overlap onto the inner bevel removes bright daylight seams at night.
      const shade = document.createElementNS('http://www.w3.org/2000/svg','svg');
      shade.setAttribute('class','window-exterior-shade');
      shade.setAttribute('viewBox','0 0 456 349');
      shade.setAttribute('preserveAspectRatio','none');
      shade.setAttribute('aria-hidden','true');
      shade.innerHTML='<path d="M108 45H226V139H96L97 101Z M246 45H352L367 139H246Z M96 148H156V228H96Z M161 148H226V228H161Z M246 148H368V228H246Z M96 234H156V304H96Z M161 234H226V304H161Z M246 234H368V304H246Z M75 155V228H52L55 193Z M52 234H76V304H64L52 274Z M383 153L405 191L414 228H383Z M383 234H414L402 304H383Z" fill="#101a2c"/>';
      if(windowTwilightTrial){
        // Trace the original inner fabric edges independently of the wide glass panes.
        // Keep the flared lower curtains out of both darkness and weather passes.
        const pane=shade.querySelector('path');
        const centre=pane.getAttribute('d').split(' M75 155')[0];
        pane.setAttribute('d',centre+
          ' M76 155V225H56L53 219L52 208L53 199L55 193L61 181L68 168Z'+
          ' M56 234H76V304H71L69 296L68 289L66 280L65 272L64 263L62 254L59 247L57 240Z'+
          ' M383 155L394 173L401 188L405 198L406 207L405 216L402 225H383Z'+
          ' M383 234H401L399 244L397 252L394 260L392 268L390 276L389 284L386 292L384 304H383Z');
      }
      element.insertBefore(shade,glassWeather);
      if(windowTwilightTrial){
        const twilight=shade.cloneNode(true);
        twilight.classList.add('window-pane-twilight');
        element.insertBefore(twilight,glassWeather);
        const panePath=shade.querySelector('path').getAttribute('d');
        rentalTownLights=window.DungeonRentalWindowSkyV1.mountTownLights(element,glassWeather,panePath,catalog[item.id]);
        // Fog and droplets must reach the narrow panes behind the curtain ties too.
        // Use the original pane outlines, not the approximate centre-only weather polygon.
        const paneMaskSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 456 349" preserveAspectRatio="none"><path fill="white" d="'+panePath+'"/></svg>';
        const paneMask='url("data:image/svg+xml,'+encodeURIComponent(paneMaskSvg)+'") center / 100% 100% no-repeat';
        for(const surface of [glassWeather,wetGlass]){
          surface.style.clipPath='none';
          surface.style.setProperty('-webkit-mask',paneMask);
          surface.style.setProperty('mask',paneMask);
        }
      }
      const curtains = document.createElement('span');
      curtains.className = 'curtain-cover';
      curtains.setAttribute('aria-hidden', 'true');
      for (const side of ['left','right']) {
        const cloth = document.createElement('span');
        cloth.className = 'curtain-panel curtain-' + side;
        curtains.append(cloth);
      }
      element.append(curtains);
      window.DungeonRentalWindowSkyV1.prepareWindow(image,catalog[item.id]);
    }
    get('furniture').append(element);
    furniture.set(item.id, element);
    itemPicker.add(new Option(label, item.id));
  }
  get('targets').append(button('返回出租屋', () => select('return')));
  const returnButton = get('targets').firstElementChild;
  returnButton.className = 'spot';
  returnButton.style.left = '17%';
  returnButton.style.top = '62%';
  const stairsButton=button('樓梯',()=>select('stairs'));stairsButton.className='spot';stairsButton.style.left='65%';stairsButton.style.top='76%';get('targets').append(stairsButton);
  const reportButton=button('燈火會事務所',()=>select('report-office'));reportButton.className='spot';reportButton.style.left='65%';reportButton.style.top='65%';get('targets').append(reportButton);

  // Project the full sprite, preserving the common body/lid silhouette.
  // The bottom two corners are fixed; left and right upper corners move independently.
  function renderChestPerspective(element) {
    const group = element.querySelector('.chest-perspective');
    if (!group) return;
    const w = group.offsetWidth, h = group.offsetHeight;
    if (!w || !h) return;
    const d = key => detailValue('chest', key);
    const pitch = d('pitch'), yaw = d('yaw');
    const ll = d('leftLean'), rl = d('rightLean'), lh = d('leftHeight'), rh = d('rightHeight');
    if (![pitch,yaw,ll,rl,lh,rh].some(Boolean)) { group.style.transform = 'none'; return; }
    const rad = Math.PI / 180;
    const x0 = Math.tan(ll*rad)*h, y0 = lh*h/100;
    const x1 = w+Math.tan(rl*rad)*h, y1 = rh*h/100;
    const x2 = w, y2 = h, x3 = 0, y3 = h;
    const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3;
    const dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3;
    const det=dx1*dy2-dx2*dy1;
    if (Math.abs(det)<1e-8) { group.style.transform='none'; return; }
    const g=(dx3*dy2-dx2*dy3)/det, k=(dx1*dy3-dx3*dy1)/det;
    const a=x1-x0+g*x1, b=x3-x0+k*x3;
    const c=y1-y0+g*y1, e=y3-y0+k*y3;
    // Limit extreme extrapolation for the open lid above the closed sprite.
    if (Math.min(1,1+g,1+k,1+g+k,1-k,1+g-k)<0.25) { group.style.transform='none'; return; }
    const matrix=[a/w,c/w,0,g/w,b/h,e/h,0,k/h,0,0,1,0,x0,y0,0,1];
    group.style.transform = `perspective(${Math.max(w,h)*6}px) translate(${w/2}px,${h}px) rotateX(${pitch}deg) rotateY(${yaw}deg) translate(${-w/2}px,${-h}px) matrix3d(${matrix.join(',')})`;
  }

  // The room art is a 2D perspective view, so depth moves the floor anchor
  // toward its estimated vanishing point and scales the entire chest together.
  function projectChestDepth(item, depth, direction = 0) {
    const factor = 1 - depth / 100;
    const vanishing = { x: 50, y: 43 };
    const aspect = 16 / 9;
    const dx = (vanishing.x - item.x) * aspect;
    const dy = vanishing.y - item.y;
    const theta = direction * Math.PI / 180;
    const vx = (dx * Math.cos(theta) - dy * Math.sin(theta)) / aspect;
    const vy = dx * Math.sin(theta) + dy * Math.cos(theta);
    return { ...item,
      x: Math.max(0, Math.min(100, item.x + vx * depth / 100)),
      y: Math.max(0, Math.min(100, item.y + vy * depth / 100)),
      scale: item.scale * factor
    };
  }

  let curtainSwapFrame = null;
  function updateCurtainState(element, state) {
    const open=state==='open';
    const next = String(open);
    const first = !element.hasAttribute('data-tied-hidden');
    if (element.dataset.curtain === state && !first) return;
    if (curtainSwapFrame !== null) cancelAnimationFrame(curtainSwapFrame);
    curtainSwapFrame = null;
    element.dataset.curtainFrom=element.dataset.curtain||state;
    element.dataset.open = next;
    element.dataset.curtain=state;
    if (first || reduceMotion.matches) {
      element.dataset.tiedHidden = String(!open);
      return;
    }
    const panels = [...element.querySelectorAll('.curtain-panel')];
    const cover = element.querySelector('.curtain-cover');
    const started = performance.now();
    function track(now) {
      // Both strips must actually cover the tied-curtain mask, not just reach a timer.
      const width = element.getBoundingClientRect().width;
      const enough = width > 0 && cover && panels.length === 2 && panels.every(panel =>
        panel.getBoundingClientRect().width >= width * .30 &&
        Number(getComputedStyle(panel).opacity) >= .98);
      element.dataset.tiedHidden = String(enough);
      if (now - started < curtainDuration && element.dataset.curtain === state) {
        curtainSwapFrame = requestAnimationFrame(track);
      } else {
        element.dataset.tiedHidden = String(!open);
        curtainSwapFrame = null;
      }
    }
    curtainSwapFrame = requestAnimationFrame(track);
  }

  // Widen horizontally around the right edge, retaining the original vertical size.
  const doorWidthFactor = 1.16;
  function doorGeometry(item) {
    const baseWidth=item.width*item.scale;
    const width=baseWidth*doorWidthFactor;
    const right=item.x+baseWidth/2;
    return {width,right,left:right-width,x:right-width/2,baseWidth};
  }
  function positionRoomDoor(element,item) {
    const g=doorGeometry(item);
    layout.position(element,{...item,x:g.x});
    element.style.transform += ' scaleX('+doorWidthFactor+')';

  }

  // One fixed bag anchor, derived from the bed placement; no extra furniture editor.
  const bedsideBag=document.createElement('div');
  bedsideBag.className='furniture';bedsideBag.dataset.item='bedside-bag';
  bedsideBag.style.pointerEvents='none';bedsideBag.setAttribute('aria-hidden','true');
  const bedsideBagArt=document.createElement('img');
  bedsideBagArt.src='assets/interiors/furniture/travel-bag-realistic-v2.svg?v=1';bedsideBagArt.alt='';
  bedsideBag.append(bedsideBagArt);get('furniture').append(bedsideBag);
  function renderFurniture() {
    const bed=placements.find(p=>p.id==='bed');
    if(bed){
      layout.position(bedsideBag,{x:bed.x+bed.width*bed.scale*.57+0.625,y:bed.y-3+0.833333,width:11.88,scale:bed.scale,angle:0,z:bed.z+1});
      bedsideBag.style.display=!!city.bedBag(game)?'block':'none';
    }
    for (const item of placements) {
      const element = furniture.get(item.id);
      if(item.id==='chair'){const pulled=city.seatedAtDesk(game)&&!editor.open;element.dataset.pulled=String(pulled);layout.position(element,{...item,x:item.x+(pulled?-.7:0),y:item.y+(pulled?3:0)});}
      else if (item.id === 'door') positionRoomDoor(element,item);
      else if (item.id === 'mirror' && !Number.isFinite(overrides?.mirror?.x)) {
        layout.position(element,{...item,x:item.x-.65});
      } else layout.position(element, item.id === 'chest' ? projectChestDepth(item, detailValue('chest', 'depth'), detailValue('chest', 'depthDirection')) : item);
      if (item.id === 'wardrobe' || item.id === 'chest') {
        const preview = item.id === 'chest' && editor.open && itemPicker.value === 'chest' && chestPreview !== 'actual';
        element.dataset.open = String(preview ? chestPreview === 'open' : city.isOpen(game, item.id));
      }
      if(item.id==='wardrobe'){
        const visible=new Set(city.wardrobeContents(game).map(item=>item.id));
        for(const piece of element.querySelectorAll('[data-stored-item]'))piece.hidden=!visible.has(piece.dataset.storedItem);
      }
      if (['door','lamp'].includes(item.id)) {
        element.dataset.open = String(city.isOpen(game, item.id));
      }
      if(item.id==='desk'){
        element.dataset.deskLamp=city.lightState(game,'desk-lamp')?'on':'off';
        for(const node of element.querySelectorAll('[data-drawer]'))node.dataset.open=String(city.isOpen(game,node.dataset.drawer));
        element.setAttribute('aria-pressed',String(selected==='desk'||selected==='desk-lamp'));
      }
      if(item.id==='bed')element.dataset.bedMade=String(window.DungeonLifeActionsV1.bedMade(game));
      if (item.id === 'window') updateCurtainState(element, city.curtainState(game));
      if (item.id === 'mirror') {
        element.querySelector('img').style.transform = `skewY(${detailValue('mirror', 'skewY')}deg) skewX(${detailValue('mirror', 'skewX')}deg)`;
      }
      if (item.id === 'chest') {
        const img = element.querySelector('.chest-open-image');
        img.style.left = detailValue('chest', 'openX') + '%';
        img.style.bottom = -detailValue('chest', 'openY') + '%';
        img.style.width = (100 * detailValue('chest', 'openScale')) + '%';
        img.style.transformOrigin = 'left bottom';
        img.style.transform = `rotate(${detailValue('chest', 'openAngle')}deg) skewY(${detailValue('chest', 'openSkew')}deg) scaleX(${detailValue('chest', 'openWidth')})`;
        renderChestPerspective(element);
      }
      if (labels.has(item.id) && item.id!=='desk') {
        element.setAttribute('aria-pressed', String(selected === item.id));
      }
      element.classList.toggle('is-editing', editor.open && itemPicker.value === item.id);
    }
  }

  let previousStormFlash=0;
  function paintStormFlash(value,strikeId){
    const flash=reduceMotion.matches||document.hidden?0:Math.max(0,Math.min(1,value));
    if(flash===0&&previousStormFlash===0)return;
    previousStormFlash=flash;
    const stage=get('scene'),curtain=city.curtainState(game);
    const transmission=curtain==='closed'?.16:curtain==='half'?.50:1;
    const room=game.scene==='rental-room',hall=game.scene==='rental-corridor';
    const facingWindow=corridorTrial?corridorFacing==='window':parentPreview?.corridorFacing!=='stairs';
    const strength=room?.31*transmission:hall?(facingWindow?.29:.17):.32;
    stage.style.setProperty('--storm-flash',(flash*strength).toFixed(3));
    stage.style.setProperty('--storm-flash-origin',room?'48% 35%':hall&&facingWindow?'50% 42%':hall?'50% 72%':'50% 15%');
    const glass=get('corridorLightning');
    if(glass){
      glass.style.opacity=String(hall&&facingWindow?flash*.82:0);
      const bolt=get('corridorLightningBolt');
      if(bolt)bolt.setAttribute('transform','translate('+((strikeId%3)-1)*7+' 0)');
    }
  }
  // The small arched window needs its own pane-space particles rather than
  // moving a handful of strokes together. Reuse the existing weather frame.
  let hallPrecipitation=null;
  function paintHallPrecipitation(ms){
    if(!hallPrecipitation)return;
    const {rain,snow,wind,dir}=hallPrecipitation;
    const t=reduceMotion.matches?0:ms/1000;
    const wrap=(n,m)=>((n%m)+m)%m;
    const seed=(i,k)=>((i*73+k*47+i*i*13)%101)/101;
    const rainPath=get('hallRainParticles'),snowPath=get('hallSnowParticles');
    const rainCount=rain>0?Math.round(18+rain*25):0;
    const snowCount=snow>0?Math.round(15+snow*22):0;
    let lines='',flakes='';
    for(let i=0;i<rainCount;i++){
      const speed=105+seed(i,2)*95,dy=9+seed(i,3)*8,dx=dir*wind*dy*.48;
      const x=785+wrap(seed(i,0)*112+t*speed*dir*wind*.40,112);
      const y=350+wrap(seed(i,1)*166+t*speed,166);
      lines+='M'+x.toFixed(1)+' '+y.toFixed(1)+'l'+dx.toFixed(1)+' '+dy.toFixed(1);
    }
    for(let i=0;i<snowCount;i++){
      const speed=(12+seed(i,5)*15)*(1+wind*2.1);
      const x=785+wrap(seed(i,4)*112+t*dir*wind*25+Math.sin(t*1.5+i)*3,112);
      const y=350+wrap(seed(i,6)*166+t*speed,166);
      flakes+='M'+x.toFixed(1)+' '+y.toFixed(1)+'h.1';
    }
    rainPath?.setAttribute('d',lines);
    snowPath?.setAttribute('d',flakes);
  }
  function drawWeather(ms) {
    if (ms - lastWeatherFrame >= 33) {
      weather.draw(ms, 1);
      paintHallPrecipitation(ms);
      lastWeatherFrame = ms;
    }
    weatherFrame = requestAnimationFrame(drawWeather);
  }

  function glassWetness(actual, visible, preview) {
    const now = game.worldMinutes;
    if (preview !== 'auto') {
      if (visible.snow || visible.rain) return 0;
      return previewRainEndedAt === null
        ? 0 : Math.max(0, 1 - (now - previewRainEndedAt) / glassDryMinutes);
    }
    if (actual.snow || actual.rain) return 0;
    const blockStart = actual.block * 180;
    const elapsed = now - blockStart;
    if (blockStart === 0 || elapsed >= glassDryMinutes) return 0;
    const previous = weather.at(weather.seedFor(game), blockStart - 1, game.scene);
    return previous.rain ? 1 - elapsed / glassDryMinutes : 0;
  }

  // Ambient daylight uses the game clock, not the device clock.
  function corridorLighting(light,minute) {
    // Provisional public-hall schedule; the preview never changes world time.
    const lampOn=city.lightState(game,'corridor-lamps',{minute,preview:corridorPreview.value});
    const naturalReach=.64;
    const daylight=lighting.windowDaylight(light,{reach:naturalReach,bounce:.46});
    const result=lighting.adjacent({exterior:light,naturalReach,lamps:[{on:lampOn,strength:.66,color:[244,185,112]}]});
    return {...result,lampOn,daylight};
  }
  function renderDoorAmbient(portal) {
    const door=furniture.get('door');
    if(!door)return;
    const rgb=portal.color;
    const emission=lighting.doorwayEmission({source:portal,receiver:null,opening:1});
    const level=emission.interior;
    // Use exactly the same close-door cavity profile as the second-floor hall.
    const cavity=lighting.doorwayCavity(emission,'window');
    const css=channels=>'rgb('+channels.join(',')+')';
    door.style.setProperty('--portal-dark',css(cavity.stops[0]));
    door.style.setProperty('--portal-mid',css(cavity.stops[1]));
    door.style.setProperty('--portal-floor',css(cavity.stops[2]));
    door.style.setProperty('--door-light-core','rgb('+rgb.join(',')+')');
    door.style.setProperty('--door-light-strength',String(level*.48));
    const hall=get('corridor');
    hall.dataset.lamp=portal.lampOn?'on':'off';
    hall.dataset.facing=corridorTrial?corridorFacing:parentPreview?.corridorFacing==='stairs'?'stairs':'window';
    // Use actual SVG channel transfer rather than CSS brightness on nested
    // SVG images. Keep room emission and lit fixtures outside ambient darkness.
    // Keep the window and lamp contributions independent, even with the lamp on.
    const day=portal.daylight?.level??0;
    const ambient=Math.min(1.12,.2136+.6144*day+(portal.lampOn?.58*(1-.62*day):0));
    const lampBrightness=portal.lampOn?1:Math.max(.18,ambient*.85);
    hall.dataset.ambientBrightness=ambient.toFixed(3);
    hall.dataset.fixtureBrightness=lampBrightness.toFixed(3);
    hall.style.setProperty('--corridor-brightness',String(ambient));
    const daylight=portal.daylight;
    hall.style.setProperty('--hall-day-bounce',String(daylight?.bounce??0));
    const dayColor=daylight?.color??[235,225,202];
    for(const stop of hall.querySelectorAll('.hall-daylight-color'))stop.setAttribute('stop-color','rgb('+dayColor.join(',')+')');
    for(const group of hall.querySelectorAll('.hall-natural-light'))group.setAttribute('opacity',String(daylight?.bounce??0));
    // Remove daylight highlights baked into the original artwork at night,
    // including the inner mullions and the reflection on the original floor.
    const suppression=Math.pow(1-day,1.8);
    get('hallBakedFrameCorrection')?.setAttribute('opacity',String(suppression));
    get('hallBakedFloorCorrection')?.setAttribute('opacity',String(suppression*.94));
    for(const [id,channels] of [['hall-night-frame-filter',[.78,.61,.45]],['hall-night-floor-filter',[.95,.70,.48]]]){
      const nodes=hall.querySelectorAll('#'+id+' feComponentTransfer > *');
      nodes.forEach((node,i)=>node.setAttribute('slope',String(ambient*channels[i])));
    }
    for(const [id,value] of [['hall-ambient-filter',ambient],['hall-fixture-filter',lampBrightness]]){
      for(const channel of hall.querySelectorAll('#'+id+' feComponentTransfer > *')){
        channel.setAttribute('slope',value.toFixed(3));
      }
    }
    for(const glow of hall.querySelectorAll('.hall-lamp-glow'))glow.style.opacity=portal.lampOn?'1':'0';
    for(const glass of hall.querySelectorAll('.corridor-lantern-unlit'))glass.style.opacity=portal.lampOn?'0':'1';
    hall.style.setProperty('--corridor-window-shade',String(Math.min(.9,1-portal.natural/.64)));
    get('corridorLightingStatus').textContent=(portal.lampOn?'走廊壁燈亮著':'走廊壁燈熄滅')+'・'+(portal.natural>.12?'有自然光':'自然光微弱');
  }

  function paintRoomLight(state) {
    lightState=state;
    lighting.paint(lightCanvas,state);
    const door=furniture.get('door');
    if(door){door.style.setProperty('--door-seam-strength',String(state.portalProjection.seam));door.style.setProperty('--door-seam-color','rgb('+state.portalProjection.color.map(Math.round).join(',')+')');}
    lightBeam.style.opacity=String(state.beam);
    lightBeam.style.setProperty('--beam-width',String(state.beamWidth));
    lightBeam.style.setProperty('--beam-color','rgb('+state.beamColor.map(Math.round).join(',')+')');
  }
  function renderRoomLighting(light,portal) {
    const windowPlacement=placements.find(p=>p.id==='window'),lampPlacement=placements.find(p=>p.id==='lamp');
    const deskPlacement=placements.find(p=>p.id==='desk');
    // Sprite coordinates: lantern flame (293,60) on the 341×269 desk asset.
    // Position from bottom-centre anchor, including editor rotation and scale.
    const width=deskPlacement.width*deskPlacement.scale/100;
    const dx=(293/341-.5)*width,dy=(60-269)/341*width*16/9;
    const a=deskPlacement.angle*Math.PI/180;
    const deskX=deskPlacement.x/100+dx*Math.cos(a)-dy*9/16*Math.sin(a);
    const deskY=deskPlacement.y/100+dx*16/9*Math.sin(a)+dy*Math.cos(a);
    const doorPlacement=placements.find(p=>p.id==='door');
    const roomRect=get('room').getBoundingClientRect(),doorRect=furniture.get('door').getBoundingClientRect();
    const doorBounds=roomRect.width>0&&roomRect.height>0&&doorRect.width>0?{x:(doorRect.left-roomRect.left)/roomRect.width,y:(doorRect.top-roomRect.top)/roomRect.height,w:doorRect.width/roomRect.width,h:doorRect.height/roomRect.height}:null;
    const state=lighting.sample({portal,doorBounds,doorOpen:city.isOpen(game,'door'),doorX:doorPlacement.x/100,doorY:doorPlacement.y/100-.22,exterior:light,curtain:city.curtainState(game),lamp:city.lightState(game,'lamp'),deskLamp:city.lightState(game,'desk-lamp'),windowX:windowPlacement.x/100,lampX:lampPlacement.x/100,lampY:lampPlacement.y/100,deskX,deskY});
    const key=JSON.stringify(state);
    if(key===lightTarget)return;
    lightTarget=key;
    if(lightFrame)cancelAnimationFrame(lightFrame);
    lightFrame=0;
    if(!lightState||reduceMotion.matches||game.scene!=='rental-room'||document.hidden){paintRoomLight(state);return;}
    const start=lightState,at=performance.now(),duration=Math.abs(start.transmission-state.transmission)>.01?curtainDuration:Math.abs(start.portalProjection.strength-state.portalProjection.strength)>.01?360:420;
    function step(now){const t=Math.min(1,(now-at)/duration);paintRoomLight(lighting.interpolate(start,state,t*t*(3-2*t)));if(t<1)lightFrame=requestAnimationFrame(step);else lightFrame=0;}
    lightFrame=requestAnimationFrame(step);
  }
  window.addEventListener('resize',()=>{if(game.scene==='rental-room')renderWeather();});

  function paintWindowTwilight(layer,minute,kind){
    if(!layer||!exterior.paneTwilight)return;
    const look=exterior.paneTwilight(minute,kind||'clear');
    layer.style.opacity=look.opacity;
    layer.querySelector('path')?.style.setProperty('fill',look.color);
    if(layer.tagName==='rect')layer.style.fill=look.color;
  }

  function renderCorridorWindow(visible, light, minute) {
    const hall=get('corridor'),look=exterior.windowAppearance(light,visible,minute);
    hall.style.setProperty('--hall-exterior-brightness',look.brightness.toFixed(3));
    const paneShade=get('hallExteriorDarkness');
    if(paneShade){paneShade.setAttribute('opacity',look.shade.toFixed(3));paneShade.setAttribute('fill','rgb('+look.shadeColor.join(',')+')');}
    const paneTint=get('hallExteriorTint');
    if(paneTint){paneTint.setAttribute('fill',look.glassTint);paneTint.setAttribute('opacity',String(.10*Math.max(0,(light.outsideBrightness-.1)/.98)));}
    if(windowTwilightTrial)paintWindowTwilight(get('hallExteriorTwilight'),minute,visible.kind);
    hall.style.setProperty('--hall-glass-color',look.glassTint);
    hall.style.setProperty('--hall-glass-shade',look.glassOpacity.toFixed(3));
    hall.style.setProperty('--hall-glass-fog',look.fog.toFixed(3));
    hall.style.setProperty('--hall-glass-rain',String(look.rain));
    hall.style.setProperty('--hall-glass-snow',String(look.snow));
    hall.style.setProperty('--hall-roof-snow',String(Math.max(look.roofSnow,visible.snow?visible.snow*.6:0)));
    const facingWindow=game.scene==='rental-corridor'&&hall.dataset.facing==='window';
    hall.dataset.glassRain=String(facingWindow&&!document.hidden&&visible.rain>0);
    hall.dataset.glassSnow=String(facingWindow&&!document.hidden&&visible.snow>0);
    const rainOn=facingWindow&&!document.hidden&&visible.rain>0;
    const snowOn=facingWindow&&!document.hidden&&visible.snow>0;
    hallPrecipitation=rainOn||snowOn?{rain:rainOn?visible.rain:0,snow:snowOn?visible.snow:0,wind:visible.wind||0,dir:visible.windDir??-1}:null;
    const rainLayer=get('hallRainLayer'),snowLayer=get('hallSnowLayer');
    if(rainLayer){rainLayer.style.display=rainOn?'inline':'none';rainLayer.style.opacity=String(.62+(visible.rain||0)*.28);}
    if(snowLayer){snowLayer.style.display=snowOn?'inline':'none';snowLayer.style.opacity=String(.70+(visible.snow||0)*.22);}
    if(hallPrecipitation)paintHallPrecipitation(performance.now());
  }

  let liveLobby=null;
  function renderWeather() {
    const room = game.scene === 'rental-room';
    const preview = parentPreview?.kind||weatherPicker.value;
    const previewMinute=parentPreview?.lightMinute??previewTimes[lightPreview.value];
    const outside = exterior.sample(weather, game.worldMinutes, preview,game,{lightMinute:previewMinute,wind:parentPreview?.wind,windDir:parentPreview?.windDir});
    const {actual, visible,light} = outside;
    const isLobby=game.scene==='rental-lobby',isStreet=game.scene==='rental-street';
    if((isLobby||isStreet)&&!liveLobby&&window.DungeonResidenceLobbyV1)liveLobby=window.DungeonResidenceLobbyV1.mount(get('scene'));
    const lampPlan=city.lobbyLighting(game,{minute:previewMinute,brightness:light.outsideBrightness});
    // Look ahead only to the next natural transition; changing the preview does not alter that history.
    let streetApproach=0;
    if(isStreet&&preview==='auto'&&!actual.rain&&!actual.snow){
      const next=(actual.block+1)*180,until=next-game.worldMinutes;
      if(until>0&&until<30){
        const forthcoming=weather.at(weather.seedFor(game),next,'rental-street');
        if(forthcoming.rain)streetApproach=(1-until/30)*Math.min(1,forthcoming.rain*1.9);
      }
    }
    const streetSample={minute:previewMinute??game.worldMinutes,actual,light,weather:visible,mode:preview,approach:streetApproach};
    const noraDuty=city.noraCounter(game);
    const nora=isLobby&&noraDuty.available?city.noraLook(game.worldMinutes):null;
    liveLobby?.update(game.scene,parentPreview?.streetFacing,{light,visible,minute:previewMinute??game.worldMinutes,actualMinute:game.worldMinutes,seed:game.seed,lampPlan,nora,noraDuty,noraMail:!!parentPreview?.noraMail,noraSpeaking:!!parentPreview?.noraSpeaking,lobbyFacing:parentPreview?.lobbyFacing,keys:parentPreview?.lobbyKeys,umbrellaPlaced:isLobby&&city.umbrellaStatus(game).inStand,streetSample});
    const portal=corridorLighting(light,previewMinute??game.worldMinutes);
    renderRoomLighting(light,portal);
    renderDoorAmbient(portal);
    updateHallDoorLight(light,portal);
    renderCorridorWindow(visible, light, previewMinute ?? game.worldMinutes % 1440);
    get('street').style.filter = 'brightness('+Math.max(.14,light.outsideBrightness)+') saturate('+light.outsideSaturation+')';
    const windowShade = furniture.get('window').querySelector('.window-exterior-shade');
    // Pane darkness is sampled from outdoor light only; indoor lamps cannot illuminate the exterior.
    const roomLook=exterior.windowAppearance(light,visible,previewMinute??game.worldMinutes);
    windowShade.style.opacity=String(roomLook.shade);
    windowShade.querySelector('path').setAttribute('fill','rgb('+roomLook.shadeColor.join(',')+')');
    furniture.get('window').style.setProperty('--window-glass-opacity',String(roomLook.glassOpacity));
    const windowObject = furniture.get('window');
    if(windowTwilightTrial)paintWindowTwilight(windowObject.querySelector('.window-pane-twilight'),previewMinute??game.worldMinutes,visible.kind);
    if(rentalTownLights)window.DungeonRentalWindowSkyV1.paintTownLights(rentalTownLights,previewMinute??game.worldMinutes,visible,city.curtainState(game));
    windowObject.dataset.weather = visible.kind;
    const wetGlass = windowObject.querySelector('.window-wet-glass');
    wetGlass.hidden = Boolean(visible.rain);
    wetGlass.style.opacity =
      String(glassWetness(actual, visible, preview));
    const roofCover = preview === 'auto'
      ? Math.max(actual.snowCover, actual.snow * 0.18)
      : preview === 'blizzard' ? 0.95 : preview === 'snow' ? 0.72 : 0;
    windowObject.querySelector('.window-roof-snow').style.opacity = String(roofCover);
    windowObject.dataset.birds = !visible.rain && !visible.snow &&
      weather.activity('bird', visible) && weather.wildlifeWindMode('bird', visible.wind) === 'normal'
      ? 'normal' : 'quiet';
    get('roomWeather').hidden = campaignMode||(!room && game.scene!=='rental-corridor');
    const label = visible.name + (preview === 'auto' ? '' : '（預覽）');
    const status = get('windowWeatherStatus');
    if (status.textContent !== label) status.textContent = label;

    const audioVisible = !portrait.matches && !document.hidden &&
      (room || isLobby || game.scene === 'rental-corridor' || game.scene === 'rental-street' || game.scene === 'rental-washroom' || game.scene === 'rental-washroom-entry');
    const active = room && audioVisible && visible.kind !== 'clear';
    const stormActive=audioVisible&&visible.kind==='storm'&&!reduceMotion.matches;
    const hallWeatherActive=audioVisible&&!!hallPrecipitation&&!reduceMotion.matches;
    const audioActive = audioVisible && thunderSound && (visible.wind > 0 || visible.kind === 'storm');
    const audioShelter = room ? (city.curtainState(game) === 'closed' ? .42 : .66) :
      (game.scene === 'rental-washroom'||game.scene==='rental-washroom-entry') ? .38 : isLobby||game.scene === 'rental-corridor' ? .52 : 1;
    weather.set(visible, !active, reduceMotion.matches, {
      scene: 'home', particleSize: 3.4, sound: thunderSound,
      audioWeather: visible, audioShelter, audioVisible, onStormFlash:paintStormFlash
    });
    if ((active || audioActive || stormActive || hallWeatherActive) && !weatherFrame) weatherFrame = requestAnimationFrame(drawWeather);
    if(!stormActive)paintStormFlash(0,0);
    if (!active && !audioActive && !stormActive && !hallWeatherActive && weatherFrame) {
      cancelAnimationFrame(weatherFrame);
      weatherFrame = 0;
      lastWeatherFrame = 0;
    }
  }

  thunderButton.onclick = () => {
    thunderSound = !thunderSound;
    if (thunderSound) weather.unlockAudio();
    thunderButton.textContent = thunderSound ? '雷聲已開啟' : '雷聲已關閉';
    thunderButton.setAttribute('aria-pressed', String(thunderSound));
    renderWeather();
  };
  lightPreview.onchange=renderWeather;
  corridorPreview.onchange=renderWeather;
  if(otherDoorLightPreview)otherDoorLightPreview.onchange=renderWeather;
  weatherPicker.onchange = () => {
    const next = weatherPicker.value;
    if (next === 'auto' || weather.kinds[next]?.snow) previewRainEndedAt = null;
    else if (weather.kinds[lastWeatherPreview]?.rain && !weather.kinds[next]?.rain) {
      previewRainEndedAt = game.worldMinutes;
    }
    lastWeatherPreview = next;
    renderWeather();
  };
  reduceMotion.addEventListener('change',()=>{lightTarget=null;renderWeather();});
  portrait.addEventListener('change', renderWeather);
  document.addEventListener('visibilitychange', renderWeather);

  // One travel action; the two door toggles are visual-only and cost no world time.
  async function leaveThroughDoor() {
    if(doorTransit||curtainAnimating||game.scene!=='rental-room')return;
    doorTransit=true;
    const activeGame=game,transitions=window.DungeonCityTransitionsV1,t=transitions.passageTiming;
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,reduceMotion.matches?0:ms));
    const show=message=>{render();get('status').textContent=message;};
    let result;
    try{
      if(!city.isOpen(game,'door')){
        actWithFurnitureAudio('door','door-open');
        show('打開房門……');
        await wait(doorDuration+20);
      }
      await wait(t.pause);
      if(game!==activeGame||game.scene!=='rental-room')return;
      show('走出房間……');
      playMovement('wood');
      const wardrobeWasOpen=city.isOpen(game,'wardrobe');
      await transitions.passage(get('scene'),get('room'),'98% 72%',()=>{
        result=city.act(game,'door','leave');
        if(!result.ok)return;
        selected=null;hallDoorSelected=null;
        if(corridorTrial){
          prepareHallDoors();hallDoorOpen.add(rentalHallDoorId);
          poseHallDoor(rentalHallDoorId,1);
        }
        show('走出房間……');
      });
      if(result?.ok){
        await wait(t.settle);
        show('隨手關上房門……');
        void furnitureAudio?.play('door',false);
        if(corridorTrial){hallDoorOpen.delete(rentalHallDoorId);await animateHallDoor(rentalHallDoorId,false);}
        else await wait(doorDuration);
        if(wardrobeWasOpen&&!city.isOpen(game,'wardrobe'))void furnitureAudio?.play('wardrobe',false);
      }
    }catch(error){
      console.error('Room exit failed',error);
      if(!result?.ok)result={ok:false,reason:'未能切換地點，請再試一次。'};
    }finally{
      if(result?.ok){hallDoorOpen.delete(rentalHallDoorId);poseHallDoor(rentalHallDoorId,0);}
      doorTransit=false;
      if(result)get('status').textContent=result.ok?result.message+'（'+result.minutes+'分鐘）':result.reason;
      render();
    }
  }

  // All curtain commands use the same transition and lock, including window close-up.
  async function changeCurtain(key){
    if(curtainAnimating||doorTransit||game.scene!=='rental-room')return;
    const from = city.curtainState(game);
    const result=city.act(game,'window',key);
    if(!result.ok){get('status').textContent=result.reason;return;}
    const to = city.curtainState(game);
    if (furniturePreview && !sceneOnly && from !== to) {
      void furnitureAudio?.playCurtain(from === 'half' || to === 'half');
    }
    curtainAnimating=true;
    selected='window';
    const activeGame=game;
    try{
      get('status').textContent=result.message;
      render();
      await new Promise(resolve=>setTimeout(resolve,reduceMotion.matches?0:curtainDuration+40));
      if(activeGame!==game)return;
      if(city.curtainState(game)==='closed'&&observingWindow){
        await new Promise(resolve=>setTimeout(resolve,reduceMotion.matches?0:180));
        observingWindow=false;
      }
    }finally{
      curtainAnimating=false;
      render();
    }
  }


  // Independent corridor art trial. One physical ID is shared by both views.
  // The original art stays fixed: only a clipped leaf moves over its doorway.
  // Handle side refers to screen coordinates, not the physical door side.
  // Each approved view has its own handle/hinge arrangement.
  // Polygon is TL, TR, BR, BL. The knob ellipse is included in the moving leaf
  // and in the source-cover mask, so a protruding knob cannot remain on the jamb.
  const hallDoorGeometry = {
    window: {
      'door-05': {leaf:[81,105,237,184,237,864,81,985],handle:'left',knob:[98,588,19,20]},
      'door-04': {leaf:[25,51,88,76,88,442,25,489],handle:'left',knob:[44,265,10,12]},
      'door-03': {leaf:[9,24,49,36,49,291,9,320],handle:'left',knob:[16,180,7,9]},
      'door-02': {leaf:[47,185,213,92,213,1008,47,886],handle:'right',knob:[200,588,18,20]},
      'door-01': {leaf:[12,44,55,27,55,337,12,301],handle:'right',knob:[46,194,9,10]}
    },
    stairs: {
      'door-01': {leaf:[38,95,190,155,190,859,38,963],handle:'right',knob:[191,532,18,19]},
      'door-02': {leaf:[8,35,44,51,44,318,8,348],handle:'right',knob:[37,197,6,8]},
      'door-03': {leaf:[49,170,207,93,207,995,49,874],handle:'left',knob:[70,560,17,19]},
      'door-04': {leaf:[29,61,91,40,91,466,29,424],handle:'left',knob:[40.6,259.5,9,12]},
      'door-05': {leaf:[12,39,38,26,38,302,12,275],handle:'left',knob:[17,179,6,8]}
    }
  };
  // The first left-side room in the approved stair-to-window plan.
  // This is the provisional art-to-scene mapping, not a new room.
  const rentalHallDoorId='door-05',washroomHallDoorId='door-01';
  let hallRoomLight=null,hallReceiverLight=null,hallOtherRoomLight=null;
  const hallDoorOpen = new Set();
  const hallDoorLayers = new Map();
  let hallDoorBusy = false;
  let hallDoorSelected = null;
  function prepareHallDoors() {
    if ((!corridorTrial&&!sceneOnly) || hallDoorLayers.size) return;
    const ns = 'http://www.w3.org/2000/svg';
    function svg(tag, attrs={}) {
      const node = document.createElementNS(ns,tag);
      for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
      return node;
    }
    for (const [facing, doors] of Object.entries(hallDoorGeometry)) {
      for (const [id,geometry] of Object.entries(doors)) {
        if(sceneOnly&&id!==rentalHallDoorId&&id!==washroomHallDoorId)continue;
        const reverse=hallDoorGeometry[facing==='window'?'stairs':'window'][id];
        if(!reverse)throw new Error('Missing reverse door: '+id);
        const original=get('corridor').querySelector('[data-hall-view="'+facing+'"] [data-door-id="'+id+'"]');
        if(!original)continue;
        const mounted=doorMotion.mount(original,geometry,{prefix:'hall-leaf-'+facing+'-'+id,filter:'url(#hall-ambient-filter)'});
        const {x,y,clipId,tl,tr,br,bl,reveal}=mounted;
        let emission=null;
        {
          const rental=id===rentalHallDoorId;
          const lightGroup=svg('g',{transform:'translate('+x+' '+y+')','pointer-events':'none','aria-hidden':'true'});
          const gid=clipId+'-spill';
          const bottomA=bl,bottomB=br;
          // Project from the actual threshold onto the floor plane, with
          // view-specific perspective. Soft edges preserve the wood texture.
          const side=x<836?1:-1;
          const near=[(bottomA[0]+bottomB[0])/2,(bottomA[1]+bottomB[1])/2];
          const leafHeight=((bl[1]-tl[1])+(br[1]-tr[1]))/2;
          const closeView=leafHeight>540;
          const reach=rental?(facing==='stairs'?245:475):Math.min(445,Math.max(155,leafHeight*.55));
          const spread=rental?(facing==='stairs'?1.65:2.05):(closeView?1.8:1.65);
          const half=[(bottomB[0]-bottomA[0])*spread/2,(bottomB[1]-bottomA[1])*spread/2];
          // The near window-facing doorway opens toward the foreground.
          // Positive screen Y means light extends down; the floor clip lets
          // the beam naturally continue beyond the lower edge of the scene.
          const dy=rental?(facing==='stairs'?reach*.51:reach*.10):reach*(closeView?.10:.43);
          const far=[near[0]+side*reach,near[1]+dy];
          // Near door: broaden the footprint asymmetrically into the visible
          // floor while the central ray still travels toward the foreground.
          const nearFan=rental?facing==='window':closeView;
          const fanHeight=rental?135:Math.min(130,leafHeight*.17);
          const farA=nearFan?[near[0]+side*reach*(side>0?.82:1.12),far[1]+side*fanHeight]:[far[0]-half[0],far[1]-half[1]];
          const farB=nearFan?[near[0]+side*reach*(side>0?1.12:.82),far[1]-side*fanHeight]:[far[0]+half[0],far[1]+half[1]];
          const poly=p=>p.map(q=>q.join(',')).join(' ');
          const grad=svg('linearGradient',{id:gid,gradientUnits:'userSpaceOnUse',x1:near[0],y1:near[1],x2:far[0],y2:far[1]});
          const nearStop=svg('stop',{offset:'0%','stop-opacity':facing==='window'?'.98':'.90'});
          const midStop=svg('stop',{offset:'42%','stop-opacity':facing==='window'?'.70':'.39'});
          const farStop=svg('stop',{offset:'100%','stop-opacity':'0'});
          grad.append(nearStop,midStop,farStop);
          const blurId=gid+'-soft';
          const blur=svg('filter',{id:blurId,filterUnits:'userSpaceOnUse',x:-x-30,y:-y-30,width:1732,height:1001,'color-interpolation-filters':'sRGB'});
          blur.append(svg('feGaussianBlur',{stdDeviation:facing==='stairs'?4.5:8}));
          const floorId=gid+'-floor';
          const floorClip=svg('clipPath',{id:floorId,clipPathUnits:'userSpaceOnUse'});
          const floor=facing==='stairs'?[[120,941],[585,597],[980,565],[1510,941]]:[[125,941],[648,589],[1000,589],[1540,941]];
          floorClip.append(svg('polygon',{points:poly(floor.map(([px,py])=>[px-x,py-y]))}));
          const floorGroup=svg('g',{'clip-path':'url(#'+floorId+')'});
          const spill=svg('polygon',{points:poly([bottomA,bottomB,farB,farA]),fill:'url(#'+gid+')',filter:'url(#'+blurId+')',opacity:0});
          spill.style.mixBlendMode='screen';
          floorGroup.append(spill);
          let bounce=null,bounceStops=[];
          if(nearFan){
            const bounceId=gid+'-bounce';
            const bounceGrad=svg('radialGradient',{id:bounceId});
            bounceStops=[svg('stop',{offset:'0%','stop-opacity':'.62'}),svg('stop',{offset:'45%','stop-opacity':'.32'}),svg('stop',{offset:'100%','stop-opacity':'0'})];
            bounceGrad.append(...bounceStops);
            floorGroup.append(bounceGrad);
            bounce=svg('ellipse',{cx:near[0]+side*(rental?130:reach*.28),cy:near[1]+8,rx:rental?255:reach*.55,ry:rental?115:reach*.25,fill:'url(#'+bounceId+')',opacity:0});
            bounce.style.mixBlendMode='screen';
            floorGroup.append(bounce);
          }
          // A dim, graded cavity instead of a flat luminous rectangle.
          const cavityId=gid+'-cavity';
          const cavityGrad=svg('linearGradient',{id:cavityId,gradientUnits:'userSpaceOnUse',
            x1:(tl[0]+tr[0])/2,y1:Math.min(tl[1],tr[1]),
            x2:(bl[0]+br[0])/2,y2:Math.max(bl[1],br[1])});
          const cavityStops=[svg('stop',{offset:'0%','stop-color':'#000'}),svg('stop',{offset:'48%','stop-color':'#000'}),svg('stop',{offset:'100%','stop-color':'#000'})];
          cavityGrad.append(...cavityStops);
          const interior=reveal.lastElementChild;
          interior.setAttribute('fill','url(#'+cavityId+')');
          const reflection=svg('polyline',{points:poly([bl,tl,tr,br]),fill:'none','stroke-width':facing==='stairs'?3.4:6,'stroke-linejoin':'round',filter:'url(#'+blurId+')',opacity:0});
          reflection.style.mixBlendMode='screen';
          // Cut the emitted seam to the inner threshold, rather than drawing
          // a bright full-width stroke across the wooden frame or floor.
          const nearStairDoor=facing==='stairs'&&(id==='door-01'||id==='door-03');
          const inset=nearStairDoor?.025:.025;
          const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
          const seamA=lerp(bottomA,bottomB,inset);
          const seamB=lerp(bottomA,bottomB,1-inset);
          const seamId=gid+'-seam';
          const seamGrad=svg('linearGradient',{id:seamId,gradientUnits:'userSpaceOnUse',x1:seamA[0],y1:seamA[1],x2:seamB[0],y2:seamB[1]});
          const seamStops=[0,.18,.82,1].map((v,i)=>svg('stop',{offset:v,'stop-opacity':i===0||i===3?.65:1}));
          seamGrad.append(...seamStops);
          const seam=svg('line',{x1:seamA[0],y1:seamA[1],x2:seamB[0],y2:seamB[1],'stroke-width':Math.max(1,Math.abs(br[0]-bl[0])*.025),'stroke-linecap':'round',stroke:'url(#'+seamId+')',opacity:0});
          const lightDefs=svg('defs');
          lightDefs.append(grad,blur,floorClip,cavityGrad,seamGrad);
          lightGroup.append(lightDefs,floorGroup,reflection,seam);
          // Keep the open cavity and moving leaf above the emitted light.
          original.after(lightGroup);
          emission={spill,seam,seamStops,nearStairDoor,nearStop,midStop,farStop,reflection,cavityStops,bounce,bounceStops};
        }
        if(!hallDoorLayers.has(id))hallDoorLayers.set(id,[]);
        hallDoorLayers.get(id).push({...mounted,id,facing,emission});
      }
    }
  }
  function paintHallDoorLight(layer){
    if(!layer.emission||!hallRoomLight||!hallReceiverLight)return;
    const source=layer.id===rentalHallDoorId?hallRoomLight:layer.id===washroomHallDoorId&&sceneOnly?{natural:0,artificial:(game.scene==='rental-washroom-entry'||game.scene==='rental-washroom'||(lifeTraceState?.entry??game.entryNpcCount??game.flags?.entryNpcCountV1??0)>0||(lifeTraceState?.bath??game.washroomNpcCount??game.flags?.washroomNpcCountV1??0)>0)?.77:0,color:[255,204,133]}:hallOtherRoomLight;
    if(!source)return;
    const p=lighting.doorwayEmission({source,receiver:hallReceiverLight,opening:layer.progress});
    const {spill,seam,seamStops,nearStairDoor,nearStop,midStop,farStop,reflection,cavityStops,bounce,bounceStops}=layer.emission;
    // A restrained warm bounce from timber in the stair-facing view.
    // Keep the sampled daylight/weather colour and lamp state authoritative.
    const cavity=lighting.doorwayCavity(p,layer.facing);
    const rgb='rgb('+cavity.rgb.join(',')+')';
    for(const [i,channels] of cavity.stops.entries()){
      const color='rgb('+channels.join(',')+')';
      cavityStops[i].setAttribute('stop-color',color);
      cavityStops[i].style.stopColor=color;
    }
    for(const stop of seamStops)stop.setAttribute('stop-color',rgb);
    seam.setAttribute('opacity',String(p.seam));
    nearStop.setAttribute('stop-color',rgb);midStop.setAttribute('stop-color',rgb);farStop.setAttribute('stop-color',rgb);
    spill.setAttribute('opacity',String(Math.min(.90,p.spill*(layer.facing==='window'?1.48:.9))));
    reflection.setAttribute('stroke',rgb);
    reflection.setAttribute('opacity',String(p.spill*(layer.facing==='window'?.47:.30)));
    if(bounce){
      for(const stop of bounceStops)stop.setAttribute('stop-color',rgb);
      bounce.setAttribute('opacity',String(Math.min(.54,p.spill*.76)));
    }
  }
  function updateHallDoorLight(exteriorLight,receiver){
    const controls=get('otherDoorLightControls');
    if(controls)controls.hidden=!corridorTrial||game.scene!=='rental-corridor';
    if((!corridorTrial&&!sceneOnly)||!lighting.roomEmission)return;
    hallRoomLight=lighting.roomEmission({exterior:exteriorLight,curtain:city.curtainState(game),lamp:city.lightState(game,'lamp'),deskLamp:city.lightState(game,'desk-lamp')});
    hallReceiverLight=receiver;
    // Preview-only source, not a saved tenant schedule or real room state.
    const mode=otherDoorLightPreview?.value||'on';
    hallOtherRoomLight=mode==='daylight'
      ?lighting.roomEmission({exterior:exteriorLight,curtain:'open',lamp:false,deskLamp:false})
      :{natural:0,artificial:mode==='on'?.77:0,color:[255,204,133]};
    for(const layers of hallDoorLayers.values())for(const layer of layers)paintHallDoorLight(layer);
  }
  // Camera-space rigid rotation. The closed artwork determines the depth
  // of each vertical edge from its apparent height. Rotate into the room,
  // away from the corridor, and let the doorway itself occlude the leaf.
  function poseHallDoor(id,progress){
    for(const layer of hallDoorLayers.get(id)||[]){
      layer.progress=progress;
      paintHallDoorLight(layer);
      doorMotion.pose(layer,progress);
    }
  }
  async function animateHallDoor(id,opening){
    await doorMotion.animate(opening,progress=>poseHallDoor(id,progress),{
      duration:reduceMotion.matches?0:window.DungeonCityTransitionsV1.timing.door
    });
  }
  // Returning is one travel action, with zero-minute visual door toggles.
  async function returnThroughDoor(){
    if(doorTransit||hallDoorBusy||curtainAnimating||game.scene!=='rental-corridor')return;
    const activeGame=game,transitions=window.DungeonCityTransitionsV1,t=transitions.passageTiming;
    doorTransit=true;
    let result;
    const wait=ms=>new Promise(resolve=>setTimeout(resolve,reduceMotion.matches?0:ms));
    const show=message=>{render();get('status').textContent=message;};
    try{
      if(corridorTrial)prepareHallDoors();
      const wasOpen=corridorTrial&&hallDoorOpen.has(rentalHallDoorId);
      if(!wasOpen){
        show('打開房門……');
        void furnitureAudio?.play('door',true);
        if(corridorTrial){
          hallDoorOpen.add(rentalHallDoorId);
          await animateHallDoor(rentalHallDoorId,true);
        }else await wait(doorDuration);
      }
      await wait(t.pause);
      if(game!==activeGame||game.scene!=='rental-corridor')return;
      show('走進房間……');
      playMovement('wood');
      await transitions.passage(get('scene'),get('corridor'),corridorFacing==='window'?'12% 70%':'64% 58%',()=>{
        result=city.act(game,'return','return');
        if(!result.ok)return;
        city.act(game,'door','door-open');
        hallDoorOpen.delete(rentalHallDoorId);
        poseHallDoor(rentalHallDoorId,0);
        hallDoorSelected=null;selected=null;
        show('走進房間……');
      });
      if(!result?.ok)return;
      await wait(t.settle);
      actWithFurnitureAudio('door','door-close');
      show('隨手關上房門……');
      await wait(doorDuration);
    }catch(error){
      console.error('Room return failed',error);
      result={ok:false,reason:'房門轉場未能完整播放。'};
    }finally{
      if(game===activeGame&&game.scene==='rental-room'&&city.isOpen(game,'door'))city.act(game,'door','door-close');
      doorTransit=false;
      if(result)get('status').textContent=result.ok?'回到私人房間，隨手關上房門。（'+result.minutes+'分鐘）':result.reason;
      render();
    }
  }
  async function toggleHallDoor(id) {
    if(doorTransit||hallDoorBusy||game.scene!=='rental-corridor'||!corridorTrial)return;
    prepareHallDoors();
    if(!hallDoorLayers.has(id))return;
    hallDoorBusy=true;
    const wasOpen=hallDoorOpen.has(id), opening=!wasOpen;
    if(opening)hallDoorOpen.add(id);else hallDoorOpen.delete(id);
    hallDoorSelected=id;
    get('status').textContent=opening?'正在打開門……':'正在關上門……';
    render();
    if(furnitureAudio)void furnitureAudio.play('door',opening);
    try {
      await animateHallDoor(id,opening);
    } finally {
      poseHallDoor(id,opening?1:0);
      hallDoorBusy=false;
      get('status').textContent=opening?'門已打開（素材預覽）。':'門已關上。';
      render();
    }
  }

  let lastSceneView = null;
  let lifeTraceState=null,entryTraceLayer=null;
  let entryPassagePrevious=null,entryNpcDoorEpoch=0,entryNpcDoorActive=false,entryPlayerDoor=false;
  function setSharedEntryDoor(open,instant=false){const entry=get('entryRoom');if(!entry)return;entry.dataset.instant=String(instant);entry.dataset.open=String(!!open);if(instant){void entry.offsetWidth;entry.dataset.instant='false';}}
  function cancelNpcEntryDoor(){entryNpcDoorEpoch++;if(entryNpcDoorActive&&!entryPlayerDoor)setSharedEntryDoor(false,true);entryNpcDoorActive=false;}
  let hallNpcEpoch=0,hallNpcActive=false;
  function cancelNpcHallDoor(){hallNpcEpoch++;if(hallNpcActive&&!entryPlayerDoor)poseHallDoor(washroomHallDoorId,0);hallNpcActive=false;}
  function setPlayerEntryDoorLock(locked){cancelNpcEntryDoor();cancelNpcHallDoor();entryPlayerDoor=!!locked;}
  async function animateNpcHallPassage(){
   if(entryPlayerDoor||hallNpcActive||doorTransit||hallDoorBusy||document.hidden||reduceMotion.matches||game.scene!=='rental-corridor')return;
   prepareHallDoors();if(!hallDoorLayers.has(washroomHallDoorId))return;
   const own=++hallNpcEpoch;hallNpcActive=true;
   const valid=()=>own===hallNpcEpoch&&!entryPlayerDoor&&!document.hidden&&game.scene==='rental-corridor';
   const step=opening=>doorMotion.animate(opening,p=>{if(valid())poseHallDoor(washroomHallDoorId,p);},{duration:window.DungeonCityTransitionsV1.timing.door});
   try{
    if(thunderSound)void furnitureAudio?.play('door',true);await step(true);if(!valid())return;
    if(thunderSound)playMovement('wood');await new Promise(resolve=>setTimeout(resolve,350));if(!valid())return;
    if(thunderSound)void furnitureAudio?.play('door',false);await step(false);
   }finally{if(own===hallNpcEpoch){hallNpcActive=false;if(!entryPlayerDoor)poseHallDoor(washroomHallDoorId,0);}}
  }
  async function animateNpcEntryDoor(){
   if(entryPlayerDoor||entryNpcDoorActive||game.scene!=='rental-washroom-entry'||document.hidden||reduceMotion.matches)return;
   const own=++entryNpcDoorEpoch;entryNpcDoorActive=true;
   const valid=()=>own===entryNpcDoorEpoch&&!entryPlayerDoor&&game.scene==='rental-washroom-entry'&&!document.hidden;
   const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
   try{if(thunderSound)void furnitureAudio?.play('door',true);setSharedEntryDoor(true);await wait(920);if(!valid())return;await wait(220);if(!valid())return;if(thunderSound)void furnitureAudio?.play('door',false);setSharedEntryDoor(false);await wait(920);}
   finally{if(own===entryNpcDoorEpoch){entryNpcDoorActive=false;if(!entryPlayerDoor)setSharedEntryDoor(false,true);}}
  }
  function syncNpcEntryDoor(){
   const preview=parentPreview?.lifeTraces??'natural',core=window.DungeonNpcCoreV1;
   const location=core?.routineAt('aino',game.seed,game.worldMinutes,core.claimsFor(game))?.location;
   const next={scene:game.scene,seed:game.seed,minute:game.worldMinutes,location,preview},previous=entryPassagePrevious;entryPassagePrevious=next;
   if(game.scene!=='rental-washroom-entry'||document.hidden)cancelNpcEntryDoor();
   if(game.scene!=='rental-corridor'||document.hidden)cancelNpcHallDoor();
   if(entryPlayerDoor||externalPassage||document.hidden)return;
   if(window.DungeonCityTransitionsV1.npcEntryPassage(previous,next))void animateNpcEntryDoor();
   if(window.DungeonCityTransitionsV1.npcHallPassage(previous,next))void animateNpcHallPassage();
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelNpcEntryDoor();cancelNpcHallDoor();entryPassagePrevious=null;}});
  let sharedWashroomOccupied=false,sharedWashroomLit=false,sharedWashroomTimer=null,sharedWashroomScene=null;
  function syncSharedWashroomLighting(entry,sceneId,entryNpcCount,washroomNpcCount){
    const npc=Number(entryNpcCount)>0||Number(washroomNpcCount)>0;
    const occupied=city.lightState(game,'washroom-lamps',{scene:sceneId,occupants:Number(npc)}),wasOccupied=sharedWashroomOccupied;
    const sceneChanged=sharedWashroomScene!==sceneId;
    sharedWashroomOccupied=occupied;sharedWashroomScene=sceneId;
    const paint=(lit,instant=false)=>{
      sharedWashroomLit=lit;
      if(entry){entry.dataset.entryInstant=String(instant);entry.dataset.entryLit=String(lit);entry.querySelector('.entry-inside').dataset.lit=String(lit);if(instant){void entry.offsetWidth;entry.dataset.entryInstant='false';}}
      window.DungeonWashroomEffectsV1?.setSharedLighting(lit,instant,sharedWashroomScene);
    };
    if(!occupied){clearTimeout(sharedWashroomTimer);sharedWashroomTimer=null;paint(false,true);return;}
    if(npc||reduceMotion.matches||document.hidden){clearTimeout(sharedWashroomTimer);sharedWashroomTimer=null;paint(true,true);return;}
    if(wasOccupied){if(sceneChanged)paint(sharedWashroomLit,true);return;}
    clearTimeout(sharedWashroomTimer);paint(false,true);
    sharedWashroomTimer=setTimeout(()=>{sharedWashroomTimer=null;if(sharedWashroomOccupied)paint(true);},520);
  }
  // Shared bag motion: transform only the isolated art, never its scene coordinates.
  let heldBagMotion=null;
  function finishBagMotion(){if(heldBagMotion){heldBagMotion.cancel();heldBagMotion=null;}}
  async function animateBagArt(node,taking,entry=false,hold=false){
    if(thunderSound)void movementAudio?.playLife(taking?'bag-take':'bag-store');
    finishBagMotion();
    if(!node?.animate||node.hidden||!node.getBoundingClientRect().width||reduceMotion.matches||!node.complete||!node.naturalWidth)return;
    const h=get('scene').getBoundingClientRect().height,dy=Math.max(12,h*.105),dx=Math.max(3,h*.022);
    const origin=entry?'16.7% 71.5%':'50% 92%';
    const pose=(x,y,sx,sy,a,opacity,offset)=>({transformOrigin:origin,transform:'translate('+x+'px,'+y+'px) rotate('+a+'deg) scale('+sx+','+sy+')',opacity,offset});
    const rest=pose(0,0,1,1,0,1,0);
    const frames=taking?[rest,pose(0,-h*.009,1,1.025,-1,1,.16),pose(dx*.65,-dy*.68,1,1,-3,1,.65),pose(dx,-dy,.98,.98,-4,0,1)]:[pose(dx,-dy,.98,.98,-4,0,0),pose(dx*.65,-dy*.66,1,1,-2,1,.23),pose(0,0,1.025,.955,0,1,.72),pose(0,-h*.004,1.005,1.005,0,1,.86),pose(0,0,1,1,0,1,1)];
    const duration=taking?750:950,motion=node.animate(frames,{duration,easing:'ease-in-out',fill:'both'});
    let timer;
    try{await Promise.race([motion.finished.catch(()=>{}),new Promise(resolve=>{timer=setTimeout(resolve,duration+180);})]);}
    finally{clearTimeout(timer);if(taking&&hold)heldBagMotion=motion;else motion.cancel();}
  }
  async function travelBagMotion(mode){
    const entry=game.scene==='rental-washroom-entry';
    if(!entry&&game.scene!=='rental-room')return;
    const node=entry?get('entryRoom').querySelector('[data-entry-prop="luggage"]'):bedsideBagArt;
    await animateBagArt(node,mode==='take',entry,true);
  }
  function render() {
    if(!sceneOnly)weather.exposure(game,weather.isIndoor(game.scene));
    saveCampaign();
    const room = game.scene === 'rental-room';
    if(!room||(!curtainAnimating&&city.curtainState(game)==='closed'))observingWindow=false;
    get('scene').dataset.scene = game.scene;
    const entry=get('entryRoom'),traceCore=window.DungeonLifeTracesV1;
    lifeTraceState=traceCore?.washroomState(game.seed,game.worldMinutes,{claims:window.DungeonNpcCoreV1?.claimsFor(game),entry:game.entryNpcCount??game.flags?.entryNpcCountV1,bath:game.washroomNpcCount??game.flags?.washroomNpcCountV1,luggage:!!city.entryBag(game),laundry:city.washroomStock(game).towel===0?'full':'empty'},parentPreview?.lifeTraces??'natural')||null;
    if(entry&&traceCore){entryTraceLayer??=traceCore.mountEntry(entry);entryTraceLayer?.paint(lifeTraceState);}
    syncNpcEntryDoor();
    const entryNpcs=lifeTraceState?.entry??game.entryNpcCount??game.flags?.entryNpcCountV1??0,bathNpcs=lifeTraceState?.bath??game.washroomNpcCount??game.flags?.washroomNpcCountV1??0;
    const innerNpcs=lifeTraceState?.innerBasinSlots?.length??0;
    syncSharedWashroomLighting(entry,game.scene,entryNpcs,Number(bathNpcs)+innerNpcs);
    window.DungeonWashroomEffectsV1?.sync(game.scene,thunderSound,game.worldMinutes,city.washroomStock(game),Number(entryNpcs)+Number(bathNpcs)+innerNpcs,lifeTraceState?.props?.benchTowel??null,{bath:Number(bathNpcs),residual:lifeTraceState?.steamResidual??0,floorWet:lifeTraceState?.floorWet??0,style:lifeTraceState?.steamStyle??0,activity:lifeTraceState?.activity,entryWater:lifeTraceState?.entryWater,innerWater:lifeTraceState?.innerWater,innerWaterSlots:lifeTraceState?.innerWaterSlots,slots:lifeTraceState?.bathroomSlots,visitId:lifeTraceState?.visitId,temperature:weather.environmentAt(weather.seedFor(game),game.worldMinutes,game.scene,weather.microControls(game)).actual?.temperature});
    const viewKey = observingWindow ? 'window-view' : game.scene;
    const transitions = window.DungeonCityTransitionsV1;
    if (!doorTransit && !externalPassage && transitions.sceneFadeAllowed(lastSceneView, viewKey)) transitions.fadeScene(get('scene'));
    lastSceneView = viewKey;
    get('room').dataset.observing=String(observingWindow);
    get('room').dataset.lamp = city.isOpen(game, 'lamp') ? 'on' : 'off';
    get('room').dataset.curtains = city.curtainState(game);
    // The parent owns all gameplay UI. Do not build hidden log, controls,
    // inventory or report widgets for every embedded frame update.
    if(sceneOnly){if(room)renderFurniture();renderWeather();return;}
    editor.hidden = !room||observingWindow;
    get('clock').textContent = time.format(game.worldMinutes)+'・'+time.parts(game.worldMinutes).periodLabel;
    const lobby=game.scene==='rental-lobby',corridor=game.scene==='rental-corridor',washroom=game.scene==='rental-washroom',entryRoom=game.scene==='rental-washroom-entry';
    get('place').textContent = room ? '城鎮出租屋' : corridor?'二樓公共走廊':entryRoom?'公共盥洗間前室':washroom?'公共盥洗間':lobby?'一樓大廳':'城鎮街道';
    get('description').textContent = observingWindow?'住宅區・二樓窗前觀景':room ? '住宅區・二樓私人房間' : corridor?'住宅區・二樓住宿區':entryRoom?'住宅區・二樓置物區':washroom?'住宅區・二樓共用盥洗間':lobby?'住宅區・一樓入口':'住宅區・街道';
    stairsButton.style.display=lobby||corridor&&!corridorTrial?'':'none';
    stairsButton.textContent=lobby?'玻璃木門':'下樓樓梯';
    stairsButton.onclick=()=>select(lobby?'street-door':'stairs');
    returnButton.hidden=corridor&&corridorTrial;
    returnButton.textContent=corridor?'返回房間':washroom?'返回前室':lobby?'上樓':'返回一樓大廳';
    if(lobby)returnButton.onclick=()=>select('stairs');
    else returnButton.onclick=()=>select('return');
    if (corridor && corridorTrial) get('description').textContent += corridorFacing==='stairs'?' · 面向樓梯':' · 面向採光窗';
    stairsButton.setAttribute('aria-pressed',String(selected==='stairs'));
    get('clothes').textContent = city.wornNames(game).join('、')||'室內衣著';
    if(!sceneOnly){
      const local=weather.environmentAt(weather.seedFor(game),game.worldMinutes,game.scene,weather.microControls(game)).local;
      get('description').textContent+=' · '+local.temperature+'°C · 濕度 '+local.humidity+'%';
    }
    reportButton.style.display=game.scene==='rental-street'?'':'none';
    reportButton.setAttribute('aria-pressed',String(selected==='report-office'));
    const report=city.reportStatus(game);
    const notice=get('notice');
    notice.textContent=report.completed?report.message:!report.read&&report.notice==='desk'?'可查看桌上的校方通知。':'燈火會報到｜第1日 09:00–11:00\n'+report.message+'\n'+report.requirements.map(r=>(r.ok?'✓ ':'○ ')+r.label).join('\n');
    notice.style.whiteSpace='pre-line';

    const entries = [...game.travelLog].reverse().map(entry => {
      const row = document.createElement('div');
      row.className = 'entry';
      const message = document.createElement('div');
      message.textContent = entry.message;
      const thought = document.createElement('small');
      thought.textContent = entry.thought || time.format(entry.worldMinute);
      row.append(message, thought);
      return row;
    });
    get('log').replaceChildren(...entries);
    renderFurniture();
    renderWeather();
    returnButton.setAttribute('aria-pressed', String(selected === 'return'));

    const view = city.interactionView(game, selected,{standalone:true});
    const choices = get('choices');
    get('reset').disabled=doorTransit||curtainAnimating||hallDoorBusy;
    get('layoutQuick').disabled=doorTransit||curtainAnimating||observingWindow||hallDoorBusy;
    choices.replaceChildren();
    if (corridor && corridorTrial) {
      prepareHallDoors();
      for(const layers of hallDoorLayers.values())for(const layer of layers)paintHallDoorLight(layer);
      const addTrialControl=(label,action)=>{
        const control=button(label,action);control.disabled=hallDoorBusy||doorTransit;choices.append(control);return control;
      };
      addTrialControl(corridorFacing === 'stairs' ? '轉向採光窗' : '轉向樓梯', () => {
        corridorFacing = corridorFacing === 'stairs' ? 'window' : 'stairs';
        select(null);
        get('choices').firstElementChild?.focus({preventScroll:true});
      });
      addTrialControl('返回房間', () => {void returnThroughDoor();});
      if (corridorFacing === 'stairs') addTrialControl('樓梯', () => {hallDoorSelected=null;select('stairs');});
      if(!view){
        for(const id of Object.keys(hallDoorGeometry[corridorFacing])){
          const open=hallDoorOpen.has(id);
          const control=addTrialControl('門 '+id.slice(-2)+(id===rentalHallDoorId?'（租屋）':'')+'・'+(open?'關上':'打開'),()=>void toggleHallDoor(id));
          control.setAttribute('aria-pressed',String(open));
        }
      }
    }
    if(observingWindow){
      get('dialogTitle').textContent='窗外的城鎮';
      get('dialogText').textContent=curtainAnimating?'正在拉動窗簾……':'從二樓的窗戶望出去，屋頂與街巷在遠方延伸。';
      for(const [key,label] of city.inspect(game,'window').actions.filter(([key])=>key.startsWith('curtain-'))){
        const control=button(label,()=>{void changeCurtain(key);});
        control.disabled=curtainAnimating;
        choices.append(control);
      }
      const back=button('離開窗前',()=>{if(curtainAnimating)return;observingWindow=false;selected='window';get('status').textContent='';render();});
      back.disabled=curtainAnimating;
      choices.append(back);
      return;
    }
    if (!view) {
      get('dialogTitle').textContent = room ? '出租屋' : corridor?'二樓公共走廊':'住宅區街道';
      get('dialogText').textContent = room
        ? '你記得自己是受軍校安排來到這座城鎮。今天先安頓生活。'
        : corridor?(corridorTrial&&hallDoorSelected?'門 '+hallDoorSelected.slice(-2)+'・'+(hallDoorOpen.has(hallDoorSelected)?'已打開':'已關上')+'。轉向後仍保留同一扇門的狀態。':'木造走廊通往其他房間及下樓的樓梯。'):'街坊正開始一天的生活。';
      return;
    }

    get('dialogTitle').textContent = selected==='report-notice'?'報到須知':selected==='report-office'?'燈火會報到（流程測試）':room ? (labels.get(selected)??(selected==='wardrobe-items'?'衣物管理':city.wardrobeItems.find(item=>'wardrobe-item:'+item.id===selected)?.name??'衣櫃')) : selected==='stairs'?'樓梯':corridor?'返回房間':'返回住宅走廊';
    get('dialogText').textContent = view.text;
    if(view.exitLabel){const parent=city.isDrawer(selected)?'desk-drawers':['desk-drawers','desk-notice'].includes(selected)?'desk':null;const exit=button(parent==='desk-drawers'?'返回抽屜':parent==='desk'?'返回書桌':view.exitLabel,()=>select(parent));exit.disabled=doorTransit||curtainAnimating;choices.append(exit);}
    for (const [key, label] of view.actions) {
      const choice=button(label, () => {
        if(doorTransit||curtainAnimating)return;
        if(key==='desk-drawers-view'){select('desk-drawers');return;}
        if(key==='desk-notice-view'){select('desk-notice');return;}
        if(key.startsWith('drawer-view:')){select(key.slice(12));return;}
        if(key==='bag-view'||key.startsWith('bag-view:')){const bag=key==='bag-view'?city.bedBag(game):city.bagById(game,key.slice(9));if(bag)select(bag.id);return;}
        if(key==='bag-place-select'){select('bag-place-select');return;}
        if(key==='bag-back'){select(game.scene==='rental-washroom-entry'?'entry-bench':'bed');return;}
        if(key==='notice-back'){select('desk');return;}
        if(key==='report-back'){select(selected==='report-notice'?'report-office':null);return;}
        if(key==='notice-view'){select('report-notice');return;}
        if(key==='storage-list'){select('wardrobe-items');return;}
        if(key==='storage-back'){select('wardrobe');return;}
        if(key.startsWith('item:')){select('wardrobe-item:'+key.slice(5));return;}
        if(key.startsWith('curtain-')){void changeCurtain(key);return;}
        if(key==='leave'){void leaveThroughDoor();return;}
        if(key==='return'&&game.scene==='rental-corridor'){void returnThroughDoor();return;}
        const fromScene=game.scene;
        const result = actWithFurnitureAudio(selected==='desk-notice'?'desk':selected, key);
        if(result.ok&&key==='downstairs'&&fromScene==='rental-corridor'&&game.scene==='rental-lobby')playMovement('downstairs');
        if(result.ok&&key==='upstairs'&&fromScene==='rental-lobby'&&game.scene==='rental-corridor')playMovement('upstairs');
        get('status').textContent = result.ok
          ? result.message + (result.minutes ? '（' + result.minutes + '分鐘）' : '')
          : result.reason;
        if(result.ok&&(key.startsWith('bag-place:')||key.startsWith('bag-pick:')))selected=game.scene==='rental-washroom-entry'?'entry-bench':'bed';
        if(result.ok&&key==='read')selected='report-notice';
        if(result.ok&&key==='look'){observingWindow=true;editor.open=false;}
        if(result.ok&&city.isDrawer(selected)&&key==='close')selected='desk-drawers';
        else if (result.ok && (['leave','return','downstairs'].includes(key)||city.interactionEnds(selected,key))) selected = null;
        render();
      });
      choice.disabled=doorTransit||curtainAnimating;
      choices.append(choice);
    }
  }

  function renderFields() {
    const item = placements.find(placement => placement.id === itemPicker.value);
    const special = detailFields[item.id] || {};
    const valueFor = key => Object.hasOwn(special, key) ? detailValue(item.id, key) : placements.find(p => p.id === item.id)[key];
    const chestOrder = ['depth','pitch','yaw','depthDirection','y','x','leftLean','rightLean','leftHeight','rightHeight','angle','scale','z','openX','openY','openScale','openAngle','openSkew','openWidth'];
    const allFields = { ...layout.fields, ...special };
    const fields = (item.id === 'chest' ? chestOrder.map(key => [key,allFields[key]]) : Object.entries(allFields)).map(([key, field]) => {
      const label = document.createElement('label');
      label.textContent = item.id === 'chest' && key === 'y' ? '上下位置 Y (%)' : field.label;
      const input = document.createElement('input');
      input.type = 'number';
      input.min = field.min;
      input.max = field.max;
      input.step = field.step;
      input.value = valueFor(key);
      input.inputMode = 'decimal';
      input.oninput = () => {
        if (!Number.isFinite(input.valueAsNumber)) return;
        (overrides[item.id] ??= {})[key] = clamp(input.valueAsNumber, field);
        placements = layout.applyOverrides(layout.rentalRoom, overrides);
        get('layoutStatus').textContent = '配置尚未儲存。';
        renderFurniture();
        renderWeather();
      };
      input.onchange = () => {
        const value = valueFor(key);
        if (overrides[item.id]) overrides[item.id][key] = value;
        input.value = value;
      };
      const controls = document.createElement('span');
      controls.style.cssText = 'display:flex;align-items:center;gap:3px';
      const nudge = direction => {
        input.value = clamp(Number((valueFor(key) + direction * field.step).toFixed(4)), field);
        input.oninput();
        input.onchange();
      };
      const minus = button('−', () => nudge(-1));
      const plus = button('+', () => nudge(1));
      minus.setAttribute('aria-label', field.label + ' 減少');
      plus.setAttribute('aria-label', field.label + ' 增加');
      minus.style.padding = plus.style.padding = '4px 9px';
      controls.append(minus, input, plus);
      label.append(controls);
      return label;
    });
    if (item.id === 'chest') {
      const label = document.createElement('label');
      label.textContent = '木箱狀態（僅預覽）';
      const picker = document.createElement('select');
      for (const [value, name] of [['open','開蓋'],['closed','關閉'],['actual','實際遊戲狀態']]) picker.add(new Option(name,value));
      picker.value = chestPreview;
      picker.onchange = () => { chestPreview = picker.value; renderFurniture(); };
      label.append(picker);
      fields.unshift(label);
    }
    const resetOne = button('恢復此家具預設', () => {
      delete overrides[item.id];
      placements = layout.applyOverrides(layout.rentalRoom, overrides);
      get('layoutStatus').textContent = '配置尚未儲存。';
      renderFields();
    });
    const exportButton = button('顯示配置 JSON', () => {
      const area = document.createElement('textarea');
      area.readOnly = true;
      area.rows = 5;
      area.style.width = '100%';
      area.value = JSON.stringify({ format: 'dungeon-rental-room-layout-v1', overrides }, null, 2);
      const status = get('layoutStatus');
      status.replaceChildren(document.createTextNode('長按下方文字即可複製配置。'), area);
      area.focus(); area.select();
    });
    get('layoutFields').replaceChildren(...fields, resetOne, exportButton);
    renderFurniture();
  }

  function saveLayout(reset) {
    try {
      if(layoutFixture)return;
      if (reset) localStorage.removeItem(storageKey);
      else localStorage.setItem(storageKey, JSON.stringify(overrides));
      get('layoutStatus').textContent = reset ? '已恢復預設配置。' : '配置已儲存在這個瀏覽器。';
    } catch {
      get('layoutStatus').textContent = '瀏覽器無法儲存，配置僅套用於目前頁面。';
    }
  }

  itemPicker.value = 'bed';
  itemPicker.onchange = () => { chestPreview = 'open'; renderFields(); };
  editor.ontoggle = renderFurniture;
  get('layoutSave').onclick = () => saveLayout(false);
  get('layoutReset').onclick = () => {
    placements = layout.applyOverrides(layout.rentalRoom);
    overrides = {};
    renderFields();
    saveLayout(true);
  };
  get('reset').onclick = () => {
    if(doorTransit||curtainAnimating||hallDoorBusy)return;
    furnitureAudio?.stopAll();
    if (!confirm(campaignMode?'重新開始城鎮旅程？目前城鎮存檔將備份，舊版森林存檔不受影響。':'重新開始城鎮開場試玩？')) return;
    const fresh=city.create();
    if(campaignMode){try{saveBlocked=!campaign.write(localStorage,fresh,{replace:true});}catch{saveBlocked=true;}if(saveBlocked)saveStatus.textContent='無法儲存，重新開始僅套用於此頁。';}
    game = fresh;
    for(const id of hallDoorOpen)poseHallDoor(id,0);
    hallDoorOpen.clear();hallDoorSelected=null;
    observingWindow=false;
    weatherPicker.value = 'auto';
    lightPreview.value='auto';
    corridorPreview.value='auto';
    if(otherDoorLightPreview)otherDoorLightPreview.value='on';
    lastWeatherPreview = 'auto';
    previewRainEndedAt = null;
    selected = null;
    get('status').textContent = '';
    render();
  };

  if(!sceneOnly)renderFields();
  render();
  if(sceneOnly){
    let svgSource='',svgImage=null,lastVisualKey='',visualRevision=0;
    let lastRoomState = null;
    const thumbState=new WeakMap();
    const corridorThumbImages = new Map();
    function corridorThumbnail(g, width, height) {
      const hall = get('corridor');
      const group = hall.querySelector('[data-hall-view="' + hall.dataset.facing + '"]');
      if (!group) return false;
      const layers = Array.from(group.querySelectorAll('image')).filter(layer=>!layer.closest('#corridorExterior,#hallBakedFrameCorrection,#hallBakedFloorCorrection,.hall-door-leaf-art,defs')).map(layer => {
        const src = layer.getAttribute('href');
        if (!corridorThumbImages.has(src)) {
          const image = new Image();
          image.onload = () => { visualRevision++; };
          image.src = src;
          corridorThumbImages.set(src, image);
        }
        return [layer, corridorThumbImages.get(src)];
      });
      if (layers.some(([,image]) => !image.complete || !image.naturalWidth)) return false;
      g.clearRect(0, 0, width, height);
      g.save();
      try {
        for (const [layer, image] of layers) {
          const brightness=layer.classList.contains('corridor-lantern')?hall.dataset.fixtureBrightness:hall.dataset.ambientBrightness;
          g.filter='brightness('+(brightness||'.65')+')';
          const inner=group.firstElementChild, base=inner.getCTM(), current=layer.getCTM();
          if(!base||!current)continue;
          const m=base.inverse().multiply(current);
          g.save();
          g.scale(width/1672,height/941);
          const fixture=layer.closest('[data-fixture]');
          const mask=fixture?.querySelector('[clip-path]');
          if(mask&&typeof Path2D!=='undefined'){
            const id=mask.getAttribute('clip-path').slice(5,-1);
            const path=hall.querySelector('#'+id+' path'),cm=mask.getCTM();
            if(path&&cm){
              const c=base.inverse().multiply(cm);
              g.transform(c.a,c.b,c.c,c.d,c.e,c.f);
              g.clip(new Path2D(path.getAttribute('d')));
              const back=c.inverse();g.transform(back.a,back.b,back.c,back.d,back.e,back.f);
            }
          }
          g.transform(m.a,m.b,m.c,m.d,m.e,m.f);
          g.drawImage(image,Number(layer.getAttribute('x')),Number(layer.getAttribute('y')),
            Number(layer.getAttribute('width')),Number(layer.getAttribute('height')));
          g.restore();
        }
      } finally { g.restore(); }
      return true;
    }
    get('scene').addEventListener('load',()=>visualRevision++,true);
    window.addEventListener('resize',()=>visualRevision++);
    function thumbnail(canvas){
      const width=canvas.width,height=canvas.height,now=performance.now(),prior=thumbState.get(canvas);
      // Check revision before forcing geometry reads or accessing the drawing context.
      if(prior&&prior.revision===visualRevision&&prior.width===width&&prior.height===height&&now-prior.at<1000)return true;
      const g=canvas.getContext('2d'),bounds=get('scene').getBoundingClientRect();
      if(!g||!bounds.width||!bounds.height)return false;
      const mark=()=>{thumbState.set(canvas,{revision:visualRevision,width,height,at:now});return true;};
      const draw=(node)=>{if(node.tagName==='IMG'&&(!node.complete||!node.naturalWidth))return;const r=node.getBoundingClientRect();if(!r.width||!r.height)return;let opacity=1;for(let el=node;el&&el!==get('scene');el=el.parentElement){const cs=getComputedStyle(el);if(cs.display==='none'||cs.visibility==='hidden'||el.hidden)return;opacity*=Number(cs.opacity);}if(opacity<.01)return;g.save();g.globalAlpha=opacity;try{const filter=getComputedStyle(node).filter;if(filter&&filter!=='none')g.filter=filter;g.drawImage(node,(r.left-bounds.left)*width/bounds.width,(r.top-bounds.top)*height/bounds.height,r.width*width/bounds.width,r.height*height/bounds.height);}finally{g.restore();}};
      const drawSteam=()=>{
        // Steam uses DOM gradients, not the legacy hidden canvas. Sample the same
        // live overlay opacity and geometry into the small information thumbnail.
        const steam=get('washroomSteamOverlay');
        if(steam&&getComputedStyle(steam).display!=='none'){
          g.save();
          try{
            for(const node of steam.querySelectorAll('div')){
              const bg=node.style.background;if(!bg||!bg.includes('gradient('))continue;
              const rect=node.getBoundingClientRect();if(!rect.width||!rect.height)continue;
              let alpha=1;
              for(let el=node;el&&el!==steam;el=el.parentElement)alpha*=Number(getComputedStyle(el).opacity);
              if(alpha<.01)continue;
              const x=(rect.left-bounds.left)*width/bounds.width,y=(rect.top-bounds.top)*height/bounds.height,w=rect.width*width/bounds.width,h=rect.height*height/bounds.height;
              const stops=[...bg.matchAll(/(rgba?\([^)]+\)|transparent)(?:\s+(\d+(?:\.\d+)?)%)?/g)];
              if(stops.length<2)continue;
              g.save();g.globalAlpha=alpha;
              try{
                g.translate(x,y);g.scale(w,h);
                const radial=bg.startsWith('radial-gradient');
                const gradient=radial?g.createRadialGradient(.5,.5,0,.5,.5,Math.SQRT1_2):g.createLinearGradient(0,0,0,1);
                let last=0;
                for(let i=0;i<stops.length;i++){
                  const match=stops[i],offset=Math.max(last,Math.min(1,match[2]===undefined?i/(stops.length-1):Number(match[2])/100));
                  gradient.addColorStop(offset,match[1]);last=offset;
                }
                g.fillStyle=gradient;g.fillRect(0,0,1,1);
              }finally{g.restore();}
            }
          }finally{g.restore();}
        }
      };
      if(['rental-lobby','rental-street'].includes(game.scene)&&liveLobby?.thumbnail(g,width,height))return mark();
      if(game.scene==='rental-corridor')return corridorThumbnail(g,width,height)&&mark();
      if(game.scene==='rental-washroom-entry'){const room=get('entryRoom'),base=room?.querySelector('.entry-base'),dark=room?.querySelector('.entry-dark');if(!base?.complete||!base.naturalWidth)return false;g.clearRect(0,0,width,height);draw(base);if(dark?.complete&&dark.naturalWidth)draw(dark);for(const prop of room.querySelectorAll('.entry-prop'))draw(prop);for(const node of entryTraceLayer?.layers()||[])draw(node);const opening=room.querySelector('.entry-opening'),live=opening?.querySelector('.entry-live-room');
        if(live){
          const rect=opening.getBoundingClientRect();
          g.save();try{
            g.beginPath();g.rect((rect.left-bounds.left)*width/bounds.width,(rect.top-bounds.top)*height/bounds.height,rect.width*width/bounds.width,rect.height*height/bounds.height);g.clip();
            const inside=live.querySelector('.entry-inside');if(inside)draw(inside);
            for(const node of window.DungeonWashroomEffectsV1?.thumbnailLayers?.()||[])if(live.contains(node))draw(node);
            if(live.contains(get('washroomSteamOverlay')))drawSteam();
            // The original door art covers the unrevealed portion during sliding.
            for(const door of opening.querySelectorAll('.entry-door')){
              const d=door.getBoundingClientRect(),x=(d.left-bounds.left)*width/bounds.width,y=(d.top-bounds.top)*height/bounds.height,w=d.width*width/bounds.width,h=d.height*height/bounds.height;
              const source=room.dataset.entryLit==='true'?base:dark;
              if(source?.complete&&source.naturalWidth){const baseRect=source.getBoundingClientRect(),left=door.classList.contains('entry-left'),sx=(rect.left-baseRect.left+(left?0:rect.width/2))/baseRect.width*source.naturalWidth,sy=(rect.top-baseRect.top)/baseRect.height*source.naturalHeight;
                g.drawImage(source,sx,sy,rect.width/2/baseRect.width*source.naturalWidth,rect.height/baseRect.height*source.naturalHeight,x,y,w,h);}
            }
          }finally{g.restore();}
        }
        const basin=window.DungeonWashroomEffectsV1?.entryBasinThumbnail?.();if(basin)draw(basin);return mark();}
      if(game.scene==='rental-washroom'){
        const base=get('washroom');if(!base?.complete||!base.naturalWidth)return false;
        g.clearRect(0,0,width,height);draw(base);
        for(const node of window.DungeonWashroomEffectsV1?.thumbnailLayers?.()||[])draw(node);
        drawSteam();
        return mark();
      }
      if(game.scene!=='rental-room'){
        const svg=get('street');
        const copy=svg.cloneNode(true);copy.setAttribute('width','960');copy.setAttribute('height','540');
        const source=new XMLSerializer().serializeToString(copy);
        if(source!==svgSource){svgSource=source;svgImage=new Image();svgImage.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);}
        if(!svgImage?.complete||!svgImage.naturalWidth)return false;
        g.clearRect(0,0,width,height);g.save();try{g.filter=getComputedStyle(svg).filter;g.drawImage(svgImage,0,0,width,height);}finally{g.restore();}return mark();
      }
      const base=get('room').querySelector('.room-base');if(!base?.complete||!base.naturalWidth)return false;
      g.clearRect(0,0,width,height);
      if(observingWindow){g.fillStyle='#211a15';g.fillRect(0,0,width,height);}
      else draw(base);
      const items=[...furniture.values()].sort((a,b)=>(Number(getComputedStyle(a).zIndex)||0)-(Number(getComputedStyle(b).zIndex)||0));
      const layers=[...items,bedsideBag].sort((a,b)=>(Number(getComputedStyle(a).zIndex)||0)-(Number(getComputedStyle(b).zIndex)||0));
      for(const item of layers)for(const image of item.querySelectorAll('img,canvas'))draw(image);
      draw(get('windowLightBeam'));draw(get('roomLighting'));return mark();
    }
    // Object previews are derived from the actual current scene, not the original sprite catalog.
    const objectPreviewSource=document.createElement('canvas');objectPreviewSource.width=960;objectPreviewSource.height=540;
    const objectPreviewCache=new Map();let objectPreviewKey='',objectPreviewAt=0;
    const washroomCrop={ 'washroom-cabinet':[223,270,192,246],washbasin:[32,355,252,260],'washroom-mirror':[39,151,201,254],'wash-area':[838,33,412,542] };
    const washroomLegacyCrop={'washroom-cabinet':[110,180,174,205],washbasin:[320,237,212,211],'washroom-mirror':[340,100,170,152],'wash-area':[590,228,238,225]};
    function objectThumbnail(id){
      const scene=get('scene'),bounds=scene.getBoundingClientRect();
      if(!bounds.width||!bounds.height)return null;
      const key=game.scene+':'+visualRevision,now=performance.now();
      if(key!==objectPreviewKey||now-objectPreviewAt>=1000){
        if(!thumbnail(objectPreviewSource))return null;
        objectPreviewKey=key;objectPreviewAt=now;objectPreviewCache.clear();
      }
      if(objectPreviewCache.has(id))return objectPreviewCache.get(id);
      let rect=null;
      if(game.scene==='rental-washroom-entry'){
        const crops={'entry-slide-door':[.30,.16,.40,.63],'entry-bench':[0,.55,.28,.45],'entry-basin':[.75,.56,.25,.44],'entry-mirror':[.86,.14,.13,.45]};const crop=crops[id];if(crop)rect=[crop[0]*960,crop[1]*540,crop[2]*960,crop[3]*540];
      }else if(game.scene==='rental-lobby'&&id==='umbrella-stand'){
        const crop=parentPreview?.lobbyFacing==='counter'?[.747,.518,.080,.246]:[.230,.523,.075,.232];
        rect=[crop[0]*960,crop[1]*540,crop[2]*960,crop[3]*540];
      }else if(game.scene==='rental-washroom'){
        const legacy=!get('washroom').src.includes('art-trial-v1.svg'),m=id.match(/^(washbasin|washroom-mirror)-([123])$/),n=m?Number(m[2]):0;
        const separate=m&&!legacy?(m[1]==='washbasin'?[[64,390,113,109],[141,376,82,99],[197,365,72,86]]:[[65,184,68,192],[133,215,54,155],[185,234,45,139]])[n-1]:null;
        const box=separate||(legacy?washroomLegacyCrop:washroomCrop)[m?m[1]:id];
        if(box){const [x,y,w,h]=box;const unit=legacy?960:1280;rect=[x/unit*960,y/(unit*9/16)*540,w/unit*960,h/(unit*9/16)*540];}
      }else{
        let node=null;
        if(game.scene==='rental-room'){
          const aliases={'desk-drawers':'desk','desk-drawer':'desk','desk-drawer-middle':'desk','desk-drawer-bottom':'desk','desk-notice':'desk','report-notice':'desk','wardrobe-items':'wardrobe','travel-bag':'bedside-bag'};
          const key=aliases[id]||id;
          node=city.isBagId(id)||key==='bedside-bag'?bedsideBag:id==='desk-lamp'?get('room').querySelector('.desk-lamp-hit'):furniture.get(key);
        }else if(game.scene==='rental-corridor'){
          const group=get('corridor').querySelector('[data-hall-view="'+get('corridor').dataset.facing+'"]');
          node=group&&Array.from(group.querySelectorAll('[data-door-id]')).find(v=>v.dataset.doorId===id);
        }
        if(node){const r=node.getBoundingClientRect();if(r.width&&r.height)rect=[(r.left-bounds.left)/bounds.width*960,(r.top-bounds.top)/bounds.height*540,r.width/bounds.width*960,r.height/bounds.height*540];}
      }
      if(!rect)return null;
      let [x,y,w,h]=rect;const pad=4;x=Math.max(0,x-pad);y=Math.max(0,y-pad);w=Math.min(960-x,w+pad*2);h=Math.min(540-y,h+pad*2);if(w<1||h<1)return null;
      const cv=document.createElement('canvas');const scale=Math.min(1,240/Math.max(w,h));cv.width=Math.max(1,Math.round(w*scale));cv.height=Math.max(1,Math.round(h*scale));
      cv.getContext('2d').drawImage(objectPreviewSource,x,y,w,h,0,0,cv.width,cv.height);
      try{const src=cv.toDataURL('image/png');objectPreviewCache.set(id,src);return src;}catch{return null;}
    }
    window.DungeonCitySceneRendererV1=Object.freeze({objectThumbnail,lookAtNoraForTalk(){return liveLobby?.noraLookForTalk();},cancelNoraLook(){liveLobby?.cancelNoraLook();},queueNoraShelfBook(){return liveLobby?.queueNoraShelfBook();},queueNoraLedgerCheck(){return liveLobby?.queueNoraLedgerCheck();},setNoraDialogue(open){if(parentPreview)parentPreview={...parentPreview,noraSpeaking:!!open};liveLobby?.setNoraDialogue(open);},animateLobbyDoor(to){return liveLobby?.animateDoor(to);},setLobbyDoor(n){liveLobby?.setDoor(n);},update(state,observe=false,options={}){
      const next=window.DungeonCityTransitionsV1.visualState(state,observe,options),key=JSON.stringify(next);
      if(key===lastVisualKey)return false;
      const previous = lastRoomState;
      lastRoomState = next;
      furnitureAudio?.setEnabled(next.sound);
      if (!next.sound) furnitureAudio?.stopAll();
      if (!options.silentDoor && next.sound && previous?.sound && previous.scene === 'rental-room' &&
          next.scene === 'rental-corridor' && previous.flags.furnitureOpen.door) {
        void furnitureAudio?.play('door', false);
      }
      if (next.sound && previous?.sound && next.scene === 'rental-room') {
        const stayedInRoom = previous.scene === 'rental-room';
        if (stayedInRoom && next.curtainAnimating) {
          const from = city.curtainState(previous);
          const to = city.curtainState(next);
          if (from !== to) void furnitureAudio?.playCurtain(from === 'half' || to === 'half');
        }
        for (const item of audibleFurniture) {
          const opened = !!next.flags.furnitureOpen[item];
          if (item==='door'&&options.silentDoor)continue;
          if (stayedInRoom ? opened !== !!previous.flags.furnitureOpen[item] : item === 'door' && opened) {
            void furnitureAudio?.play(item, opened);
          }
        }
      }
      if(next.sound&&previous?.sound&&previous.scene==='rental-room'&&next.scene==='rental-room'&&previous.flags?.bedMadeV1===false&&next.flags?.bedMadeV1!==false)void furnitureAudio?.playLife('bed-make');
      game={scene:next.scene,seed:next.seed,worldMinutes:next.worldMinutes,noraDayPreview:dayFixture,washroomNpcCount:next.washroomNpcCount,entryNpcCount:next.entryNpcCount,flags:next.flags,storageV1:next.storageV1,items:next.items??[]};
      observingWindow=next.observe;curtainAnimating=next.curtainAnimating;thunderSound=next.sound;parentPreview=next.preview;selected=null;
      if(!previous||previous.seed!==next.seed||(previous.preview?.lifeTraces??'natural')!==(next.preview?.lifeTraces??'natural')){
        window.DungeonWashroomEffectsV1?.restoreEnvironment?.(next.flags.washroomEnvironmentV1,next.worldMinutes,next.scene==='rental-washroom');
      }
      externalPassage=!!options.silentDoor;
      try{render();}finally{externalPassage=false;finishBagMotion();}lastVisualKey=key;visualRevision++;return true;
    },restoreWashroomEnvironment(record){window.DungeonWashroomEffectsV1?.restoreEnvironment?.(record,game.worldMinutes,game.scene==='rental-washroom');lastVisualKey='';render();},unlockAudio(){weather.unlockAudio();void furnitureAudio?.unlock();void window.DungeonWashroomEffectsV1?.unlockNpcAudio?.();},travelBagMotion,finishBagMotion,
      async sleepItemMotion(id,kind,mode){
        if(game.scene!=='rental-room')return;
        const taking=mode==='take';let node=null,ghost=null;
        if(kind==='item'&&thunderSound){const material=city.wardrobeItems.find(v=>v.id===id)?.slot==='feet'?'shoes':'cloth';void furnitureAudio?.playLife(material+'-'+(taking?'take':'store'));}
        if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){if(kind==='bag'&&thunderSound)void movementAudio?.playLife(taking?'bag-take':'bag-store');return;}
        if(kind==='item'){
          node=Array.from(furniture.get('wardrobe')?.querySelectorAll('[data-stored-item]')||[]).find(piece=>piece.dataset.storedItem===id)?.querySelector('img');
        }else if(kind==='bag'){
          if(city.bedBag(game)?.id===id)node=bedsideBagArt;
          else{
            // A second bag shares the art but never displaces the occupied bedside sprite.
            const prior=bedsideBag.style.display;bedsideBag.style.display='block';
            const bounds=bedsideBag.getBoundingClientRect(),scene=get('scene'),base=scene.getBoundingClientRect();bedsideBag.style.display=prior;
            ghost=bedsideBagArt.cloneNode();Object.assign(ghost.style,{position:'absolute',left:(bounds.left-base.left+8)+'px',top:(bounds.top-base.top+4)+'px',width:bounds.width+'px',height:'auto',zIndex:'91',pointerEvents:'none'});
            scene.append(ghost);node=ghost;
          }
        }
        try{
          if(kind==='bag'){await animateBagArt(node,taking,false,!ghost);return;}
          if(!node?.animate)return;
          const approach={opacity:0,transform:'translate(9px, 16px) scale(.84)'},placed={opacity:1,transform:'translate(0,0) scale(1)'};
          const motion=node.animate(taking?[placed,approach]:[approach,placed],{duration:550,easing:'ease-in-out',fill:'both'});
          await motion.finished.catch(()=>{});motion.cancel();
        }finally{ghost?.remove();}
      },
      playMovement(kind){if(thunderSound)void movementAudio?.playMovement(kind);},
      playDoor(open){if(thunderSound)void furnitureAudio?.play('door',open);},
      setRentalDoor(progress){prepareHallDoors();poseHallDoor(rentalHallDoorId,progress);},
      animateRentalDoor(open){cancelNpcHallDoor();prepareHallDoors();return animateHallDoor(rentalHallDoorId,open);},
      setWashroomHallDoor(progress){prepareHallDoors();poseHallDoor(washroomHallDoorId,progress);},
      animateWashroomHallDoor(open){cancelNpcHallDoor();prepareHallDoors();return animateHallDoor(washroomHallDoorId,open);},
      setPlayerEntryDoorLock,
      setEntryDoor(open,instant=false){setSharedEntryDoor(open,instant);},
      async animateEntryDoor(open){this.setEntryDoor(open);if(!reduceMotion.matches)await new Promise(resolve=>setTimeout(resolve,920));},
      passage(swap,doorId=null){const surface=game.scene==='rental-room'?get('room'):game.scene==='rental-corridor'?get('corridor'):game.scene==='rental-washroom-entry'?get('entryRoom'):game.scene==='rental-washroom'?get('washroom'):get('street');
        const facing=parentPreview?.corridorFacing==='stairs'?'stairs':'window';
        let focus=game.scene==='rental-room'?'98% 72%':game.scene==='rental-corridor'?(facing==='stairs'?'64% 58%':'12% 70%'):'50% 60%';
        if(game.scene==='rental-corridor'&&doorId){
          const id=doorId==='washroom'?washroomHallDoorId:rentalHallDoorId,geo=hallDoorGeometry[facing]?.[id],art=surface.querySelector('[data-hall-view="'+facing+'"] [data-door-id="'+id+'"]');
          if(geo&&art){const x=Number(art.getAttribute('x'))+(geo.leaf[0]+geo.leaf[2]+geo.leaf[4]+geo.leaf[6])/4,y=Number(art.getAttribute('y'))+(geo.leaf[1]+geo.leaf[3]+geo.leaf[5]+geo.leaf[7])/4;focus=Math.max(0,Math.min(100,x/1672*100))+'% '+Math.max(0,Math.min(100,y/941*100))+'%';}
        }
        return window.DungeonCityTransitionsV1.passage(get('scene'),surface,focus,swap);},
      hitTest(x,y){
        if(game.scene==='rental-corridor'){
          const hall=get('corridor'),r=hall.getBoundingClientRect(),facing=hall.dataset.facing;
          if(!r.width||!r.height||!hallDoorGeometry[facing])return null;
          const px=(x-r.left)*1672/r.width,py=(y-r.top)*941/r.height;
          if(px<0||py<0||px>1672||py>941)return null;
          const mapping={'door-05':'return','door-04':'tenant-a','door-03':'tenant-b','door-02':'storage-room','door-01':'washroom'};
          for(const [door,geo] of Object.entries(hallDoorGeometry[facing])){
            const art=hall.querySelector('[data-hall-view="'+facing+'"] [data-door-id="'+door+'"]');if(!art)continue;
            const ox=Number(art.getAttribute('x')),oy=Number(art.getAttribute('y')),poly=geo.leaf;
            let hit=false;for(let i=0,j=6;i<8;j=i,i+=2){const xi=ox+poly[i],yi=oy+poly[i+1],xj=ox+poly[j],yj=oy+poly[j+1];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)hit=!hit;}
            const [cx,cy,rx,ry]=geo.knob;if(hit||((px-ox-cx)/rx)**2+((py-oy-cy)/ry)**2<=1)return mapping[door];
          }
          return null;
        }
        if(['rental-lobby','rental-street'].includes(game.scene)&&liveLobby)return liveLobby.hitTest(x,y);
        if(game.scene==='rental-street'){
          const r=get('street').getBoundingClientRect();if(!r.width||!r.height)return null;
          const px=(x-r.left)*960/r.width,py=(y-r.top)*540/r.height;
          if(px>=126&&px<=211&&py>=235&&py<=390)return 'return';
          if(px>=814&&px<=904&&py>=245&&py<=392)return 'report-office';
          return null;
        }
        if(game.scene==='rental-washroom-entry'){
          const r=get('entryRoom').getBoundingClientRect();if(!r.width||!r.height)return null;const px=(x-r.left)/r.width,py=(y-r.top)/r.height;if(px>=.30&&px<=.70&&py>=.16&&py<=.79)return 'entry-slide-door';if(px<.28&&py>.55)return 'entry-bench';if(px>.75&&py>.56)return 'entry-basin';if(px>.86&&py>.14&&py<.59)return 'entry-mirror';return null;
        }
        if(game.scene==='rental-washroom'){
          const art=get('washroom'),r=art.getBoundingClientRect();
          if(!art.complete||!art.naturalWidth||!r.width||!r.height)return null;
          const legacy=art.src.includes('prototype-v1.svg'),w=legacy?960:1280,h=legacy?540:720;
          const px=(x-r.left)*w/r.width,py=(y-r.top)*h/r.height;
          if(px<0||py<0||px>w||py>h)return null;
          const inside=poly=>{let hit=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)hit=!hit;}return hit;};
          const targets=legacy?[
            ['washroom-mirror',[[350,112],[500,112],[500,242],[350,242]]],
            ['washbasin',[[329,247],[520,247],[520,437],[329,437]]],
            ['washroom-cabinet',[[117,192],[277,192],[277,374],[117,374]]],
            ['wash-area',[[600,240],[816,240],[816,441],[600,441]]]
          ]:[
            ['washroom-mirror',[[51.7,167],[102.751,188],[146.635,222],[197.501,254],[230.414,276],[230.414,380],[48.88,402]]],
            ['washbasin',[[47.94,397],[242.383,373],[273.301,417],[273.301,471],[65.849,606],[46.06,603]]],
            ['washroom-cabinet',[[216,280],[404,280],[404,506],[233,506],[233,480],[270,446],[270,408],[216,394]]],
            ['wash-area',[[848,214],[912,177],[912,467],[848,460]]],
            ['wash-area',[[942,169],[1032,123],[1032,506],[942,489]]],
            ['wash-area',[[1073,106],[1238,44],[1238,563],[1073,535]]]
          ];
          const hit=targets.find(([,poly])=>inside(poly))?.[0]||null;
          return hit;
        }
        if(game.scene!=='rental-room'||observingWindow)return null;
        const scene=get('scene'),prior=scene.style.pointerEvents,bagPrior=bedsideBag.style.pointerEvents;
        scene.style.pointerEvents='auto';
        // The bag is visual-only outside hit testing; route its visible sprite to the shared storage panel.
        const bagPresent=!!city.bedBag(game)&&bedsideBag.style.display!=='none';
        if(bagPresent)bedsideBag.style.pointerEvents='auto';
        try{
          for(const node of document.elementsFromPoint(x,y)){
            if(bagPresent&&node.closest('[data-item="bedside-bag"]')===bedsideBag)return city.bedBag(game).id;
            if(node.closest('.desk-lamp-hit'))return 'desk-lamp';

            const stored=node.closest('[data-stored-item]');
            if(stored&&!stored.hidden)return 'wardrobe-item:'+stored.dataset.storedItem;
            const item=node.closest('button.furniture');
            if(item&&labels.has(item.dataset.item))return item.dataset.item;
          }
          return null;
        }finally{scene.style.pointerEvents=prior;bedsideBag.style.pointerEvents=bagPrior;}
      },
      thumbnail});
  }
})();
