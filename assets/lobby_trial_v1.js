/* First-floor lobby opt-in. Samples the city's clock/weather without changing actor or saves. */
(() => {
 'use strict';
 const W=1000,H=562,ASSETS=new URL('lobby-trial/',document.currentScript.src);
 const sx=W/1672,sy=H/941,quad=[[144,164],[348,243],[348,784],[146,868]].map(([x,y])=>[x*sx,y*sy]);
 const MAX=65;
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const asset=name=>new URL(name,ASSETS).href;
 const css=`
 .lobby-lab{width:min(1200px,96vw);max-width:none;max-height:96dvh;box-sizing:border-box;margin:auto;padding:10px;border:1px solid #aa8860;border-radius:9px;color:#efe3d3;background:#272425;overflow:auto}
 .lobby-lab::backdrop{background:rgba(18,15,13,.88)}
 .lobby-lab header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:7px}
 .lobby-lab h2{margin:0;font-size:clamp(16px,2.2vw,24px);line-height:1.2}
 .lobby-lab p{margin:3px 0;color:#cebdac;font-size:12px}
 .lobby-lab .layout{display:grid;grid-template-columns:minmax(0,1fr) minmax(145px,23%);gap:9px;align-items:start;}
 .lobby-lab .viewport{width:100%;aspect-ratio:1000/562;position:relative;overflow:hidden;background:#251f1a;border:1px solid #69513e;border-radius:4px}
 .lobby-lab .island{position:absolute;width:1000px;height:562px;overflow:hidden;isolation:isolate;transform-origin:top left}
 .lobby-lab .lobby-art{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;user-select:none}
 .lobby-lab .indoor{transition:filter .55s ease}
 .lobby-lab .door-art{transform-origin:0 0;will-change:transform}
 .lobby-lab .luminous{mix-blend-mode:screen;transition:opacity .4s ease}
 .lobby-lab .lobby-light-tint{position:absolute;inset:0;pointer-events:none;mix-blend-mode:soft-light;transition:background .55s ease}
 .lobby-lab .controls{min-width:0;display:grid;gap:6px}
 .lobby-lab button,.lobby-lab select{min-height:34px;width:100%;border:1px solid #7a6552;border-radius:4px;color:#f5ebdc;background:#39302b;padding:3px 6px;font:inherit;font-size:13px;cursor:pointer}
 .lobby-lab button:disabled{opacity:.52}
 .lobby-lab header button{width:auto;padding:3px 10px}
 .lobby-lab label{display:grid;gap:1px;font-size:12px;color:#dfcbbb}
 .lobby-lab .status{min-height:2.5em;font-variant-numeric:tabular-nums}
 @media(max-width:580px){.lobby-lab .layout{grid-template-columns:1fr}.lobby-lab .controls{grid-template-columns:repeat(2,minmax(0,1fr))}.lobby-lab .status{grid-column:span 2}.lobby-lab{max-height:92dvh}}
 @media(max-height:465px) and (min-width:581px){.lobby-lab{width:min(96vw,calc((100dvh - 83px)*1.78 + 172px));padding:7px}.lobby-lab .layout{grid-template-columns:minmax(0,1fr) 145px;gap:7px}.lobby-lab button,.lobby-lab select{min-height:29px}.lobby-lab .controls{gap:4px}}
 @media(prefers-reduced-motion:reduce){.lobby-lab .indoor,.lobby-lab .luminous,.lobby-lab .lobby-light-tint{transition:none}}
 `;
 function corners(angle){
  if(!angle)return quad;
  const [h1,f1,f2,h2]=quad, cx=836*sx,cy=515*sy, F=820*sx;
  const z=(h2[1]-h1[1])/(f2[1]-f1[1]), x=(h1[0]-cx)/F;
  const d=(f1[0]-cx)/F*z-x, e=z-1, a=angle*Math.PI/180;
  const z2=1+e*Math.cos(a)-d*Math.sin(a), ex=cx+F*(x+d*Math.cos(a)+e*Math.sin(a))/z2;
  return [h1,[ex,cy+(f1[1]-cy)*z/z2],[ex,cy+(f2[1]-cy)*z/z2],h2];
 }
 // Projective transform from the original closed door quad to the animated one.
 function matrix(angle) {
  if(!angle)return '';
  const m=[],dest=corners(angle);
  for(let i=0;i<4;i++){
   const [x,y]=quad[i], [u,v]=dest[i];
   m.push([x,y,1,0,0,0,-u*x,-u*y,u],[0,0,0,x,y,1,-v*x,-v*y,v]);
  }
  for(let p=0;p<8;p++){
   let best=p;for(let j=p+1;j<8;j++)if(Math.abs(m[j][p])>Math.abs(m[best][p]))best=j;
   [m[p],m[best]]=[m[best],m[p]];
   const v=m[p][p];if(Math.abs(v)<1e-9)return '';
   for(let j=p;j<9;j++)m[p][j]/=v;
   for(let r=0;r<8;r++)if(r!==p){const f=m[r][p];for(let j=p;j<9;j++)m[r][j]-=f*m[p][j];}
  }
  const [a,b,c,d,e,f,g,h]=m.map(row=>row[8]);
  return 'matrix3d('+[a,d,0,g,b,e,0,h,0,0,1,0,c,f,0,1].join(',')+')';
 }
 function mount({sample,returnFocus}){
  const exterior=window.DungeonCityExteriorV1;
  if(!exterior||typeof sample!=='function')throw Error('Missing shared exterior');
  const styles=document.createElement('style');styles.textContent=css;document.head.appendChild(styles);
  const el=document.createElement('dialog');el.className='lobby-lab';
  el.setAttribute('aria-labelledby','lobbyLabTitle');
  el.innerHTML=`<header><div><h2 id="lobbyLabTitle">出租屋・一樓大廳</h2><p>場景試玩 · 不修改遊戲時間或存檔</p></div><button type="button" data-lobby="close">結束試玩</button></header>
  <div class="layout"><div class="viewport" role="img" aria-label="出租屋大廳與街門"><div class="island"></div></div>
  <div class="controls">
   <div class="status" aria-live="polite"></div>
   <label>光線預覽<select aria-label="光線預覽"><option value="">依遊戲時鐘</option><option value="420">清晨</option><option value="720">白天</option><option value="1040">黃昏</option><option value="1210">夜晚</option></select></label>
   <label>天氣預覽<select aria-label="天氣預覽"><option value="">依遊戲天氣</option><option value="clear">晴天</option><option value="rain">下雨</option><option value="cloudy">陰天</option><option value="fog">薄霧</option><option value="snow">下雪</option><option value="storm">雷雨</option></select></label>
   <button type="button" data-lobby="lamp" aria-pressed="false">點亮壁燈</button>
   <button type="button" data-lobby="door">打開街門</button>
   <button type="button" data-lobby="street">走出街門</button>
  </div></div>`;
  document.body.appendChild(el);
  const find=s=>el.querySelector(s), view=find('.viewport'), island=find('.island'), status=find('.status');
  const time=find('[aria-label="光線預覽"]'), weather=find('[aria-label="天氣預覽"]');
  const lampButton=find('[data-lobby="lamp"]'),doorButton=find('[data-lobby="door"]'),streetButton=find('[data-lobby="street"]');
  const image=(name,cls='')=>{const i=new Image();i.src=asset(name);i.className='lobby-art '+cls;i.alt='';i.draggable=false;island.append(i);return i;};
  const pane=exterior.mountPaneWeather(island,asset('outside.webp'),{mask:asset('apertures.png')});
  const glow=image('exterior-glow.png','luminous');
  const mask='url("'+asset('apertures.png')+'") center / 100% 100% no-repeat';
  glow.style.setProperty('-webkit-mask',mask);glow.style.mask=mask;
  const room=image('lobby.webp','indoor'),door=image('door.webp','indoor door-art'),hinges=image('hinges.webp','indoor');
  const warm=document.createElement('div');warm.className='lobby-light-tint';island.append(warm);
  const sun=image('sun.png','luminous'),lampLight=image('lamp.png','luminous'),street=image('street-test.webp','indoor');street.hidden=true;
  let lamp=false,angle=0,busy=false,streetMode=false,raf=0,timer=0,lastKey='';
  const layout=()=>{island.style.transform='scale('+view.clientWidth/W+','+view.clientHeight/H+')';};
  const ro=new ResizeObserver(layout);ro.observe(view);
  const setDoor=n=>{angle=n;door.style.transform=matrix(n);el.dataset.doorAngle=String(Math.round(n*10)/10);};
  const buttonState=()=>{
   lampButton.textContent=lamp?'熄滅壁燈':'點亮壁燈';lampButton.setAttribute('aria-pressed',String(lamp));
   doorButton.textContent=angle>0?'關上街門':'打開街門';streetButton.textContent=streetMode?'返回大廳':'走出街門';
   lampButton.disabled=streetMode;doorButton.disabled=busy||streetMode;streetButton.disabled=busy;
  };
  function update(force=false){
   if(!el.open)return;
   const settings={minute:time.value===''?null:Number(time.value),kind:weather.value||null};
   const data=sample(settings),{visible,light,minute}=data;
   const key=[minute,visible.kind,visible.rain,visible.snow,Number(lamp),Number(streetMode)].join(',');
   if(!force&&key===lastKey)return;lastKey=key;
   const day=clamp((light.outsideBrightness-.1)/.98),strength=.37+.66*Math.pow(day,.66);
   const local='brightness('+strength.toFixed(3)+') saturate('+(0.56+.44*day).toFixed(3)+')';
   for(const i of [room,door,hinges])i.style.filter=local;
   const outside=exterior.paintPaneWeather(pane,light,visible,minute);
   const twilight=exterior.paneTwilight(minute,visible.kind);
   warm.style.background=twilight.color;
   warm.style.opacity=String(Number(twilight.opacity)*.32);
   street.style.filter='brightness('+(0.12+.88*outside.brightness).toFixed(3)+') saturate('+light.outsideSaturation+')';
   const t=(minute%1440+1440)%1440;
   const direct=visible.kind==='clear'?clamp((t-430)/105)*clamp((1090-t)/105)*clamp(day*1.34):0;
   sun.style.opacity=String(direct);sun.style.transform='translate('+((t-720)*.026).toFixed(2)+'px,0px)';
   lampLight.style.opacity=lamp?'1':'0';glow.style.opacity=String((1-clamp(day*1.4))*.8);
   street.hidden=!streetMode;view.setAttribute('aria-label',streetMode?'街道試看':'出租屋大廳與街門');
   const clock=String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0');
   status.textContent=(streetMode?'街道試看':'室外')+' · '+clock+' · '+visible.name;
   el.dataset.weather=visible.kind;el.dataset.sun=direct>0?'on':'off';el.dataset.lamp=lamp?'on':'off';el.dataset.scene=streetMode?'street':'lobby';
   buttonState();
  }
  function move(to,done){
   if(busy)return;
   if(angle===to||reduced()){setDoor(to);buttonState();done?.();return;}
   busy=true;buttonState();
   const start=angle,at=performance.now(),ms=570;
   const step=now=>{
    if(!el.open)return;
    const x=clamp((now-at)/ms);
    setDoor(start+(to-start)*x*x*(3-2*x));
    if(x<1)raf=requestAnimationFrame(step);
    else{busy=false;buttonState();done?.();}
   };
   raf=requestAnimationFrame(step);
  }
  lampButton.onclick=()=>{lamp=!lamp;update(true);};
  time.onchange=weather.onchange=()=>update(true);
  doorButton.onclick=()=>move(angle>0?0:MAX);
  streetButton.onclick=()=>{
   if(streetMode){streetMode=false;setDoor(0);update(true);return;}
   move(MAX,()=>{streetMode=true;update(true);});
  };
  el.onclose=()=>{cancelAnimationFrame(raf);clearInterval(timer);busy=false;returnFocus?.();};
  find('[data-lobby="close"]').onclick=()=>el.close();
  return {open(){
   if(el.open)return;
   streetMode=false;lamp=false;time.value='';weather.value='';setDoor(0);
   el.showModal();layout();update(true);timer=setInterval(update,800);
  }};
 }
 window.DungeonLobbyTrialV1=Object.freeze({mount,angleLimit:MAX});
})();
