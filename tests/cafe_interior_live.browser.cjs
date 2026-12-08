const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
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
  await page.evaluate(()=>{const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;s.seed=19;if(!S.write(localStorage,s,{replace:true}))throw Error('save');});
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
  async function pairFixture(time,kind,slots){
   await visit(time-2,'clear');
   await page.evaluate(()=>{const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;s.seed=3;if(!S.write(localStorage,s,{replace:true}))throw Error('save');});
   await page.reload({waitUntil:'domcontentloaded'});
   await button('走進咖啡廳').tap();await i.waitFor({state:'visible'});
   const variants=await i.getAttribute('data-variants');
   A.equal(await i.getAttribute('data-front-right'),kind);
   A.deepEqual(variants.split(',').filter(x=>/^[67]:/.test(x)).sort(),slots);
   const before=(await i.evaluate(el=>el.toDataURL()));
   if(process.env.CAFE_CAPTURE)await cap(kind);
   await page.reload({waitUntil:'domcontentloaded'});await i.waitFor({state:'visible'});
   A.equal(await i.getAttribute('data-variants'),variants);
   A.equal(await i.evaluate(el=>el.toDataURL()),before);
   if(kind==='couple'){
    A(variants.includes('9:B'));await page.waitForTimeout(750);await button('坐第五桌').tap();A.equal(await i.getAttribute('data-fifth-guests'),'0');
    const remaining=(await i.getAttribute('data-variants')).split(',');
    A.deepEqual(remaining,variants.split(',').filter(x=>!/^[89]:/.test(x)));
   }
  }
  await visit(719,'clear');
  await page.evaluate(()=>{
   const S=DungeonCityCampaignSaveV1,s=S.load(localStorage).state;
   s.seed=1851;if(!S.write(localStorage,s,{replace:true}))throw Error('reference save');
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
   let local=0,outside=0;
   for(let j=0;j<live.length;j+=4){
    if(live[j]===plain[j]&&live[j+1]===plain[j+1]&&live[j+2]===plain[j+2])continue;
    const x=(j/4)%el.width,y=Math.floor(j/4/el.width);
    if(x>=884&&x<926&&y>=527&&y<580)local++;else outside++;
   }
   return {exact:probe.toDataURL()===el.toDataURL(),local,outside};
  });
  A.equal(reference.exact,true);A.equal(reference.outside,0);A(reference.local>0);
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
  console.log('PASS: approved sleeve is the only difference from recovered source; table five leaves both side groups unchanged');
  await pairFixture(908,'couple',['6:A','7:A']);
  await pairFixture(1043,'solo',['7:B']);
  await visit(1220,'clear');A.equal(await button('走進咖啡廳').count(),0);
  A.deepEqual(errors,[]);console.log('PASS game café: full, mixed couple, rust-vest solo, same rendered faces on refresh, fifth-table handoff, exit, closed hours');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
