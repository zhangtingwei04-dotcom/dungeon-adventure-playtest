/* Accepted braid-slate closing animation; this does not change the clerk's shift. */
(()=>{
 'use strict';
 const ROOT=new URL('lobby-trial-v2/',document.currentScript.src);
 const POS=(x,y,w,h)=>({position:'absolute',left:(257.27+x*.4448)+'px',top:(126.65+y*.4457)+'px',width:(w*.4448)+'px',height:(h*.4457)+'px',pointerEvents:'none'});
 const KEY='lantern:nora-closing:v1:';
 const easing=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
 function mount({island,host,oil,reduced,idle,refresh,repaintOil}){
  const doc=host.ownerDocument,win=doc.defaultView;
  function image(name,cls,box,z){
   const node=doc.createElement('img');node.alt='';node.className='lobby-closing-'+cls;node.hidden=true;
   Object.assign(node.style,POS(...box));if(z!=null)node.style.zIndex=z;
   node.src=new URL(name,ROOT).href;island.insertBefore(node,z==null?oil:null);return node;
  }
  const blank=image('nora-closing-empty-ledger.webp','desk',[275,359,138,36]),
   book=image('nora-closing-ledger.webp','ledger',[298,371,48,15],'3'),
   foreground=image('nora-closing-foreground-book.webp','foreground',[175,359,91,32],'4');
  const actor=doc.createElement('canvas');actor.className='lobby-nora-closing';actor.width=354;actor.height=268;actor.hidden=true;
  Object.assign(actor.style,POS(72,132,354,268),{zIndex:'2'});island.appendChild(actor);
  const ctx=actor.getContext('2d'),art=new Image();
  art.src=new URL('nora-closing-braid.webp',ROOT).href;
  let state=null,key='',used=false,active=false,darkNow=false,dt=0,start=0,timer=0,raf=0;
  const storage=id=>{try{return win.localStorage.getItem(id)==='1';}catch{return false;}};
  const mark=()=>{try{win.localStorage.setItem(key,'1');}catch{}};
  const evening=()=>state&&(state.actualMinute%1440+1440)%1440;
  const natural=()=>state&&state.minute===state.actualMinute;
  const isBlue=()=>state&&Math.floor(state.actualMinute/1440)%2===0;
  const ready=()=>state?.view&&natural()&&isBlue()&&state.look==='braid-slate'&&!state.dialogue&&!doc.hidden&&!reduced()&&evening()>=1298&&evening()<1300;
  const shouldClose=()=>natural()&&isBlue()&&((used&&!active&&evening()>=1298)||evening()>=1300);
  const priorClosed=()=>natural()&&state.actualMinute>=1440&&Math.floor(state.actualMinute/1440)%2===1&&evening()<840;
  const done=()=>!!(shouldClose()||priorClosed());
  function availability(){
   const unavailable=state?.view&&(active||done());
   const v=unavailable?'1':'0';
   if(host.dataset.noraClosingUnavailable!==v){
    host.dataset.noraClosingUnavailable=v;
    doc.dispatchEvent(new CustomEvent('lantern:nora-close'));
   }
  }
  function layers(){
   blank.hidden=!state?.view||!(active||done());
   book.hidden=!state?.view||!active||dt<1380||dt>=4280;
   foreground.hidden=!state?.view||!active||dt<5140;
   actor.hidden=!state?.view||!active;
   availability();
  }
  function end(){
   clearTimeout(timer);timer=0;if(raf)win.cancelAnimationFrame(raf);raf=0;
   active=false;darkNow=false;host.dataset.noraClosingPose='idle';
   layers();
  }
  function cue(delay=2150){
   if(timer||active||used||!ready()||!art.naturalWidth||!blank.naturalWidth||!book.naturalWidth||!foreground.naturalWidth)return;
   timer=win.setTimeout(()=>{
    timer=0;if(!ready()||used)return;
    if(storage(key)){used=true;layers();refresh();repaintOil();return;}
    if(!idle()){cue(150);return;}
    used=true;mark();active=true;dt=0;start=win.performance.now();draw(start);refresh();
   },delay);
  }
  function line(points){
   ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
   ctx.lineJoin='round';ctx.lineWidth=2.1;ctx.strokeStyle='#432c1d';ctx.stroke();
   ctx.lineWidth=.85;ctx.strokeStyle='#987144';ctx.stroke();
  }
  function draw(now){
   raf=0;
   if(!ready()){end();refresh();repaintOil();return;}
   dt=now-start;const t=dt/1000;
   if(t>=9.53){end();refresh();repaintOil();return;}
   let i,x=322,y=251,k=1,depth=null;
   if(t<1.38){
    i=t<.625?0:t<.91?1:t<1.15?2:3;
   }else if(t<4.28){
    const local=Math.min(3.60,.57+t-1.38);
    i=local<.94?4:local<1.48?5:local<2.91?6:local<3.31?5:4;
    x=i===4?321:i===5?314:313;y=i===6?250:251;
    if(local>=2.16&&!darkNow){darkNow=true;repaintOil();}
   }else if(t<5.14){
    i=t<4.455?7:t<4.775?11:t<5.03?12:8;
    x=i===7||i===11?322:i===12?321:319;y=i===7?251:250;
   }else if(t<7.65){
    const tm=t-.30,u=Math.max(0,Math.min(1,(tm-4.84)/2.56)),drift=.90*u+.10*easing(u),wave=(tm-4.84)/.64;
    x=319-140*drift+1.45*Math.sin(2*Math.PI*wave)*(1-easing((u-.85)/.15));y=250-1.4*(.5-.5*Math.cos(2*Math.PI*wave));
    i=wave%1<.5?8:9;
   }else if(t<8.43){
    if(t<7.89){i=9;x=181.5-3.3*easing((t-7.65)/.24);}
    else if(t<8.14){i=t<8.015?9:13;x=178.2-3.2*easing((t-7.89)/.25);}
    else{i=t<8.285?13:10;x=175-9*easing((t-8.14)/.29);}
    y=250;
   }else{
    const p=Math.min(1,(t-8.43)/1.1),q=easing(p);
    i=p<.24?10:14;x=166-60*(.45*p+.55*q);y=250-1.8*q;k=1-.05*easing((p-.74)/.26);
    depth={q,right:Math.round(228-63*easing(p/.62))};
   }
   ctx.clearRect(0,0,actor.width,actor.height);
   ctx.save();ctx.translate(-72,-132);ctx.beginPath();
   if(t<1.38||(t>=4.28&&t<5.14))ctx.rect(72,132,354,253);
   else{
    const outline=[[72,132],[426,132],[426,380],[388,379],[369,373],[352,373],[343,375],[333,373],[321,372],[307,374],[294,377],[280,381],[72,380]];
    outline.forEach(([xx,yy],j)=>j?ctx.lineTo(xx,yy):ctx.moveTo(xx,yy));ctx.closePath();
   }
   ctx.clip();
   if(depth){ctx.beginPath();ctx.moveTo(132,214);ctx.lineTo(depth.right,220);ctx.lineTo(depth.right,376);ctx.lineTo(132,376);ctx.closePath();ctx.clip();ctx.filter='brightness('+(1-.47*depth.q)+')';}
   if(i===5)line([[x+41,306],[x+43,279],[x+45,276],[x+49,276]]);
   if(i===6)line([[365,238],[362,212],[365,209],[369,210]]);
   ctx.drawImage(art,i%5*136,Math.floor(i/5)*173,136,173,x-63*k,y-30*k,136*k,173*k);
   ctx.restore();layers();
   host.dataset.noraClosingPose=dt<1380?'close-ledger':dt<4280?'lower-wick':dt<5140?'pick-up':'back-room';
   raf=win.requestAnimationFrame(draw);
  }
  function sync(next){
   state=next;const id=KEY+String(next.seed??'default')+':'+Math.floor(next.actualMinute/1440);
   if(key!==id){key=id;used=storage(key);end();}
   if(!ready()&&(active||timer))end();
   layers();cue();
  }
  for(const img of [art,blank,book,foreground])img.addEventListener('load',()=>{layers();cue();});
  return {sync,hidden:()=>active||done(),dark:()=>!!(darkNow||shouldClose()),cancel(){if(active||timer){end();refresh();repaintOil();}},
   filters(rear,nora){blank.style.filter=foreground.style.filter=book.style.filter=rear;actor.style.filter=nora;}};
 }
 window.DungeonNoraClosingV1={mount};
})();
