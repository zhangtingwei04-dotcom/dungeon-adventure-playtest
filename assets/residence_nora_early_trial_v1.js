/* Independent arrival preview. It leaves real shifts, inventory and saves alone. */
(()=>{
 'use strict';
 const ROOT=new URL('lobby-trial-v2/',document.currentScript.src);
 const pos=(x,y,w,h)=>({position:'absolute',left:(257.27+x*.4448)+'px',top:(126.65+y*.4457)+'px',width:(w*.4448)+'px',height:(h*.4457)+'px',pointerEvents:'none'});
 const eased=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
 function mount({island,host,oil,reduced,refresh}){
  const doc=host.ownerDocument,win=doc.defaultView;
  function image(name,cls,box,z){
   const e=doc.createElement('img');e.alt='';e.className='lobby-early-'+cls;e.hidden=true;
   Object.assign(e.style,pos(...box));if(z)e.style.zIndex=z;e.src=new URL(name,ROOT).href;
   island.insertBefore(e,z?null:oil);return e;
  }
  const desk=image('nora-closing-empty-ledger.webp','desk',[275,359,138,36]),
   fore=image('nora-closing-foreground-book.webp','foreground',[175,359,91,32],'4');
  const canvas=doc.createElement('canvas');canvas.className='lobby-nora-early';canvas.width=354;canvas.height=268;canvas.hidden=true;
  Object.assign(canvas.style,pos(72,132,354,268),{zIndex:'2'});island.appendChild(canvas);
  const ctx=canvas.getContext('2d'),art=new Image();art.src=new URL('nora-early-braid.webp',ROOT).href;
  let current=null,key='',used=false,active=false,timer=0,raf=0,start=0;
  const loaded=()=>art.naturalWidth&&desk.naturalWidth&&fore.naturalWidth;
  const eligible=()=>current?.view&&current.look==='braid-slate'&&!current.dialogue&&!reduced()&&!doc.hidden&&
   current.actualMinute===current.minute&&current.actualMinute>=480&&current.actualMinute<485;
  const hides=()=>!!(eligible()&&loaded()&&(!used||active));
  function remember(){try{win.localStorage.setItem(key,'1');}catch{}}
  function seen(){try{return win.localStorage.getItem(key)==='1';}catch{return false;}}
  function syncLayers(){
   const hold=hides();
   desk.hidden=!hold;fore.hidden=!hold||!active;canvas.hidden=!hold||!active;
   const v=hold?'1':'0';
   if(host.dataset.noraEarlyUnavailable!==v){host.dataset.noraEarlyUnavailable=v;doc.dispatchEvent(new CustomEvent('lantern:nora-early'));}
  }
  function end(){
   win.clearTimeout(timer);timer=0;if(raf)win.cancelAnimationFrame(raf);raf=0;active=false;
   host.dataset.noraEarlyPose='idle';syncLayers();
  }
  function cue(){
   if(!hides()||used||active||timer)return;
   timer=win.setTimeout(()=>{
    timer=0;if(!eligible()||used)return;
    if(seen()){used=true;end();refresh();return;}
    used=true;remember();active=true;start=win.performance.now();paint(start);refresh();
   },480);
  }
  function paint(now){
   raf=0;const t=(now-start)/1000;
   if(!eligible()||t>=5.80){end();refresh();return;}
   let i=0,x=106,y=251,door=null,near=false,phase;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   if(t<.45){host.dataset.noraEarlyPose='ready';raf=win.requestAnimationFrame(paint);return;}
   if(t<1.60){
    const u=Math.min(1,(t-.45)/1.15),q=eased(u);
    x=106+66*(.75*u+.25*q);i=u<.56?0:1;door={right:Math.ceil(166+73*eased((u-.36)/.55)),q};phase='emerge';
   }else if(t<4.13){
    const u=Math.min(1,(t-1.60)/2.53),q=.86*u+.14*eased(u),wave=(t-1.60)/.66;
    x=172+151*q;y=251-1.2*(.5-.5*Math.cos(2*Math.PI*wave))*(1-eased((u-.86)/.14));i=wave%1<.5?1:0;phase='walk';
   }else {
    x=322.5;y=247.5;near=true;
    i=t<4.55?4:t<5.26?2:3;
    phase=i===4?'lower-ledger':i===2?'rest-ledger':'open-ledger';
   }
   ctx.save();ctx.translate(-72,-132);ctx.beginPath();
   if(near)ctx.rect(72,132,354,253);
   else{
    const outline=[[72,132],[426,132],[426,380],[388,379],[369,373],[352,373],[343,375],[333,373],[321,372],[307,374],[294,377],[280,381],[72,380]];
    outline.forEach(([xx,yy],j)=>j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.closePath();
   }
   ctx.clip();
   if(door){
    ctx.beginPath();ctx.moveTo(133,215);ctx.lineTo(door.right,215);ctx.lineTo(door.right,378);ctx.lineTo(133,378);ctx.closePath();
    ctx.clip();ctx.filter='brightness('+(0.77+0.23*door.q)+')';
   }
   ctx.drawImage(art,i*136,0,136,173,x-63,y-30,136,173);ctx.restore();syncLayers();
   host.dataset.noraEarlyPose=phase;raf=win.requestAnimationFrame(paint);
  }
  for(const img of [art,desk,fore])img.addEventListener('load',()=>{syncLayers();cue();refresh();});
  return {
   sync(next){
    current=next;const id='lantern:nora-early-trial:v1:'+String(next.seed??'default');
    if(key!==id){key=id;used=seen();end();}
    if(!eligible()&&(active||timer))end();
    syncLayers();cue();
   },
   hidden:hides,
   filters(rear,nora){desk.style.filter=fore.style.filter=rear;canvas.style.filter=nora;},
   cancel(){if(active||timer){end();refresh();}}
  };
 }
 window.DungeonNoraEarlyTrialV1={mount};
})();
