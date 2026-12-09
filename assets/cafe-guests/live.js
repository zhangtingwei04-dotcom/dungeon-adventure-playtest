(() => {
 'use strict';
 const OPEN=420,LAST_SEATING=1170,CLOSE=1200,CLEAR_MINUTES=2;
 const ARRIVAL_MS=1000,ARRIVAL_ALPHA=.32;
 const DISH_FADE_MS=230,GUEST_DELAY_MS=380,GUEST_FADE_MS=520,EXIT_MS=GUEST_DELAY_MS+GUEST_FADE_MS;
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const hash=(x)=>{x^=x>>>16;x=Math.imul(x,0x21f0aaad);x^=x>>>15;x=Math.imul(x,0x735a2d97);return (x^(x>>>15))>>>0;};
 const posesB={"4":{"file":"B-front_left.webp","x":72,"y":500},"1":{"file":"B-rear_left.webp","x":321,"y":366},"9":{"file":"B-center.webp","x":945,"y":416},"3":{"file":"B-rear_right.webp","x":1331,"y":367},"7":{"file":"B-front_right.webp","x":1398,"y":500}};
 function guestsAt(seed,minutes,reservation={}){
  const day=Math.floor(minutes/1440),t=((minutes%1440)+1440)%1440;
  if(t<OPEN||t>=CLOSE)return [];
  const guests=[];
  for(let table=0;table<5;table++){
   if(table===4&&(reservation.seated||(minutes>=reservation.from&&minutes<reservation.until)))continue;
   let s=hash((seed>>>0)^Math.imul(day+19,0x4adf1)^Math.imul(table+2,0x9e3779b9));
   const rand=(n)=>(s=hash(s+0x85ebca6b))%n;
   let start=OPEN+5+rand(42);
   // Each table has its own turnover clock and starting party size.
   let paired=(hash(s^0x63d83595)&1)===1;
   while(start<LAST_SEATING&&start<=t){
    const end=Math.min(CLOSE,start+29+rand(41));
    const first=rand(2),type=rand(2);
    const entries=[first,...(paired?[1-first]:[])].map((chair,i)=>({
     table,chair,type:(type+i)%2,tonal:rand(3),meal:rand(4),served:start+3+rand(6),start,end
    }));
    if(t<end)guests.push(...entries.map(o=>table===3
      ? {...o,chair:paired?o.chair:1,variant:paired?'A':'B',
         guestId:paired?(o.chair===0?'front-right-original-woman':'front-right-original-man'):'front-right-rust-vest',
         partyKind:paired?'couple':'solo',food:t>=o.served,opacity:1}
      : {...o,variant:posesB[o.table*2+o.chair]&&hash((seed>>>0)^Math.imul(day+7,39607)^Math.imul(o.table+1,65537)^o.start)%100<53?'B':'A',food:t>=o.served,opacity:1}));
    start=end+12+rand(58);
    paired=!paired;
   }
  }
  return guests.map(p=>({...p,dishOpacity:p.food?p.opacity:0}));
 }
 function untilPartyLeaves(seed,minute){
  const current=guestsAt(seed,minute).filter(g=>g.table===4);
  return current.length?Math.floor(minute/1440)*1440+current[0].end:minute;
 }
 // Wait up to five in-game minutes, stopping at the first visible café event.
 function waitMinutes(a){
  if(!inside(a)||renderer?.busy())return 0;
  const minute=a.worldMinutes,claim=a.flags.cafeInteriorV1;
  const key=t=>guestsAt(a.seed,t,claim).map(p=>[p.table,p.chair,p.start,+p.food].join(':')).join(',');
  const now=key(minute);
  for(let n=1;n<=5;n++){
   if((minute+n)%1440>=CLOSE||key(minute+n)!==now)return n;
  }
  return 5;
 }
 const assetRoot=new URL('./',document.currentScript.src);
 const open=a=>a.worldMinutes%1440>=OPEN&&a.worldMinutes%1440<CLOSE;
 const inside=a=>a.scene==='rental-cafe'&&open(a)&&a.flags.cafeInteriorV1?.day===Math.floor(a.worldMinutes/1440);
 function update(a,stage){
  if(!inside(a)){if(renderer)renderer.hide();return;}
  if(!renderer)renderer=mount(stage);
  renderer.set(a);
 }
 function toggle(a){
  if(!inside(a)||renderer?.busy())return;
  const c=a.flags.cafeInteriorV1,m=a.worldMinutes;
  if(c.seated){c.seated=false;c.from=m;c.until=untilPartyLeaves(a.seed,m);}
  else {if(renderer)renderer.fade(a);c.seated=true;}
 }
 let renderer;
 function mount(stage){
 const scene=document.createElement('canvas'),W=1672,H=941;
 scene.width=W;scene.height=H;scene.id='cafeInteriorLive';
 scene.hidden=true;
 scene.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:3;pointer-events:none;background:#302316';
 scene.setAttribute('role','img');scene.setAttribute('aria-label','咖啡廳室內');
 stage.appendChild(scene);
 const g=scene.getContext('2d'),image=name=>{const i=new Image();i.src=new URL(name,assetRoot).href;return i;};
 const bg=image('live-room.webp'),sheet=image('reference-seats.webp'),restingGuest=image('near-right-resting.webp');
 const second=Object.fromEntries(Object.entries(posesB).map(([slot,m])=>[slot,{...m,image:image(m.file)}]));
 let seed=0,minute=0,claim={},ready=false,clearing=null,wanted=false;
 let staff=null,serviceEpisode=null,witness=null,arrival=null;
 function startArrival(parties){
  if(!parties.length)return;
  const a={at:performance.now(),parties:new Set(parties.map(p=>partyKey(p)))};
  arrival=a;
  const paint=now=>{
   if(!wanted||arrival!==a)return;
   if(now-a.at>=ARRIVAL_MS||reduced()){arrival=null;render(now);return;}
   render(now);requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
 }
 const partyKey=p=>p.table+':'+p.start;
 const staffReady=(window.DungeonCafeStaffV1?.create(g,bg)??Promise.resolve(null)).then(paint=>{staff=paint;})
  .catch(error=>console.error('Café service art',error));
 const smooth=(a,b,n)=>{const q=clamp((n-a)/(b-a));return q*q*(3-2*q);};
 function startService(kind,party){
  const r={kind,party,table:party[0].table,at:performance.now(),duration:kind==='serve'?2960:3830};serviceEpisode=r;
  const loop=now=>{
   if(!wanted||serviceEpisode!==r)return;
   if(now-r.at>=r.duration){serviceEpisode=null;render(now);return;}
   render(now);requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
 }
 // Seat pivots measured on the actual five-table empty plate (continuously aligned to the seat).
 const seats=[
  [{x:217,y:518,h:195,faces:1,pose:[0,3]},{x:389,y:510,h:198,faces:-1,pose:[2,1]}],
  [{x:1249,y:505,h:189,faces:1,pose:[1,2]},{x:1410,y:513,h:201,faces:-1,pose:[3,0]}],
  [{x:165,y:736,h:338,faces:1,pose:[0,3]},{x:455,y:741,h:333,faces:-1,pose:[3,0]}],
  [{x:1226,y:773,h:390,faces:1,pose:[1,2]},{x:1545,y:748,h:410,faces:-1,pose:[0,3]}],
  [{x:850,y:609,h:254,faces:1,pose:[2,1]},{x:1046,y:607,h:257,faces:-1,pose:[3,0]}]
 ];
 // Native positions from the 11:47 source, also used in the mixed/solo renderer.
 // The third item is shared. See tools/build-cafe-order-atlas.cjs.
 const mealPositions=[[[255,457,26,23],[319,459,24,22],[283,464,36,20]],[[1283,452,25,26],[1349,449,28,26],[1310,460,36,17]],[[256,641,42,27],[339,642,42,29],[290,662,50,26]],[[1326,647,31,36],[1418,652,48,32],[1355,655,58,33]],[[893,533,39,29],[974,533,40,26],[933,542,46,27]]];
 // Small vertical adjustment to the shared plates only, in scene pixels.
 // The paths clear the old baked plates and their shadows from the reference.
 const raisedPlates={
  0:{dy:-4,grain:[464,479],clear:'M283 477 Q283 471 288 470 Q291 465 301 464 Q311 464 316 471 Q321 472 319 479 Q315 484 300 484 Q286 483 283 477Z'},
  1:{dy:-3,grain:[462,472],clear:'M1309 470 Q1310 465 1316 464 Q1320 460 1328 460 Q1337 460 1342 464 Q1347 467 1346 473 Q1344 478 1328 478 Q1311 478 1309 470Z'},
  2:{dy:-7,grain:[642,672],clear:'M288 678 Q288 671 297 669 Q300 663 312 662 Q321 660 333 666 Q341 670 342 677 Q339 688 316 690 Q293 688 288 678Z'},
  4:{dy:-6,grain:[540,555],clear:'M932 560 Q931 555 937 553 Q942 545 951 545 Q959 541 967 544 Q976 546 979 554 Q983 556 981 563 Q977 570 957 570 Q938 570 932 562Z'}
 };
 // Shared tray and right cup use these anchors for both solo and paired guests.
 const rightFrontOrders={
  1:{dy:-6,grain:[650,675],clear:'M1419 677 Q1418 672 1429 668 L1428 660 Q1427 653 1442 652 Q1453 652 1457 658 Q1466 656 1466 664 Q1464 668 1459 669 Q1467 672 1467 677 Q1463 686 1443 686 Q1423 686 1419 677Z'},
  2:{dy:-6,grain:[652,677],clear:'M1357 677 Q1355 673 1363 669 Q1365 660 1375 660 Q1383 654 1392 659 Q1401 660 1405 668 Q1412 670 1413 677 Q1411 688 1384 689 Q1363 689 1357 677Z'}
 };
 // Opaque surfaces interpolated in canvas coordinates, restored from the unchanged room art.
 const paths=[
  'M235 475 C237 457 369 455 378 470 L378 478 C363 492 252 492 236 482 Z M294 485 L317 485 L316 544 L330 562 L328 572 L306 563 L282 572 L280 562 L294 545 Z',
  'M1258 471 C1250 454 1387 448 1394 467 L1392 474 C1372 485 1276 485 1259 476 Z M1317 478 L1337 478 L1337 540 L1351 562 L1343 575 L1329 565 L1305 574 L1301 566 L1316 542 Z M1311 438 L1319 431 L1329 432 L1337 449 L1332 461 L1314 461 Z',
  'M173 654 C173 634 235 624 304 624 C365 624 437 635 441 650 L440 668 C423 686 357 693 304 693 C252 692 191 687 173 668 Z M293 690 L320 690 L320 805 L340 845 L368 865 L380 876 L369 886 L354 883 L327 868 L307 861 L284 866 L259 886 L244 881 L246 868 L272 850 L287 829 L291 779 Z M291 604 L303 595 L319 597 L333 612 L330 635 L320 649 L300 650 L291 642 Z',
  'M1238 654 C1240 635 1307 625 1380 625 C1445 625 1506 638 1514 653 L1513 673 C1497 690 1438 700 1378 700 C1326 698 1254 688 1239 675 Z M1371 690 L1406 690 Q1408 699 1402 707 L1400 721 Q1407 728 1400 738 L1403 798 Q1408 807 1402 816 L1401 825 Q1406 830 1405 839 Q1421 843 1430 856 Q1439 869 1452 874 Q1467 870 1470 883 Q1474 898 1458 895 Q1437 890 1422 880 Q1406 870 1390 874 Q1369 873 1351 884 Q1337 894 1324 896 Q1315 894 1315 884 Q1316 874 1328 875 Q1343 875 1352 861 Q1361 844 1375 840 L1378 828 L1383 822 L1378 817 Q1373 813 1379 803 L1380 739 Q1372 732 1379 722 L1379 709 Q1373 707 1371 700 Z M1367 611 L1379 603 L1395 605 L1405 619 L1401 645 L1391 655 L1370 654 L1360 642 Z',
  'M855 548 C859 534 895 526 947 526 C992 526 1033 533 1038 546 C1040 553 1027 560 1011 564 C994 569 969 571 947 571 C907 571 865 567 855 555 Z M935 568 L969 568 Q965 577 957 580 L955 593 Q962 596 956 604 L958 642 Q963 648 956 654 L957 659 Q961 663 959 671 Q970 672 979 683 Q983 689 992 686 Q1001 685 1000 693 Q998 701 989 699 Q979 696 969 689 Q961 682 949 682 Q935 682 925 690 Q917 697 909 698 Q901 696 904 691 Q908 685 915 688 Q920 687 925 680 Q933 673 943 670 L943 661 L946 656 Q937 651 941 646 L944 605 Q937 601 943 596 L943 581 Q937 577 935 568 Z'
 ].map(d=>new Path2D(d));
 // The near rail of chairs with their backs toward the camera goes in FRONT of the sitting figure.
 const nearRails={
  30:new Path2D('M1175 782 C1175 746 1168 721 1152 696 C1138 675 1126 657 1138 649 C1152 636 1184 643 1207 660 C1225 674 1231 689 1232 713 L1231 781 M1182 786 C1182 742 1172 716 1158 696 C1144 674 1137 660 1148 655 C1161 647 1187 653 1201 668 C1210 680 1211 698 1210 719 L1210 785'),
  40:new Path2D('M829 608 C824 572 799 542 796 525 C792 510 804 504 825 509 C847 514 861 531 862 550 L861 608 M834 608 C831 575 808 542 805 528 C799 514 816 510 831 517 C847 524 852 541 851 560 L851 612')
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
 // Adjust only trouser fall and boot placement for the two affected seats.
 // Foot rows translate as a rigid block; the contact seat, torso and hands are unchanged.
 const footEdits={7:{cut:779,end:861,dx:37,dy:0}};
 const footCache=new Map();
 function footAdjusted(key, source, sx,sy,sw,sh, left,top,dw,dh){
  if(footCache.has(key))return footCache.get(key);
  const edit=footEdits[key], pad=Math.ceil(Math.max(Math.abs(edit.dx),Math.abs(edit.dy)))+8;
  const canvas=document.createElement('canvas');
  canvas.width=Math.ceil(dw)+pad*2;canvas.height=Math.ceil(dh)+pad*2;
  const raw=document.createElement('canvas');raw.width=Math.ceil(dw);raw.height=Math.ceil(dh);
  raw.getContext('2d').drawImage(source,sx,sy,sw,sh,0,0,dw,dh);
  const out=canvas.getContext('2d');
  for(let j=0;j<raw.height;j++){
   const f=row=>{const t=clamp((top+row-edit.cut)/(edit.end-edit.cut));return t*t*(3-2*t);};
   const here=f(j), next=f(j+1);
   const xx=pad+edit.dx*here, yy=pad+j+edit.dy*here, hh=1+edit.dy*(next-here)+.15;
   if(key===8&&top+j>=644){
    const t=clamp((top+j-644)/21), amount=t*t*(3-2*t);
    const seam=Math.round(clamp(1-(top+j-644)/18)*8+909-left);
    const split=clamp(seam,1,raw.width-1);
    out.drawImage(raw,0,j,split,1,xx-5*amount,yy,split,hh);
    out.drawImage(raw,split,j,raw.width-split,1,xx+12*amount+split,yy,raw.width-split,hh);
   }else out.drawImage(raw,0,j,raw.width,1,xx,yy,raw.width,hh);
  }
  const result={canvas,x:left-pad,y:top-pad};footCache.set(key,result);return result;
 }
 function paintGuest(entry,shadow=true){
  if(entry.variant==='B'){
   const layer=second[entry.table*2+entry.chair];g.save();g.globalAlpha=entry.opacity;
   g.drawImage(layer.image,layer.x,layer.y);g.restore();return;
  }
  const {x,y,h,faces}=seats[entry.table][entry.chair];
  const rightFront=entry.table===3&&entry.chair===1&&!entry.player;
  const pivot=rightFront?[0,0,restingGuest.width,restingGuest.height,.755,.633]:pivots[entry.table*2+entry.chair];
  const [sx,sy,sw,sh,px,py,direction=1,dx=0,dy=0,hm=1]=pivot;
  const scale=h*hm/sh;
  g.save();g.globalAlpha=entry.opacity;
  const key=entry.table*2+entry.chair, edit=!entry.player&&footEdits[key];
  if(shadow){
   if(edit){
    const contact=key===6?[1379,903,34,5]:key===7?[1504,892,33,5]:[885,691,30,4];
    ellipse(...contact,'rgba(32,20,14,.22)');
   }else ellipse(x+dx+faces*h*.215,y+dy+h*hm*(1-py),h*.105,h*.016,'rgba(32,20,14,.20)');
  }
  const source=rightFront?restingGuest:sheet;
  if((key===6||key===8)&&!entry.player){
   const v=new Path2D();v.rect(0,0,W,H);
   if(key===6)v.addPath(new Path2D('M1260 874 Q1287 874 1304 870 Q1314 868 1328 865 Q1336 869 1337 882 L1336 898 L1261 906 Z'));
   else v.addPath(new Path2D('M845 690 Q858 684 871 683 L884 685 L884 705 L847 705 Z'));
   g.clip(v,'evenodd');
  }
  if(edit){
   const layer=footAdjusted(key,source,sx,sy,sw,sh,x+dx-sw*px*scale,y+dy-sh*py*scale,sw*scale,sh*scale);
   g.drawImage(layer.canvas,layer.x,layer.y);
  }else{
   g.translate(x+dx,y+dy);g.scale(direction*scale,scale);
   if(rightFront)g.drawImage(source,-source.width*px,-source.height*py);
   else g.drawImage(source,sx,sy,sw,sh,-sw*px,-sh*py,sw,sh);
  }
  g.restore();
 }
 // A contact pass is clipped to the tabletop; knees and lap hands are never in this pass.
 const frontSurface=new Path2D('M1238 654 C1240 635 1307 625 1380 625 C1445 625 1506 638 1514 653 C1506 673 1445 684 1378 685 C1315 684 1250 673 1238 659 Z');
 const restingArms={0:new Path2D('M218 443 Q244 442 259 456 L253 473 Q244 482 225 482 L213 477 Z'),1:new Path2D('M310 441 L369 441 L365 465 Q361 474 347 477 L323 478 Q313 477 306 470 Z'),2:new Path2D('M1237 440 L1279 434 Q1291 448 1290 460 L1316 476 Q1295 483 1271 477 L1239 476 Z'),3:new Path2D('M1338 437 L1391 436 Q1408 448 1403 467 L1392 480 Q1372 482 1341 478 Z'),4:new Path2D('M158 609 Q223 605 270 614 L281 630 Q280 649 262 672 Q229 678 196 672 L158 680 Z'),5:new Path2D('M341 603 L464 613 L464 663 Q437 682 401 689 L345 692 L336 682 L379 670 Q362 657 350 638 Z'),6:new Path2D('M1227 618 Q1263 596 1305 600 L1326 618 Q1346 636 1350 650 Q1351 677 1329 682 Q1315 683 1305 669 Q1287 684 1266 697 Q1248 711 1230 716 Z'),7:new Path2D('M1384 598 L1532 601 L1530 638 L1516 651 Q1513 657 1507 661 Q1504 665 1500 664 Q1488 661 1478 659 L1470 658 Q1457 660 1446 660 Q1427 661 1411 659 Q1399 652 1381 651 Z'),8:new Path2D('M840 510 Q898 503 924 512 L926 532 Q917 552 906 562 Q899 569 886 570 L841 571 Z'),9:new Path2D('M944 503 L1075 503 L1071 565 L1050 566 Q1038 564 1030 561 Q1013 559 1000 558 Q994 561 988 559 Q982 555 985 549 Q991 544 999 542 L993 541 Q981 546 971 550 Q961 549 950 542 Z')};
 const nearSkirtShoes=new Path2D('M1329 858 Q1343 849 1359 846 Q1364 846 1368 851 L1368 856 L1373 859 Q1382 865 1395 873 L1405 878 L1411 892 L1336 896 Z');
 const frontVase=new Path2D('M1365 611 L1379 603 L1395 605 L1405 619 L1401 645 L1392 655 L1370 654 L1361 642 Z');
 const fixedOrders=image('approved-orders-1147.png');
 const approvedFull=image('approved-full-1147.webp');
 const approvedLeftSleeve=image('approved-center-left-sleeve.png');
 const loadSleeve=approvedLeftSleeve.decode().catch(e=>console.error('Café approved sleeve',e));
 // Exact texture and alpha from the accepted sleeve trial, in scene coordinates.
 // Paint after the reference panels, so the 11:47 soup never needs to move.
 function drawApprovedLeftSleeve(visible){
  if(!approvedLeftSleeve.complete||!approvedLeftSleeve.naturalWidth)return;
  const guest=visible.find(p=>p.table===4&&p.chair===0&&p.variant==='A'&&p.opacity>0);
  if(!guest)return;
  g.save();g.globalAlpha=guest.opacity;g.drawImage(approvedLeftSleeve,884,527);g.restore();
 }
 let approvedScene=null;
 const loadOrders=fixedOrders.decode().then(()=>{ordersReady=true;}).catch(e=>console.error('Café table orders',e));
 const loadApproved=Promise.all([approvedFull.decode(),bg.decode(),loadOrders]).then(()=>{
  const composed=document.createElement('canvas');composed.width=W;composed.height=H;
  const ctx=composed.getContext('2d');ctx.drawImage(approvedFull,0,0);
  const adjustments=[
   ...Object.entries(raisedPlates).map(([table,entry])=>[+table,2,entry]),
   ...Object.entries(rightFrontOrders).map(([slot,entry])=>[3,+slot,entry])
  ];
  if(ordersReady)for(const [table,slot,{clear,grain}] of adjustments){
   const patch=document.createElement('canvas');
   const [x,y,w,h]=mealPositions[table][slot],pad=6;
   patch.width=w+2*pad;patch.height=h+2*pad;
   const pc=patch.getContext('2d');
   pc.translate(pad-x,pad-y);pc.filter='blur(1.25px)';pc.fill(new Path2D(clear));
   pc.filter='none';pc.globalCompositeOperation='source-in';
   if(table===3)pc.filter="brightness(0.91) saturate(1.12)";
   // The empty plate has a slightly different rim; sample only its tabletop grain.
   pc.drawImage(bg,x-pad,grain[0],patch.width,grain[1]-grain[0],x-pad,y-pad,patch.width,patch.height);
   ctx.drawImage(patch,x-pad,y-pad);
   drawOrderSprite(ctx,table,slot);
  }
  approvedScene=composed;
 }).catch(e=>console.error('Café approved composition',e));
 // The recovered original is divided only across empty strips between the
 // groups of tables. Never show another table's guest or prematurely served meal.
 const referencePanels=[
  {slots:[0,1,4,5],left:0,right:646},
  {slots:[8,9],left:646,right:1107},
  {slots:[2,3,6,7],left:1107,right:W}
 ];
 // The occupied right-front silhouettes rise in front of parts of the rear table.
 // Follow that outline instead of clipping straight across the neighboring guests.
 const rearRightEdge='M1100 0 H1672 V559 L1535 555 Q1520 552 1519 527 Q1515 496 1486 487 Q1457 478 1441 491 Q1427 504 1428 532 Q1427 552 1414 552 L1300 551 Q1292 549 1289 523 Q1286 500 1264 494 Q1229 483 1213 497 Q1202 507 1195 533 L1188 552 L1100 562 Z';
 const rearRightMask=new Path2D(rearRightEdge);
 let rearRightArt=null;
 function maskedRearRight(){
  if(rearRightArt)return rearRightArt;
  const layer=document.createElement('canvas');layer.width=W;layer.height=H;
  const ctx=layer.getContext('2d');
  // A short one-sided feather softens the floor/chair seam without washing out the rear table.
  // Draw from weakest to strongest; source-over produces a monotonic falloff.
  for(let dy=10;dy>0;dy--){
   ctx.globalAlpha=1/(dy+1);
   ctx.setTransform(1,0,0,1,0,dy);
   ctx.fill(rearRightMask);
  }
  ctx.setTransform(1,0,0,1,0,0);
  ctx.globalAlpha=1;ctx.fill(rearRightMask);
  ctx.globalCompositeOperation='source-in';ctx.drawImage(approvedScene,0,0);
  return (rearRightArt=layer);
 }
 function drawApprovedPanels(visible,working){
  if(!approvedScene)return '';
  const fullyServed=new Set(visible.filter(p=>p.table!==working&&p.variant==='A'&&p.dishOpacity===1&&!p.player&&p.opacity===1).map(p=>p.table*2+p.chair));
  const shown=referencePanels.map(panel=>panel.slots.every(slot=>fullyServed.has(slot)));
  const rearRight=[2,3].every(slot=>fullyServed.has(slot));
  const rightArtwork=rearRight&&(working===3||shown[2]);
  if(shown.every(Boolean)){g.drawImage(approvedScene,0,0);return 'full';}
  // A shallow feather along an EMPTY boundary avoids a hard line on stone/wood.
  const feather=12;
  const paint=(art,x,w,alpha=1)=>{g.globalAlpha=alpha;g.drawImage(art,x,0,w,H,x,0,w,H);};
  g.save();
  referencePanels.forEach(({left,right},i)=>{
   if(i===2?(!rightArtwork||working===3):!shown[i])return;
   g.save();
   const art=i===2&&!shown[i]?maskedRearRight():approvedScene;
   const fadeLeft=i>0&&!shown[i-1],fadeRight=i<shown.length-1&&!shown[i+1];
   const l=left+(fadeLeft?feather:0),r=right-(fadeRight?feather:0);
   paint(art,l,r-l);
   for(let j=0;j<feather;j++){
    const t=(j+.5)/feather,alpha=t*t*(3-2*t);
    if(fadeLeft)paint(art,left+j,1,alpha);
    if(fadeRight)paint(art,right-1-j,1,alpha);
   }
   g.restore();
  });
  g.restore();
  const panels=shown.map((yes,i)=>yes?i:null).filter(v=>v!==null);
  if(!shown[2]&&rightArtwork)panels.push('right-rear');
  return panels.join(',');
 }
 let ordersReady=false;
 function drawOrderSprite(ctx,table,slot){
  const [x,y,w,h]=mealPositions[table][slot];
  const dy=(table===3?rightFrontOrders[slot]?.dy:slot===2?raisedPlates[table]?.dy:0)??0;
  ctx.drawImage(fixedOrders,slot*60,table*42,w,h,x,y+dy,w,h);
 }
 // The original sleeve alpha decides the outer edge where it overlaps the soup.
 // Its tabletop pass must include the cloth below that bowl, not just the rim.
 const centerCuff=new Path2D('M839 505 L923 505 L926 530 L916 544 L897 570 L839 572 Z');
 function drawRestingArm(person){
  if(person.player)return;
  const key=person.table*2+person.chair,path=key===8?centerCuff:restingArms[key];
  if(!path)return;
  g.save();g.clip(paths[person.table]);g.clip(path);paintGuest(person,false);g.restore();
 }
 // In the approved A composition these two cups sit nearer the camera
 // than their guests' sleeves. For the center-left soup, the final exact
 // approved cuff (painted after this pass) is the only overlap on the bowl.
 const orderAfterArms=p=>p.variant==='A'&&(p.chair===1&&(p.table===0||p.table===3)||p.table===4&&p.chair===0);
 function drawFixedOrders(table,people,front=false){
  if(!ordersReady)return;
  const served=people.filter(p=>p.dishOpacity>0&&!p.player);
  if(!served.length)return;
  const draw=(slot,opacity)=>{
   g.globalAlpha=opacity;
   drawOrderSprite(g,table,slot);
  };
  g.save();
  if(!front)draw(2,Math.max(...served.map(p=>p.dishOpacity)));
  served.filter(p=>orderAfterArms(p)===front).forEach(p=>draw(p.chair,p.dishOpacity));
  g.restore();
 }
 // Continuous front pieces are restored from the empty room, never a rectangle of floor.
 const chairsInFront={
  40:[
   // Bowed seat edge; no cane surface over the sitter.
   'M821 607 Q829 611 846 613 Q879 619 902 611 Q907 609 912 605 L911 614 Q909 619 902 620 Q880 626 846 621 Q829 619 822 614 Z',
   // Bentwood stretcher, near arc only.
   'M826 637 Q827 642 846 645 Q860 648 878 645 L878 649 Q864 652 847 649 Q830 647 825 642 Z M886 643 Q895 641 902 634 L904 637 Q899 643 887 647 Z',
   // Front post joins the rim and continues to the floor.
   'M879 619 L886 619 Q885 636 886 654 Q886 676 891 694 L894 702 Q895 707 889 707 Q885 707 884 702 Q880 686 879 670 Q877 651 877 635 Z'
  ],
  30:[
   'M1171 774 Q1185 784 1208 790 Q1234 796 1247 794 L1249 802 Q1229 805 1209 799 Q1184 795 1173 784 Z',
   'M1178 825 Q1189 835 1222 837 L1224 841 Q1192 841 1182 833 Z',
   'M1226 789 L1233 789 Q1234 822 1232 856 Q1230 899 1226 928 L1218 930 Q1223 894 1224 858 Q1227 819 1226 789 Z',
   'M1313 874 Q1319 893 1327 904 Q1331 908 1327 909 Q1323 910 1321 906 Q1315 891 1309 874 Z'
  ]
 };
 const chairFrontPaths=Object.fromEntries(Object.entries(chairsInFront).map(([key, pieces])=>[key,pieces.map(d=>new Path2D(d))]));
 function restoreFootRail(table,chair){
  const paths=chairFrontPaths[table*10+chair];if(!paths)return;
  for(const path of paths){g.save();g.clip(path);g.drawImage(bg,0,0,W,H);g.restore();}
 }
 function leaving(p,elapsed){
  const fade=(start,duration)=>{
   const t=clamp((elapsed-start)/duration);
   return 1-t*t*(3-2*t);
  };
  const guestDelay=p.dishOpacity>0||p.waitForDishes?GUEST_DELAY_MS:0;
  return {...p,opacity:p.opacity*fade(guestDelay,GUEST_FADE_MS),
   dishOpacity:p.dishOpacity*fade(0,DISH_FADE_MS)};
 }
 function render(now=performance.now()){
  if(!ready)return;
  const elapsed=clearing?now-clearing.at:0;
  const guests=guestsAt(seed,minute,claim);
  const replaced=new Set(clearing?.party.map(p=>p.table)||[]);
  const episode=serviceEpisode, since=episode?now-episode.at:0;
  if(episode?.kind==='clear')replaced.add(episode.table);
  let visible=[...guests.filter(p=>!replaced.has(p.table)),...(clearing?.party.map(p=>leaving(p,elapsed))||[])];
  if(arrival){
   const alpha=ARRIVAL_ALPHA+(1-ARRIVAL_ALPHA)*smooth(0,ARRIVAL_MS,now-arrival.at);
   visible=visible.map(p=>arrival.parties.has(partyKey(p))?{...p,opacity:alpha}:p);
  }
  if(episode?.kind==='serve'){
   const onTable=smooth(1560,1690,since);
   visible=visible.map(p=>p.table===episode.table&&episode.party.some(a=>a.chair===p.chair)?{...p,food:p.food&&onTable>0,dishOpacity:p.dishOpacity*onTable}:p);
  }else if(episode?.kind==='clear'){
   const dishes=1-smooth(1180,1330,since),persons=1-smooth(3010,3610,since);
   visible.push(...episode.party.map(p=>({...p,food:p.food&&dishes>0,opacity:p.opacity*persons,dishOpacity:p.dishOpacity*dishes})));
  }
  const active=visible.filter(p=>p.opacity>0);
  // First-person camera: both guests leave, and no substitute character is drawn.
  g.setTransform(1,0,0,1,0,0);g.drawImage(bg,0,0,W,H);
  // Distant parties first, then the shared table, then the foreground pairs.
  for(const table of [0,1,4,2,3]){
   const people=visible.filter(p=>p.table===table);
   // Side-table staff stands behind its patrons and the tabletop, before their occlusion passes.
   if(table===3&&episode?.table===3&&approvedScene&&[0,1].every(chair=>visible.some(p=>p.table===1&&p.chair===chair&&p.variant==='A'&&p.opacity===1&&p.dishOpacity===1))){
    // The right rear approved patch belongs behind the front aisle, including the waiter's head.
    g.drawImage(maskedRearRight(),0,0);
   }
   if(table!==4&&episode?.table===table)staff?.waiter(since,episode.kind,table);
   if(!people.length)continue;
   const first=people.filter(p=>p.opacity>0&&p.variant!=='B');
   first.sort((a,b)=>seats[table][a.chair].y-seats[table][b.chair].y).forEach(p=>paintGuest(p));
   g.save();g.clip(paths[table]);g.drawImage(bg,0,0,W,H);g.restore();
   
   drawFixedOrders(table,people);
   first.forEach(drawRestingArm);
   if(table===3){const near=people.find(p=>p.opacity>0&&p.chair===0&&!p.player);if(near){g.save();g.clip(nearSkirtShoes);paintGuest(near,false);g.restore();}g.save();g.clip(frontVase);g.drawImage(bg,0,0,W,H);g.restore();}
   
   first.forEach(p=>{restoreRail(table,p.chair);restoreFootRail(table,p.chair);});
   // B is cut in final image coordinates, with the occluding furniture already excluded.
   people.filter(p=>p.opacity>0&&p.variant==='B').forEach(p=>paintGuest(p));
   drawFixedOrders(table,people,true);
   if(table===3){g.save();g.clip(frontVase);g.drawImage(bg,0,0,W,H);g.restore();}
  }
  scene.dataset.referencePanels=drawApprovedPanels(visible,episode?.table);
  drawApprovedLeftSleeve(visible);
  staff?.owner(since,episode?.kind??null);
  if(episode?.table===4)staff?.waiter(since,episode.kind,4);
  scene.dataset.serviceTable=String(episode?.table??-1);
  scene.dataset.centerService=episode?.kind??'idle';
  scene.dataset.centerMinute=String(minute);scene.dataset.centerArt=String(!!staff);
  scene.dataset.centerStaff=String(episode?.kind==='serve'?since>=780&&since<2920:episode?.kind==='clear'&&since>=380&&since<2510);
  if(minute%1440>=LAST_SEATING){
   const fade=clamp((minute%1440-LAST_SEATING)/(CLOSE-LAST_SEATING));
   g.fillStyle='rgba(13,18,34,'+(.44*fade)+')';g.fillRect(0,0,W,H);
  }
  scene.dataset.occupants=String(active.length);
  scene.dataset.guestAlpha=active.map(p=>(p.table*2+p.chair)+':'+p.opacity.toFixed(3)).join(',');
  scene.dataset.variants=active.map(p=>p.table*2+p.chair+':'+p.variant).join(',');
  scene.dataset.frontRight=active.find(p=>p.table===3)?.partyKind??'empty';
  scene.dataset.fifthGuests=String(active.filter(p=>p.table===4).length);
  scene.dataset.seated=String(claim.seated&&!clearing?.fifth);
  scene.dataset.poseSlots=active.map(p=>p.table*2+p.chair).join(',');
  const served=ordersReady?visible.filter(p=>p.dishOpacity>0):[];
  scene.dataset.orders=String(served.length);
  scene.dataset.orderSlots=served.map(p=>p.table*2+p.chair).join(',');
 }
 function hide(){wanted=false;clearing=null;serviceEpisode=null;witness=null;arrival=null;scene.dataset.centerService='idle';scene.dataset.centerStaff='false';scene.hidden=true;scene.style.display='none';}
 const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
 function set(a){
  const next=a.worldMinutes, nextSeed=a.seed>>>0, nextClaim=a.flags.cafeInteriorV1;
  // Keep a witness only while this interior stays open. Reopening/reloading shows the canonical schedule.
  const current=guestsAt(nextSeed,next,nextClaim);
  const canPlay=wanted&&ready&&!reduced()&&witness&&witness.seed===nextSeed
     &&next>witness.minute&&Math.floor(witness.minute/1440)===Math.floor(next/1440);
  if(canPlay){
   const before=witness.guests;
   // Animate only guests whose party just arrived while the player was here.
   // Existing guests and refreshed views start fully drawn.
   const seen=new Set(before.map(partyKey));
   startArrival(current.filter(p=>!seen.has(partyKey(p))&&next%1440===p.start));
   if(serviceEpisode)serviceEpisode=null;
   if(staff){
    // One waiter at a time. Resolve simultaneous events in fixed table order.
    for(const table of [0,1,2,3,4]){
     if(table===4&&(clearing?.fifth||nextClaim.seated))continue;
     const old=before.filter(p=>p.table===table),fresh=current.filter(p=>p.table===table);
     if(!old.length)continue;
     const same=old[0].start===fresh[0]?.start;
     const serving=same?fresh.filter(p=>p.food&&!old.some(o=>o.chair===p.chair&&o.food)&&next%1440<=p.served+1):[];
     if(serving.length){startService('serve',serving);break;}
     if(!fresh.length&&old.some(p=>p.food)&&next%1440>=old[0].end&&next%1440<old[0].end+CLEAR_MINUTES){startService('clear',old);break;}
    }
   }
   if(!clearing&&next-witness.minute<=12){
    const departed=before.filter(p=>(p.table!==serviceEpisode?.table||serviceEpisode?.kind!=='clear')&&p.end<=next%1440
      &&next%1440<p.end+CLEAR_MINUTES&&!current.some(n=>n.table===p.table));
    if(departed.length)animateDeparture(departed);
   }
  }
  witness={seed:nextSeed,minute:next,guests:current};
  if(clearing&&!clearing.fifth&&clearing.minute!=null&&next!==clearing.minute)clearing=null;
  if(clearing&&!clearing.fifth)clearing.minute=next;
  wanted=true;seed=nextSeed;minute=next;claim=nextClaim;
  if(ready){render();scene.hidden=false;scene.style.display='block';}
 }
 function animateDeparture(party,fifth=false){
  const tablesWithDishes=new Set(party.filter(p=>p.dishOpacity>0).map(p=>p.table));
  const duration=tablesWithDishes.size?EXIT_MS:GUEST_FADE_MS;
  const fade={party:party.map(p=>({...p,waitForDishes:tablesWithDishes.has(p.table)})),fifth,at:performance.now(),minute:null};clearing=fade;
  const tick=now=>{
   if(clearing!==fade||!wanted)return;
   if(now-fade.at>=duration){clearing=null;render(now);return;}
   render(now);requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
 }
 function fade(a){
  const party=guestsAt(a.seed,a.worldMinutes,a.flags.cafeInteriorV1).filter(p=>p.table===4);
  serviceEpisode=null;
  if(ready&&party.some(p=>p.opacity||p.dishOpacity)&&!reduced())animateDeparture(party,true);
 }
 Promise.all([staffReady,loadApproved,loadSleeve,...[bg,sheet,restingGuest,...Object.values(second).map(v=>v.image)].map(i=>i.decode())]).then(()=>{ready=true;if(wanted){render();scene.hidden=false;scene.style.display='block';}}).catch(e=>console.error('Café interior assets',e));
 return {set,hide,fade,busy:()=>!!(clearing?.fifth||serviceEpisode||arrival)};
 }
 window.DungeonCafeInteriorV1={open,inside,update,toggle,waitMinutes};
})();
