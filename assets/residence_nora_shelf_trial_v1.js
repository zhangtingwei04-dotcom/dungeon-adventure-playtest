/* Opt-in counter trial. Books here never mutate the campaign or its clock. */
(()=>{
 'use strict';
 const BASE=new URL('lobby-trial-v2/',document.currentScript.src);
 const ART=Object.freeze({'braid-slate':'nora-shelf-trial-poses.webp','bun-moss':'nora-shelf-moss-poses.webp'});
 const BOOK={x:611,y:416,w:70,h:17};
 const ACTOR={x:585,y:388,w:160,h:116};
 const MASK=[[585,495],[642,495],[649,491],[659,490],[672,489],[678,488],[684,489],[687,491],[692,489],[703,490],[712,490],[719,494],[745,495]];
 function mount({island,host,base,k,idle,reduced,refresh}){
  const doc=island.ownerDocument,win=doc.defaultView;
  const canvas=(cls,box,z)=>{
   const c=doc.createElement('canvas');c.className=cls;c.width=box.w;c.height=box.h;c.hidden=true;
   Object.assign(c.style,{position:'absolute',left:box.x*k+'px',top:box.y*k+'px',width:box.w*k+'px',height:box.h*k+'px',zIndex:String(z),pointerEvents:'none'});
   island.append(c);return c;
  };
  const book=canvas('lobby-nora-shelf-book',BOOK,1),bc=book.getContext('2d');
  const actor=canvas('lobby-nora-shelf-actor',ACTOR,2),ac=actor.getContext('2d');
  actor.style.clipPath='polygon('+['0 0','100% 0',...MASK.slice().reverse().map(([x,y])=>((x-ACTOR.x)*k)+'px '+((y-ACTOR.y)*k)+'px')].join(',')+')';
  const wardrobe=new URLSearchParams(win.location.search).get('nora-outfit')==='moss'?'bun-moss':'braid-slate';
  const KEY='lantern:nora-shelf-preview:v2:'+wardrobe;
  const sheet=new Image();sheet.src=new URL(ART[wardrobe],BASE);
  actor.dataset.noraShelfWardrobe=wardrobe;
  let pending=false,source,shown=false,look=null,talking=false,timer=0,raf=0,playing=false,start=0,waiting=null,lastOffset=-1;
  try{pending=win.sessionStorage.getItem(KEY)==='pending';}catch{}
  function save(){try{win.sessionStorage.setItem(KEY,pending?'pending':'aligned');}catch{}}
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
  const activeView=()=>shown&&look===wardrobe&&!talking&&!doc.hidden;
  function holdTimer(){if(timer)win.clearTimeout(timer);timer=0;}
  function cancel(){
   holdTimer();if(raf)win.cancelAnimationFrame(raf);raf=0;playing=false;actor.hidden=true;
   host.dataset.noraShelfPose='idle';setBook(pending?6:0);
   const done=waiting;waiting=null;if(done)done('canceled');
  }
  function cue(delay=4300){
   if(timer||playing||!pending||!activeView()||reduced())return;
   timer=win.setTimeout(()=>{
    timer=0;
    if(!activeView()||!pending||reduced())return;
    if(!idle()||!sheet.complete||!sheet.naturalWidth){if(!sheet.complete||sheet.naturalWidth)cue(650);return;}
    playing=true;start=win.performance.now();refresh();
    raf=win.requestAnimationFrame(step);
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
   const pose=dt<170?0:dt<595?1:dt<950?2:dt<1550?3:dt<1770?2:dt<2070?1:0;
   const phase=dt<595?'turn':dt<1550?'shelve':'return';
   const moss=wardrobe==='bun-moss';
   const x=moss?0:pose===0?2:pose===1?-3:0;
   const y=moss?0:pose===3?-6:pose===2?-2:0;
   ac.clearRect(0,0,actor.width,actor.height);
   ac.drawImage(sheet,pose*ACTOR.w,0,ACTOR.w,ACTOR.h,x,y,ACTOR.w,ACTOR.h);
   actor.hidden=false;host.dataset.noraShelfPose=phase;
   if(dt<1180)setBook(6);
   else if(dt<1390)setBook(6*(1-(dt-1180)/210));
   else if(pending){pending=false;save();setBook(0);}
   raf=win.requestAnimationFrame(step);
  }
  function sync(view,nextLook,dialogue){
   const changed=view!==shown||nextLook!==look||dialogue!==talking;
   shown=view;look=nextLook;talking=dialogue;
   if(changed&&!activeView())cancel();
   if(!playing)setBook(pending?6:0);
   cue();
  }
  function beforeTalk(){
   holdTimer();
   if(!playing)return null;
   return new Promise(resolve=>{waiting=resolve;});
  }
  function queue(){
   if(!activeView()||playing||pending)return false;
   if(reduced()){save();setBook(0);return true;}
   if(sheet.complete&&!sheet.naturalWidth)return false;
   pending=true;save();setBook(6);cue(900);return true;
  }
  return {sync,cancel,queue,beforeTalk,active:()=>playing,light(rear,nora){book.style.filter=rear;actor.style.filter=nora;}};
 }
 window.DungeonNoraShelfTrialV1={mount};
})();
