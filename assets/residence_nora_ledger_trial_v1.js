/* Deliberate single lookup in the independent trial; never an idle loop. */
(()=>{
 'use strict';
 const ROOT=new URL('lobby-trial-v2/',document.currentScript.src);
 const pos=(x,y,w,h)=>({position:'absolute',left:(257.27+x*.4448)+'px',top:(126.65+y*.4457)+'px',width:(w*.4448)+'px',height:(h*.4457)+'px',pointerEvents:'none'});
 function mount({island,host,oil,reduced,idle}){
  const doc=host.ownerDocument,win=doc.defaultView;
  function img(name,cls,box,z){
   const n=doc.createElement('img');n.alt='';n.className=cls;n.hidden=true;n.src=new URL(name,ROOT).href;
   Object.assign(n.style,pos(...box));if(z)n.style.zIndex=z;
   island.insertBefore(n,z?null:oil);return n;
  }
  const blank=img('nora-closing-empty-ledger.webp','lobby-ledger-trial-desk',[275,359,138,36]),
        cover=img('nora-ledger-open-trial.webp','lobby-ledger-trial-open',[299,372,84,13],'3');
  const canvas=doc.createElement('canvas');canvas.className='lobby-ledger-trial-sheet';canvas.hidden=true;
  canvas.width=400;canvas.height=232;
  Object.assign(canvas.style,pos(291,341,100,58),{zIndex:'4'});island.appendChild(canvas);
  const g=canvas.getContext('2d');
  let state=null,key='',used=false,active=false,timer=0,raf=0,start=0;
  function stored(){try{return win.localStorage.getItem(key)==='1';}catch{return false;}}
  function save(){try{win.localStorage.setItem(key,'1');}catch{}}
  const visible=()=>!!(state?.view&&state.look&&!state.blocked&&blank.naturalWidth&&cover.naturalWidth);
  const valid=()=>visible()&&!state.dialogue&&!doc.hidden;
  function layers(){
   const show=visible();blank.hidden=cover.hidden=!show;canvas.hidden=!show||(!active&&!used);
   const next=active?'turning':used?'turned':show?'ready':'off';
   if(host.dataset.noraLedgerState!==next){
    host.dataset.noraLedgerState=next;doc.dispatchEvent(new CustomEvent('lantern:nora-ledger'));
   }
  }
  function stop(){
   win.clearTimeout(timer);timer=0;if(raf)win.cancelAnimationFrame(raf);raf=0;
   active=false;draw(used?1:0);layers();
  }
  function polygon(pts,fill){
   g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.fill();
  }
  function draw(u){
   g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,400,232);
   g.setTransform(4,0,0,4,-291*4,-341*4);
   function ruled(left,a){
    g.strokeStyle='rgba(89,65,46,'+(.20*a)+')';g.lineWidth=.28;
    for(let i=0;i<3;i++){const y=376+i*2;g.beginPath();g.moveTo(left?308:346,y);g.lineTo(left?331-2*(i%2):369-3*(i%2),y);g.stroke();}
   }
   if(u>0){ruled(false,Math.min(1,u/.27));ruled(true,Math.max(0,(u-.70)/.30));}
   if(u<=0||u>=1)return;
   const ang=Math.PI*u;
   function q(s,v){
    const dir=ang-.27*Math.sin(ang)*s**1.6;
    return [341.5+36*s*Math.cos(dir)*(.92+.08*v),373+8.3*v-18*s*Math.sin(dir)+.85*Math.sin(Math.PI*s)];
   }
   const side=36*Math.cos(ang);
   if(Math.abs(side)>2)polygon([[341,374],[341+side,374],[341+side,382],[341,382]],'rgba(97,60,38,'+(.19*Math.sin(ang))+')');
   for(let i=0;i<14;i++){
    const l=i/14,r=(i+1)/14,sh=Math.round(Math.cos(ang-.14*(l+r))*4-9*Math.sin(ang)*l);
    const color=(u<.54?[195,166,130]:[185,155,119]).map(x=>x+sh);
    polygon([q(l,0),q(r,0),q(r,1),q(l,1)],'rgb('+color.join(',')+')');
   }
   g.lineWidth=.26;g.strokeStyle='rgba(116,91,66,.30)';
   for(const v of [.30,.52,.69]){g.beginPath();[.17,.28,.39,.50,.62,.76,.85].forEach((s,i)=>{const p=q(s,v);i?g.lineTo(...p):g.moveTo(...p);});g.stroke();}
  }
  function paint(now){
   raf=0;if(!valid()){stop();return;}
   const p=Math.max(0,Math.min(1,(now-start)/1580));draw(p*p*(3-2*p));
   if(p>=1){stop();return;}raf=win.requestAnimationFrame(paint);
  }
  function queue(){
   if(!valid()||used||active||timer)return false;
   function begin(){
    timer=0;if(!valid()||used)return;
    if(stored()){used=true;stop();return;}
    if(!idle()){timer=win.setTimeout(begin,140);return;}
    used=true;save();
    if(reduced()){stop();return;}
    active=true;start=win.performance.now();layers();raf=win.requestAnimationFrame(paint);
   }
   begin();return true;
  }
  for(const img of [blank,cover])img.addEventListener('load',layers);
  return {queue,stop,sync(next){
   state=next;const id='lantern:nora-ledger-check:v1:'+String(next.seed??'default')+':'+Math.floor(next.actualMinute/1440);
   if(key!==id){key=id;used=stored();stop();}
   if(!valid()&&(active||timer))stop();
   layers();
  },filter(rear){blank.style.filter=cover.style.filter=canvas.style.filter=rear;}};
 }
 window.DungeonNoraLedgerTrialV1={mount};
})();
