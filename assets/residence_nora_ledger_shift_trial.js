/* Opt-in day-one ledger trial. Does not modify shift, inventory, clock or save. */
(()=>{
 const root=new URL('lobby-trial-v2/',document.currentScript.src);
 const pos=(x,y,w,h)=>({position:'absolute',left:(257.27+x*.4448)+'px',top:(126.65+y*.4457)+'px',width:w*.4448+'px',height:h*.4457+'px',pointerEvents:'none'});
 const clamp=t=>Math.max(0,Math.min(1,t)), smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
 function ledgerPainter(b,closed,open){
  function poly(pts,color){b.beginPath();pts.forEach(([x,y],i)=>i?b.lineTo(x,y):b.moveTo(x,y));b.closePath();b.fillStyle=color;b.fill();}
  // Front-facing scale: one closed cover is half the width of the open spread.
  const spine=316.5,left=275,top=372,bw=83;
  function notebook(op,turn){
   const half=bw/2;
   if(op<.003){b.drawImage(closed,spine,top,half,13);return;}
   if(op>.997)b.drawImage(open,left,top,bw,13);
   else{
    b.drawImage(open,open.width/2,0,open.width/2,open.height,spine,top,half,13);
    // Same hinge and paper block for opening and closing. The cover follows
    // its projection, not an opacity blend or an unrelated second prop.
    const rad=op*Math.PI,dx=half*Math.cos(rad),dy=-18*Math.sin(rad);
    if(Math.abs(dx)>.3){
     b.save();
     b.transform(dx,dy,0,13,spine,top);
     if(op<.5)b.drawImage(closed,0,0,1,1);
     else{b.translate(1,0);b.scale(-1,1);b.drawImage(open,0,0,open.width/2,open.height,0,0,1,1);}
     b.restore();
    }
    b.strokeStyle='#624333';b.lineWidth=.8;
    b.beginPath();b.moveTo(spine,top+12);b.lineTo(spine+dx,top+12+dy);b.stroke();
   }
   if(!turn||op<.99)return;
   b.strokeStyle='rgba(89,65,46,.22)';b.lineWidth=.32;
   for(let j=0;j<3;j++)for(let side of [0,1]){
    if(!side&&turn<.68)continue;
    const x=side?spine+5:spine-32;
    b.beginPath();b.moveTo(x,376+2*j);b.lineTo(x+23-2*(j%2),376+2*j);b.stroke();
   }
   if(turn===1)return;
   const ang=Math.PI*turn;
   function q(s,v){const d=ang-.27*Math.sin(ang)*s**1.6;return [spine+36*s*Math.cos(d)*(.92+.08*v),373+8.3*v-18*s*Math.sin(d)+.85*Math.sin(Math.PI*s)]}
   for(let i=0;i<14;i++){const l=i/14,r=(i+1)/14,sh=Math.round(Math.cos(ang-.14*(l+r))*4-9*Math.sin(ang)*l);const color=(turn<.54?[195,166,130]:[185,155,119]).map(x=>x+sh);
    poly([q(l,0),q(r,0),q(r,1),q(l,1)],'rgb('+color.join(',')+')');}
   for(const v of [.30,.52,.69]){b.beginPath();[.17,.28,.39,.5,.62,.76,.85].forEach((s,i)=>i?b.lineTo(...q(s,v)):b.moveTo(...q(s,v)));b.stroke();}
  }
  return notebook;
 }
 function clerkPainter(a,b){
  function clear(ctx){ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,1062,804);ctx.setTransform(3,0,0,3,-216,-396);}
  function path(ctx,points){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}
  // A fixed camera-space rear edge of the actual counter. The old mask
  // followed the original book instead of the wood and clipped hands, waist,
  // and the room's depth inconsistently when the player watched her walk.
  const edge=[[72,392],[94,386],[116,380],[133,375.7],[154,375.6],
   [182,376.8],[235,377.5],[273,378],[316,377.7],[366,378],[426,378.3]];
  function cutoff(x){
   for(let i=1;i<edge.length;i++)if(x<=edge[i][0]){
    const [l,y]=edge[i-1],[r,z]=edge[i];
    return y+(z-y)*clamp((x-l)/(r-l));
   }
   return edge[edge.length-1][1];
  }
  function pose(sheet,i,x,y,opts={}){
   const sx=136*(i%5),sy=173*Math.floor(i/5),px=x-63,py=y-30;
   a.save();path(a,[[72,132],[426,132],...edge.slice().reverse()]);a.clip();
   if(opts.door){const {right,k}=opts.door;a.beginPath();a.rect(132,215,Math.max(0,right-132),cutoff(132)-215);a.clip();a.filter='brightness('+k+')';}
   if(opts.deskCut){
    // Omit only the closed book baked in this pose, leaving the sleeve and
    // wrist silhouettes attached. The visible book is the independent layer.
    const contour=opts.moss
     ?[[px+113,396],[px+113,py+152],[px+102,py+150],[px+80,py+149],[px+62,py+149],[px+47,py+152],[px+46,396]]
     :[[px+92,396],[px+91,py+156],[px+85,py+154.5],[px+56,py+154.5],[px+47,py+155.6],[px+44,396]];
    path(a,[[72,132],[426,132],[426,396],...contour,[72,396]]);
    a.clip();
   }
   a.drawImage(sheet,sx,sy,136,173,px,py,136,173);a.restore();
   if(opts.bookInHands){
    // Only the held ledger and the original gripping fingers are allowed
    // in front of the counter at the handoff. The body stays behind it.
    const handoff=opts.moss
     ?[[30,142],[38,142],[46,145],[87,145],[94,141],[102,142],[100,153],[95,164],
       [89,169],[83,169],[76,166],[51,166],[46,169],[38,170],[32,163]]
     :[[30,147],[42,147],[46,149],[81,149],[86,147],[97,147],
       [94,154],[93,159],[90,164],[86,168],[82,169],[78,168],[75,166],
       [47,165],[45,168],[42,169],[38,167],[35,164],[33,160]];
    b.save();path(b,handoff.map(([a,c])=>[a+px,c+py]));b.clip();
    b.drawImage(sheet,sx,sy,136,173,px,py,136,173);b.restore();
   }
  }
  return {clear,pose};
 }
 function mount({island,host,oil,refresh,reduced,idle,repaintOil}){
  const doc=host.ownerDocument,win=doc.defaultView;
  function img(file){const n=new win.Image();n.src=new URL(file,root);return n;}
  const early=img('nora-early-braid.webp'),late=img('nora-closing-braid.webp'),closed=img('nora-closing-ledger.webp'),open=img('nora-ledger-open-trial.webp');
  const blank=img('nora-closing-empty-ledger.webp'),front=img('nora-closing-foreground-book.webp');
  Object.assign(blank.style,pos(275,359,138,36));island.insertBefore(blank,oil);
  Object.assign(front.style,pos(175,359,91,32),{zIndex:'4'});island.appendChild(front);
  function layer(z){const n=doc.createElement('canvas');n.width=1062;n.height=804;Object.assign(n.style,pos(72,132,354,268),{zIndex:z});island.appendChild(n);return n;}
  const actor=layer('2'),prop=layer('3'), a=actor.getContext('2d'),b=prop.getContext('2d');
  actor.dataset.ledgerCycleActor='true';prop.dataset.ledgerCycleBook='true';
  const layers=[blank,front,actor,prop];let state,phase='off',id=0;
  const visible=()=>phase!=='off'&&state?.view;
  function set(p){phase=p;host.dataset.noraLedgerCycle=p;for(const n of layers)n.hidden=!visible();}
  const {clear,pose}=clerkPainter(a,b);
  const notebook=ledgerPainter(b,closed,open);
  function paint(t){
   clear(a);clear(b);
   if(t<.48){set('ready');return;}
   if(t<3.75){
    set('arrive');const u=clamp((t-.48)/3.27),x=107+217*(.83*u+.17*smooth(u)),wave=(t-.48)/.70;
    pose(early,wave%1<.5?0:1,x,251+(1-Math.cos(wave*2*Math.PI))*.58,u<.26?{door:{right:166+86*smooth(u/.26),k:.74+.26*smooth(u/.26)}}:{});
   }else if(t<4.57){
    set('place');if(t<3.99)pose(early,4,324,249.5);
    else if(t<4.30)pose(late,7,324,249.5,{bookInHands:true});
    else{pose(early,2,324,249.5,{deskCut:true});notebook(0,0);}
   }else if(t<5.53){
    set('open');pose(early,2,324,249.5,{deskCut:true});notebook(smooth((t-4.57)/.96),0);
   }else if(t<6.54){
    set('consult');pose(early,2,324,249.5,{deskCut:true});notebook(1,0);
   }else if(t<8.12){
    set('turn-page');pose(early,2,324,249.5,{deskCut:true});notebook(1,smooth((t-6.54)/1.58));
   }else if(t<9.44){
    set('new-page');pose(early,2,324,249.5,{deskCut:true});notebook(1,1);
   }else if(t<10.44){
    set('close');pose(early,2,324,249.5,{deskCut:true});notebook(1-smooth((t-9.44)/1),1);
   }else if(t<11.23){
    set('pick-up');
    if(t<10.68){pose(early,2,324,249.5,{deskCut:true});notebook(0,0);}
    else pose(late,t<10.96?7:11,324,249.5,{bookInHands:t<10.96});
   }else if(t<14.90){
    set('leave');const u=clamp((t-11.23)/3.67),x=324-217*(.84*u+.16*smooth(u)),wave=(t-11.23)/.70;
    pose(late,u>.86?14:wave%1<.5?8:9,x,251+(1-Math.cos(wave*2*Math.PI))*.58,u>.74?{door:{right:246-78*smooth((u-.74)/.26),k:1-.32*smooth((u-.74)/.26)}}:{});
   }else set('finished');
  }
  // The visual review is split into real shift milestones; no clock or
  // inventory mutation. Only day one uses the braid-slate motions for now.
  let mode='',timer=0,began=0,onceKey='',slot='',dark=false;
  const storage=name=>'lantern:nora-shift-ledger:v1:'+onceKey+':'+name;
  const seen=name=>{try{return win.localStorage.getItem(storage(name))==='1';}catch{return false;}};
  const remember=name=>{try{win.localStorage.setItem(storage(name),'1');}catch{}};
  const loaded=()=>[early,late,closed,open,blank,front].every(i=>i.naturalWidth);
  const inDay=()=>state?.actualMinute>=0&&state.actualMinute<1440;
  const minute=()=>state?.actualMinute??-1;
  const watched=()=>inDay()&&state.view&&!state.dialogue&&!doc.hidden&&state.minute===state.actualMinute;
  const readyPose=()=>watched()&&state.look==='braid-slate'&&loaded();
  const morning=()=>minute()>=480&&minute()<485;
  const evening=()=>minute()>=1298&&minute()<1300;
  const occupied=()=>state?.look==='braid-slate';
  const pendingMorning=()=>morning()&&occupied()&&!seen('morning')&&!reduced();
  const closedShift=()=>inDay()&&minute()>=1298&&(seen('evening')&&mode!=='evening'||minute()>=1300);
  const openDesk=()=>inDay()&&minute()>=480&&!pendingMorning()&&!closedShift();
  const unavailable=()=>inDay()&&(pendingMorning()||!!mode&&mode!=='check'||closedShift());
  const notify=(property,value,event)=>{
   if(host.dataset[property]===value)return;
   host.dataset[property]=value;doc.dispatchEvent(new CustomEvent(event));
  };
  function status(){
   const v=inDay()&&state.view;
   notify('noraLedgerState',!v||!loaded()||!openDesk()||!occupied()||state.dialogue||(!mode&&evening())?'off':
     mode==='check'?'turning':mode?'off':seen('check')?'turned':'ready','lantern:nora-ledger');
   if(v||slot==='day1')notify('noraClosingUnavailable',v&&unavailable()?'1':'0','lantern:nora-close');
   slot=inDay()?'day1':'';
  }
  function still(){
   clear(a);clear(b);
   if(!inDay()||!state.view||!loaded()){set('off');status();return;}
   set(closedShift()?'shift-closed':!openDesk()?'waiting-for-shift':occupied()?'ledger-on-desk':'ledger-closed-midday');
   // This is a prop layer only; the usual portrait and look-up remain intact.
   actor.hidden=true;front.hidden=true;
   if(openDesk())notebook(occupied()?1:0,seen('check')?1:0);
   status();
  }
  function syncSoon(){win.queueMicrotask(refresh);}
  function finish(){
   if(id)win.cancelAnimationFrame(id);id=0;mode='';still();syncSoon();
   repaintOil?.();
  }
  function animate(now){
   id=0;
   if(!readyPose()||mode==='morning'&&!morning()||mode==='evening'&&!evening()){finish();return;}
   const elapsed=(now-began)/1000;
   if(mode==='morning'){
    if(elapsed>=5.53){finish();return;}paint(elapsed);
   }else if(mode==='check'){
    if(elapsed>=1.58){finish();return;}
    clear(a);clear(b);set('consult-turn');actor.hidden=true;front.hidden=true;
    notebook(1,smooth(elapsed/1.58));
   }else if(mode==='evening'){
    if(elapsed>=8.24){finish();return;}
    if(elapsed<1)paint(9.44+elapsed);
    else if(elapsed<3.78){
     clear(a);clear(b);set('extinguish');notebook(0,0);
     const tm=elapsed-1;
     const i=tm<.39?4:tm<.88?5:tm<2.14?6:tm<2.51?5:4;
     if(i===5||i===6){
      const pts=i===5?[[355,306],[357,279],[359,276],[363,276]]:[[365,238],[362,212],[365,209],[369,210]];
      a.beginPath();pts.forEach(([x,y],j)=>j?a.lineTo(x,y):a.moveTo(x,y));a.lineJoin='round';
      a.lineWidth=2.1;a.strokeStyle='#432c1d';a.stroke();a.lineWidth=.85;a.strokeStyle='#987144';a.stroke();
     }
     pose(late,i,i===4?321:i===5?314:313,i===6?250:251);
     if(!dark&&tm>=1.49){dark=true;repaintOil?.();}
    }else paint(10.44+elapsed-3.78);
   }
   status();id=win.requestAnimationFrame(animate);
  }
  function begin(name){
   if(!readyPose()||mode||seen(name))return false;
   remember(name);
   if(reduced()){still();syncSoon();repaintOil?.();return true;}
   mode=name;began=win.performance.now();animate(began);syncSoon();return true;
  }
  function cue(name,delay){
   if(timer||mode||seen(name))return;
   timer=win.setTimeout(()=>{timer=0;if(!readyPose()||!(name==='morning'?morning():evening()))return;
    if(name==='evening'&&!idle()){cue(name,160);return;}begin(name);
   },delay);
  }
  function sync(next){
   state=next;const k=String(next.seed??'default');
   if(k!==onceKey){win.clearTimeout(timer);timer=0;if(id)win.cancelAnimationFrame(id);id=0;mode='';dark=false;onceKey=k;}
   if(mode&&!readyPose()){finish();return;}
   if(!readyPose()||!morning()&&!evening()){win.clearTimeout(timer);timer=0;}
   if(!mode)still();
   if(readyPose()&&!mode){
    if(morning())cue('morning',480);
    if(evening())cue('evening',2150);
   }
  }
  function queue(){
   if(!openDesk()||evening()||!readyPose()||mode)return false;
   return begin('check');
  }
  set('off');
  for(const img of [early,late,closed,open,blank,front])img.addEventListener('load',syncSoon);
  return {sync,queue,
   active:()=>unavailable(),dark:()=>inDay()&&(dark&&mode==='evening'||closedShift()),
   cancel(){win.clearTimeout(timer);timer=0;if(mode)finish();},
   filters(rear,nora){blank.style.filter=front.style.filter=prop.style.filter=rear;actor.style.filter=nora;}};
 }
 // Independent two-wardrobe review. The seated sprite does not move; only
 // the actual ledger is animated, in front of the fixed counter mask.
 function mountDay({island,host,oil,reduced,idle,refresh,repaintOil,formal=false}){
  const doc=host.ownerDocument,win=doc.defaultView;
  const img=(file)=>{const i=new win.Image();i.alt='';i.src=new URL(file,root);return i;};
  const blank=img('nora-closing-empty-ledger.webp'),closed=img('nora-closing-ledger.webp'),open=img('nora-ledger-open-trial.webp');
  const book=doc.createElement('canvas'),ctx=book.getContext('2d');
  book.width=414;book.height=144;book.dataset.noraDayBook='true';
  Object.assign(blank.style,pos(275,359,138,36));blank.hidden=true;island.insertBefore(blank,oil);
  Object.assign(book.style,pos(269,347,138,48),{zIndex:'3'});book.hidden=true;island.append(book);
  const notebook=ledgerPainter(ctx,closed,open);
  const params=new URLSearchParams(win.location.search);
  const moss=params.get('nora-outfit')==='moss';
  const wardrobe=moss?'bun-moss':'braid-slate';
  const clockTrial=formal||params.get('nora-clock-test')==='1';
  const slice=params.get('nora-day-start')==='closing'?':closing':'';
  const sheetName=look=>look==='bun-moss'?'nora-closing-moss.webp':'nora-closing-braid.webp';
  const sheets=formal?{}:{[wardrobe]:img(sheetName(wardrobe))};
  const front=img('nora-closing-foreground-book.webp');
  const makeLayer=(name,z)=>{
   const layer=doc.createElement('canvas');layer.width=1062;layer.height=804;
   layer.dataset[name]='true';layer.hidden=true;Object.assign(layer.style,pos(72,132,354,268),{zIndex:z});
   island.append(layer);return layer;
  };
  const moving=makeLayer('noraDayWalk','2'),grip=makeLayer('noraDayGrip','3');
  moving.dataset.noraDayWalkWardrobe=wardrobe;
  const actorCtx=moving?.getContext('2d'),gripCtx=grip?.getContext('2d');
  const acting=clerkPainter(actorCtx,gripCtx);
  if(front){front.hidden=true;Object.assign(front.style,pos(175,359,91,32),{zIndex:'4'});island.append(front);}
  let replacing=false;
  const lateSheet=()=>sheets[state?.look];
  const animatedWalk=()=>!!lateSheet()?.naturalWidth&&!!front?.naturalWidth;
  function driveExit(t){
   moving.dataset.noraDayWalkWardrobe=state.look;
   const at=(i,x=316,y=252,opts)=>acting.pose(lateSheet(),i,x,y,state.look==='bun-moss'?{...opts,moss:true}:opts);
   if(t<1.68)at(3,315,264-12*smooth((t-1)/.68),{deskCut:true});
   else if(t<2.13)at(4);
   else if(t<2.57)at(5,312);
   else if(t<3.29)at(6,312);
   else if(t<3.62)at(5,312);
   else if(t<3.86)at(4);
   else if(t<4.20)at(3,315,252,{deskCut:true});
   else if(t<4.46)at(7,315,252,{bookInHands:true});
   else if(t<4.76)at(11,315,252);
   else if(t<4.98)at(12,311,252);
   else{
    const u=clamp((t-4.98)/3.46),x=311-204*(.90*u+.10*smooth(u)),wave=(t-4.98)/.74;
    const step=wave%1<.50?8:9;
    const i=u>.88?14:u>.76?13:step;
    const local=u>.74?{door:{right:240-85*smooth((u-.74)/.26),k:1-.42*smooth((u-.74)/.26)}}:{};
    at(i,x,252+.45*(1-Math.cos(wave*2*Math.PI)),local);
   }
  }
  let state,day=-1,mode='',began=0,raf=0,timeout=0,clock=-1,ledgerWaiter=null;
  const pageDuration=formal?2200:1580;
  const key=name=>{
   const campaignDay=String(state?.seed??'city')+':'+day;
   if(formal&&name==='check')return 'lantern:nora-live-page:v1:'+campaignDay+':'+(clock<660?'morning':'afternoon');
   if(formal&&name==='morning')return 'lantern:nora-live-setup:v1:'+campaignDay;
   return 'lantern:nora-day-preview:v1:'+day+slice+':'+name;
  };
  // Tab-scoped visual checkpoints only, separate from campaign storage.
  const fallback=new Set();
  const seen=name=>{try{return fallback.has(key(name))||win.sessionStorage.getItem(key(name))==='1';}catch{return fallback.has(key(name));}};
  function remember(name){fallback.add(key(name));try{win.sessionStorage.setItem(key(name),'1');}catch{}}
  const ready=()=>[blank,closed,open].every(i=>i.naturalWidth>0);
  const viewing=()=>!!state?.view;
  const occupied=()=>!!state?.look;
  const canAnimate=()=>viewing()&&occupied()&&ready()&&!state.dialogue&&!doc.hidden&&state.minute===state.actualMinute;
  // Quiet portions of the existing shifts; not a new shift or a new event.
  // In the afternoon this ends before the 15:30 shelf routine can start.
  const pageWindow=()=>formal&&(clock>=485&&clock<645||clock>=860&&clock<925);
  // Give a new 08:00 player time to walk downstairs. Occupancy still follows
  // the real shift, so this does not create a recurring morning assignment.
  const openingSetup=()=>formal&&clock>=480&&clock<495&&!seen('morning');
  const cueName=()=>formal?(openingSetup()?'morning':pageWindow()?'check':''):
   clock>=480&&clock<484?'morning':!clockTrial&&clock>=1298&&clock<1300?'evening':'';
  const isClosed=()=>!(formal&&state?.noraDuty?.hasAfternoon===false)&&(clock>=1300||clock>=1298&&(clockTrial||seen('evening'))&&mode!=='evening');
  const blocked=()=>mode==='morning'||mode==='evening'||mode==='check'||!formal&&!!cueName()&&!seen(cueName())&&occupied()&&!state?.dialogue;
  function notify(k,v,event){if(host.dataset[k]!==v){host.dataset[k]=v;if(event)doc.dispatchEvent(new CustomEvent(event));}}
  function render(now=win.performance.now()){
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,414,144);
   const offDay=formal&&state?.noraDuty?.hasAfternoon===false&&!occupied();
   blank.hidden=!viewing()||!ready()||(formal&&!occupied()&&!isClosed()&&!offDay);
   book.hidden=blank.hidden||offDay;
   let phase='off',t=(now-began)/1000;
   const showWalk=!book.hidden&&mode==='evening'&&t>=1&&animatedWalk();
   if(moving){
    moving.hidden=grip.hidden=front.hidden=!showWalk;
    if(showWalk){acting.clear(actorCtx);acting.clear(gripCtx);driveExit(t);}
   }
   if(replacing!==showWalk){replacing=showWalk;refreshSoon();}
   if(!book.hidden){
    ctx.setTransform(3,0,0,3,-807,-1041);
    if(isClosed())phase='shift-closed';
    else if(mode==='morning'){
     phase=t<.68?'place':'open';
     ctx.translate(0,t<.68?(formal?-5:5)*(1-smooth(t/.68)):0);
     notebook(smooth((t-.68)/.96),0);
    }else if(mode==='evening'){
     if(animatedWalk()){
      phase=t<1?'close':t<1.68?'rise':t<3.86?'extinguish':t<4.98?'pick-up':'leave';
      if(t<4.20){
       ctx.translate(-12*smooth((t-3.86)/.34),0);
       notebook(1-smooth(t),0);
      }
     }else{
     phase=t<1?'close':t<2.05?'extinguish':'pick-up';
     if(t<2.05)notebook(1-smooth(t),0);
     else if(t<2.58){
      ctx.translate(0,-5*smooth((t-2.05)/.53));ctx.globalAlpha=1-smooth((t-2.05)/.53);
      notebook(0,0);ctx.globalAlpha=1;
     }
     }
    }else if(mode==='check'){
     phase='consult-turn';notebook(1,smooth(t*1000/pageDuration));
    }else if(clock<480||cueName()==='morning'&&!seen('morning'))phase='waiting-for-shift';
    else{phase=occupied()?'ledger-on-desk':'ledger-closed-midday';notebook(occupied()?1:0,seen('check')?1:0);}
   }
   host.dataset.noraLedgerCycle=phase;
   notify('noraLedgerState',phase==='consult-turn'?'turning':phase==='ledger-on-desk'&&!blocked()&&!state.dialogue?(seen('check')?'turned':'ready'):'off','lantern:nora-ledger');
   notify('noraClosingUnavailable',viewing()&&((!formal&&blocked())||mode==='evening'||isClosed())?'1':'0','lantern:nora-close');
   repaintOil?.();
  }
  const refreshSoon=()=>win.queueMicrotask(refresh);
  function cancel(result='canceled'){
   win.clearTimeout(timeout);timeout=0;
   if(raf)win.cancelAnimationFrame(raf);raf=0;
   const changed=!!mode;mode='';render();
   if(ledgerWaiter){const next=ledgerWaiter;ledgerWaiter=null;next(result);}
   if(changed)refreshSoon();
  }
  function beforeTalk(){
   if(!formal)return null;
   if(mode==='check'||mode==='morning')return new Promise(resolve=>{ledgerWaiter=resolve;});
   if(timeout&&cueName()){win.clearTimeout(timeout);timeout=0;}
   return null;
  }
  function tick(now){
   raf=0;
   const limit=mode==='morning'?1750:mode==='evening'?(animatedWalk()?8440:2650):pageDuration;
   if(!canAnimate()){cancel();return;}
   if(now-began>=limit){cancel('ready');return;}
   render(now);raf=win.requestAnimationFrame(tick);
  }
  function start(name){
   if(mode||!canAnimate()||(!clockTrial||name!=='evening')&&seen(name))return false;
   if(!clockTrial||name!=='evening')remember(name);
   if(!reduced()){mode=name;began=win.performance.now();tick(began);}
   else render();
   refreshSoon();return true;
  }
  function schedule(name){
   if(timeout||mode||!name||seen(name)||!canAnimate())return;
   timeout=win.setTimeout(()=>{
    timeout=0;if(name!==cueName()||!canAnimate())return;
    if(!idle()||name==='evening'&&[lateSheet(),front].some(i=>i&&!i.complete)){schedule(name);return;}
    // In reduced motion, retain the bound book unchanged rather than flash a page.
    if(formal&&name==='check'&&reduced())return;
    start(name);
   },formal?(name==='morning'?650:3600):480);
  }
  function sync(next){
   const nextDay=Math.floor(next.actualMinute/1440),nextClock=(next.actualMinute%1440+1440)%1440;
   const changed=day!==nextDay||clock!==nextClock;
   // A fresh mount or a return to the counter after closing must show
   // the settled scene, not offer the animation just because it is 21:38.
   const atEdge=formal?clock>=0&&clock<1298&&nextClock>=1298&&nextClock<1300:clock===1297&&nextClock===1298;
   const crossing=clockTrial&&day===nextDay&&atEdge&&state?.seed===next.seed&&
    state?.view&&state.look&&!state.dialogue&&state.minute===state.actualMinute;
   state=next;day=nextDay;clock=nextClock;
   if(formal&&next.look&&Object.hasOwn({ 'braid-slate':1,'bun-moss':1 },next.look)&&!sheets[next.look]){
    sheets[next.look]=img(sheetName(next.look));
   }
   if(crossing&&(!formal||next.noraDuty?.hasAfternoon!==false)&&canAnimate()&&animatedWalk()&&start('evening'))return;
   if(changed||!canAnimate())cancel();else if(!mode)render();
   schedule(cueName());
  }
  for(const i of [blank,closed,open])i.addEventListener('load',refreshSoon);
  return {sync,cancel,beforeTalk,active:blocked,closed:isClosed,replacesSeat:()=>replacing,
   queue:()=>!formal&&clock>=484&&clock<1298&&start('check'),
   dark:()=>isClosed()||mode==='evening'&&win.performance.now()-began>=(animatedWalk()?2790:1550),
   filter(value,nora){blank.style.filter=book.style.filter=value;if(moving){moving.style.filter=nora;grip.style.filter=front.style.filter=value;}}};
 }
 window.DungeonNoraLedgerShiftTrial={mount,mountDay};
})();
