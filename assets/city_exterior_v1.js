/* Shared exterior core: location identity, camera direction, clock, weather and light. */
(function(root){
'use strict';
const area=Object.freeze({id:'residential-quarter',weatherSeed:'city-opening-v1',weatherScene:'home',style:'timber-stone-medieval',calendarMode:'fixed-daylight',streetId:'rental-street',corridorId:'rental-corridor',roomFloor:2});
// Relative directions are provisional until the town map is authored.
const views=Object.freeze({
 window:Object.freeze({id:'rental-window',area:area.id,direction:'rear',distance:'town-skyline',asset:'assets/interiors/rental-room/reference/window.webp'}),
 door:Object.freeze({id:'rental-door',area:area.id,direction:'right',distance:'interior-near',destination:area.corridorId,presentation:'shadow-only'}),
 corridor:Object.freeze({id:area.corridorId,area:area.id,floor:2,asset:'assets/interiors/rental-room/corridor-v1.svg',assetStatus:'layout-prototype',returnsTo:'rental-room',stairsTo:area.streetId}),
 street:Object.freeze({id:area.streetId,area:area.id,direction:'street-level',distance:'street-full',returnsTo:area.corridorId,assetStatus:'placeholder'})
});
  function ambient(worldMinutes,kind){return root.DungeonWeatherV1.ambient(worldMinutes,kind);}

function sample(weather,worldMinutes,preview='auto',actor={},options={}){
 const {actual,visible,light}=weather.visualAt(weather.seedFor({...actor,scene:actor.scene||'rental-room'}),worldMinutes,actor.scene||'rental-room',{...options,kind:preview==='auto'?null:preview});
 const hour=((worldMinutes%1440+1440)%1440)/60;
 const darkness=Math.max(0,1-(light.outsideBrightness-.1)/.98);
 return {area:area.id,worldMinutes,hour,actual,visible,light,
   windowShade:Math.max(0,Math.min(.78,darkness*.78)),
   streetBrightness:Math.max(.14,light.outsideBrightness)};
}
// Window panes expose the exterior, never the interior ambient filter.
function windowAppearance(light,weather,minute){
 const t=((minute%1440)+1440)%1440;
 const daylight=Math.max(0,Math.min(1,(light.outsideBrightness-.1)/.98));
 const night=t<300||t>=1140;
 // Smoothly reduce painted daylight pixels to near-black at night.
 // Indoor sources are deliberately absent from this calculation.
 const brightness=.035+.965*Math.pow(daylight,1.48);
 const fog=Math.min(.19,(weather.fog||0)*.46+(weather.snow||0)*.045);
 const color=light.color||[244,225,188];
 const shadeColor=color.map(c=>Math.round(c*.035));
 return {brightness,shade:Math.min(.97,1-brightness),shadeColor,
  glassTint:'rgb('+color.join(',')+')',glassOpacity:.025+daylight*.045,
  fog:fog*(.18+.82*daylight),rain:.12+(weather.rain||0)*.20,snow:.36,
  roofSnow:Math.min(1,weather.snowCover||0),night};
}

function mountPaneWeather(host,source,options={}){
 const doc=host.ownerDocument;
 if(!doc.getElementById('shared-window-weather-style')){
  const sheet=doc.createElement('style');
  sheet.id='shared-window-weather-style';
  sheet.textContent=`
.world-window-pane-live,.world-window-pane-art,.world-window-pane-twilight{position:absolute;inset:0;pointer-events:none}
.world-window-pane-live{overflow:hidden;isolation:isolate}
.world-window-pane-art{background-position:center;background-repeat:no-repeat;background-size:100% 100%;filter:brightness(var(--pane-brightness,1)) saturate(var(--pane-saturation,1));transition:filter 900ms ease}
.world-window-pane-twilight{background-color:var(--pane-twilight-color,#c7834a);mix-blend-mode:color;opacity:var(--pane-twilight,0);transition:opacity 900ms ease,background-color 900ms ease}
.world-window-pane-live::before,.world-window-pane-live::after{content:"";position:absolute;inset:0;pointer-events:none}
.world-window-pane-live::before{z-index:1}
.world-window-pane-live::after{z-index:2}
.world-window-pane-live::before{background:var(--pane-haze,transparent);opacity:var(--pane-haze-opacity,0);transition:opacity 900ms ease}
.world-window-pane-live::after{opacity:var(--pane-precip,0);transition:opacity 400ms ease}
.world-window-pane-live[data-kind=rain]::after,.world-window-pane-live[data-kind=storm]::after,.world-window-pane-live[data-kind=drizzle]::after{background:repeating-linear-gradient(106deg,transparent 0 12px,#cadbea85 13px,transparent 14px 25px);background-size:54px 80px;animation:weather-pane-rain 750ms linear infinite}
.world-window-pane-live[data-kind=snow]::after,.world-window-pane-live[data-kind=blizzard]::after{background:radial-gradient(circle,#ecf5fb 0 1px,transparent 2px) 3px 2px / 19px 23px,radial-gradient(circle,#dceaf5 0 1px,transparent 2px) 7px 11px / 37px 29px;animation:weather-pane-snow 4s linear infinite}
@keyframes weather-pane-rain{to{background-position:0 80px}}
@keyframes weather-pane-snow{to{background-position:19px 117px,37px 156px}}
@media(prefers-reduced-motion:reduce){.world-window-pane-live::before,.world-window-pane-live::after,.world-window-pane-art,.world-window-pane-twilight{transition:none;animation:none}}
  `;
  doc.head.appendChild(sheet);
 }
 const layer=doc.createElement('div'),art=doc.createElement('div');
 layer.className='world-window-pane-live';
 layer.setAttribute('aria-hidden','true');
 art.className='world-window-pane-art';
 art.style.backgroundImage='url("'+source+'")';
 if(options.mask){const mask='url("'+options.mask+'") center / 100% 100% no-repeat';layer.style.setProperty('-webkit-mask',mask);layer.style.setProperty('mask',mask);}
 if(options.clip)layer.style.clipPath=options.clip;
 const twilight=doc.createElement('div');twilight.className='world-window-pane-twilight';
 layer.append(art,twilight);
 if(options.after)options.after.after(layer);else host.appendChild(layer);
 return layer;
}
// Continuous time curve: the named game periods are labels, not light switches.
const windowTwilightKeys=Object.freeze([
 [900,0,[237,174,114]], [960,.38,[235,171,107]], [1020,.74,[226,152,95]],
 [1080,.67,[201,132,95]], [1110,.48,[139,105,112]],
 [1140,.24,[85,87,118]], [1180,.09,[61,78,112]], [1230,0,[52,68,92]]
]);
function windowTwilight(minute){
 const t=((minute%1440)+1440)%1440;
 if(t<=windowTwilightKeys[0][0]||t>=windowTwilightKeys.at(-1)[0])return {amount:0,color:[52,68,92]};
 let i=1;while(t>windowTwilightKeys[i][0])i++;
 const [lo,sa,ca]=windowTwilightKeys[i-1],[hi,sb,cb]=windowTwilightKeys[i],q=(t-lo)/(hi-lo);
 return {amount:sa+(sb-sa)*q,color:ca.map((c,j)=>Math.round(c+(cb[j]-c)*q))};
}
// All real window renderers use the same weather-weighted pane color.
function paneTwilight(minute,kind){
 const {amount,color}=windowTwilight(minute);
 const visibility=({clear:1,cloudy:.78,fog:.67,drizzle:.56,rain:.5,storm:.38,snow:.70,blizzard:.42})[kind]??.75;
 return {color:'rgb('+color.join(',')+')',opacity:(amount*visibility).toFixed(3)};
}
function paintPaneWeather(layer,light,weather,minute){
 const view=windowAppearance(light,weather,minute),kind=weather.kind||'clear',twilight=paneTwilight(minute,kind);
 const fog=Math.max(0,weather.fog||0),snow=Math.max(0,weather.snow||0),rain=Math.max(0,weather.rain||0);
 layer.dataset.kind=kind;
 layer.dataset.windowPhase=view.night?'night':'day';
 layer.style.setProperty('--pane-twilight-color',twilight.color);
 layer.style.setProperty('--pane-twilight',twilight.opacity);
 layer.style.setProperty('--pane-brightness',Math.min(1.08,.09+view.brightness*.99).toFixed(3));
 layer.style.setProperty('--pane-saturation',String(light.outsideSaturation??1));
 layer.style.setProperty('--pane-haze',fog>0?'linear-gradient(#c0cad0,#818c92)':view.glassTint);
 layer.style.setProperty('--pane-haze-opacity',Math.min(.34, fog*Math.min(.42,.10+view.brightness*.4)+view.glassOpacity*(view.night?.25:1.4)).toFixed(3));
 layer.style.setProperty('--pane-precip',Math.min(.36,(rain*.26+snow*.36)*(view.night?.32:1)).toFixed(3));
 return view;
}
root.DungeonCityExteriorV1=Object.freeze({version:'1.5.2',area,views,ambient,sample,windowAppearance,mountPaneWeather,paintPaneWeather,windowTwilight,paneTwilight});
})(window);
