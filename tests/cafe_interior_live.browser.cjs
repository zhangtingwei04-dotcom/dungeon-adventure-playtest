const playwright=require('playwright'),A=require('node:assert/strict');
// Read the private schedule in isolation without exposing a new gameplay API.
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../assets/cafe-guests/live.js'),'utf8');
const guestsAt=require('node:vm').runInNewContext(source.split(' const assetRoot=')[0]+' return guestsAt; })()');
for(const seed of [1,19,647,6836])for(const day of [0,1,9]){
 const last=Array(5), counts=Array(5).fill(0);
 let mixed=false;
 for(let t=420;t<1200;t++){
  const visits=guestsAt(seed,day*1440+t);
  const sizes=[];
  for(let table=0;table<5;table++){
   const group=visits.filter(p=>p.table===table);
   if(!group.length)continue;
   sizes.push(group.length);
   const {start,end}=group[0],prev=last[table];
   if(prev?.start===start){A.equal(group.length,prev.size);continue;}
   if(prev){A.equal(group.length,3-prev.size);A(start>=prev.end+12);}
   last[table]={start,end,size:group.length};counts[table]++;
  }
  mixed ||= sizes.includes(1)&&sizes.includes(2);
 }
 A(counts.every(n=>n>=4));A(mixed);
}
console.log('PASS café schedule: separate tables alternate parties with a vacancy between groups');
(async()=>{
 const engine=process.env.TEST_BROWSER||'chromium';
 A(['chromium','webkit'].includes(engine),`Unsupported café browser: ${engine}`);
 const options=engine==='chromium'?{args:['--no-sandbox','--disable-dev-shm-usage']}: {};
 if(engine==='chromium'&&process.env.CHROME_PATH)options.executablePath=process.env.CHROME_PATH;
 const browser=await playwright[engine].launch(options);
 const page=await browser.newPage({viewport:{width:932,height:430},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const base=(process.env.CAFE_TEST_URL||'http://127.0.0.1:8992/game.html')+'?campaign=city';
 const f=page.frameLocator('#citySceneRenderer'),c=f.locator('.cafe-scene-live'),host=f.locator('#residenceLobbyLive');
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const button=(r)=>page.getByRole('button',{name:r});
 const dest=()=>page.evaluate(()=>{const s=DungeonCityCampaignSaveV1.load(localStorage).state;return [s.scene,s.worldMinutes,s.flags.residentialEntryV1];});
 async function seed(t,kind){
  await page.evaluate(({t,kind})=>{
   const C=DungeonCityOpeningV1,S=DungeonCityCampaignSaveV1,W=DungeonWeatherV1;
   const s=C.create();
   for(const a of [['door','leave'],['stairs','downstairs'],['street-door','exit-lobby']])if(!C.act(s,...a).ok)throw Error('Failed to set up street');
   s.worldMinutes=t;
   for(let i=1;i<10000;i++){s.seed=i*281657;if(W.at(W.seedFor(s),t+2,s.scene).kind===kind)break;}
   if(W.at(W.seedFor(s),t+2,s.scene).kind!==kind||!S.write(localStorage,s,{replace:true}))throw Error('fixture failed '+W.at(W.seedFor(s),t+2,s.scene).kind+' '+S.valid(s));
  },{t,kind});
  await page.goto(base,{waitUntil:'domcontentloaded'});
 }
 async function visit(t,kind){
  await seed(t,kind);
  await button(/沿對街巷口前往咖啡廳/).tap();
  await c.waitFor({state:'visible'});
  A.deepEqual(await dest(),['rental-cafe',t+2,'cafe-bend']);
  if(kind==='clear'&&t>=1200)await page.locator('#citySceneRenderer').contentFrame().locator('.cafe-scene-live:not([data-stars="0.000"])').waitFor({state:'visible'});
  const v=await c.evaluate(el=>Object.fromEntries(Object.entries(el.dataset).map(([k,v])=>[k,+v])));
  return v;
 }
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await visit(809,'clear');
  await page.evaluate(()=>{const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;s.seed=647;if(!S.write(localStorage,s,{replace:true}))throw Error('save');});
  await page.reload({waitUntil:'domcontentloaded'});
  await button('走進咖啡廳').tap();
  const i=page.locator('#cafeInteriorLive');
  await i.waitFor({state:'visible'});
  A.equal(await i.getAttribute('data-occupants'),'10');
  await page.waitForFunction(()=>Number(document.querySelector('#cafeInteriorLive')?.dataset.orders)>0);
  const served=(await i.getAttribute('data-order-slots')).split(',');A(served.includes('8'));
  const full=await i.getAttribute('data-pose-slots');A(full.split(',').includes('8'));
  const cap=async name=>require('node:fs').writeFileSync('/tmp/cafe_live_'+name+'.png',Buffer.from(await i.evaluate(el=>el.toDataURL().split(',')[1]),'base64'));
  if(process.env.CAFE_CAPTURE)await cap('full');
  await page.waitForTimeout(750); // Let the café entry transition release input.
  await button('坐第五桌').tap();
  A.equal(await i.getAttribute('data-seated'),'true');A.equal(await i.getAttribute('data-fifth-guests'),'0');
  A.deepEqual((await i.getAttribute('data-order-slots')).split(','),served.filter(x=>+x<8));
  A.equal(await i.getAttribute('data-pose-slots'),full.split(',').filter(x=>+x<8).join(','));
  if(process.env.CAFE_CAPTURE)await cap('seated');
  await page.reload({waitUntil:'domcontentloaded'});await i.waitFor({state:'visible'});
  A.equal(await i.getAttribute('data-seated'),'true');
  await button('離開第五桌').tap();A.equal(await i.getAttribute('data-fifth-guests'),'0');
  await page.waitForTimeout(400);
  await button('走出咖啡廳').tap();await i.waitFor({state:'hidden'});await c.waitFor({state:'visible'});
  async function assertReferenceFood(points){
   const samples=await i.evaluate(async (el,points)=>{
    const src=new Image();src.src='./assets/cafe-guests/approved-full-1147.webp';await src.decode();
    const ref=document.createElement('canvas');ref.width=el.width;ref.height=el.height;
    const expected=ref.getContext('2d');expected.drawImage(src,0,0);
    const actual=el.getContext('2d');
    return points.map(([x,y,dy=0])=>({
     x,y,got:[...actual.getImageData(x,y,2,2).data],want:[...expected.getImageData(x,y-dy,2,2).data]
    }));
   },points);
   for(const {x,y,got,want} of samples)A.deepEqual(got,want,`11:47 restaurant food pixels at ${x},${y}`);
  }
  await visit(827,'clear');
  await page.evaluate(()=>{const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;s.seed=1;if(!S.write(localStorage,s,{replace:true}))throw Error('save');});
  await page.reload({waitUntil:'domcontentloaded'});
  await button('走進咖啡廳').tap();await i.waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#cafeInteriorLive')?.dataset.orderSlots.split(',').includes('8'));
  A.equal(await i.getAttribute('data-fifth-guests'),'1');
  A(!(await i.getAttribute('data-reference-panels')).split(',').includes('1'));
  await assertReferenceFood([[921,542],[916,550],[955,550,-6]]);
  if(process.env.CAFE_CAPTURE)await cap('approved_food_solo');
  async function pairFixture(time,kind,slots){
   await visit(time-2,'clear');
   await page.evaluate(()=>{const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;s.seed=1;if(!S.write(localStorage,s,{replace:true}))throw Error('save');});
   await page.reload({waitUntil:'domcontentloaded'});
   await button('走進咖啡廳').tap();await i.waitFor({state:'visible'});
   const variants=await i.getAttribute('data-variants');
   A.equal(await i.getAttribute('data-front-right'),kind);
   A.deepEqual(variants.split(',').filter(x=>/^[67]:/.test(x)).sort(),slots);
   const rightOrders=async()=> (await i.getAttribute('data-order-slots')).split(',').filter(x=>/^[67]$/.test(x)).sort();
   const orderSeats=slots.map(x=>x[0]).sort();
   A.deepEqual(await rightOrders(),orderSeats);
   const before=(await i.evaluate(el=>el.toDataURL()));
   if(process.env.CAFE_CAPTURE)await cap(kind);
   await page.reload({waitUntil:'domcontentloaded'});await i.waitFor({state:'visible'});
   A.equal(await i.getAttribute('data-variants'),variants);
   A.equal(await i.evaluate(el=>el.toDataURL()),before);
   if(kind==='empty'){
    A(!(await i.getAttribute('data-reference-panels')).split(',').includes('2'));
    await assertReferenceFood([[1327,468,-3],[1294,466]]);
    const vacant=await i.evaluate(async el=>{
     const bg=new Image();bg.src='./assets/cafe-guests/live-room.webp';await bg.decode();
     const ref=document.createElement('canvas');ref.width=el.width;ref.height=el.height;
     const ctx=ref.getContext('2d');ctx.drawImage(bg,0,0);
     const live=el.getContext('2d');
     return [[1346,663],[1385,668],[1442,658]].every(([x,y])=>
      [...ctx.getImageData(x,y,2,2).data].every((v,k)=>v===live.getImageData(x,y,2,2).data[k]));
    });
    A(vacant,'empty right-front tabletop must match the unserved base');
   }
   if(kind==='solo'){
    await page.waitForFunction(()=>document.querySelector('#cafeInteriorLive')?.dataset.orderSlots.split(',').includes('7'));
    await assertReferenceFood([[1442,658,-6],[1385,668,-6]]);
   }
   if(kind==='couple'){
    A(!(await i.getAttribute('data-reference-panels')).split(',').includes('2'));
    await assertReferenceFood([[1346,663],[1442,658,-6],[1385,668,-6]]);
    A(variants.includes('9:B'));await page.waitForTimeout(750);await button('坐第五桌').tap();A.equal(await i.getAttribute('data-fifth-guests'),'0');
    const remaining=(await i.getAttribute('data-variants')).split(',');
    A.deepEqual(remaining,variants.split(',').filter(x=>!/^[89]:/.test(x)));
   }
  }
  await visit(719,'clear');
  await page.evaluate(()=>{
   const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;
   s.seed=6836;if(!S.write(localStorage,s,{replace:true}))throw Error('reference save');
  });
  await page.reload({waitUntil:'domcontentloaded'});
  await button('走進咖啡廳').tap();
  await page.locator('#cafeInteriorLive[data-reference-panels="full"]').waitFor({state:'visible'});
  A.equal(await i.getAttribute('data-orders'),'10');
  const reference=await i.evaluate(async el=>{
   const img=new Image();img.src='./assets/cafe-guests/approved-full-1147.webp';await img.decode();
   const probe=document.createElement('canvas');probe.width=el.width;probe.height=el.height;
   const c=probe.getContext('2d');c.drawImage(img,0,0);
   const plain=c.getImageData(0,0,el.width,el.height).data;
   const sleeve=new Image();sleeve.src='./assets/cafe-guests/approved-center-left-sleeve.png';await sleeve.decode();
   c.drawImage(sleeve,884,527);
   const live=el.getContext('2d').getImageData(0,0,el.width,el.height).data;
   let local=0,outside=0,owner=0;const plateChanges=[0,0,0,0,0];
   const plateAreas=[[279,459,324,488],[283,651,348,694],[927,534,987,574],[1352,642,1473,694],[1306,455,1349,482]];
   for(let j=0;j<live.length;j+=4){
    if(live[j]===plain[j]&&live[j+1]===plain[j+1]&&live[j+2]===plain[j+2])continue;
    const x=(j/4)%el.width,y=Math.floor(j/4/el.width);
    const plate=plateAreas.findIndex(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);
    if(plate>=0)plateChanges[plate]++;
    else if(x>=884&&x<926&&y>=527&&y<580)local++;
    else if(x>=890&&x<=960&&y>=289&&y<419)owner++;else outside++;

   }
   const aligned=[[300,476,4],[315,677,7],[955,556,6],[1442,664,6],[1385,674,6],[1327,471,3]].every(([x,y,dy])=>
    live.slice(((y-dy)*el.width+x)*4,((y-dy)*el.width+x)*4+4).every((v,k)=>v===plain[(y*el.width+x)*4+k]));
   return {aligned,plateChanges,local,outside,owner};
  });
  A.equal(reference.aligned,true);A.equal(reference.outside,0);A(reference.owner>1000);A(reference.local>0);A(reference.plateChanges.every(n=>n>50));
  if(process.env.CAFE_CAPTURE)await cap('approved_1147');
  const left=await i.evaluate(el=>[...el.getContext('2d').getImageData(251,453,5,5).data]);
  const right=await i.evaluate(el=>[...el.getContext('2d').getImageData(1441,661,5,5).data]);
  await page.waitForTimeout(750);
  await button('坐第五桌').tap();
  await page.locator('#cafeInteriorLive[data-seated="true"]').waitFor();
  A.equal(await i.getAttribute('data-reference-panels'),'0,2');
  A.equal(await i.getAttribute('data-fifth-guests'),'0');
  A.deepEqual(await i.evaluate(el=>[...el.getContext('2d').getImageData(251,453,5,5).data]),left);
  A.deepEqual(await i.evaluate(el=>[...el.getContext('2d').getImageData(1441,661,5,5).data]),right);
  console.log('PASS: owner, approved sleeve and localized meal moves are the only changes to the original; table five leaves both sides unchanged');
  await pairFixture(625,'couple',['6:A','7:A']);
  await pairFixture(674,'empty',[]);
  await pairFixture(687,'solo',['7:B']);
  await visit(1220,'clear');A.equal(await button('走進咖啡廳').count(),0);
  A.deepEqual(errors,[]);console.log('PASS game café: full, mixed couple, rust-vest solo, same rendered faces on refresh, fifth-table handoff, exit, closed hours');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
