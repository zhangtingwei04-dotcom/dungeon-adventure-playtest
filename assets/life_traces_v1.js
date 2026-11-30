/* Deterministic world-time life traces; no inventory, save or clock mutations. */
(function(root){'use strict';
 const hash=(seed,id,n,salt=0)=>{let h=2166136261;for(const ch of String(seed??0)+'|'+id+'|'+n+'|'+salt){h=Math.imul(h^ch.charCodeAt(0),16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;return (h>>>0)/4294967296;};
 function sample(profile,seed,minute){
  const t=Math.max(0,Math.floor(Number(minute)||0)),span=profile.interval||20,slot=Math.floor(t/span),visits=[];
  for(let i=Math.max(0,slot-4);i<=slot;i++){
   const start=i*span,phase=profile.period(start%1440);
   if(hash(seed,profile.id,i)>phase.chance)continue;
   const from=start+Math.floor(hash(seed,profile.id,i,1)*4),until=Math.min(start+span,from+phase.min+Math.floor(hash(seed,profile.id,i,2)*(phase.max-phase.min+1)));
   if(t>=from)visits.push({from,until,kind:phase.kind,style:Math.floor(hash(seed,profile.id,i,3)*3)});
  }
  const active=visits.find(v=>t<v.until)||null,last=visits.filter(v=>t>=v.until).at(-1)||null;
  const age=last?t-last.until:Infinity,wet=Math.max(active?.kind==='bath'?.65:active?.kind==='wash'?.30:0,last?Math.max(0,1-age/(last.kind==='bath'?35:18))*(last.kind==='bath'?.75:.4):0);
  return {active,last,wet,age,slot};
 }
 const washroom=Object.freeze({id:'rental-washroom-life',interval:20,period(minute){
  if(minute>=300&&minute<1020)return {kind:'wash',chance:.23,min:4,max:8};
  if(minute>=1020&&minute<1380)return {kind:'bath',chance:.78,min:11,max:18};
  return {kind:'bath',chance:.22,min:7,max:14};
 }});
 function washroomState(seed,minute,actual={},preview='natural'){
  const presets={empty:[0,0,false,false,0],wash:[1,0,false,false,.30],bath:[0,1,true,true,.65],departed:[0,0,false,false,.75],dry:[0,0,false,false,0]};
  if(Object.hasOwn(presets,preview)){const [entry,bath,bag,towel,wet]=presets[preview];return {entry,bath,bag,towel,wet,style:0,simulated:true,preview};}
  const trace=sample(washroom,seed,minute),active=trace.active,elapsed=active?minute-active.from:0;
  const real=Number.isSafeInteger(actual.entry)||Number.isSafeInteger(actual.bath);
  const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
  const entry=real?count(actual.entry):active&& (active.kind==='wash'||elapsed<2||minute>=active.until-2)?1:0;
  const bath=real?count(actual.bath):active&&active.kind==='bath'&&elapsed>=2&&minute<active.until-2?1:0;
  return {entry,bath,bag:real?bath>0:!!active&&active.kind==='bath',towel:real?bath>0:!!active&&active.kind==='bath',wet:real?(bath?.65:entry?.30:0):trace.wet,style:active?.style??0,simulated:!real};
 }
 function mountEntry(entry){
  if(!entry)return null;
  const doc=entry.ownerDocument,layer=doc.createElement('div');layer.className='entry-traces';layer.setAttribute('aria-hidden','true');
  const make=(cls,src)=>{const img=doc.createElement('img');img.className=cls;img.src=src;img.alt='';img.hidden=true;layer.append(img);return img;};
  const bag=make('trace-bag',"data:image/webp;base64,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"),towel=make('trace-towel',"data:image/webp;base64,UklGRqYCAABXRUJQVlA4WAoAAAAQAAAALAAAIQAAQUxQSNAAAAARZ6CgbRs2VAhnfxERGHV+1XJiALXatuXNE7ZMjqN5g0imEfKpMGPbAXAAZlSp/OPK/b6pis8IEf1X27YNo/QyJV8AKI/HYyFErVYXYiy+JA0APan+Fx/g/1QEC+BcMTzo/JJire8o0q04tvHMkcUrxwJvilx5ZVeeORo45TjQFSWnJnbREiOdeUtxGFfkCnv0B/0rW7yw7pF96D5b+D/pM5KcssUT+2f2XiYSaabPyLXXUWxR5gasV9q9pmnyz2+6AMAa/Jbkl2S+pFYXTgAAVlA4ILABAAAQCQCdASotACIAPrVUn0snJSKhrjv4AOAWiWVMF4C/4acaj8m+KLN5/+4AFcA66pOed86wML7r5go6nb7+QSjAlgsrnw+rqLTUiwkTV3ynegAA/gB5dCSUgh+3/LprEyv8VyGqxzXdREBlgLc3+nOcAYcEC2gS8lZfm/nzEGVxGjkdhvHTd0n2VetE9cAwquXFY8m6/1LfBfh6PIMPqu3EbtlpMwVuJq9GLR/YVmTWx/+KE5/7DA/StTNfVbTC1P8NEn896VFid9AkxH+mP9M7gi0o1YQanhkhATL/i+Wc+0AsP9FUpK56ja4TzMOvjjGoqp6Quvixc+Bqp9Pe69EM5Xgd+zvC0Bv5/afmS6Z6ZtIrSb+WpAIcli9DRfatsXXA2b8amWHc1APjGAwpDPzaFA9NnXSBVN/W2ZRzVjhyjL/8acWMbdAzQYF3ijgJS4vxpjZTpVVrYSD3nQNAbkZqZ+eokA/s5jmYXJAm1wsSESxIGafMVV+WSyIXQ845vric6oq1EMEFR9aHo1AkEUdW3zmrck5EliO6rKNRCN1LkpqQ2ssoH2cV1p1nFWAAAAA=");
  const water=doc.createElement('canvas');water.width=1280;water.height=720;water.className='trace-water';layer.prepend(water);entry.insertBefore(layer,entry.querySelector('.entry-opening'));
  let previous='';
  function paint(state){
   const key=JSON.stringify(state);if(key===previous)return;previous=key;
   bag.hidden=!state.bag;towel.hidden=!state.towel;
   bag.style.filter=['none','sepia(.12) saturate(.68) brightness(.87)','hue-rotate(12deg) saturate(.78)'][state.style]||'none';
   const g=water.getContext('2d');g.clearRect(0,0,1280,720);if(state.wet<=.01){water.hidden=true;return;}water.hidden=false;
   const wet=state.wet;g.save();g.globalAlpha=wet*.38;
   for(const [x,y,rx,ry,a] of [[958,558,13,4,.4],[935,563,9,3,.6],[914,568,15,4,.5],[969,576,8,3,.3],[887,554,5,2,.6]]){
    g.fillStyle='rgba(45,36,29,'+a+')';g.beginPath();g.ellipse(x,y,rx,ry,-.10,0,Math.PI*2);g.fill();g.strokeStyle='rgba(215,210,184,.25)';g.lineWidth=.8;g.stroke();
   }
   for(const [x,y,angle] of [[909,551,-.6],[884,565,-.8],[855,548,-.8],[827,562,-.7]]){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(1,.56);g.fillStyle='rgba(50,39,30,.70)';g.beginPath();g.ellipse(0,0,4.5,10,0,0,Math.PI*2);g.ellipse(0,9,3.2,5,0,0,Math.PI*2);g.fill();g.restore();
   }
   g.restore();
  }
  return Object.freeze({paint,layers:()=>[water,bag,towel]});
 }
 root.DungeonLifeTracesV1=Object.freeze({sample,washroom,washroomState,mountEntry});
})(window);