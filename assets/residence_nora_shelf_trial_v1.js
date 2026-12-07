/* Optional afternoon scenery and its isolated preview. Does not mutate campaign state. */
(()=>{
 'use strict';
 const BASE=new URL('lobby-trial-v2/',document.currentScript.src);
 const ART=Object.freeze({'braid-slate':'nora-shelf-seated-braid-v2.webp','bun-moss':'nora-shelf-seated-moss-v2.webp'});
 const START=15*60+30, END=17*60;
 const BOOK={x:611,y:416,w:70,h:17};
 // Both pose sheets use identical logical bounds and align their first/last
 // cel with the current HD seated portrait, not with the legacy standing art.
 const ACTOR={x:350,y:240,w:90,h:60,pw:450,ph:300};
 function mount({island,host,base,k,idle,reduced,refresh,formal=false}){
  const doc=island.ownerDocument,win=doc.defaultView;
  const canvas=(cls,box,z)=>{
   const c=doc.createElement('canvas');c.className=cls;c.width=box.w;c.height=box.h;c.hidden=true;
   Object.assign(c.style,{position:'absolute',left:box.x*k+'px',top:box.y*k+'px',width:box.w*k+'px',height:box.h*k+'px',zIndex:String(z),pointerEvents:'none'});
   island.append(c);return c;
  };
  const book=canvas('lobby-nora-shelf-book',BOOK,1),bc=book.getContext('2d');
  const actor=doc.createElement('canvas'),ac=actor.getContext('2d');
  actor.className='lobby-nora-shelf-actor';actor.hidden=true;
  actor.width=ACTOR.pw;actor.height=ACTOR.ph;
  Object.assign(actor.style,{position:'absolute',left:ACTOR.x+'px',top:ACTOR.y+'px',width:ACTOR.w+'px',
   height:ACTOR.h+'px',zIndex:'2',pointerEvents:'none',clipPath:'inset(0 0 7.95% 0)'});
  island.append(actor);
  const fixedWardrobe=new URLSearchParams(win.location.search).get('nora-outfit')==='moss'?'bun-moss':'braid-slate';
  const trialKey='lantern:nora-shelf-preview:v2:'+fixedWardrobe;
  const sheets=new Map(), spent=new Set();
  function artwork(wardrobe){
   if(!Object.hasOwn(ART,wardrobe))return null;
   if(!sheets.has(wardrobe)){const img=new win.Image();img.src=new URL(ART[wardrobe],BASE);sheets.set(wardrobe,img);}
   return sheets.get(wardrobe);
  }
  let wardrobe=fixedWardrobe,viewKey=null,appointment=null;
  actor.dataset.noraShelfWardrobe=wardrobe;
  let pending=false,source,shown=false,look=null,talking=false,timer=0,raf=0,playing=false,start=0,waiting=null,lastOffset=-1;
  if(!formal){artwork(wardrobe);try{pending=win.sessionStorage.getItem(trialKey)==='pending';}catch{}}
  function isSpent(){
   if(!appointment)return false;
   try{return spent.has(appointment.token)||win.sessionStorage.getItem(appointment.key)===appointment.day;}catch{return spent.has(appointment.token);}
  }
  function markSpent(){
   if(!appointment)return;
   spent.add(appointment.token);
   try{win.sessionStorage.setItem(appointment.key,appointment.day);}catch{}
  }
  function save(){if(!formal)try{win.sessionStorage.setItem(trialKey,pending?'pending':'aligned');}catch{}}
  function setBook(offset){
   host.dataset.noraShelfBook=pending?'pending':'aligned';
   book.hidden=!shown||offset<=0;
   if(book.hidden)return;
   if(!source){
    if(!base.complete||!base.naturalWidth){book.hidden=true;return;}
    const c=doc.createElement('canvas');c.width=BOOK.w;c.height=BOOK.h;
    const ctx=c.getContext('2d');ctx.drawImage(base,BOOK.x,BOOK.y,BOOK.w,BOOK.h,0,0,BOOK.w,BOOK.h);
    source=ctx.getImageData(0,0,BOOK.w,BOOK.h);
   }
   offset=Math.round(offset*10)/10;
   if(offset===lastOffset)return;lastOffset=offset;
   const result=bc.createImageData(BOOK.w,BOOK.h);
   for(let y=0;y<BOOK.h;y++)for(let x=0;x<BOOK.w;x++){
    const feather=Math.max(0,Math.min(1,x/6,(BOOK.w-1-x)/6))*Math.max(0,Math.min(1,y/3,(BOOK.h-1-y)/3));
    const dx=Math.max(0,x-offset*feather),xa=Math.floor(dx),xb=Math.min(BOOK.w-1,xa+1),t=dx-xa;
    for(let ch=0;ch<4;ch++)result.data[(y*BOOK.w+x)*4+ch]=source.data[(y*BOOK.w+xa)*4+ch]*(1-t)+source.data[(y*BOOK.w+xb)*4+ch]*t;
   }
   bc.putImageData(result,0,0);
  }
  const activeView=()=>shown&&look===wardrobe&&!talking&&!doc.hidden&&(!formal||!!appointment);
  function holdTimer(){if(timer)win.clearTimeout(timer);timer=0;}
  function cancel(){
   holdTimer();if(raf)win.cancelAnimationFrame(raf);raf=0;playing=false;actor.hidden=true;
   if(formal&&isSpent())pending=false;
   host.dataset.noraShelfPose='idle';setBook(pending?6:0);
   const done=waiting;waiting=null;if(done)done('canceled');
  }
  function cue(delay=4300){
   if(timer||playing||!pending||!activeView()||reduced())return;
   timer=win.setTimeout(()=>{
    timer=0;
    if(!activeView()||!pending||reduced())return;
    if(formal&&isSpent()){pending=false;setBook(0);return;}
    const sheet=artwork(wardrobe);
    if(!sheet||!idle()||!sheet.complete||!sheet.naturalWidth){if(sheet&&(!sheet.complete||sheet.naturalWidth))cue(650);return;}
    if(formal)markSpent();
    playing=true;start=win.performance.now();step(start);refresh();
   },delay);
  }
  function step(now){
   raf=0;
   if(!activeView()||reduced()){cancel();refresh();return;}
   const dt=now-start;
   if(dt>=2400){
    playing=false;actor.hidden=true;host.dataset.noraShelfPose='idle';refresh();
    const done=waiting;waiting=null;if(done)done('ready');
    return;
   }
   const pose=dt<145?0:dt<340?1:dt<590?2:dt<900?3:dt<1550?4:dt<1780?3:dt<1940?2:dt<2130?1:0;
   const phase=dt<590?'turn':dt<1550?'shelve':'return';
   ac.clearRect(0,0,ACTOR.pw,ACTOR.ph);
   ac.drawImage(artwork(wardrobe),pose*ACTOR.pw,0,ACTOR.pw,ACTOR.ph,0,0,ACTOR.pw,ACTOR.ph);
   actor.hidden=false;actor.dataset.noraShelfCel=String(pose);host.dataset.noraShelfPose=phase;
   if(dt<1180)setBook(6);
   else if(dt<1390)setBook(6*(1-(dt-1180)/210));
   else if(pending){pending=false;save();setBook(0);}
   raf=win.requestAnimationFrame(step);
  }
  function sync(view,nextLook,dialogue,clock){
   let changed=view!==shown||nextLook!==look||dialogue!==talking;
   if(formal){
    const minute=clock?.actualMinute,t=minute%1440,day=String(Math.floor(minute/1440));
    const key='lantern:nora-shelf-live:v1:'+String(clock?.seed??'city');
    const slot=view&&Object.hasOwn(ART,nextLook)&&Number.isInteger(minute)&&minute===clock.minute&&t>=START&&t<END;
    const nextKey=slot?key+':'+day+':'+nextLook:null;
    if(viewKey!==nextKey){
     cancel();changed=true;viewKey=nextKey;
     appointment=slot?{key,day,token:key+':'+day}:null;
     if(slot){wardrobe=nextLook;actor.dataset.noraShelfWardrobe=wardrobe;}
    }
   }
   shown=view;look=nextLook;talking=dialogue;
   if(changed&&!activeView())cancel();
   if(formal&&!playing){
    if(activeView()&&!isSpent()&&reduced())markSpent();
    pending=activeView()&&!isSpent();
    if(pending)artwork(wardrobe);
   }
   if(!playing)setBook(pending?6:0);
   cue(formal?3500:4300);
  }
  function beforeTalk(){
   holdTimer();
   if(!playing)return null;
   return new Promise(resolve=>{waiting=resolve;});
  }
  function queue(){
   if(formal||!activeView()||playing||pending)return false;
   if(reduced()){save();setBook(0);return true;}
   const sheet=artwork(wardrobe);
   if(!sheet||sheet.complete&&!sheet.naturalWidth)return false;
   pending=true;save();setBook(6);cue(900);return true;
  }
  return {sync,cancel,queue,beforeTalk,active:()=>playing,light(rear,nora){book.style.filter=rear;actor.style.filter=nora;}};
 }
 window.DungeonNoraShelfTrialV1={mount};
})();
