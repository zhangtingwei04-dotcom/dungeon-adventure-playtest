(() => {
 'use strict';
 const OPEN=420,LAST_SEATING=1170,CLOSE=1200;
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const hash=(x)=>{x^=x>>>16;x=Math.imul(x,0x21f0aaad);x^=x>>>15;x=Math.imul(x,0x735a2d97);return (x^(x>>>15))>>>0;};
 function guestsAt(seed,minutes,reservation={}){
  const day=Math.floor(minutes/1440),t=((minutes%1440)+1440)%1440;
  if(t<OPEN||t>=CLOSE)return [];
  const guests=[];
  for(let table=0;table<5;table++){
   if(table===4&&(reservation.seated||(minutes>=reservation.from&&minutes<reservation.until)))continue;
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
 function untilPartyLeaves(seed,minute){
  const current=guestsAt(seed,minute).filter(g=>g.table===4);
  return current.length?Math.floor(minute/1440)*1440+current[0].end:minute;
 }
 if(typeof module==='object'&&module.exports){module.exports={guestsAt,untilPartyLeaves};return;}
 const scene=document.querySelector('#scene'), g=scene.getContext('2d'),input=document.querySelector('#time'),summary=document.querySelector('#summary');
 const W=1672,H=941,params=new URLSearchParams(location.search);
 const n=(name,defaultValue)=>params.has(name)&&/^\d+$/.test(params.get(name))?Number(params.get(name)):defaultValue;
 const seatButton=document.querySelector('#seat');
 let seed=n('seed',936)>>>0,minute=clamp(n('time',752),405,1230),ready=false;
 const claim={seated:params.get('seated')==='1'&&minute>=OPEN&&minute<CLOSE,from:n('from',0),until:n('until',0)};
 let clearing=null;
 const stem=new URL('./',document.currentScript.src);
 const image=(name)=>{const im=new Image();im.src=new URL(name,stem).href;return im;};
 const bg=image('five-room.webp'),sheet=image('reference-seats.webp'),player=image('five-player.webp'),restingGuest=image('near-right-resting.webp');
 // Seat pivots measured on the actual five-table empty plate (continuously aligned to the seat).
 const seats=[
  [{x:222,y:519,h:198,faces:1,pose:[0,3]},{x:391,y:513,h:198,faces:-1,pose:[2,1]}],
  [{x:1246,y:508,h:190,faces:1,pose:[1,2]},{x:1412,y:514,h:190,faces:-1,pose:[3,0]}],
  [{x:165,y:736,h:338,faces:1,pose:[0,3]},{x:447,y:741,h:337,faces:-1,pose:[3,0]}],
  [{x:1240,y:768,h:386,faces:1,pose:[1,2]},{x:1520,y:750,h:413,faces:-1,pose:[0,3]}],
  [{x:865,y:616,h:245,faces:1,pose:[2,1]},{x:1025,y:600,h:237,faces:-1,pose:[3,0]}]
 ];
 const places=[
  [[266,474],[341,472]], [[1281,466],[1370,467]], [[228,658],[390,657]], [[1300,660],[1453,672]], [[909,550],[994,549]]
 ];
 // Opaque surfaces interpolated in canvas coordinates, restored from the unchanged room art.
 const paths=[
  'M235 475 C237 457 369 455 378 470 L378 478 C363 492 252 492 236 482 Z M294 485 L317 485 L316 544 L330 562 L328 572 L306 563 L282 572 L280 562 L294 545 Z M291 451 L299 445 L312 446 L318 461 L306 473 L295 468 Z',
  'M1258 471 C1250 454 1387 448 1394 467 L1392 474 C1372 485 1276 485 1259 476 Z M1317 478 L1337 478 L1337 540 L1351 562 L1343 575 L1329 565 L1305 574 L1301 566 L1316 542 Z M1311 438 L1319 431 L1329 432 L1337 449 L1332 461 L1314 461 Z',
  'M173 654 C173 634 235 624 304 624 C365 624 437 635 441 650 L440 668 C423 686 357 693 304 693 C252 692 191 687 173 668 Z M293 690 L320 690 L320 805 L340 845 L368 865 L380 876 L369 886 L354 883 L327 868 L307 861 L284 866 L259 886 L244 881 L246 868 L272 850 L287 829 L291 779 Z M291 604 L303 595 L319 597 L333 612 L330 635 L320 649 L300 650 L291 642 Z',
  'M1238 654 C1240 635 1307 625 1380 625 C1445 625 1506 638 1514 653 L1513 673 C1497 690 1438 700 1378 700 C1326 698 1254 688 1239 675 Z M1369 698 L1398 698 L1397 808 L1411 843 L1437 865 L1465 879 L1463 895 L1454 898 L1417 879 L1384 866 L1359 875 L1333 894 L1315 889 L1314 875 L1351 845 L1366 816 Z M1367 611 L1379 603 L1395 605 L1405 619 L1401 645 L1391 655 L1370 654 L1360 642 Z',
  'M862 547 C873 524 1016 523 1036 546 L1037 555 C1022 573 879 575 862 558 Z M941 569 L966 568 L965 647 L974 676 L996 688 L1000 700 L988 704 L968 692 L950 687 L930 693 L915 704 L907 698 L911 688 L933 673 L941 650 Z'
 ].map(d=>new Path2D(d));
 // The near rail of chairs with their backs toward the camera goes in FRONT of the sitting figure.
 const nearRails={
  30:new Path2D('M1168 788 C1171 738 1163 709 1144 678 C1128 653 1133 635 1149 633 C1172 628 1198 643 1214 670 C1227 693 1227 722 1226 750 L1226 792 M1175 787 C1174 738 1164 710 1148 680 C1136 654 1144 642 1156 643 C1179 643 1202 671 1203 711 L1204 792'),
  40:new Path2D('M813 628 C810 591 783 553 791 532 C797 511 821 519 835 533 C850 547 852 567 851 593 L851 631 M818 626 C815 588 791 552 800 536 C805 527 819 536 827 546 C837 560 838 583 836 625')
 };
 const railWidths={30:6.8,40:5.8},railLayer=document.createElement('canvas');
 railLayer.width=W;railLayer.height=H;
 const rail=railLayer.getContext('2d');rail.lineCap='round';rail.lineJoin='round';
 function restoreRail(table,chair){
  const key=table*10+chair,path=nearRails[key];if(!path)return;
  rail.globalCompositeOperation='source-over';rail.clearRect(0,0,W,H);
  rail.lineWidth=railWidths[key];rail.stroke(path);
  rail.globalCompositeOperation='source-in';rail.drawImage(bg,0,0,W,H);
  g.drawImage(railLayer,0,0);
 }
 // One independently authored cutout per seat. No mirroring, re-coloring or substitution on this batch.
 const pivots=[[0,0,187,350,0.18,0.69,1,0,1,1.0],[230,0,212,350,0.83,0.672,1,0,1,1.0],[460,0,180,350,0.177,0.675,1,0,1,1.02],[690,0,207,350,0.839,0.673,1,1,1,1.0],[920,0,183,350,0.209,0.68,1,-1,2,1.01],[0,360,193,350,0.827,0.672,1,2,1,1.02],[230,360,192,350,0.182,0.698,1,0,1,1.01],[460,360,186,350,0.823,0.667,1,1,0,1.0],[690,360,183,350,0.205,0.702,1,0,1,0.99],[920,360,178,350,0.797,0.686,1,0,1,1.0]];
 const ellipse=(x,y,rx,ry,color)=>{g.fillStyle=color;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();};
 function paintGuest(entry,shadow=true){
  const {x,y,h,faces}=seats[entry.table][entry.chair];
  const rightFront=entry.table===3&&entry.chair===1&&!entry.player;
  const pivot=rightFront?[0,0,restingGuest.width,restingGuest.height,.755,.633]:entry.player?[0,0,player.width,player.height,.286,.676]:pivots[entry.table*2+entry.chair];
  const [sx,sy,sw,sh,px,py,direction=1,dx=0,dy=0,hm=1]=pivot;
  const scale=h*hm/sh;
  g.save();g.globalAlpha=entry.opacity;
  if(shadow)ellipse(x+dx+faces*h*.215,y+dy+h*hm*(1-py),h*.105,h*.016,'rgba(32,20,14,.20)');
  g.translate(x+dx,y+dy);g.scale((entry.player?faces:direction)*scale,scale);
  if(entry.player)g.filter='brightness(.89) saturate(.67)';
  const source=rightFront?restingGuest:entry.player?player:sheet;
  if(entry.player||rightFront)g.drawImage(source,-source.width*px,-source.height*py);
  else g.drawImage(source,sx,sy,sw,sh,-sw*px,-sh*py,sw,sh);
  g.restore();
 }
 // A contact pass is clipped to the tabletop; knees and lap hands are never in this pass.
 const frontSurface=new Path2D('M1238 654 C1240 635 1307 625 1380 625 C1445 625 1506 638 1514 653 C1506 673 1445 684 1378 685 C1315 684 1250 673 1238 659 Z');
 const restingArms={
  6:new Path2D('M1305 626 L1344 625 L1356 650 L1350 674 L1336 680 L1312 669 L1310 649 Z'),
  7:new Path2D('M1370 614 L1500 614 L1514 628 L1511 651 L1498 672 L1469 670 L1456 667 L1410 666 L1371 664 L1368 648 Z')
 };
 const frontVase=new Path2D('M1365 611 L1379 603 L1395 605 L1405 619 L1401 645 L1392 655 L1370 654 L1361 642 Z');
 const heldContacts={
  0:{kind:'lifted-cup',x:269,y:430,angle:-.17,scale:.79},
  8:{kind:'spoon',x:916,y:531,angle:-.94,scale:.66},
  9:{kind:'spoon',x:956,y:518,angle:-2.49,scale:.73}
 };
 function drawCup(x,y,size,tea,tilt=0){
  g.save();g.translate(x,y);g.rotate(tilt);g.scale(size,size);
  g.strokeStyle='#cbb99e';g.lineWidth=1.85;g.beginPath();g.ellipse(5.9,.5,3.2,2.4,0,0,Math.PI*2);g.stroke();
  const glaze=g.createLinearGradient(-6,0,6,0);glaze.addColorStop(0,'#b49a7b');glaze.addColorStop(.44,'#ead8b8');glaze.addColorStop(1,'#d9c6a4');
  g.fillStyle=glaze;g.beginPath();g.moveTo(-6,-2.5);g.lineTo(6,-2.5);g.quadraticCurveTo(5.6,6.7,0,6.5);g.quadraticCurveTo(-5.5,6.7,-6,-2.5);g.fill();
  ellipse(0,-2.5,6,2.7,'#eddec2');ellipse(.1,-2.3,4.8,1.82,tea?'#986137':'#54331c');g.restore();
 }
 function drawHeld(person){
  if(!person.food||person.player)return false;
  const k=person.table*2+person.chair,p=heldContacts[k];
  if(!p)return false;
  g.save();g.globalAlpha=person.opacity;
  if(p.kind==='lifted-cup'){
   drawCup(p.x,p.y,p.scale,true,p.angle);
   // Let the fingers occlude the handle edge so the cup is held, not glued in front.
   g.beginPath();g.ellipse(p.x-2,p.y+4,3,3,0,0,Math.PI*2);g.clip();paintGuest(person,false);
  }else{
   g.translate(p.x,p.y);g.rotate(p.angle);g.scale(p.scale,p.scale);
   g.strokeStyle='#6d6c62';g.lineWidth=2.6;g.lineCap='round';
   g.beginPath();g.moveTo(1,0);g.lineTo(15,0);g.stroke();
   g.strokeStyle='#cdc5ac';g.lineWidth=1.1;g.beginPath();g.moveTo(1.6,-.3);g.lineTo(15.5,-.3);g.stroke();
   ellipse(17.5,0,4.1,2.45,'#a99f83');ellipse(17.7,-.42,3.1,1.37,'#d7c99f');
  }
  g.restore();return true;
 }
 function drawRestingArm(person){
  if(person.player)return;
  const path=restingArms[person.table*2+person.chair];if(!path)return;
  g.save();g.clip(frontSurface);g.clip(path);paintGuest(person,false);g.restore();
 }
 function paintMeal(x,y,person){
  const size=person.table===4?.75:person.table>=2?1:.52,tea=person.meal%2===1;
  g.save();g.translate(x,y);g.scale(size,size);g.globalAlpha=person.opacity;
  ellipse(1,3,20,7,'rgba(53,32,20,.28)');ellipse(0,0,19,7,'#bcb1a0');ellipse(0,-1,18,6.3,'#e5ddc3');ellipse(0,-1,13.3,4.7,'#ccc0a2');
  if(person.table===4){
   ellipse(0,-1,13.5,5.9,'#d8c7a3');ellipse(0,-2.5,10.8,4.2,'#b67441');
   ellipse(0,-3.4,9.6,3.2,'#c9955d');
   for(const [x,y] of [[-4,-4],[2,-3],[5,-4]])ellipse(x,y,1.35,.72,'#77915b');
  }else if(person.meal>=2){
   ellipse(0,-1,9.7,4.8,'#ab6938');ellipse(0,-2,8.9,4,'#d39557');ellipse(1,-3,6.8,2.7,'#af5139');
   for(let i=0;i<4;i++)ellipse(i*2.9-3,-4+(i%2)*2,.8,.65,'#b66b4b');
  }else{
   g.fillStyle='#c38445';g.beginPath();g.moveTo(-9.6,1.5);g.bezierCurveTo(-12,-6,-4,-10,4,-7);g.bezierCurveTo(10,-7,13,-3,9.6,1.4);g.bezierCurveTo(7,2.8,6,-1,3.5,-1);g.bezierCurveTo(-1,-3,-5.7,-1.1,-9.6,1.5);g.fill();
   g.strokeStyle='#efa95f';g.lineWidth=1.1;
   for(const dx of [-4,0,4]){g.beginPath();g.moveTo(dx,-7);g.quadraticCurveTo(dx+2,-5,dx+1,-2.4);g.stroke();}
  }
  const cupX=person.chair===0?-20:20,cupY=person.table===3&&person.chair===1?-3:-19;
  ellipse(cupX,cupY+5,9,4,'#6d533b70');ellipse(cupX,cupY+4,9,3.9,'#e6d5b9');
  if(!(person.table===0&&person.chair===0))drawCup(cupX,cupY,1,tea);
  g.restore();
 }
 function render(now=performance.now()){
  if(!ready)return;
  const guests=guestsAt(seed,minute,claim),progress=clearing?clamp((now-clearing.at)/420):0;
  const visible=clearing?[...guests,...clearing.party.map(p=>({...p,opacity:p.opacity*(1-progress)}))]:guests.slice();
  if(claim.seated&&!clearing)visible.push({table:4,chair:0,type:0,tonal:1,opacity:1,player:true,food:false});
  g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0,W,H);
  // Distant parties first, then the shared table, then the foreground pairs.
  for(const table of [0,1,4,2,3]){
   const people=visible.filter(p=>p.table===table);
   if(!people.length)continue;
   people.sort((a,b)=>seats[table][a.chair].y-seats[table][b.chair].y).forEach(paintGuest);
   g.save();g.clip(paths[table]);g.drawImage(bg,0,0,W,H);g.restore();
   people.forEach(p=>{if(p.food)paintMeal(...places[p.table][p.chair],p);});
   people.forEach(drawRestingArm);
   if(table===3){g.save();g.clip(frontVase);g.drawImage(bg,0,0,W,H);g.restore();}
   people.forEach(drawHeld);
   people.forEach(p=>restoreRail(table,p.chair));
  }
  if(minute>=LAST_SEATING){
   const fade=clamp((minute-LAST_SEATING)/(CLOSE-LAST_SEATING));
   g.fillStyle='rgba(13,18,34,'+(.44*fade)+')';g.fillRect(0,0,W,H);
  }
  const time=[Math.floor(minute/60),minute%60].map(v=>String(v).padStart(2,'0')).join(':');
  const status=minute>=CLOSE?'已打烊':minute<OPEN?'尚未營業':guests.length+' 位顧客';
  summary.textContent=time+' · '+status+(clearing?' · 第五桌正在讓座':claim.seated?' · 玩家已入座':'');
  scene.dataset.occupants=String(guests.length);scene.dataset.orders=String(guests.filter(p=>p.food).length);
  scene.dataset.heldProps=visible.filter(p=>p.food&&!p.player&&heldContacts[p.table*2+p.chair]).length;
  scene.dataset.restingArms=visible.filter(p=>!p.player&&restingArms[p.table*2+p.chair]).length;
  scene.dataset.fifthGuests=String(guests.filter(p=>p.table===4).length);
  scene.dataset.fifthOrders=String(guests.filter(p=>p.table===4&&p.food).length);
  scene.dataset.poseSlots=visible.filter(p=>!p.player).map(p=>p.table*2+p.chair).join(',');
  scene.dataset.seated=String(claim.seated&&!clearing);
  scene.dataset.signature=guests.map(p=>[p.table,p.chair,p.start,p.type,p.meal].join(':')).join('|');
  scene.dataset.otherTables=guests.filter(p=>p.table!==4).map(p=>[p.table,p.chair,p.start,p.type,p.meal,+p.food].join(':')).join('|');
  seatButton.textContent=claim.seated?'玩家離席':'坐第五桌';
  seatButton.disabled=!!clearing||minute<OPEN||minute>=CLOSE;
  input.value=minute;
 }
 function sync(){
  const url=new URL(location.href);url.searchParams.set('seed',seed);url.searchParams.set('time',minute);
  for(const [key,value] of Object.entries(claim)) {
   if(value)url.searchParams.set(key,Number(value));else url.searchParams.delete(key);
  }
  history.replaceState(null,'',url);render();
 }
 function setTime(t){
  clearing=null;minute=t;
  if(minute<OPEN||minute>=CLOSE)claim.seated=false;
  sync();
 }
 function seat(){
  if(!ready||clearing||minute<OPEN||minute>=CLOSE)return;
  if(claim.seated){
   claim.seated=false;claim.from=minute;claim.until=untilPartyLeaves(seed,minute);
   sync();return;
  }
  const party=guestsAt(seed,minute,claim).filter(p=>p.table===4);
  claim.seated=true;
  if(party.length&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const fade={party,at:performance.now()};clearing=fade;sync();
   const tick=(now)=>{if(clearing!==fade)return;if(now-fade.at>=420){clearing=null;sync();return;}render(now);requestAnimationFrame(tick);};
   requestAnimationFrame(tick);
  }else sync();
 }
 document.querySelectorAll('button[data-time]').forEach(b=>{b.onclick=()=>setTime(Number(b.dataset.time));});
 input.oninput=()=>setTime(Number(input.value));
 seatButton.onclick=seat;
 document.querySelector('#full').onclick=()=>{seed=19;claim.seated=false;claim.from=claim.until=0;setTime(811);};
 document.querySelector('#shuffle').onclick=()=>{clearing=null;seed=hash(seed+1)>>>0;claim.from=claim.until=0;sync();};
 Promise.all([bg,sheet,player,restingGuest].map(im=>im.decode())).then(()=>{ready=true;sync();},()=>{summary.textContent='素材載入失敗';});
})();
