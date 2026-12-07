/* Layered residential left view. All clocks and accumulated weather come from the city core; previews never write saves. */
(function(root){
 'use strict';
 const W=1100,H=620, DAY=1440;
 const clamp=(v,min=0,max=1)=>Math.max(min,Math.min(max,v));
 const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
 const clock=m=>(m%DAY+DAY)%DAY;
 const mix=(a,b,t)=>a+(b-a)*t;
 const ASSETS=root.document?.currentScript?.src?new URL('lobby-trial-v2/street-weather/',root.document.currentScript.src):null;
 // Foot, optical glass center, and nominal fixture height. Coordinates match the approved base.
 const lamps=[[273,501,270,173,393,13,19],[250,407,249,281,155,5.2,8],[891,463,886,215,302,10.4,15],[707,434,704,259,208,7.8,10],[561,406,560,293,132,5.5,8],[492,390,491,314,98,4.8,6]];
 // Inner glass corners only (clockwise), independent household schedules.
 // An off minute greater than DAY deliberately keeps a household lit past midnight.
 const windows=[
  {q:[[962,120],[1011,125],[1012,199],[961,199]],on:1081,off:1800,cols:2,rows:[0,.29,.69,1],gap:.07,warm:'255,183,107',power:.88},
  {q:[[964,309],[1009,311],[1011,378],[965,379]],on:1063,off:1428,cols:2,rows:[0,.39,.72,1],gap:.07,warm:'255,190,116',power:.70},
  {q:[[749,156],[772,144],[773,213],[751,224]],on:1093,off:1478,cols:2,rows:[0,.41,.77,1],gap:.07,warm:'255,203,137',power:.76},
  {q:[[643,222],[657,215],[658,254],[643,262]],on:1078,off:1329,cols:2,rows:[0,.50,1],gap:.09,warm:'255,181,107',power:.65},
  {q:[[571,255],[586,247],[586,283],[571,290]],on:1104,off:1457,cols:2,rows:[0,.53,1],gap:.11,warm:'255,200,140',power:.62},
  {q:[[204,198],[219,210],[221,248],[206,240]],on:1089,off:1468,cols:2,rows:[0,.41,1],gap:.11,warm:'255,187,111',power:.71},
  {q:[[425,303],[435,301],[436,323],[425,326]],on:1080,off:1495,cols:2,rows:[0,.55,1],gap:.12,warm:'255,208,148',power:.61}
 ];
 // The left arch looks into the rental-house lobby, not an independent household.
 // Individual glass polygons leave the timber mullions, flower box and sill untouched.
 const lobbyGlass=[
  [[43,174],[47,172],[56,173],[68,178],[68,223],[43,214]],
  [[76,184],[84,190],[94,204],[101,212],[101,240],[76,231]],
  [[43,220],[68,230],[68,282],[43,275]],
  [[76,236],[101,245],[101,288],[76,282]],
  [[43,281],[68,288],[68,345],[43,344]],
  [[76,288],[101,294],[101,345],[76,344]]
 ];
 function lobbyWindowLevel(plan,night){
  return plan?.wallOn?clamp(plan.wallStrength??0)*mix(.18,1,clamp(night)):0;
 }
 function windowAt(window,minute){
  const t=clock(minute),n=t<360?t+DAY:t;
  return smooth(window.on,window.on+11,n)*(1-smooth(window.off-13,window.off,n));
 }
 // Road-side seam below the real right foreground lamp, entirely below the curb.
 const rightGutter={x:845,y:465,w:181,h:43,min:.17,max:.80,alpha:.79,sheen:.49,gutter:true,
  shape:[[.03,.27],[.12,.25],[.22,.33],[.33,.38],[.45,.44],[.56,.46],[.67,.52],[.80,.53],[.91,.60],[.98,.67],[.95,.74],[.83,.76],[.73,.83],[.62,.78],[.53,.76],[.42,.78],[.30,.75],[.20,.63],[.17,.54],[.09,.50],[.02,.38]]};
 function rightCurbReflection(s){
  const wet=smooth(rightGutter.min,rightGutter.max,s.water||0),lamp=clamp(s.lamp||0)*wet;
  return {lamp,window:(s.windowLevels?.[0]??windowAt(windows[0],s.t))*wet};
 }
 const profile=[[0,.098],[.025,.098],[.07,.064],[.21,.045],[.26,.028],[.74,.028],[.78,.048],[.82,.087],[.91,.133],[.94,.136],[.97,.068],[1,.010]];
 const receivers=[[96,620],[96,587],[116,560],[138,540],[153,514],[164,484],[174,453],[200,423],[222,403],[244,386],[278,372],[306,364],[348,359],[374,363],[438,374],[512,393],[574,406],[647,414],[705,432],[759,448],[823,459],[880,463],[1100,457],[1100,620]];
 function lampAt(minute){
  const t=clock(minute);
  return Math.max(smooth(1080,1093,t),1-smooth(347,360,t));
 }
 // The across-street still uses the same world clock as the left view. Weather may
 // lower the ambient level, but never makes a lamp turn on earlier.
 function frontLevels(minute,kind){
  const t=clock(minute),dark=t<600?1-smooth(326,501,t):smooth(1000,1168,t);
  const weather=({clear:1,cloudy:.90,fog:.86,drizzle:.87,rain:.80,storm:.73,snow:.94,blizzard:.85})[kind]??1;
  return {dark,weather,lamp:lampAt(minute)};
 }
 // Shape and depth of the sky only. The existing road light and wet layers
 // keep their own inputs, so extra storm clouds do not repaint the scene.
 function skyLayers(kind,rain,approach=0){
  const base={clear:0,cloudy:.64,fog:.23,snow:.80,blizzard:1}[kind];
  const rainy=kind==='drizzle'||kind==='rain'||kind==='storm';
  const amount=Number.isFinite(rain)?rain:({drizzle:.32,rain:.82,storm:1}[kind]||0);
  const cover=rainy?.48+.52*smooth(.26,.93,amount):base||0;
  const bank=rainy?smooth(.47,.98,amount):kind==='blizzard'?.35:0;
  return {cover:Math.max(cover,clamp(approach)*.74),bank:Math.max(bank,clamp(approach)*.19)};
 }
 function stateAt({minute=0,weather={},actual=weather,light={},approach=0,mode='auto'},preview=null){
  const t=clock(minute),rain=clamp(weather.rain||0),snow=clamp(weather.snow||0);
  const skyLayer=skyLayers(weather.kind,weather.rain,approach);
  const snowCloud=weather.kind==='snow'?1:0;
  const blizzard=weather.kind==='blizzard'?smooth(.12,.88,snow):0;
  const fog=clamp(weather.fog||0);
  // Snowstorms reuse the familiar street mist, rather than stacking a second haze.
  const mist=weather.kind==='fog'?smooth(.035,.40,fog):.88*blizzard;
  const frontMist=weather.kind==='blizzard'?.86*blizzard:mist*(mode==='fog'?1.17:.55);
  const washFog=weather.kind==='fog'||weather.kind==='blizzard'?0:fog;
  const cloud=({clear:0,cloudy:.72,drizzle:.90,rain:1,storm:1,snow:.80,blizzard:1,fog:.26})[weather.kind]||0;
  // Puddles use the authoritative accumulated rain history, not the instantaneous rain particle count.
  const wet=mode==='auto'?clamp((actual.wet||0)*2.4):clamp(preview?.wet||0);
  const water=mode==='auto'?smooth(.027,.33,actual.puddles||0):clamp(preview?.water||0);
  const overflow=mode==='auto'?smooth(.025,.45,actual.stormOverflow||0):clamp(preview?.overflow||0);
  const solar=smooth(355,485,t)*(1-smooth(1015,1120,t));
  const castStrength=(weather.kind==='clear'?.53:weather.kind==='cloudy'?.12:0)*solar*(1-.65*approach);
  const q=t<720?smooth(480,720,t):smooth(720,1060,t);
  const from=t<720?[1.71,-1.47]:[.28,-.58],to=t<720?[.28,-.58]:[-1.98,-1.44];
  const lamp=lampAt(minute);
  const brightness=clamp(light.outsideBrightness??1);
  const night=1-smooth(.08,.65,brightness);
  return {t,cloud:Math.max(cloud,clamp(approach)*.8),cover:skyLayer.cover,bank:skyLayer.bank,snowCloud,blizzard,rain,snow,wet,water,overflow,lamp,brightness,night,castStrength,cast:[mix(from[0],to[0],q),mix(from[1],to[1],q)],snowCover:mode==='auto'?clamp(actual.snowCover||0):snow*(weather.kind==='snow'?.72:weather.kind==='blizzard'?.96:.48),fog,mist,frontMist,washFog,wind:clamp(weather.wind||0),dir:clamp(weather.windDir??-1,-1,1)};
 }
 function trace(g,p){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();}
 function radial(g,x,y,rx,ry,a,color,edge=.42){
  if(a<=.001)return;
  g.save();g.translate(x,y);g.scale(rx,ry);
  const b=g.createRadialGradient(0,0,0,0,0,1);
  b.addColorStop(0,'rgba('+color+','+a+')');
  b.addColorStop(edge,'rgba('+color+','+(a*.34)+')');
  b.addColorStop(1,'rgba('+color+',0)');
  g.fillStyle=b;g.fillRect(-1,-1,2,2);g.restore();
 }
 function castShadow(g,s){
  if(s.castStrength<.004)return;
  const [dx,dz]=s.cast,scale=Math.hypot(dx,dz),nx=-dz/scale,nz=dx/scale;
  g.save();
  trace(g,receivers);g.clip();
  // Use intersection of outdoor ground and the inverse of each foreground silhouette.
  // Combining all holes with the ground in one even-odd path turns holes outside the
  // ground back ON, while a wide rectangular hole clips the bare paving beside the pot.
  const exclude=path=>{
   g.beginPath();g.rect(0,0,W,H);
   path.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();
   g.clip('evenodd');
  };
  // Measured contours of the foreground planter. The actual rounded barrel rim,
  // staves and base leave adjacent cobblestones available to receive the shadow.
  exclude([[139,496],[145,490],[157,488],[191,488],[211,491],[214,500],[214,516],[211,532],[207,545],[200,551],[186,555],[168,556],[155,552],[151,546],[147,534],[144,521],[140,514]]);
  exclude([[126,473],[134,456],[149,449],[167,443],[182,444],[194,454],[209,451],[220,461],[225,475],[219,487],[207,493],[182,494],[146,492],[134,487]]);
  exclude([[748,431],[741,418],[748,403],[755,392],[773,385],[786,390],[800,386],[811,396],[825,405],[825,421],[817,439],[804,447],[782,445],[762,439]]);
  for(const [u,y,,,h] of lamps){
   const scale=h/393;
   // Preserve the small contact shadow already painted at the toe; no extra margin.
   exclude([[u-23*scale,y-.5*scale],[u-20*scale,y-7*scale],
    [u-16*scale,y-12*scale],[u-11*scale,y-23*scale],
    [u+13*scale,y-23*scale],[u+17*scale,y-11*scale],
    [u+22*scale,y-6*scale],[u+24*scale,y-.5*scale],
    [u+14*scale,y+2*scale],[u-13*scale,y+2*scale]]);
  }
  g.fillStyle='rgba(22,30,48,'+s.castStrength.toFixed(3)+')';
  for(const [u,y,,,h] of lamps){
   const z=852/(y-350),x=(u-360)*z/710,k=.86+h/393*.14;
   const p=(a,b)=>{const d=z+dz*a*k+nz*b;return [360+710*(x+dx*a*k+nx*b)/d,350+852/d];};
   trace(g,profile.map(([a,b])=>p(a,-b)).concat(profile.slice().reverse().map(([a,b])=>p(a,b))));
   g.fill();
  }
  g.restore();
 }
 // Smaller fixtures stand farther down the street in this fixed perspective.
 function mistLamp(height,mist){
  const veil=clamp(mist||0)*(1-smooth(100,320,height));
  return {core:1-.30*veil,halo:1+.38*veil,veil};
 }
 // One connected mist bank. Its edges feather out as it enters from the right.
 function rightMistBank(sec,motion){
  const p=motion?(Math.max(0,sec)*.062+.22)%1:.40;
  return {x:mix(830,664,p),y:mix(49,69,p),
   alpha:smooth(0,.19,p)*(1-smooth(.63,1,p))};
 }
 function paintStreetMist(g,s,sec,motion){
  if(s.mist<.004)return;
  const grey=[mix(188,126,s.night),mix(198,144,s.night),mix(203,161,s.night)].map(Math.round).join(',');
  const shift=motion?Math.sin(sec*.12)*8+s.dir*s.wind*6:0;
  // Put the strongest veil at the vanishing point, not over the entire frame.
  radial(g,373+shift*.30,324,271,196,.58*s.mist,grey,.52);
  radial(g,383+shift,372,240,58,.34*s.mist,grey,.52);
  radial(g,495+shift*1.4,392,223,43,.17*s.mist,grey,.49);
  radial(g,370-shift*.8,376,118,28,.18*s.mist,grey,.43);
  // Lower wisps reach the viewer without covering house façades or erasing the road.
  radial(g,577+shift*2.2,508,386,108,.42*s.frontMist,grey,.48);
  radial(g,823-shift*.8,505,312,90,.30*s.frontMist,grey,.48);
  radial(g,437+shift*1.6,559,307,63,.30*s.frontMist,grey,.45);
  radial(g,713-shift*.75,574,343,59,.25*s.frontMist,grey,.44);

 }
 function lights(g,s){
  if(s.lamp<.002)return;
  const lampLevel=s.lamp;
  g.save();g.globalCompositeOperation='screen';
  for(const [x,y,gx,gy,h,w,hh] of lamps){
   const k=h/393, air=mistLamp(h,s.mist),level=lampLevel*air.core;
   if(air.veil>.01)radial(g,gx,gy+2,(41*k+7)*air.halo,(32*k+6)*air.halo,.13*air.veil*lampLevel,'255,184,116');
   radial(g,gx+3,gy+8,(56*k+7)*air.halo,(64*k+7)*air.halo,.23*level,'255,157,62');
   radial(g,x+8,y+15*k,87*k+9,26*k+5,(.23+.13*s.wet)*level,'250,163,84');
   if(s.wet>.12)for(let i=0;i<3;i++)radial(g,x+(i-1)*8*k,y+(17+i*6)*k,18*k+2,2.5*k+1,.13*s.wet*level,'255,201,132');
   radial(g,gx,gy,22*k+4,22*k+4,.18*level,'255,165,73');
   g.save();
   trace(g,[[gx-w,gy-hh],[gx+w,gy-hh],[gx+w*.70,gy+hh],[gx-w*.65,gy+hh]]);
   g.clip();
   radial(g,gx,gy+hh*.14,w*1.45,hh*1.65,.94*level,'255,174,79');
   radial(g,gx,gy+hh*.19,w*.48,hh*.72,.88*level,'255,238,164');
   g.restore();
  }
  g.restore();
 }
 function windowLights(g,s){
  g.save();g.globalCompositeOperation='screen';
  let lit=0;
  windows.forEach(({q,cols,rows,gap,warm,power},i)=>{
   const strength=(s.windowLevels?.[i]??windowAt(windows[i],s.t));
   if(strength<.005)return;
   lit++;
   const level=strength*power*mix(.78,1,s.night);
   const pt=(u,v)=>[0,1].map(k=>mix(mix(q[0][k],q[1][k],u),mix(q[3][k],q[2][k],u),v));
   const [x,y]=pt(.5,.54),w=Math.abs(q[1][0]-q[0][0]),h=q[3][1]-q[0][1];
   radial(g,x,y+h*.12,w*.88+3,h*.88,.14*level,warm);
   for(let col=0;col<cols;col++)for(let row=0;row<rows.length-1;row++){
    const a=(col+gap)/cols,b=(col+1-gap)/cols;
    const top=rows[row]+.017,bottom=rows[row+1]-.017;
    g.save();
    trace(g,[pt(a,top),pt(b,top),pt(b,bottom),pt(a,bottom)]);g.clip();
    const [cx,cy]=pt((a+b)*.5,(top+bottom)*.5+.017);
    const variation=(i+col*2+row)%4;
    g.fillStyle='rgba('+warm+','+((.47+.035*variation)*level)+')';
    g.fillRect(x-w-2,y-h-2,w*2+4,h*2+4);
    radial(g,cx,cy,w*.34+1,h*.25,.48*level,'255,219,152',.37);
    g.restore();
   }
  });
  g.restore();
  return lit;
 }
 // Transmission across each pane, measured from the folds on the approved art.
 // The left gap stays clear; the curtain side never becomes another solid light panel.
 const lobbyCurtainTransmission=[
  [[43,.15],[47,.20],[49,.36],[53,.66],[59,.58],[68,.48]],
  [[76,.18],[80,.25],[84,.15],[88,.24],[92,.16],[97,.23],[101,.16]],
  [[43,.15],[47,.18],[50,.32],[54,.67],[60,.56],[68,.47]],
  [[76,.15],[80,.24],[84,.16],[88,.25],[92,.15],[97,.23],[101,.15]],
  [[43,.16],[47,.20],[50,.34],[55,.58],[61,.52],[68,.40]],
  [[76,.15],[81,.22],[85,.14],[89,.24],[94,.16],[98,.21],[101,.15]]
 ];
 function lobbyWindowLight(g,level){
  if(level<.005)return;
  g.save();g.globalCompositeOperation='screen';
  radial(g,66,265,38,91,.075*level,'255,182,103',.49);
  lobbyGlass.forEach((pane,i)=>{
   g.save();trace(g,pane);g.clip();
   const stops=lobbyCurtainTransmission[i];
   const min=stops[0][0],span=stops[stops.length-1][0]-min;
   const through=g.createLinearGradient(min,0,min+span,0);
   for(const [x,transmit] of stops)through.addColorStop((x-min)/span,'rgba(255,188,115,'+(transmit*level)+')');
   g.fillStyle=through;
   g.fillRect(41,170,62,178);
   // A weak warm source behind the open gap, not in front of the curtain.
   if(i%2===0)radial(g,58,206+Math.floor(i/2)*54,10,33,.20*level,'255,224,171',.44);
   g.restore();
  });
  g.restore();
 }
 function snowReviewCover(ms){return .10+.90*smooth(0,16000,Math.max(0,ms));}
 function previewSnowCover(base,mode,kind,elapsed,snowTrial,motion){
  if(mode==='blizzard'&&kind==='blizzard'){
   const from=Math.max(.60,base);
   return motion?mix(from,1,smooth(0,10000,Math.max(0,elapsed))):1;
  }
  if(snowTrial&&mode==='snow'&&kind==='snow')return motion?snowReviewCover(elapsed):1;
  return base;
 }
 function fullSnowGroundAlpha(depth){return smooth(.68,.98,depth);}
 // Visibility uses the same game clock and sky cover as the existing weather layers.
 function starVisibility({t,kind,cover,night}){
  if(kind!=='clear'&&kind!=='cloudy')return 0;
  const dark=t<720?1-smooth(326,377,t):smooth(1115,1190,t);
  return dark*night*(1-smooth(.20,.90,cover));
 }
 function drawAstronomy(a,mask,{offsetX=0,nightTint=false}={}){
  const color=a.createLinearGradient(0,0,0,284);
  color.addColorStop(0,'#0a1735');
  color.addColorStop(.59,'#142b4e');
  color.addColorStop(1,'#30486a');
  a.fillStyle=color;a.fillRect(0,0,W,368);
  // Stable irregular pattern, brightest above the roofs; no conspicuous sparkle or grid.
  let seed=53177;
  const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const dot=(x,y,r,alpha,rgb)=>{
   a.fillStyle='rgba('+rgb+','+alpha+')';a.beginPath();a.arc(x,y,r,0,2*Math.PI);a.fill();
  };
  for(let i=0;i<190;i++){
   const x=224+random()*660,y=13+Math.pow(random(),1.4)*264,b=random();
   dot(x+offsetX,y,.45+b*.62,(.35+b*.56)*(1-.68*smooth(95,260,y)),i%7===0?'255,229,192':'208,226,255');
  }
  for(const [x,y,r,rgb] of [[343,46,1.53,'229,239,255'],[449,87,1.20,'216,235,255'],[518,34,1.15,'255,232,196'],[577,101,1.38,'225,239,255'],[633,52,1.55,'229,242,255'],[405,128,1.22,'242,235,222'],[352,168,1.10,'214,232,255']]){
   radial(a,x+offsetX,y,5.4,5.4,.35,rgb);
   dot(x+offsetX,y,r,.99,rgb);
  }
  if(nightTint){a.fillStyle='rgba(16,26,56,.48)';a.fillRect(0,0,W,368);}
  a.save();a.globalCompositeOperation='destination-in';a.drawImage(mask,0,0,W,mask.height===368?368:H);a.restore();
 }
 function mount(parent,{stars=false}={}){
  const doc=parent.ownerDocument,win=doc.defaultView;
  const canvas=doc.createElement('canvas');canvas.width=W;canvas.height=H;
  canvas.className='street-weather-live';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});
  parent.appendChild(canvas);
  const g=canvas.getContext('2d');
  const query=new URLSearchParams(win.location.search);
  const passerMode=query.get('passerby-trial')||'',snowTrial=query.get('street-snow-trial')==='1';
  const walkerApi=win.DungeonStreetPasserbyTrialV1,passer=walkerApi?.mount(doc);
  const walkSprites=new Map();
  let passerStarts=null,passWake=0;
  if(passer){
   for(const [direction,name] of [[false,'walk-trial-v1.webp'],[true,'walk-inbound-v1.webp'],['left','walk-left-woman-v1.webp'],['left-return','walk-left-woman-return-v1.webp']]){
    const sprite=new win.Image();sprite.onload=schedule;sprite.src=new URL(name,ASSETS).href;walkSprites.set(direction,sprite);
   }
  }
  const make=(w,h)=>{const o=doc.createElement('canvas');o.width=w;o.height=h;return o.getContext('2d');};
  const winterSky=make(W,368),sky=make(W,368),lowBank=make(W,368),pool=make(240,96);
  const astronomy=stars?make(W,368):null;
  let astronomyReady=false;
  function paintStars(starsOpacity){
   if(!astronomy||starsOpacity<.004)return;
   const a=astronomy;
   if(!astronomyReady){
    const mask=make(W,368);
    mask.drawImage(imgs['sky-cut'],0,0,W,H);
    // Small isolated gap inside open sky, not touching any silhouette.
    // Keep the original shared cutout unchanged for the other weather layers.
    mask.fillStyle='white';mask.fillRect(608,73,18,15);
    drawAstronomy(a,mask.canvas);
    astronomyReady=true;
   }
   g.save();g.globalAlpha=starsOpacity;g.drawImage(a.canvas,0,0);g.restore();
  }
  const bankExtension=190,bankWidth=580+bankExtension;
  const bankMask=make(bankWidth,440),bankPaint=make(bankWidth,440);
  // Overlapping densities are flattened into one mask before adding colour.
  radial(bankMask,335+bankExtension,221,284,196,.92,'255,255,255',.59);
  radial(bankMask,439+bankExtension,204,138,147,.75,'255,255,255',.61);
  radial(bankMask,337+bankExtension,302,254,115,.62,'255,255,255',.57);
  radial(bankMask,241+bankExtension,262,185,107,.48,'255,255,255',.55);
  // Extend the same bank over the mid-street doors and the next lamp.
  radial(bankMask,232,259,221,142,.67,'255,255,255',.60);
  radial(bankMask,147,304,147,102,.39,'255,255,255',.52);
  radial(bankMask,284,344,206,95,.34,'255,255,255',.47);
  let bankTint='',mistSince=0;
  function paintRightMistBank(s,seconds,motion){
   const intensity=Math.min(1,s.frontMist);
   if(intensity<.007)return;
   const color=[mix(183,125,s.night),mix(194,143,s.night),mix(201,159,s.night)].map(Math.round).join(',');
   if(color!==bankTint){
    bankTint=color;bankPaint.clearRect(0,0,bankWidth,440);bankPaint.save();
    bankPaint.fillStyle='rgb('+color+')';bankPaint.fillRect(0,0,bankWidth,440);
    bankPaint.globalCompositeOperation='destination-in';bankPaint.drawImage(bankMask.canvas,0,0);
    bankPaint.restore();
   }
   const b=rightMistBank(seconds,motion);
   g.save();
   // The anchored body and moving leading edge use the same shape and overlap,
   // so the eye reads one bank rather than several streaks.
   g.globalAlpha=intensity*.41;g.drawImage(bankPaint.canvas,782-bankExtension,69);
   g.globalAlpha=intensity*.61*b.alpha;g.drawImage(bankPaint.canvas,b.x-bankExtension,b.y);
   g.restore();
  }
  const file=n=>new URL(n+'.webp',ASSETS).href;
  const imgs={};let load=null,ready=false,shown=false,raf=0,last=-Infinity,m=null,preview={mode:'auto',at:0,wet:0,water:0,overflow:0},animFrom=null,lastSky=null;
  const reduce=win.matchMedia('(prefers-reduced-motion: reduce)');
  const particle=Array.from({length:132},(_,i)=>[fract(i*.6423+.31),fract(i*.5227+.18),fract(i*.3319+.42),fract(i*.97144+.1)]);
  function fract(v){return v-Math.floor(v);}
  function initialLoad(){
   if(load||!g||!ASSETS)return;
   const get=n=>new Promise((resolve,reject)=>{const i=new win.Image();imgs[n]=i;i.onload=resolve;i.onerror=reject;i.src=file(n);});
   load=Promise.all(['street-day','street-soft','sky-cut','clouds','wet-road','street-plane','roof-reflection','snow-ledge-trial','snow-ground-trial','snow-ledge-trial-thick','snow-ground-trial-thick','snow-full-street-trial','snow-full-roof-trial','snow-full-trees-trial'].map(get))
    .then(()=>{ready=true;if(shown)schedule();}).catch(()=>{load=null;canvas.hidden=true;});
  }
  function moisture(now,input){
   if(input.mode==='auto')return null;
   const d=Math.max(0,now-preview.at),r=input.weather?.rain||0;
   const storm=input.weather?.kind==='storm';
   const overflow=storm
    ?Math.max(preview.overflow,reduce.matches?.81:smooth(2100,9300,d))
    :preview.overflow*(1-smooth(1200,15500,d));
   if(r>.05){
    return {wet:Math.max(preview.wet,reduce.matches?.65:.82*smooth(500,5700,d)),
     water:Math.max(preview.water,reduce.matches?.54:(r>.5?1:.54)*smooth(storm?2300:3500,storm?9000:12500,d)),overflow};
   }
   return {wet:preview.wet*(1-.91*smooth(0,18500,d)),water:preview.water*(1-smooth(2400,15000,d)),overflow};

  }
  function schedule(){if(shown&&ready&&!doc.hidden&&!raf)raf=win.requestAnimationFrame(draw);}
  function rememberAtmosphere(now){
   const prior=stateAt(m);
   return {at:now,light:m.light,starsOpacity:lastSky?.starsOpacity??0,cloud:lastSky?.cloud??prior.cloud,
    cover:lastSky?.cover??prior.cover,bank:lastSky?.bank??prior.bank,snowCloud:lastSky?.snowCloud??prior.snowCloud,blizzard:lastSky?.blizzard??prior.blizzard,
    windowLevels:lastSky?.windowLevels??windows.map(w=>windowAt(w,prior.t)),lobbyWindow:lastSky?.lobbyWindow??lobbyWindowLevel(m.lobbyLampPlan,prior.night),mist:lastSky?.mist??prior.mist,frontMist:lastSky?.frontMist??prior.frontMist,washFog:lastSky?.washFog??prior.washFog};
  }
  function update(active,input){
   shown=active;
   if(input){
    if(['fog','blizzard'].includes(input.weather?.kind)&&input.weather.kind!==m?.weather?.kind)mistSince=win.performance.now();
    if(input.mode!==preview.mode){
     const now=win.performance.now(),prev=m?moisture(now,m):null;
     preview={mode:input.mode,at:now,wet:input.mode==='auto'?0:prev?.wet||0,water:input.mode==='auto'?0:prev?.water||0,overflow:input.mode==='auto'?0:prev?.overflow||0};
     if(m&&m.weather.kind!==input.weather.kind){
      animFrom=rememberAtmosphere(now);
     }
    }else if(m&&(m.weather.kind!==input.weather.kind||m.minute!==input.minute||m.light?.outsideBrightness!==input.light?.outsideBrightness||m.lobbyLampPlan?.wallOn!==input.lobbyLampPlan?.wallOn||m.lobbyLampPlan?.wallStrength!==input.lobbyLampPlan?.wallStrength)){
     animFrom=rememberAtmosphere(win.performance.now());
    }
    m=input;
   }
   if(!active){canvas.hidden=true;if(raf)win.cancelAnimationFrame(raf);raf=0;if(passWake)win.clearTimeout(passWake);passWake=0;return;}
   initialLoad();schedule();
  }
  // Hand-placed hollows on the road surface, kept away from pavements and props.
  const hollows=[
   {x:494,y:528,w:218,h:79,growX:1.36,growY:1.22,min:.025,max:.74,alpha:.92,shape:[[.03,.59],[.07,.49],[.17,.44],[.22,.34],[.34,.33],[.40,.25],[.55,.25],[.61,.29],[.71,.24],[.82,.32],[.86,.39],[.94,.44],[.98,.56],[.94,.65],[.85,.66],[.81,.76],[.66,.76],[.59,.86],[.45,.80],[.34,.87],[.25,.80],[.16,.82],[.09,.71]]},
   {x:421,y:473,w:103,h:35,growX:1.20,growY:1.14,min:.27,max:.89,alpha:.70,shape:[[.03,.56],[.11,.40],[.29,.37],[.37,.26],[.56,.31],[.65,.24],[.78,.34],[.93,.41],[.97,.52],[.91,.66],[.78,.67],[.69,.80],[.52,.73],[.43,.81],[.29,.70],[.15,.73]]},
   {x:532,y:438,w:81,h:23,min:.33,max:.90,alpha:.66,distant:true,shape:[[.04,.56],[.15,.44],[.31,.40],[.42,.29],[.62,.35],[.73,.27],[.89,.39],[.97,.52],[.90,.66],[.76,.62],[.65,.76],[.48,.70],[.29,.76],[.13,.67]]},
   {x:357,y:402,w:53,h:14,min:.43,max:.95,alpha:.65,distant:true,shape:[[.04,.63],[.14,.44],[.31,.45],[.47,.29],[.63,.36],[.77,.32],[.92,.42],[.97,.57],[.84,.66],[.70,.64],[.56,.79],[.37,.71],[.23,.76],[.11,.70]]},
   {x:655,y:467,w:126,h:44,min:.23,max:.90,alpha:.73,stormOnly:true,shape:[[.04,.52],[.10,.43],[.30,.37],[.35,.28],[.56,.33],[.69,.24],[.79,.32],[.89,.46],[.97,.48],[.94,.64],[.81,.70],[.68,.65],[.55,.79],[.37,.69],[.23,.76],[.13,.64]]},
   {x:328,y:511,w:112,h:42,min:.40,max:.96,alpha:.80,stormOnly:true,shape:[[.03,.58],[.12,.52],[.21,.41],[.33,.39],[.46,.28],[.56,.38],[.70,.25],[.78,.40],[.93,.44],[.98,.57],[.86,.67],[.72,.68],[.60,.79],[.48,.73],[.36,.83],[.26,.73],[.13,.76]]},
   {x:770,y:523,w:128,h:38,min:.49,max:.97,alpha:.84,sheen:.53,stormOnly:true,shape:[[.04,.59],[.13,.50],[.23,.41],[.36,.38],[.43,.29],[.58,.33],[.70,.29],[.80,.37],[.94,.44],[.98,.55],[.93,.65],[.78,.68],[.66,.77],[.49,.71],[.36,.80],[.21,.73],[.11,.67]]},
   rightGutter
  ];
  function paintCurbReflection(g,s,sec,x,destW,w,hh){
   const level=rightCurbReflection(s);
   if(level.lamp<.004)return;
   const world=u=>(u-x)/destW*w;
   const lampX=world(lamps[2][0]+13),windowX=world(windows[0][0]);
   radial(g,lampX,hh*.56,28,24,.49*level.lamp,'255,165,82');
   if(level.window>.004)radial(g,windowX,hh*.64,22,15,.19*level.window,'255,187,111');
   for(let i=0;i<7;i++){
    const f=i/6,wobble=Math.sin(sec*3.2+i*1.77),u=lampX+4+f*7+wobble*5.2;
    const a=(.74-.29*f)*(.68+.32*Math.cos(sec*2.1+i*.95)**2)*level.lamp;
    radial(g,u,hh*(.43+f*.27),9+f*16,2.0+f*1.1,a,'255,209,139');
    if(level.window>.004&&i%2===1)
     radial(g,windowX+wobble*5,hh*(.57+f*.14),9+f*6,1.55,.19*level.window,'255,210,145');
   }
  }
  function drawPuddle(s,sec,motion){
   for(const [index,h] of hollows.entries()){
    const fill=smooth(h.min,h.max,h.stormOnly?Math.min(s.water,s.overflow):s.water);
    if(fill<.012)continue;
    const w=pool.canvas.width, hh=pool.canvas.height;
    const scale=.73+fill*.27, grow=s.overflow*fill;
    const destW=h.w*scale*mix(1,h.growX||1,grow),destH=h.h*scale*mix(1,h.growY||1,grow);
    const x=h.x+(h.w-destW)*.5,y=h.y+(h.h-destH)*.5;
    const pts=h.shape.map(([u,v])=>[u*w,v*hh]);
    const outline=()=>{
     pool.beginPath();
     pool.moveTo((pts.at(-1)[0]+pts[0][0])/2,(pts.at(-1)[1]+pts[0][1])/2);
     pts.forEach(([a,b],i)=>{const n=pts[(i+1)%pts.length];pool.quadraticCurveTo(a,b,(a+n[0])/2,(b+n[1])/2);});
     pool.closePath();
    };
    pool.clearRect(0,0,w,hh);
    // Base water is continuous: muted reflected sky over a little of the actual
    // stone. The eave reflection is only a soft detail, not the water's shape.
    pool.save();
    pool.drawImage(canvas,x,y,destW,destH,0,0,w,hh);
    const water=pool.createLinearGradient(0,12,w*.10,hh*.84);
    water.addColorStop(0,s.night>.48?'rgba(32,46,65,.67)':'rgba(116,135,149,.79)');
    water.addColorStop(.47,s.night>.48?'rgba(30,41,56,.41)':'rgba(105,119,130,.57)');
    water.addColorStop(1,s.night>.48?'rgba(23,29,41,.31)':'rgba(86,93,98,.32)');
    pool.fillStyle=water;pool.fillRect(0,0,w,hh);
    if(!index){
     pool.save();pool.globalAlpha=.69*(1-.63*s.night);
     if('filter' in pool)pool.filter='blur(1.8px) saturate(.66)';
     pool.drawImage(imgs['roof-reflection'],6,-18,307,104);
     pool.restore();
    }
    pool.save();
    pool.translate(w*(index?.52:.53),hh*(index?.43:.46));
    pool.scale(w*(index?.39:.38),hh*(index?.14:.115));
    const sheen=pool.createRadialGradient(0,0,0,0,0,1);
    sheen.addColorStop(0,'rgba(168,191,208,'+((h.sheen??(h.distant?.54:index?.29:.34))*(1-.73*s.night))+')');
    sheen.addColorStop(1,'rgba(168,191,208,0)');
    pool.fillStyle=sheen;pool.fillRect(-1,-1,2,2);pool.restore();
    if(h.gutter)paintCurbReflection(pool,s,sec,x,destW,w,hh);
    if(!h.distant&&motion&&s.rain>.015){
     for(let i=0;i<(index?3:8);i++){
      const [a,b,c]=particle[(i+index*19)%particle.length];
      const t=fract(sec*(1.12+i*.063)+b),r=2+t*15;
      if(t>.83)continue;
      pool.strokeStyle='rgba(221,230,235,'+((.24+.12*c)*(1-t)*s.rain)+')';pool.lineWidth=.8;
      pool.beginPath();pool.ellipse(w*(.14+.73*a),hh*(.33+.34*c),r,r*.49,0,0,Math.PI*2);pool.stroke();
     }
    }
    pool.globalCompositeOperation='destination-in';
    if('filter' in pool)pool.filter='blur(1.45px)';
    outline();pool.fillStyle='#fff';pool.fill();pool.restore();
    g.save();g.globalAlpha=h.alpha*fill;
    g.drawImage(pool.canvas,x,y,destW,destH);
    g.restore();
   }
  }
  const iceGrains=Array.from({length:337},(_,i)=>[fract(.27+i*.61803399),fract(.39+i*.754877666),fract(.74+i*.41421356),fract(.13+i*.321928)]);
  function drawSweptSnow(s,sec,motion){
   const count=Math.round((225+112*s.wind)*s.blizzard*(motion?1:.39));
   const sign=s.dir<0?-1:1, speed=.47+.53*s.wind;
   const push=motion?.037*Math.sin(sec*1.36)+.018*Math.sin(sec*2.18+.6):0;
   g.save();g.lineCap='round';
   for(let i=0;i<count;i++){
    const [u,v,z,r]=iceGrains[i],near=z*z;
    const y=fract(v+sec*(.046+.13*near)+.014*Math.sin(sec*2.25+u*8))*H;
    const x=fract(u+sign*(sec*speed*(.15+.39*near)+push*(.42+near)))*W;
    const a=(.19+.58*near)*(.68+.32*r)*s.blizzard*(motion?1:.38);
    const length=(.9+7.1*near)*speed*(.8+r*.45);
    g.strokeStyle='rgba(242,248,255,'+a+')';g.lineWidth=.65+2.3*near;g.beginPath();
    g.moveTo(x-sign*length,y-length*(.19+.29*r));g.lineTo(x,y);g.stroke();
   }
   g.restore();
  }
  function drawPrecip(s,sec,motion){
   if(s.rain<.003&&s.snow<.003)return;
   g.save();g.lineCap='round';
   if(s.rain>.003){
    for(const [u,v,z,r] of particle.slice(0,Math.round(135*s.rain))){
     const y=fract(v+sec*(.61+.74*z))*670-18;
     const slant=.07+s.dir*s.wind*.44;
     const x=fract(u+slant*y/W+sec*s.dir*s.wind*.075)*W;
     const len=6+20*z;
     g.strokeStyle='rgba(208,225,246,'+((.09+.26*z)*(.55+.45*s.rain)*(s.night>.55?.72:1)*(motion?1:.34))+')';
     g.lineWidth=.49+z*.65;g.beginPath();g.moveTo(x-slant*len,y-len);g.lineTo(x,y);g.stroke();
    }
   }
   if(s.blizzard>.02)drawSweptSnow(s,sec,motion);
   else if(s.snow>.003){
    g.fillStyle='rgba(228,237,249,'+(motion?.56:.24)+')';
    for(const [u,v,z] of particle.slice(0,Math.round(114*s.snow))){
     const x=fract(u+sec*s.wind*s.dir*(.018+.04*z)+Math.sin(sec+u*7)*.012)*W,y=fract(v+sec*(.055+.14*z+s.wind*.06))*H;
     g.beginPath();g.arc(x,y,.7+2*z,0,Math.PI*2);g.fill();
    }
   }
   g.restore();
  }
  function paintLayeredSky(s,sec,shade){
   if(s.cover<.004)return;
   const drift=Math.sin(sec*.095)*35;
   sky.clearRect(0,0,W,368);
   // The brighter opening of the cloud art stays in the field of view during
   // drizzle. As cover builds, its dense portion moves into view.
   sky.drawImage(imgs.clouds,mix(-446,-104,s.cover)+drift,mix(-53,-22,s.cover),1560,402);
   sky.save();sky.globalCompositeOperation='destination-in';sky.drawImage(imgs['sky-cut'],0,0,W,H);sky.restore();
   const daylight=shade*(1-s.night*.14);
   g.save();g.globalAlpha=s.cover;if('filter' in g)g.filter='brightness('+daylight.toFixed(3)+')';g.drawImage(sky.canvas,0,0);g.restore();
   if(s.bank<.007)return;
   lowBank.clearRect(0,0,W,368);
   const baseY=mix(36,86,s.bank);
   lowBank.save();
   // A second cloud deck uses a denser part of the same artwork; it sits lower
   // than the first and drifts at a slightly different rate.
   lowBank.drawImage(imgs.clouds,151,103,1025,257,-92+Math.cos(sec*.057)*22,baseY,1240,253);
   lowBank.globalCompositeOperation='destination-in';
   const fade=lowBank.createLinearGradient(0,0,0,368);
   for(const [at,a] of [[0,0],[.23,0],[.44,.62],[.61,.94],[.76,.59],[.91,0],[1,0]])fade.addColorStop(at,'rgba(255,255,255,'+a+')');
   lowBank.fillStyle=fade;lowBank.fillRect(0,0,W,368);
   lowBank.drawImage(imgs['sky-cut'],0,0,W,H);lowBank.restore();
   g.save();g.globalAlpha=s.bank*.86;
   if('filter' in g)g.filter='brightness('+(daylight*.89).toFixed(3)+') saturate(.78)';
   g.drawImage(lowBank.canvas,0,0);g.restore();
  }
  function paintSnowSky(s){
  if(s.snowCloud<.001)return;
  const w=winterSky;
  w.clearRect(0,0,W,368);w.save();
  const tint=w.createLinearGradient(0,0,0,368);
  tint.addColorStop(0,'#aabacb');tint.addColorStop(.64,'#d3dce4');tint.addColorStop(1,'#e3e6e8');
  w.fillStyle=tint;w.fillRect(0,0,W,368);
  w.globalCompositeOperation='destination-in';w.drawImage(imgs['sky-cut'],0,0,W,H);w.restore();
  g.save();g.globalAlpha=.69*s.snowCloud*(1-s.night*.91);g.drawImage(w.canvas,0,0);g.restore();
 }
 function paintAccumulation(s){
  if(s.snowCover<=.004)return;
  const depth=clamp(s.snowCover),light=.52+s.brightness*.48;
  const packed=smooth(.30,.52,depth);
  g.save();
  if('filter' in g)g.filter='brightness('+light.toFixed(3)+')';
  g.globalAlpha=smooth(.016,.32,depth);
  g.drawImage(imgs['snow-ledge-trial'],0,0);
  if(packed>.005){g.globalAlpha*=packed;g.drawImage(imgs['snow-ledge-trial-thick'],0,0);}
  g.globalAlpha=smooth(.05,.48,depth);
  g.drawImage(imgs['snow-ground-trial'],0,0);
  if(packed>.005){g.globalAlpha*=packed;g.drawImage(imgs['snow-ground-trial-thick'],0,0);}
  const full=fullSnowGroundAlpha(depth);
  if(full>.001){g.globalAlpha=full;for(const k of ['snow-full-street-trial','snow-full-roof-trial','snow-full-trees-trial'])g.drawImage(imgs[k],0,0);}
  g.restore();
 }
 function draw(now){
   raf=0;if(!shown||!m||doc.hidden)return;
   if(now-last<32&&!reduce.matches){schedule();return;}
   last=now;
   const mv=!reduce.matches, sec=mv?now/1000:0;
   const s=stateAt(m,moisture(now,m));
   // Walkthrough only: compress the sample stages without changing the saved weather.
   s.snowCover=previewSnowCover(s.snowCover,m.mode,m.weather.kind,now-preview.at,snowTrial,mv);
   s.windowLevels=windows.map(w=>windowAt(w,s.t));
   s.lobbyWindow=lobbyWindowLevel(m.lobbyLampPlan,s.night);
   let settling=false;
   let starsOpacity=stars?starVisibility({...s,kind:m.weather.kind}):0;
   if(animFrom&&mv){
    const f=smooth(0,1150,now-animFrom.at),fSky=smooth(0,1900,now-animFrom.at);settling=fSky<.999;
    if(stars)starsOpacity=mix(animFrom.starsOpacity,starsOpacity,fSky);
    s.windowLevels=s.windowLevels.map((v,i)=>mix(animFrom.windowLevels[i],v,f));
    s.lobbyWindow=mix(animFrom.lobbyWindow,s.lobbyWindow,f);
    s.brightness=mix(animFrom.light?.outsideBrightness??s.brightness,s.brightness,f);
    s.night=1-smooth(.08,.65,s.brightness);
    s.cloud=mix(animFrom.cloud,s.cloud,f);
    s.cover=mix(animFrom.cover,s.cover,fSky);s.bank=mix(animFrom.bank,s.bank,fSky);s.snowCloud=mix(animFrom.snowCloud,s.snowCloud,fSky);s.blizzard=mix(animFrom.blizzard,s.blizzard,fSky);
    const fMist=m.mode==='fog'&&m.weather.kind==='fog'?smooth(0,420,now-animFrom.at):fSky;
    s.mist=mix(animFrom.mist,s.mist,fMist);s.frontMist=mix(animFrom.frontMist,s.frontMist,fMist);
    s.washFog=mix(animFrom.washFog,s.washFog,fSky);
    if(!settling)animFrom=null;
   }
   lastSky={starsOpacity,lobbyWindow:s.lobbyWindow,windowLevels:s.windowLevels,cloud:s.cloud,cover:s.cover,bank:s.bank,snowCloud:s.snowCloud,blizzard:s.blizzard,mist:s.mist,frontMist:s.frontMist,washFog:s.washFog};
   g.clearRect(0,0,W,H);
   const shade=.40+s.brightness*.57;
   g.save();if('filter' in g)g.filter='brightness('+shade.toFixed(3)+') saturate('+(1-s.night*.29).toFixed(3)+')';
   g.drawImage(imgs['street-day'],0,0,W,H);
   g.globalAlpha=s.cloud*.93;g.drawImage(imgs['street-soft'],0,0,W,H);
   g.restore();
   paintStars(starsOpacity);paintLayeredSky(s,sec,shade);paintSnowSky(s);
   if(!('filter' in g)){g.fillStyle='rgba(6,9,18,'+(1-shade)+')';g.fillRect(0,0,W,H);}
   const twilight=win.DungeonCityExteriorV1?.paneTwilight(m.minute,m.weather.kind);
   if(twilight&&Number(twilight.opacity)>.005){
    g.save();g.globalCompositeOperation='soft-light';g.globalAlpha=Number(twilight.opacity)*.29;g.fillStyle=twilight.color;g.fillRect(0,0,W,H);g.restore();
   }
   if(s.night>.002){g.fillStyle='rgba(16,26,56,'+(.48*s.night)+')';g.fillRect(0,0,W,H);}
   if(s.washFog>.11){g.fillStyle='rgba(151,165,177,'+(s.washFog*.29)+')';g.fillRect(0,0,W,H);}
   const deepSnow=fullSnowGroundAlpha(s.snowCover)>.01;
   if(!deepSnow)castShadow(g,s);
   if(s.wet>.004){g.save();g.globalAlpha=s.wet;g.drawImage(imgs['wet-road'],0,340);g.restore();}
   drawPuddle(s,sec,mv);paintAccumulation(s);if(deepSnow)castShadow(g,s);paintStreetMist(g,s,sec,mv);paintRightMistBank(s,(now-mistSince)/1000,mv);
   if(mv&&passer&&passerStarts===null&&[...walkSprites.values()].every(img=>img.naturalWidth))passerStarts=now;
   const pass=mv&&passer&&passerStarts!==null?walkerApi.streetPassAt((now-passerStarts)/1000,passerMode):{};
   const p=pass.time===undefined?null:passer.paint(g,walkSprites.get(pass.direction),pass.time,s,pass.direction);
   canvas.dataset.trialWalker=p?String(p.x.toFixed(1)):'';
   canvas.dataset.walkDirection=p?String(pass.direction):'';
   if(pass.next>0&&!passWake)passWake=win.setTimeout(()=>{passWake=0;schedule();},Math.max(34,pass.next*1000));
   lobbyWindowLight(g,s.lobbyWindow);canvas.dataset.lobbyWindowLight=s.lobbyWindow.toFixed(3);
   canvas.dataset.litWindows=String(windowLights(g,s));lights(g,s);drawPrecip(s,sec,mv);
   canvas.hidden=false;
   if(stars)canvas.dataset.stars=starsOpacity.toFixed(3);
   canvas.dataset.weather=m.weather.kind;canvas.dataset.snowCover=s.snowCover.toFixed(3);canvas.dataset.blizzard=s.blizzard.toFixed(3);canvas.dataset.cloudCover=s.cover.toFixed(2);canvas.dataset.cloudBank=s.bank.toFixed(2);canvas.dataset.streetMist=s.mist.toFixed(2);canvas.dataset.streetMistNear=s.frontMist.toFixed(2);
   canvas.dataset.sun=s.castStrength>.015?'on':'off';
   canvas.dataset.lamps=s.lamp>.1?'on':'off';
   canvas.dataset.curbGlow=rightCurbReflection(s).lamp.toFixed(2);
   canvas.dataset.water=s.water.toFixed(2);canvas.dataset.overflow=s.overflow.toFixed(2);canvas.dataset.wet=s.wet.toFixed(2);
   const evolving=m.mode!=='auto'&&now-preview.at<19000&&(m.weather.rain||preview.water||preview.wet||preview.overflow);
   if(mv&&(s.mist>.01||s.cloud>.01||s.rain>.01||s.snow>.01||settling||evolving||p||pass.time!==undefined))schedule();
  }
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden&&raf){win.cancelAnimationFrame(raf);raf=0;}else schedule();});
  reduce.addEventListener?.('change',schedule);
  return {update,thumbnail:g2=>!canvas.hidden&&g2(canvas)};
 }
 const api=Object.freeze({stateAt,frontLevels,mount,starVisibility,drawAstronomy,...(typeof module==='object'&&module.exports?{castShadow,lobbyWindowLevel,windowAt,windows,rightCurbReflection,mistLamp,rightMistBank,fullSnowGroundAlpha,snowReviewCover,previewSnowCover}:{})});
 if(typeof module==='object'&&module.exports)module.exports=api;else root.DungeonResidenceStreetWeatherV1=api;
})(typeof window==='object'?window:globalThis);
