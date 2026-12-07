(() => {
 'use strict';
 const OPEN=420,LAST_SEATING=1170,CLOSE=1200;
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const hash=(x)=>{x^=x>>>16;x=Math.imul(x,0x21f0aaad);x^=x>>>15;x=Math.imul(x,0x735a2d97);return (x^(x>>>15))>>>0;};
 function guestsAt(seed,minutes){
  const day=Math.floor(minutes/1440),t=((minutes%1440)+1440)%1440;
  if(t<OPEN||t>=CLOSE)return [];
  const guests=[];
  for(let table=0;table<4;table++){
   let s=hash((seed>>>0)^Math.imul(day+19,0x4adf1)^Math.imul(table+2,0x9e3779b9));
   const rand=(n)=>(s=hash(s+0x85ebca6b))%n;
   let start=OPEN+5+rand(42);
   while(start<LAST_SEATING&&start<=t){
    const end=Math.min(CLOSE,start+29+rand(41));
    const paired=rand(100)<(start>=680&&start<850?60:43),first=rand(2),type=rand(2);
    const entries=[first,...(paired?[1-first]:[])].map((chair,i)=>({
     table,chair,type:(type+i)%2,tonal:rand(3),meal:rand(4),served:start+3+rand(6),start,end
    }));
    if(t<end)guests.push(...entries.map(o=>({...o,food:t>=o.served,opacity:clamp((t-o.start+1)/3)*clamp((o.end-t)/4)})));
    start=end+12+rand(58);
   }
  }
  return guests;
 }
 if(typeof module==='object'&&module.exports){module.exports={guestsAt};return;}
 const scene=document.querySelector('#scene'), g=scene.getContext('2d'),input=document.querySelector('#time'),summary=document.querySelector('#summary');
 const W=1672,H=941,params=new URLSearchParams(location.search);
 const n=(name,defaultValue)=>params.has(name)&&/^\d+$/.test(params.get(name))?Number(params.get(name)):defaultValue;
 let seed=n('seed',917)>>>0,minute=clamp(n('time',752),405,1230),ready=false;
 const stem=new URL('./',document.currentScript.src);
 const image=(name)=>{const im=new Image();im.src=new URL(name,stem).href;return im;};
 const bg=image('room.webp'),sprites=[image('guest-m.webp'),image('guest-f.webp')], masks=image('table-masks.webp');
 // Seat coordinates are in the unlocked source image. Sprite pivot records follow individual hips.
 const seats=[
  [{x:237,y:498,h:169},{x:361,y:495,h:163}],
  [{x:1220,y:495,h:167},{x:1337,y:494,h:163}],
  [{x:167,y:698,h:354},{x:412,y:697,h:348}],
  [{x:1260,y:696,h:353},{x:1517,y:698,h:353}]
 ];
 const places=[
  [[269,457],[334,458]],[[1241,449],[1316,450]],[[213,633],[372,631]],[[1301,631],[1464,631]]
 ];
 const pivots=[
  /* pivots */ {x:.229,y:.685,height:1},{x:.242,y:.67,height:.98}
 ];
 const ellipse=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();};
 function paintGuest(entry){
  const {x,y,h}=seats[entry.table][entry.chair],img=sprites[entry.type],pivot=pivots[entry.type];
  const s=(h*pivot.height)/img.height,dir=entry.chair===0?1:-1;
  g.save();g.globalAlpha=entry.opacity;
  ellipse(x+dir*h*.38,y+h*.312,h*.159,h*.032,'rgba(31,20,15,.24)');
  g.translate(x,y);g.scale(dir*s,s);
  g.filter=['brightness(.86) saturate(.76)','brightness(.92) saturate(.80)','brightness(.78) saturate(.73)'][entry.tonal];
  g.drawImage(img,-img.width*pivot.x,-img.height*pivot.y);g.restore();
 }
 function paintMeal(x,y,person){
  const size=person.table>=2?1:.52,tea=person.meal%2===1;
  g.save();g.translate(x,y);g.scale(size,size);g.globalAlpha=person.opacity;
  ellipse(1,3,20,7,'rgba(53,32,20,.28)');ellipse(0,0,19,7,'#bcb1a0');ellipse(0,-1,18,6.3,'#e5ddc3');ellipse(0,-1,13.3,4.7,'#ccc0a2');
  if(person.meal>=2){
   ellipse(0,-1,9.7,4.8,'#ab6938');ellipse(0,-2,8.9,4,'#d39557');ellipse(1,-3,6.8,2.7,'#af5139');
   for(let i=0;i<4;i++)ellipse(i*2.9-3,-4+(i%2)*2,.8,.65,'#b66b4b');
  }else{
   g.fillStyle='#c38445';g.beginPath();g.moveTo(-9.6,1.5);g.bezierCurveTo(-12,-6,-4,-10,4,-7);g.bezierCurveTo(10,-7,13,-3,9.6,1.4);g.bezierCurveTo(7,2.8,6,-1,3.5,-1);g.bezierCurveTo(-1,-3,-5.7,-1.1,-9.6,1.5);g.fill();
   g.strokeStyle='#efa95f';g.lineWidth=1.1;
   for(const dx of [-4,0,4]){g.beginPath();g.moveTo(dx,-7);g.quadraticCurveTo(dx+2,-5,dx+1,-2.4);g.stroke();}
  }
  const cupX=person.chair===0?-20:20;
  ellipse(cupX,-14,9,4,'#6d533b70');ellipse(cupX,-15,9,3.9,'#e6d5b9');g.strokeStyle='#d2c4a7';g.lineWidth=1.7;g.beginPath();g.ellipse(cupX+6.2,-20,3.4,2.2,0,0,Math.PI*2);g.stroke();
  g.fillStyle='#d6c7a9';g.beginPath();g.moveTo(cupX-6,-22);g.lineTo(cupX+6,-22);g.quadraticCurveTo(cupX+5,-12.5,cupX,-13.6);g.quadraticCurveTo(cupX-5,-13.5,cupX-6,-22);g.fill();ellipse(cupX,-22,6,3,'#efe0c3');ellipse(cupX,-22,4.85,2.25,tea?'#9a5a2b':'#4b2916');
  g.restore();
 }
 function render(){
  if(!ready)return;
  const guests=guestsAt(seed,minute);
  g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0,W,H);
  guests.sort((a,b)=>a.table-b.table||a.chair-b.chair).forEach(paintGuest);
  g.drawImage(masks,0,0,W,H);
  guests.forEach(p=>{if(p.food)paintMeal(...places[p.table][p.chair],p);});
  if(minute>=LAST_SEATING){
   const fade=clamp((minute-LAST_SEATING)/(CLOSE-LAST_SEATING));
   g.fillStyle='rgba(13,18,34,'+(.44*fade)+')';g.fillRect(0,0,W,H);
  }
  const time=[Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');
  summary.textContent=time+' · '+(minute>=CLOSE?'已打烊':minute<OPEN?'尚未營業':guests.length+' 位顧客');
  scene.dataset.occupants=String(guests.length);scene.dataset.orders=String(guests.filter(p=>p.food).length);
  scene.dataset.signature=guests.map(p=>[p.table,p.chair,p.start,p.type,p.meal].join(':')).join('|');
  input.value=minute;
 }
 function sync(){
  const url=new URL(location.href);url.searchParams.set('seed',seed);url.searchParams.set('time',minute);
  history.replaceState(null,'',url);render();
 }
 document.querySelectorAll('button[data-time]').forEach(b=>{b.onclick=()=>{minute=Number(b.dataset.time);sync();};});
 input.oninput=()=>{minute=Number(input.value);sync();};
 document.querySelector('#shuffle').onclick=()=>{seed=hash(seed+1)>>>0;sync();};
 Promise.all([bg,...sprites,masks].map(im=>im.decode())).then(()=>{ready=true;sync();},()=>{summary.textContent='素材載入失敗';});
})();
