/* First-floor residence scene. The main game owns time, weather, routes and saves. */
(() => {
 'use strict';
 const W=1000,H=562,ASSETS=new URL('lobby-trial-v2/',document.currentScript.src);
 const sx=W/1672,sy=H/941,quad=[[144,164],[348,243],[348,784],[146,868]].map(([x,y])=>[x*sx,y*sy]);
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const keyPositions=[[722,399,12,31],[741,399,12,29],[757,399,11,33],[774,399,12,30],[791,399,11,31]];
 // The pail is part of each unlit base; the folded umbrella remains independent.
 const foldedBoxes={stairs:[253.0,313.4,24.1,53.9],counter:[775.6,316.0,26.3,50.2]};
 // In each view use the inside edge of the near lip, not the back rim.
 // Coordinates follow the painted opening; lowering the sprite must not move this edge.
 const foldedLips={
  stairs:[[0,0],[1,0],[1,(359.2-313.4)/53.9],[.72,(360.2-313.4)/53.9],[.43,(360.1-313.4)/53.9],[0,(358.4-313.4)/53.9]],
  // Keep the fold silhouette and framing from the selected counter reference.
  counter:[[0,0],[1,0],[1,.872],[.72,.903],[.44,.918],[0,.881]]
 };
 const foldedClip=side=>'polygon('+foldedLips[side].map(([x,y])=>(x*100)+'% '+(y*100)+'%').join(',')+')';
 // Approved 0–65° reverse-view pose sheet, cropped to its animation bounds.
 const rearDoorFrames={columns:7,rows:5,last:33,box:[1022*W/1671,276*H/941,261*W/1671,429*H/941]};
 const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
 const asset=name=>new URL(name,ASSETS).href;
 const streetArt={front:asset('street-weather/across-day.webp'),left:asset('street-weather/street-day.webp'),back:new URL('../lobby-trial/street-test.webp',ASSETS).href};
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
 // Layers sit over the approved unlit artwork; the upstairs home is independent from the shop.
 function cafePanel(island){
  const doc=island.ownerDocument,win=doc.defaultView,layer=doc.createElement('canvas');
  layer.width=1280;layer.height=720;layer.hidden=true;layer.className='cafe-scene-live';
  layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',inset:'0',width:'100%',height:'100%',zIndex:'90',pointerEvents:'none'});
  island.append(layer);
  const g=layer.getContext('2d'),base=new win.Image();
  const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
  const sat=(x)=>Math.max(0,Math.min(1,x));
  const ease=(a,b,v)=>{const x=sat((v-a)/(b-a));return x*x*(3-2*x);};
  let current=null,previous=null,committed=null,at=0,raf=0,visible=false;
  function paint(level){
   if(!visible||!base.naturalWidth||!g)return;
   g.clearRect(0,0,1280,720);g.save();g.scale(1280/1671,720/941);
   g.drawImage(base,0,0,1671,941);
   g.fillStyle='rgba(8,18,40,'+(level.dark*.615)+')';g.fillRect(0,0,1671,941);
   g.fillStyle='rgba(35,45,62,'+(level.overcast*.18)+')';g.fillRect(0,0,1671,941);
   const poly=pts=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();};
   function halo(x,y,w,h,rgb,power){
    if(power<.003)return;
    g.save();g.translate(x,y);g.scale(w,h);const gr=g.createRadialGradient(0,0,0,0,0,1);
    gr.addColorStop(0,'rgba('+rgb+','+power+')');gr.addColorStop(.48,'rgba('+rgb+','+power*.32+')');gr.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=gr;g.fillRect(-1,-1,2,2);g.restore();
   }
   // Fixed in the unobstructed sky; larger cores remain visible in the phone-sized scene.
   if(level.stars>.004){
    g.save();
    for(const [i,[x,y,r]] of [[1215,17,2.8],[1286,30,1.7],[1240,63,2],[1179,108,2.6],[1259,133,1.6],[1204,137,1.7],[1263,77,1.6],[1311,16,1.5],[1374,34,2.5],[1323,78,2.4],[1243,194,2.7],[1270,221,1.6],[1213,169,1.6],[1290,201,1.6],[1162,116,1.5],[1332,101,1.5],[1348,51,1.6],[1361,15,1.8],[1386,65,1.6],[1402,17,1.7],[1214,87,1.6],[1274,92,1.6],[1242,120,1.6],[1433,28,1.6],[1411,54,1.5],[1311,128,1.7],[1260,260,1.6],[1298,246,1.9],[1201,20,1.6],[1154,57,1.6],[1307,55,1.6],[1233,100,1.9]].entries()){
     const bright=r>=2.4;
     if(bright)halo(x,y,6.3,6.3,'172,207,255',.29*level.stars);
     g.globalAlpha=level.stars*(bright?1:.82);
     g.fillStyle=i%7===0?'#fff3da':'#e4efff';
     g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill();
     g.globalAlpha=1;
    }
    g.restore();
   }
   g.globalCompositeOperation='screen';
   // A slightly brighter ambient bounce helps retain the lane and the steps on a small screen.
   halo(1045,792,690,178,'129,153,191',.065*level.dark);
   // The owner's right upstairs window. Warm only the individual panes, keeping
   // the sash, curtains' edges, flower box, and the other upstairs window intact.
   if(level.home>.004){
    const light=g.createLinearGradient(976,224,998,340);
    light.addColorStop(0,'rgba(255,210,132,'+(.73*level.home)+')');
    light.addColorStop(.56,'rgba(255,182,92,'+(.61*level.home)+')');
    light.addColorStop(1,'rgba(241,138,65,'+(.36*level.home)+')');
    g.fillStyle=light;
    for(const pane of [
     [[951,230],[976,233],[975,271],[951,268]],[[991,236],[1019,241],[1018,274],[991,271]],
     [[951,273],[975,276],[975,307],[951,304]],[[991,276],[1018,279],[1018,313],[991,309]],
     [[952,310],[974,313],[973,337],[952,337]],[[991,314],[1017,318],[1017,338],[991,338]]
    ]){poly(pane);g.fill();}
    halo(984,282,91,95,'255,180,91',.10*level.home);
   }
   if(level.shop>.005){
    g.save();
    poly([[371,461],[629,460],[629,658],[371,667]]);
    const left=g.createLinearGradient(0,460,0,670);
    left.addColorStop(0,'rgba(255,178,84,'+.28*level.shop+')');left.addColorStop(1,'rgba(244,152,55,'+.12*level.shop+')');
    g.fillStyle=left;g.fill();g.restore();
    g.save();
    poly([[851,469],[1095,477],[1095,657],[851,656]]);
    const right=g.createLinearGradient(0,469,0,658);
    right.addColorStop(0,'rgba(255,181,93,'+.30*level.shop+')');right.addColorStop(1,'rgba(239,145,51,'+.13*level.shop+')');
    g.fillStyle=right;g.fill();g.restore();
    halo(552,509,55,40,'255,177,84',.38*level.shop);
    halo(962,519,55,38,'255,177,84',.38*level.shop);
    halo(743,801,247,38,'242,151,62',.17*level.shop);
   }
   function glass(outline,ribs,x,y,power){
    if(power<.008)return;
    g.save();poly(outline);g.clip();
    // Screen the glass as one lamp, but reserve the frame and mullions.
    for(const pts of ribs){g.beginPath();g.rect(0,0,1671,941);pts.forEach(([a,b],i)=>i?g.lineTo(a,b):g.moveTo(a,b));g.closePath();g.clip('evenodd');}
    halo(x,y,34,45,'255,166,70',.87*power);halo(x,y,20,37,'255,226,156',.82*power);
    g.restore();
   }
   halo(1484,424,53,66,'255,162,57',.25*level.street);
   glass([[1457,405],[1507,404],[1496,442],[1468,444]],[[[1477,402],[1481,402],[1482,447],[1478,447]],[[1494,402],[1498,402],[1493,446],[1489,446]]],1483,423,level.street);
   halo(1467,747,132,47,'255,163,65',.31*level.street);
   halo(222,414,52,65,'255,173,65',.24*level.door);
   glass([[198,397],[246,397],[239,436],[209,436]],[[[215,394],[219,394],[220,438],[216,438]],[[232,394],[236,394],[232,438],[228,438]]],222,417,level.door);
   halo(249,817,97,36,'255,157,64',.13*level.door);
   if(level.wet>.005){
    halo(1449,758,61,37,'255,178,92',.34*level.wet*level.street);
    halo(754,822,140,27,'242,145,61',.20*level.wet*level.shop);
   }
   g.restore();layer.hidden=false;
   ['dark','stars','street','door','shop','home','wet'].forEach(k=>{layer.dataset[k]=level[k].toFixed(3);});
  }
  function tick(now){
   raf=0;if(!visible||!current)return;
   const f=reduce.matches?1:ease(0,880,now-at);
   committed=Object.fromEntries(Object.keys(current).map(k=>[k,previous[k]+(current[k]-previous[k])*f]));
   paint(committed);if(f<1)raf=win.requestAnimationFrame(tick);
  }
  function update(active,sample){
   if(!active){visible=false;layer.hidden=true;if(raf)win.cancelAnimationFrame(raf);raf=0;current=null;committed=null;return;}
   if(!sample)return;
   const {minute,weather={},actual={},light={},mode}=sample;
   const t=(minute%1440+1440)%1440,dark=1-ease(.075,.85,light.outsideBrightness??1);
   const lamp=win.DungeonResidenceStreetWeatherV1?.frontLevels(minute,weather.kind).lamp??0;
   const open=ease(400,430,t)*(1-ease(1170,1200,t));
   const dayStrength=ease(.20,.80,dark);
   const home=ease(1195,1220,t)*(1-ease(1360,1385,t))*dayStrength;
   const overcast=({clear:0,cloudy:.38,fog:.48,drizzle:.53,rain:.73,storm:.95,snow:.63,blizzard:.83})[weather.kind]??0;
   const deep=t<720?1-ease(326,377,t):ease(1115,1190,t);
   const next={dark,overcast,street:lamp,door:lamp*.52,shop:open*dayStrength,home,stars:weather.kind==='clear'?deep*ease(.25,.80,dark):0,
    wet:mode==='auto'?sat((actual.wet||0)*2.4):sat((weather.rain||0)*1.2)};
   const was=visible;visible=true;
   if(!base.getAttribute('src'))base.src=asset('cafe-unlit.webp');
   if(was&&current&&Object.keys(next).every(k=>next[k]===current[k]))return;
   previous=was&&committed?committed:next;current=next;at=win.performance.now();
   if(!raf)tick(at);
  }
  base.onload=()=>{if(visible&&current)paint(committed||current);};
  return {update,thumbnail(g2,w,h){if(layer.hidden)return false;g2.clearRect(0,0,w,h);g2.drawImage(layer,0,0,w,h);return true;}};
 }
 function mount(stage){
  const exterior=window.DungeonCityExteriorV1;
  const doc=stage.ownerDocument, css=doc.createElement('style');
  css.textContent=`
  #residenceLobbyLive{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:3}
  #residenceLobbyLive[hidden]{display:none}
  #residenceLobbyLive .lobby-island{position:absolute;top:0;left:0;width:1000px;height:562px;isolation:isolate;transform-origin:top left;overflow:hidden}
  #residenceLobbyLive .lobby-layer{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;pointer-events:none;transform-origin:0 0}
  #residenceLobbyLive .lobby-sun-plane{position:absolute;inset:0;pointer-events:none;overflow:hidden;mix-blend-mode:screen;clip-path:polygon(48% 80%,70% 76%,79% 76%,89% 88%,89% 100%,48% 100%)}
  #residenceLobbyLive .lobby-sun-plane img{transform-origin:74% 84%;transition:transform .8s ease,opacity .65s ease,filter .65s ease}
  #residenceLobbyLive .lobby-room-light{transition:filter .75s ease}
  #residenceLobbyLive .lobby-folded-umbrella{position:absolute;pointer-events:none;object-fit:fill}
  #residenceLobbyLive .lobby-reverse-light{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;transition:opacity .5s ease}
  #residenceLobbyLive .lobby-reverse-wall-light{background:
   radial-gradient(ellipse 2px 4.5px at 57.2% 41.2%,#fff0bc 6%,#ff9f44dc 45%,transparent 100%),
   radial-gradient(ellipse 4.8px 8px at 57.2% 40.9%,#ffba5f88 0%,#ffa55038 67%,transparent 100%),
   radial-gradient(ellipse 67px 83px at 57.2% 43.6%,#ff9b444a 0%,#f5831719 65%,transparent 100%),
   radial-gradient(ellipse 103px 56px at 63.5% 75%,#ffb26453 0%,#e18a2923 57%,transparent 100%),
   radial-gradient(ellipse 64px 17px at 62% 70%,#ffd29033 0%,transparent 100%)}
  #residenceLobbyLive .lobby-reverse-left-light{background:
   radial-gradient(ellipse 5.8px 11.3px at 11.15% 24.4%,#fff0b4 13%,#ffa246d9 58%,transparent 100%),
   radial-gradient(ellipse 8px 12px at 11.15% 24.4%,#ffb55d9c 0%,#ffab453e 64%,transparent 100%),
   radial-gradient(ellipse 78px 92px at 10.5% 25.3%,#ffc15848 0%,#d4862324 48%,transparent 100%),
   radial-gradient(ellipse 114px 53px at 33% 87%,#fdaa5540 0%,#d0812314 62%,transparent 100%)}
  /* Like the upper corridor, brighten the glass while leaving metal bars dark. */
  #residenceLobbyLive .lobby-reverse-wall-light::after,#residenceLobbyLive .lobby-reverse-left-light::after{content:'';position:absolute;inset:0;pointer-events:none}
  #residenceLobbyLive .lobby-reverse-left-light::after{clip-path:path("M89.02 124.08 L101.89 120.49 L106.07 156.18 L98.74 157.37 Z M104.73 121.09 L122.38 121.39 L116.55 156.18 L107.27 156.18 Z M123.88 122.73 L133.75 126.32 L124.78 157.37 L118.19 156.33 Z");
   background:radial-gradient(ellipse 19px 24px at 11.15% 24.7%,#ffe2a795 0%,#ffb95799 58%,#dd873553 100%)}
  #residenceLobbyLive .lobby-reverse-wall-light::after{clip-path:path("M568.07 215.60 L576.75 215.60 C574.96 220.23,575.10 224.71,578.40 228.59 C581.39 234.42,577.65 238.15,575.10 238.60 L569.57 238.15 C564.93 237.10,563.14 233.22,565.83 228.14 C569.27 223.22,569.72 220.38,568.07 215.60 Z");
   background:radial-gradient(ellipse 13px 20px at 57.2% 41%,#ffe1a29a 0%,#ffb8568f 57%,#de81383a 100%)}
  /* The open doorway is behind the desk: keep the bright surface inside the
     aperture, with only a small soft bounce onto the jamb and counter top. */
  #residenceLobbyLive .lobby-backroom-light{
   transition:opacity .65s ease;
   background:radial-gradient(ellipse 37px 45px at 321px 270px,#ed9f4229 0%,#f1a3460e 55%,transparent 100%),
    radial-gradient(ellipse 42px 11px at 328px 298px,#eeb97927 0%,#e1a45712 52%,transparent 100%);
   clip-path:polygon(27.4% 37.9%,35.3% 37.9%,36.2% 49.1%,38.1% 51.8%,35.4% 53.5%,28% 53.6%,27.4% 51.2%)}
  #residenceLobbyLive .lobby-backroom-light::before,#residenceLobbyLive .lobby-backroom-light::after{content:'';position:absolute;inset:0;pointer-events:none}
  #residenceLobbyLive .lobby-backroom-light::before{
   clip-path:path("M316.4 228.5 L326.5 232.1 L326.4 291.1 L315.9 293.6 Z");
   background:radial-gradient(ellipse 15px 57px at 323px 267px,#ffcf88d9 0%,#f7b460b1 44%,#db8d4540 76%,#9f592916 100%)}
  #residenceLobbyLive .lobby-backroom-light::after{
   clip-path:path("M326.5 232.1 L329.4 230.4 L328.8 290.4 L326.4 291.1 Z");
   background:radial-gradient(ellipse 6px 42px at 327px 266px,#ffcc8462 4%,#e7a55327 62%,transparent 100%)}
  #residenceLobbyLive .lobby-reverse-oil-light{background:
   radial-gradient(ellipse 1.75px 4.1px at 42.0% 36.75%,#fff2bc 8%,#ffac4bcf 52%,transparent 100%),
   radial-gradient(ellipse 7px 10px at 42.0% 36.8%,#ffb6534f 0%,transparent 100%),
   radial-gradient(ellipse 61px 70px at 42.05% 38.8%,#ffa54e4d 0%,#ed8c2520 60%,transparent 100%),
   radial-gradient(ellipse 72px 23px at 40.75% 49.5%,#ffc06b3a 0%,transparent 100%),
   radial-gradient(ellipse 78px 38px at 43% 72%,#f8a95724 0%,transparent 100%)}
  #residenceLobbyLive .lobby-reverse-oil-light::after{content:'';position:absolute;inset:0;pointer-events:none;clip-path:path("M416.12 195.10 L423.00 195.10 C422.70 197.29,421.50 200.77,423.30 201.97 C426.59 206.25,428.29 210.43,424.80 213.51 C423.40 214.51,417.91 215.10,415.02 213.31 C411.13 210.92,412.53 206.15,415.42 201.97 C417.61 199.38,416.62 197.19,416.12 195.10 Z");
   background:radial-gradient(ellipse 9px 13px at 42% 36.65%,#ffe2a392 0%,#ffb8577a 60%,#d9823439 100%)}
  @media(prefers-reduced-motion:reduce){#residenceLobbyLive .lobby-reverse-light{transition:none}}
  /* Keep the native pane-weather precipitation above the unlit night and the local light. */
  #residenceLobbyLive .street-front-night,#residenceLobbyLive .street-front-glow{
   position:absolute;inset:0;width:100%;height:100%;pointer-events:none;transition:opacity .8s ease,filter .8s ease;
  }
  #residenceLobbyLive .street-front-glow{mix-blend-mode:screen;transition:opacity .6s ease}
  #residenceLobbyLive .street-front-mode>.world-window-pane-art{
   filter:brightness(var(--street-front-weather,1));
  }
  @media(prefers-reduced-motion:reduce){#residenceLobbyLive .street-front-night,#residenceLobbyLive .street-front-glow{transition:none}}

  #residenceLobbyLive .lobby-counter-door{position:absolute;pointer-events:none;background-repeat:no-repeat}
  #residenceLobbyLive .lobby-counter-key{position:absolute;pointer-events:none;object-fit:fill}
  /* Match the upstairs fixtures: the individual glass panes light up, with
     small warm pools on the wall and floor. The metal ribs stay in the base art. */
  #residenceLobbyLive .lobby-lamp-glow{position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;opacity:0;transition:opacity .42s ease;
   background:radial-gradient(ellipse 85px 91px at 776px 212px,#ffad524c 0%,#ee8a2729 43%,transparent 100%),
    radial-gradient(ellipse 45px 39px at 513px 241px,#ffb15551 0%,#eb8d2d20 52%,transparent 100%),
    radial-gradient(ellipse 136px 68px at 78% 79%,#ffa84a32 0%,#e0882c18 53%,transparent 100%),
    radial-gradient(ellipse 52px 23px at 51% 57%,#ffad4c25 0%,transparent 100%)}
  #residenceLobbyLive .lobby-lamp-glow::before,#residenceLobbyLive .lobby-lamp-glow::after{content:'';position:absolute;inset:0;pointer-events:none}
  #residenceLobbyLive .lobby-lamp-glow::before{
   clip-path:path("M764 201 L770.7 200 L772.8 216 L767.5 216 Z M772.6 200 L780.5 200 L779.8 216.4 L774.3 216.4 Z M782.3 200 L788.1 201 L784.6 216.2 L781.4 216.2 Z");
   background:radial-gradient(ellipse 16px 13px at 776px 208px,#fff5cbf2 2%,#ffce83df 49%,#ee963aa0 100%)}
  #residenceLobbyLive .lobby-lamp-glow::after{
   clip-path:path("M508.6 233.7 L511 233.2 L511.8 240 L510 239.8 Z M511.9 233.1 L515 233.1 L514.6 240 L512.6 240 Z M515.9 233.1 L518.1 233.5 L516.7 239.7 L515.4 240 Z");
   background:radial-gradient(ellipse 6.5px 5px at 513.5px 236.5px,#fff1c2f0 2%,#ffc577d1 52%,#e78b379c 100%)}
  @media(prefers-reduced-motion:reduce){#residenceLobbyLive .lobby-sun-plane img,#residenceLobbyLive .lobby-room-light,#residenceLobbyLive .lobby-lamp-glow{transition:none}}

  `;
  doc.head.append(css);
  const host=doc.createElement('div');host.id='residenceLobbyLive';host.hidden=true;host.setAttribute('aria-hidden','true');
  const island=doc.createElement('div');island.className='lobby-island';host.append(island);stage.append(host);
  const layer=(url,where=island)=>{const i=new Image();i.className='lobby-layer';i.alt='';i.src=url;where.append(i);return i;};
  const frontBase=asset('lobby-stairs-unlit.webp');
  const outside=asset('outside.webp'),pane=exterior.mountPaneWeather(island,outside,{mask:asset('lobby-stairs-unlit-panes.png')});
  const room=layer(frontBase),door=layer(asset('door.webp')),hinges=layer(asset('hinges.webp'));
  const indoorLayers=[room,door,hinges];for(const layer of indoorLayers)layer.classList.add('lobby-room-light');
  const sunPane=doc.createElement('div');sunPane.className='lobby-sun-plane';island.append(sunPane);
  const sun=layer(asset('sun-branch.png'),sunPane);
  const lampGlow=doc.createElement('div');lampGlow.className='lobby-lamp-glow';island.append(lampGlow);
  const lampMask='url("'+frontBase+'") center / 100% 100% no-repeat';
  lampGlow.style.setProperty('-webkit-mask',lampMask);lampGlow.style.mask=lampMask;
  const street=exterior.mountPaneWeather(island,streetArt.front);street.hidden=true;
  const streetNight=layer(asset('street-weather/across-night.webp'),street);
  const streetGlow=layer(asset('street-weather/across-lamp.webp'),street);
  streetNight.classList.add('street-front-night');streetGlow.classList.add('street-front-glow');
  streetNight.hidden=streetGlow.hidden=true;
  street.firstElementChild.after(streetNight);
  const streetLevels=window.DungeonResidenceStreetWeatherV1?.frontLevels;
  let frontLook=null;

  const leftWeather=window.DungeonResidenceStreetWeatherV1?.mount(island,{stars:true});
  const reverseEnabled=new URLSearchParams(doc.defaultView.location.search).get('lobby-turn')==='1';
  const reverseExterior=asset('lobby-reverse-unlit-exterior.webp');
  const reversePane=reverseEnabled?exterior.mountPaneWeather(island,reverseExterior,{mask:asset('lobby-reverse-unlit-panes.png')}):null;
  const reverseExteriorThumb=reversePane?new Image():null;
  if(reversePane){reversePane.hidden=true;reversePane.dataset.reversePanes='true';reverseExteriorThumb.src=reverseExterior;}
  const reverseOpenSky=asset('lobby-reverse-open-exterior.webp'),reverseOpenMask=asset('lobby-reverse-open-panes.png');
  const reverseOpenPane=reverseEnabled?exterior.mountPaneWeather(island,reverseOpenSky,{mask:reverseOpenMask}):null;
  if(reverseOpenPane){reverseOpenPane.hidden=true;reverseOpenPane.dataset.reverseOpenPanes='true';}
  const reverseArt=reverseEnabled?layer(asset('lobby-reverse-unlit.webp')):null;
  if(reverseArt){reverseArt.hidden=true;reverseArt.classList.add('lobby-room-light');}
  const reverseOpenArt=reverseEnabled?layer(asset('lobby-reverse-open-base.webp')):null;
  const reverseDoorSprite=reverseEnabled?doc.createElement('div'):null;
  let reverseDoorLoaded=false,reverseDoorPreload=null;
  if(reverseOpenArt&&reverseDoorSprite){
   reverseOpenArt.hidden=true;reverseOpenArt.classList.add('lobby-room-light');
   const atlas=asset('lobby-reverse-door-atlas.webp');
   const [x,y,w,h]=rearDoorFrames.box;
   reverseDoorSprite.hidden=true;reverseDoorSprite.className='lobby-counter-door lobby-room-light';reverseDoorSprite.dataset.reverseDoorFrame='0';
   Object.assign(reverseDoorSprite.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px',
    backgroundImage:'url("'+atlas+'")',backgroundSize:(w*rearDoorFrames.columns)+'px '+(h*rearDoorFrames.rows)+'px'});
   island.append(reverseDoorSprite);
   reverseDoorPreload=Promise.all([reverseOpenArt,...[atlas,reverseOpenSky,reverseOpenMask].map(src=>{const img=new Image();img.src=src;return img;})].map(img=>img.decode()))
    .then(()=>{reverseDoorLoaded=true;return true;},()=>false);
  }
  const umbrellas=Object.fromEntries(Object.entries(foldedBoxes).map(([side,box])=>{
   const i=new Image();i.src=asset(side==='counter'?'lobby-folded-umbrella.webp':'lobby-umbrella-stairs-matched-v2.webp');i.alt='';i.hidden=true;i.className='lobby-folded-umbrella';
   i.dataset.lobbyProp='folded-umbrella';i.dataset.umbrellaView=side;
   for(const [index,prop] of ['left','top','width','height'].entries())i.style[prop]=box[index]+'px';
   i.style.clipPath=foldedClip(side);island.append(i);return [side,i];
  }));
  let folded=umbrellas.stairs;
  function reverseLight(name){
   if(!reverseArt)return null;
   const n=doc.createElement('div');n.className='lobby-reverse-light '+name;
   n.hidden=true;n.style.opacity='0';
   n.style.mask='url("'+asset('lobby-reverse-unlit.webp')+'") center / 100% 100% no-repeat';
   island.append(n);return n;
  }
  const wallLight=reverseLight('lobby-reverse-wall-light'),leftLight=reverseLight('lobby-reverse-left-light'),oilLight=reverseLight('lobby-reverse-oil-light');
  const backRoomLight=reverseLight('lobby-backroom-light');
  const counterKeys=reverseArt?keyPositions.map(([cx,y,w,h],index)=>{
   const i=new Image();i.src=asset('lobby-cabinet-key.svg');i.className='lobby-counter-key';i.dataset.lobbyKey='lobby-counter-key-'+(index+1);i.alt='';i.hidden=true;
   const box=[(cx-w/2)/1671,y/941,w/1671,h/941];
   for(const [n,k] of ['left','top','width','height'].entries())i.style[k]=(box[n]*100)+'%';
   island.append(i);return {i,box};
  }):[];
  // Keep the portrait on its own render layer. The approved desk+ledger contour
  // remains a scene-space cutout so neither clothes nor dialogue changes move it.
  const noraParams=new URLSearchParams(doc.defaultView.location.search);
  const shelfMode=!!reverseArt&&noraParams.get('nora-shelf-test')==='1';
  const dayTrial=reverseArt&&noraParams.get('nora-day-test')==='1';
  const formalClosing=!!reverseArt&&noraParams.get('nora-live-closing')==='1'&&!dayTrial;
  const seatedTrial=reverseArt&&noraParams.get('nora-seated-look-test')==='1'&&
   !['nora-shelf-test','nora-lamp-test','nora-early-test','nora-ledger-test','nora-ledger-shift'].some(k=>noraParams.get(k)==='1');
  const noraSprites=reverseArt?Object.fromEntries(['braid-slate','bun-moss'].map(look=>{
   const i=doc.createElement('canvas');i.width=288;i.height=360;i.hidden=true;i.className='lobby-nora-sprite';i.dataset.noraLook=look;
   const x=627,y=397,k=W/1671;
   const edge=[[627,495],[642,495],[649,491],[659,490],[672,489],[678,488],[684,489],[687,491],[692,489],[703,490],[712,490],[719,494]];
   const mask=['0 0','100% 0',...edge.reverse().map(([a,b])=>((a-x)*k).toFixed(2)+'px '+((b-y)*k).toFixed(2)+'px')].join(',');
   Object.assign(i.style,{position:'absolute',left:(x*k)+'px',top:(y*k)+'px',width:(92*k)+'px',
    height:'auto',clipPath:'polygon('+mask+')',pointerEvents:'none',zIndex:'2'});
   const ctx=i.getContext('2d'),down=new Image(),up=new Image();
   const record={i,ctx,down,up,loaded:false,raised:false};
   down.onload=()=>{record.loaded=true;paintNora(record,0);};
   up.onload=()=>{record.raised=true;};
   down.src=asset('nora-scene-'+look+'-v1.webp');
   up.src=asset('nora-scene-'+look+'-eyes-up-v1.webp');
   island.append(i);return [look,record];
  })):null;
  const seatedMoss=noraParams.get('nora-outfit')==='moss';
  const seatedWardrobe=seatedMoss?'bun-moss':'braid-slate';
  const makeSeated=look=>{
   const k=.149, left=312-373*k, top=263, w=765, h=887;
   const px=(x,y)=>[257.27+x*.4448,126.65+y*.4457];
   const place=(node,x,y,w,h,z)=>{
    const [left,top]=px(x,y);
    Object.assign(node.style,{position:'absolute',left:left+'px',top:top+'px',
     width:(w*.4448)+'px',height:(h*.4457)+'px',pointerEvents:'none'});
    if(z)node.style.zIndex=z;
    node.hidden=true;return node;
   };
   const load=(name)=>{const i=new Image();i.alt='';i.src=asset(name);return i;};
   const prefix=look==='bun-moss'?'nora-seated-moss-':'nora-seated-';
   const low=load(prefix+'down-hd.webp'),high=load(prefix+'up-hd.webp');
   const blank=place(load('nora-closing-empty-ledger.webp'),275,359,138,36);
   const book=place(load('nora-ledger-open-trial.webp'),275,372,83,13,'3');
   const layer=place(doc.createElement('canvas'),left,top,w*k,h*k,'2');
   layer.width=w;layer.height=h;layer.dataset.noraSeatedHd='true';layer.dataset.noraSeatedWardrobe=look;
   layer.style.clipPath='polygon(0 0,100% 0,100% 87.1%,0 87.1%)';
   island.insertBefore(blank,oilLight);island.append(layer,book);
   const ctx=layer.getContext('2d'),head=doc.createElement('canvas');
   head.width=w;head.height=410;
   const g=head.getContext('2d');
   const lower=g.createLinearGradient(0,355,0,410);
   lower.addColorStop(0,'rgba(0,0,0,0)');lower.addColorStop(1,'#000');
   const frame={i:layer,loaded:false,raised:false,seated:true,
    paint(p){
     if(!frame.loaded)return;
     const up=p>=.53, chosen=up?high:low, t=up?p-1:p;
     ctx.clearRect(0,0,w,h);ctx.drawImage(low,0,0);
     if(t===0){if(up){ctx.clearRect(0,0,w,h);ctx.drawImage(high,0,0);}return;}
     g.clearRect(0,0,w,410);g.save();
     g.translate(302-2*t,60-4*t);g.rotate(-2.5*t*Math.PI/180);g.translate(-302,-60);g.drawImage(chosen,0,0);g.restore();
     // Replace the head pixels, including transparent silhouette, without mixing two faces.
     g.globalCompositeOperation='destination-out';g.fillStyle=lower;g.fillRect(0,355,w,55);
     g.globalCompositeOperation='source-over';
     ctx.clearRect(0,0,w,355);
     ctx.globalCompositeOperation='destination-out';
     const upper=ctx.createLinearGradient(0,355,0,410);
     upper.addColorStop(0,'#000');upper.addColorStop(1,'rgba(0,0,0,0)');
     ctx.fillStyle=upper;ctx.fillRect(0,355,w,55);ctx.globalCompositeOperation='source-over';
     ctx.drawImage(head,0,0);
    }};
   const ready=Promise.all([low,high,blank,book].map(i=>i.decode())).then(()=>{
    frame.loaded=frame.raised=true;frame.paint(0);syncNora();return true;
   },()=>false);
   return {frame,ready,show(props,actor){blank.hidden=book.hidden=dayTrial||formalClosing||!props;layer.hidden=!actor;},
    filter(rear,portrait){blank.style.filter=book.style.filter=rear;layer.style.filter=portrait;}};
  };
  const mailTrial=seatedTrial&&noraParams.get('nora-mail-test')==='1';
  const seatedFrames=(formalClosing||mailTrial)?{'braid-slate':makeSeated('braid-slate'),'bun-moss':makeSeated('bun-moss')}:
   (seatedTrial||shelfMode)?{[seatedWardrobe]:makeSeated(seatedWardrobe)}:{};
  const noraFrame=look=>seatedFrames[look]?.frame.loaded?seatedFrames[look].frame:noraSprites?.[look];
  const noraMailProp=(mailTrial||formalClosing)?(()=>{
   const node=new Image();node.alt='';node.hidden=true;node.dataset.noraMailProp='true';
   const envelope='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 32"><path fill="#432b22" opacity=".34" d="m3 26 60 4 12-15-61-2Z"/><path fill="#e4c492" stroke="#664c34" stroke-width="1.3" d="m3 24 60 4 10-17L16 7Z"/><path fill="#e9cea4" stroke="#ad8759" stroke-width="1" d="M16 7l25 14L73 11Z"/><path stroke="#b28f62" fill="none" d="m3 24 29-8m31 12-14-10"/><ellipse cx="41" cy="20" rx="4.3" ry="2.5" fill="#784539"/></svg>';
   node.src='data:image/svg+xml,'+encodeURIComponent(envelope);
   Object.assign(node.style,{position:'absolute',left:'411.2px',top:'296.5px',width:'13.5px',height:'5.7px',zIndex:'4',pointerEvents:'none'});
   island.append(node);return node;
  })():null;
  const shelf=(shelfMode||formalClosing)
   ?window.DungeonNoraShelfTrialV1?.mount({island,host,base:reverseArt,k:W/1671,reduced,formal:formalClosing,
     idle:()=>!!seatedFrames[noraWatched]?.frame.loaded&&!noraAnimation&&!noraTalkEnd&&noraGaze===0,refresh:()=>syncNora()})
   :null;
  function showOil(on){
   on=on&&!noraClosing?.dark()&&!noraShiftLedger?.dark()&&!noraDay?.dark();
   if(oilLight)oilLight.style.opacity=on?'1':'0';
   const value=reverse&&on?'on':'off';
   if(host.dataset.oilLamp!==value){
    host.dataset.oilLamp=value;
    doc.dispatchEvent(new CustomEvent('lantern:lobby-oil'));
   }
  }
  const lampTest=new URLSearchParams(doc.defaultView.location.search).get('nora-lamp-test')==='1';
  const lampTrial=reverseArt&&!shelfMode&&!dayTrial
   ?window.DungeonNoraLampTrialV1?.mount({island,host,reduced,showLamp:showOil,trial:lampTest,
     idle:()=>!noraAnimation&&!noraTalkEnd&&noraGaze===0,refresh:()=>syncNora()})
   :null;
  const shiftLedgerTest=reverseArt&&!shelfMode&&!lampTest&&new URLSearchParams(doc.defaultView.location.search).get('nora-ledger-shift')==='1';
  const noraClosing=reverseArt&&!shelfMode&&!lampTest&&!dayTrial&&!formalClosing
   ?window.DungeonNoraClosingV1?.mount({island,host,oil:oilLight,reduced,
     idle:()=>!noraAnimation&&!noraTalkEnd&&noraGaze===0,refresh:()=>syncNora(),
     repaintOil:()=>showOil(lampTrialState?.counterLit)})
   :null;
  const noraEarly=reverseArt&&!shelfMode&&!lampTest&&new URLSearchParams(doc.defaultView.location.search).get('nora-early-test')==='1'
   ?window.DungeonNoraEarlyTrialV1?.mount({island,host,oil:oilLight,reduced,refresh:()=>syncNora()})
   :null;
  const noraLedger=reverseArt&&!shelfMode&&!lampTest&&!noraEarly&&!shiftLedgerTest&&new URLSearchParams(doc.defaultView.location.search).get('nora-ledger-test')==='1'
   ?window.DungeonNoraLedgerTrialV1?.mount({island,host,oil:oilLight,reduced,idle:()=>!noraAnimation&&!noraTalkEnd&&noraGaze===0})
   :null;
  const noraShiftLedger=shiftLedgerTest?window.DungeonNoraLedgerShiftTrial?.mount({
   island,host,oil:oilLight,reduced,idle:()=>!noraAnimation&&!noraTalkEnd&&noraGaze===0,
   refresh:()=>syncNora(),repaintOil:()=>showOil(lampTrialState?.counterLit)
  }):null;
  const noraDay=(dayTrial||formalClosing)?window.DungeonNoraLedgerShiftTrial?.mountDay({
   island,host,oil:oilLight,reduced,formal:formalClosing,idle:()=>!noraTalkEnd&&!noraSpeaking&&(!formalClosing||(!noraAnimation&&noraGaze===0&&!shelf?.active()&&!lampTrial?.active()&&!!seatedFrames[noraWatched]?.frame.loaded)),
   refresh:()=>syncNora(),repaintOil:()=>showOil(lampTrialState?.counterLit)
  }):null;
  let lampTrialState=null;
  let noraPresent=null,noraSpeaking=false,noraWatched=null,noraAnimation=0,noraGaze=0,noraTalkEnd=null;
  function paintNora(frame,t){
   if(frame.seated){frame.paint(t);return;}
   const {ctx,down,up,loaded,raised}=frame;
   if(!loaded)return;
   if(!raised)t=0;
   ctx.clearRect(0,0,288,360);
   if(t<=.001){ctx.drawImage(down,0,0);return;}
   // Paint the original torso at full opacity on every frame. Only the
   // upper crop is blended; compression cannot change a single lower pixel.
   const join=153;
   ctx.drawImage(down,0,join,288,360-join,0,join,288,360-join);
   ctx.globalAlpha=1-t;ctx.drawImage(down,0,0,288,join,0,0,288,join);
   ctx.globalCompositeOperation='lighter';ctx.globalAlpha=t;ctx.drawImage(up,0,0,288,join,0,0,288,join);
   ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
  }
  function stopNoraFrames(){if(noraAnimation)cancelAnimationFrame(noraAnimation);noraAnimation=0;}
  function noraPose(frame,gaze,phase){
   noraGaze=gaze;paintNora(frame,gaze);host.dataset.noraPose=phase;
  }
  function cancelNoraLook(){
   shelf?.cancel();stopNoraFrames();
   if(noraTalkEnd){const done=noraTalkEnd;noraTalkEnd=null;done('canceled');}
   noraGaze=0;
   if(noraFrame(noraWatched))paintNora(noraFrame(noraWatched),0);
   host.dataset.noraPose='ledger';
  }
  function noraLookForTalk(){
   const movingLedger=noraDay?.beforeTalk();
   if(movingLedger)return movingLedger.then(status=>status==='ready'?noraLookForTalk():status);
   const look=noraWatched,frame=noraFrame(look);
   if(noraClosing?.hidden()||noraEarly?.hidden()||noraShiftLedger?.active()||noraDay?.active())return Promise.resolve('canceled');
   if(!frame||noraSpeaking||reduced()||doc.hidden)return Promise.resolve('skip');
   const actorSeat=seatedFrames[look];
   if(actorSeat&&!actorSeat.frame.loaded)return actorSeat.ready.then(ok=>{
    if(noraWatched!==look||noraSpeaking||doc.hidden)return 'canceled';
    return ok?noraLookForTalk():'skip';
   });
   if(!frame.loaded||!frame.raised)return Promise.resolve('skip');
   const finishing=shelf?.beforeTalk()||lampTrial?.beforeTalk();
   if(finishing)return finishing.then(status=>status==='ready'?noraLookForTalk():status);
   // Keep her current angle if an ambient glance is already in progress.
   // Once she is looking at the player, hold that pose until dialogue opens.
   stopNoraFrames();
   const initial=noraGaze;
   if(initial>=.995){noraPose(frame,1,'looking-to-talk');return Promise.resolve('ready');}
   const duration=Math.max(105,(frame.seated?520:285)*(1-initial)),start=performance.now();
   return new Promise(resolve=>{
    noraTalkEnd=resolve;
    const draw=now=>{
     noraAnimation=0;
     if(noraWatched!==look||noraSpeaking||doc.hidden||reduced()){cancelNoraLook();return;}
     const dt=now-start,p=clamp(dt/duration),gaze=initial+(1-initial)*p*p*(3-2*p);
     noraPose(frame,gaze,p<1?'raising-to-talk':'looking-to-talk');
     if(dt<duration+130)noraAnimation=requestAnimationFrame(draw);
     else{noraTalkEnd=null;resolve('ready');}
    };
    noraAnimation=requestAnimationFrame(draw);
   });
  }
  function lookUpOnce(look){
   if(reduced()||!look||doc.hidden)return;
   const requested=performance.now();let start=null;
   const ease=u=>{u=clamp(u);return u*u*(3-2*u);};
   const draw=now=>{
    noraAnimation=0;
    if(noraWatched!==look||noraSpeaking||doc.hidden||reduced()){cancelNoraLook();return;}
    const frame=noraFrame(look);
    if(!frame?.loaded||!frame.raised){if(now-requested<2500)noraAnimation=requestAnimationFrame(draw);return;}
    if(start===null)start=now;
    const dt=now-start,gaze=ease((dt-350)/320)*(1-ease((dt-1780)/350));
    const rise=frame.seated?520:320, end=frame.seated?2400:2130;
    const pose=frame.seated?ease((dt-350)/rise)*(1-ease((dt-1780)/(end-1780))):gaze;
    noraPose(frame,pose,dt<350||dt>=end?'ledger':dt<350+rise?'raising':dt<1780?'attention':'lowering');
    if(dt<end)noraAnimation=requestAnimationFrame(draw);
   };
   noraAnimation=requestAnimationFrame(draw);
  }
  let seatedWasSpeaking=false;
  function resumeSeatedLedger(seatedLook){
   const frame=seatedFrames[seatedLook].frame;
   stopNoraFrames();
   if(reduced()||doc.hidden){noraPose(frame,0,'ledger');return;}
   // Paint the matching scene pose before revealing its layer, so the book
   // and shoulders stay still as the dialogue portrait hands off to the scene.
   noraPose(frame,1,'returning-from-talk');
   const start=performance.now();
   function lower(now){
    noraAnimation=0;
    if(noraWatched!==seatedLook||noraSpeaking||doc.hidden||reduced()||lampTrial?.active()||noraClosing?.hidden()){
     cancelNoraLook();return;
    }
    const elapsed=now-start,p=clamp((elapsed-175)/620);
    noraPose(frame,1-p*p*(3-2*p),p===0?'returning-from-talk':p<1?'lowering-after-talk':'ledger');
    if(p<1)noraAnimation=requestAnimationFrame(lower);
   }
   noraAnimation=requestAnimationFrame(lower);
  }
  function syncNora(){
   if(!noraSprites)return;
   const watched=reverse?noraPresent:null;
   // A fresh view of the occupied counter cues one look. Weather, UI re-render,
   // and closing dialogue are not fresh arrivals and never restart it.
   if(watched!==noraWatched){cancelNoraLook();noraWatched=watched;if(!noraSpeaking)lookUpOnce(watched);}
   if(noraSpeaking&&(noraAnimation||noraGaze>0))cancelNoraLook();
   shelf?.sync(reverse,watched,noraSpeaking,lampTrialState);
   if(lampTrialState){
    const current={...lampTrialState,view:reverse,look:watched,dialogue:noraSpeaking};
    if(!noraShiftLedger||current.actualMinute>=1440)noraClosing?.sync(current);
    noraDay?.sync(current);noraShiftLedger?.sync(current);noraEarly?.sync(current);lampTrial?.sync(current);noraLedger?.sync({...current,blocked:!!noraClosing?.hidden()});
   }
   const look=noraSpeaking?null:watched;
   const covered=!!shelf?.active()||!!lampTrial?.active()||!!noraClosing?.hidden()||!!noraEarly?.hidden()||!!noraShiftLedger?.active()||!!noraDay?.closed()||!!noraDay?.replacesSeat();
   const seatedVisible=!!seatedFrames[watched]?.frame.loaded&&!covered;
   const returning=seatedWasSpeaking&&seatedVisible&&!noraSpeaking;
   seatedWasSpeaking=seatedVisible&&noraSpeaking;
   if(returning)resumeSeatedLedger(watched);
   for(const [id,layer] of Object.entries(seatedFrames))layer.show((seatedVisible||shelf?.active())&&id===watched,seatedVisible&&id===look);
   for(const [id,{i}] of Object.entries(noraSprites))i.hidden=look!==id||covered||(seatedVisible&&id===watched);
   host.dataset.noraSceneLook=noraClosing?.hidden()||noraEarly?.hidden()||noraShiftLedger?.active()||noraDay?.closed()?'off':look||'off';
  }
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){cancelNoraLook();lampTrial?.cancel();noraClosing?.cancel();noraEarly?.cancel();noraLedger?.stop();noraShiftLedger?.cancel();noraDay?.cancel();}});
  function setNoraDialogue(open){noraSpeaking=!!open;syncNora();}
  const cafe=cafePanel(island);
  const overview=new Image();overview.src=outside;const streetImages=Object.fromEntries(Object.entries(streetArt).map(([k,v])=>{const i=new Image();i.src=v;return [k,i];}));
  let activeScene='', facing='front', reverse=false, angleNow=0, animateId=0;
  const layout=()=>{if(!host.hidden)island.style.transform='scale('+host.clientWidth/W+','+host.clientHeight/H+')';};
  const ro=new ResizeObserver(layout);ro.observe(host);
  function syncReverseDoor(){
   if(!reverseArt)return;
   const pose=Math.min(rearDoorFrames.last,Math.round(angleNow/2));
   const open=reverse&&reverseDoorLoaded&&pose>0;
   reverseArt.hidden=!reverse||open;reversePane.hidden=!reverse||open;
   reverseOpenArt.hidden=!open;reverseOpenPane.hidden=!open;reverseDoorSprite.hidden=!open;
   reverseDoorSprite.dataset.reverseDoorFrame=String(open?pose:0);
   if(open){
    const [, ,w,h]=rearDoorFrames.box,{columns}=rearDoorFrames;
    reverseDoorSprite.style.backgroundPosition=(-(pose%columns)*w)+'px '+(-Math.floor(pose/columns)*h)+'px';
   }
  }
  function setDoor(n){
   angleNow=n;door.style.transform=reverse?'':matrix(n);
   host.dataset.doorAngle=String(Math.round(n*10)/10);syncReverseDoor();
  }
  async function animateDoor(to){
   const onReverse=reverse;
   if(onReverse&&!reverseDoorLoaded){
    let timer;const ready=await Promise.race([reverseDoorPreload,new Promise(resolve=>{timer=setTimeout(()=>resolve(false),650);})]);clearTimeout(timer);
    if(!ready||!reverse||host.hidden)return false;
   }
   const from=angleNow,serial=++animateId,duration=onReverse?780:570;
   if(reduced()||document.hidden||from===to){setDoor(to);return true;}
   return new Promise(resolve=>{
    const at=performance.now();const finish=()=>{if(serial===animateId)setDoor(to);resolve(serial===animateId);};
    const fallback=setTimeout(finish,duration+180);
    const step=now=>{if(serial!==animateId||host.hidden){clearTimeout(fallback);resolve(false);return;}const x=clamp((now-at)/duration);setDoor(from+(to-from)*x*x*(3-2*x));if(x<1)requestAnimationFrame(step);else{clearTimeout(fallback);finish();}};
    requestAnimationFrame(step);
   });
  }
  function update(scene,nextFacing,{light,visible,minute,actualMinute=minute,seed,lampPlan,lobbyFacing='stairs',keys=null,umbrellaPlaced=false,streetSample=null,nora=null,noraDuty=null,noraSpeaking:dialogue=false,noraMail=false}){
   const streetMode=scene==='rental-street',cafeMode=scene==='rental-cafe',show=scene==='rental-lobby'||streetMode||cafeMode;
   const sameScene=scene===activeScene,wasReverse=reverse;
   if(!sameScene){animateId++;setDoor(0);activeScene=scene;}
   reverse=!!reverseArt&&scene==='rental-lobby'&&lobbyFacing==='counter';
   if(noraMailProp){
    const showMail=reverse&&noraMail&&!!seatedFrames[nora?.wardrobe];
    if(showMail&&noraMailProp.hidden&&!reduced())noraMailProp.animate?.([{transform:'translate(4px,-4px)'},{transform:'translate(0,0)'}],{duration:400,easing:'ease-out'});
    noraMailProp.hidden=!showMail;
   }
   leftWeather?.update(streetMode&&nextFacing==='left',streetSample&&{...streetSample,lobbyLampPlan:lampPlan});
   const counterLit=!!lampPlan?.counterOil;
   if(lampTrial||noraClosing||noraDay)lampTrialState={minute,actualMinute,seed,counterLit,noraDuty};
   noraPresent=nora?.wardrobe||null;noraSpeaking=!!dialogue;syncNora();
   cafe.update(cafeMode,streetSample);
   host.hidden=!show;if(!show)return;
   if(cafeMode){host.dataset.view='cafe';host.dataset.facing='front';layout();return;}
   host.dataset.view=streetMode?'street':'lobby';layout();
   const next=Object.hasOwn(streetArt,nextFacing)?nextFacing:'front';
   if(next!==facing){facing=next;street.firstElementChild.style.backgroundImage='url("'+streetArt[facing]+'")';}
   host.dataset.facing=facing;
   host.dataset.lobbyFacing=reverse?'counter':'stairs';
   syncReverseDoor();
   folded=umbrellas[reverse?'counter':'stairs'];
   for(const i of Object.values(umbrellas))i.hidden=streetMode||!umbrellaPlaced||i!==folded;
   const anchor=reverse?wallLight:door;
   if(folded.nextSibling!==anchor)island.insertBefore(folded,anchor);
   host.dataset.umbrella=!streetMode&&umbrellaPlaced?'in':'out';
   for(const {i} of counterKeys)i.hidden=!reverse||keys?.[i.dataset.lobbyKey]===false;
   pane.hidden=streetMode||reverse;room.hidden=door.hidden=hinges.hidden=sunPane.hidden=lampGlow.hidden=streetMode||reverse;street.hidden=!streetMode;
   if(sameScene&&wasReverse!==reverse&&!reduced()&&island.animate){for(const a of island.getAnimations())a.cancel();island.animate([{opacity:.28},{opacity:1}],{duration:260,easing:'ease-out'});}
   const paneMode=reverse?reversePane:streetMode?street:pane;
   exterior.paintPaneWeather(paneMode,light,visible,minute);
   const frontActive=streetMode&&facing==='front'&&!!streetLevels;
   street.classList.toggle('street-front-mode',frontActive);
   streetNight.hidden=streetGlow.hidden=!frontActive;
   frontLook=frontActive?streetLevels(minute,visible.kind):null;
   if(frontLook){
    street.style.setProperty('--street-front-weather',frontLook.weather.toFixed(3));
    streetNight.style.opacity=frontLook.dark.toFixed(3);
    streetNight.style.filter='brightness('+frontLook.weather.toFixed(3)+')';
    streetGlow.style.opacity=frontLook.lamp.toFixed(3);
   }
   street.dataset.frontLamp=frontLook?.lamp>.005?'on':'off';

   if(reverse)exterior.paintPaneWeather(reverseOpenPane,light,visible,minute);
   if(reverse)reverseExteriorThumb.style.filter='brightness('+reversePane.style.getPropertyValue('--pane-brightness')+') saturate('+reversePane.style.getPropertyValue('--pane-saturation')+')';
   const t=(minute%1440+1440)%1440;
   // Indoor surfaces receive ambient bounce; the pane layer is left independent.
   const level=clamp(lampPlan?.wallStrength??0);
   const lamp=!!lampPlan?.wallOn;
   host.dataset.counterDuty=!streetMode&&lampPlan?.clerkOnDuty?'on':'off';
   const daylight=clamp((light.outsideBrightness-.10)/.98);
   const warm=Number(exterior.paneTwilight(minute,visible.kind).opacity);
   const ambient=.31+.69*Math.pow(daylight,.71);
   const lit=Math.min(1.02,ambient+level*.12*(1-daylight));
   const saturation=.55+.45*daylight+warm*.10;
   const roomFilter='brightness('+lit.toFixed(3)+') saturate('+saturation.toFixed(3)+') sepia('+(warm*.23).toFixed(3)+')';
   for(const layer of indoorLayers)layer.style.filter=roomFilter;
   // Rear lamps contribute localized highlights, not a uniform lift over the image.
   const bounce=level*.060+(counterLit?.026:0);
   const rearAmbient=Math.min(1.02,ambient+.015+bounce*(1-.67*daylight));
   const rearFilter='brightness('+rearAmbient.toFixed(3)+') saturate('+(.61+.39*daylight+warm*.10).toFixed(3)+') sepia('+(warm*.16).toFixed(3)+')';
   if(reverseArt)for(const layer of [reverseArt,reverseOpenArt,reverseDoorSprite])layer.style.filter=rearFilter;
   for(const {i} of counterKeys)i.style.filter=rearFilter;
   if(noraSprites){
    // Slight fill keeps the small face readable without brightening the room.
    const noraBrightness=Math.min(1.02,.29+.88*rearAmbient);
    const noraFilter='brightness('+noraBrightness.toFixed(3)+') saturate('+(.73+.15*daylight).toFixed(3)+') sepia('+(warm*.10).toFixed(3)+')';
    for(const {i} of Object.values(noraSprites))i.style.filter=noraFilter;
    for(const layer of Object.values(seatedFrames))layer.filter(rearFilter,noraFilter);if(noraMailProp)noraMailProp.style.filter=rearFilter;
    shelf?.light(rearFilter,noraFilter);lampTrial?.filter(noraFilter);noraClosing?.filters(rearFilter,noraFilter);noraEarly?.filters(rearFilter,noraFilter);noraLedger?.filter(rearFilter);noraShiftLedger?.filters(rearFilter,noraFilter);noraDay?.filter(rearFilter,noraFilter);
   }
   if(folded)folded.style.filter=reverse?rearFilter:roomFilter;
   if(wallLight&&leftLight&&oilLight){
    wallLight.hidden=leftLight.hidden=oilLight.hidden=!reverse;
    wallLight.style.opacity=leftLight.style.opacity=level.toFixed(3);
    if(!lampTrial)showOil(counterLit);
   }
   const backRoomLit=reverse&&lampPlan?.backRoomOn;
   if(backRoomLight){
    backRoomLight.hidden=!reverse;
    backRoomLight.style.opacity=backRoomLit?(.67+.33*(1-daylight)).toFixed(3):'0';
   }
   host.dataset.backroomLight=backRoomLit?'on':'off';
   if(!oilLight)host.dataset.oilLamp=reverse&&counterLit?'on':'off';
   lampGlow.style.opacity=!streetMode?(level*(.80+.20*(1-daylight))).toFixed(3):'0';
   host.dataset.ambient=lit.toFixed(3);host.dataset.lamp=lamp?'on':'off';
   const weatherRay=({clear:1,cloudy:.10,fog:0,drizzle:0,rain:0,snow:0,storm:0,blizzard:0})[visible.kind]??0;
   const rise=clamp((t-430)/100),fall=clamp((1100-t)/150);
   const progress=clamp((t-510)/520);
   const sweep=(progress-.42)*58,depth=(progress-.42)*15;
   const stretch=1+Math.abs(progress-.42)*.33;
   const strength=streetMode||reverse?0:weatherRay*rise*fall*clamp(light.outsideBrightness*1.28);
   sun.style.opacity=strength.toFixed(3);
   sun.style.transform='translate('+sweep.toFixed(2)+'px,'+depth.toFixed(2)+'px) scale('+stretch.toFixed(3)+',1)';
   sun.style.filter=visible.kind==='cloudy'?'blur(3px)':t>=975?'sepia(.52) saturate(1.25)':'none';
   host.dataset.sun=strength>.002?'on':'off';

  }
  function thumbnail(g,w,h){
   if(host.hidden)return false;
   if(activeScene==='rental-cafe')return cafe.thumbnail(g,w,h);
   if(activeScene==='rental-street'&&facing==='left'&&leftWeather?.thumbnail(canvas=>{g.clearRect(0,0,w,h);g.drawImage(canvas,0,0,w,h);return true;}))return true;
   const pieces=activeScene==='rental-street'?[streetImages[facing]]:reverse?[reverseExteriorThumb,reverseArt]:[overview,room,door,hinges];
   if(pieces.some(i=>!i.complete||!i.naturalWidth))return false;
   g.clearRect(0,0,w,h);
   function paintFolded(){
    if(!folded||folded.hidden||!folded.complete||!folded.naturalWidth)return;
    const [x,y,uw,uh]=foldedBoxes[reverse?'counter':'stairs'];
    g.save();try{
     g.filter=folded.style.filter||'none';
     g.translate(x/W*w,y/H*h);
     const ww=uw/W*w,hh=uh/H*h;
     g.beginPath();foldedLips[reverse?'counter':'stairs'].forEach(([x,y],i)=>i?g.lineTo(x*ww,y*hh):g.moveTo(x*ww,y*hh));
     g.closePath();g.clip();
     g.drawImage(folded,0,0,ww,hh);
    }finally{g.restore();}
   }
   pieces.forEach(i=>{if(i===door)paintFolded();g.save();try{
    g.filter=i===streetImages.front&&frontLook?'brightness('+frontLook.weather.toFixed(3)+')':i.style.filter||'none';
    g.drawImage(i,0,0,w,h);
   }finally{g.restore();}});
   if(activeScene==='rental-street'&&facing==='front'&&frontLook){
    if(streetNight.complete&&streetNight.naturalWidth&&frontLook.dark>0){
     g.save();g.globalAlpha=frontLook.dark;g.filter=streetNight.style.filter;g.drawImage(streetNight,0,0,w,h);g.restore();
    }
    if(streetGlow.complete&&streetGlow.naturalWidth&&frontLook.lamp>0){
     g.save();g.globalAlpha=frontLook.lamp;g.globalCompositeOperation='screen';g.drawImage(streetGlow,0,0,w,h);g.restore();
    }
   }
   if(reverse)paintFolded();
   if(reverse)for(const {i,box} of counterKeys){if(i.hidden||!i.complete||!i.naturalWidth)continue;g.save();try{g.filter=i.style.filter||'none';g.drawImage(i,box[0]*w,box[1]*h,box[2]*w,box[3]*h);}finally{g.restore();}}
   if(activeScene==='rental-lobby'&&sun.complete&&sun.naturalWidth&&Number(sun.style.opacity)>0){g.save();g.globalAlpha=Number(sun.style.opacity);g.globalCompositeOperation='screen';g.drawImage(sun,0,0,w,h);g.restore();}
   return true;
  }
  function hitTest(x,y){
   const b=host.getBoundingClientRect();if(!b.width||!b.height)return null;
   const nx=(x-b.left)/b.width,ny=(y-b.top)/b.height;
   if(activeScene==='rental-lobby'){
    if(reverse){
     if(nx>.704&&nx<.772&&ny>.304&&ny<.744)return 'street-door';
     if((nx>.828&&nx<.961&&ny>.141&&ny<.608)||(nx>.655&&nx<.703&&ny>.351&&ny<.53))return 'lobby-window';
     if(nx>.056&&nx<.14&&ny>.14&&ny<.325)return 'lobby-lamp';
     if(nx>.145&&nx<.314&&ny>.535&&ny<.82)return 'lobby-sofa';
     return null;
    }
    if(nx>.065&&nx<.22&&ny>.17&&ny<.92)return 'street-door';
    if(nx>.31&&nx<.395&&ny>.30&&ny<.56)return 'lobby-window';
    if(nx>.53&&nx<.595&&ny>.47&&ny<.58)return 'stairs';
    if((nx>.757&&nx<.805&&ny>.30&&ny<.415)||(nx>.496&&nx<.523&&ny>.39&&ny<.45))return 'lobby-lamp';
    if(nx>.74&&nx<.95&&ny>.55&&ny<.83)return 'lobby-sofa';
   }
   if(activeScene==='rental-street'&&facing==='back'&&nx>.63&&nx<.73&&ny>.60&&ny<.92)return 'return';
   return null;
  }
  return {update,setNoraDialogue,queueNoraShelfBook:()=>shelf?.queue(),queueNoraLedgerCheck:()=>noraDay?noraDay.queue():noraShiftLedger?noraShiftLedger.queue():noraLedger?.queue(),noraLookForTalk,cancelNoraLook,thumbnail,hitTest,animateDoor,setDoor};
 }
 window.DungeonResidenceLobbyV1=Object.freeze({mount});
})();
