const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const url=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(url,{waitUntil:'domcontentloaded'});
  const clock=p.locator('#worldClock');
  A.match(await clock.textContent(),/第\s*1\s*日.*08:00/);
  A.equal(await p.evaluate(()=>window.DungeonCityOpeningV1.create().travelLog[0].worldMinute),480);
  await p.evaluate(()=>{
   const city=window.DungeonCityOpeningV1,save=window.DungeonCityCampaignSaveV1;
   const a=city.create();
   // Represent a prior save made under the old start time.
   a.worldMinutes=427;a.travelLog[0].worldMinute=420;
   delete a.npcV1;window.DungeonNpcCoreV1.ensure(a);
   if(!save.write(localStorage,a,{replace:true}))throw Error('legacy test fixture');
  });
  await p.reload({waitUntil:'domcontentloaded'});
  A.match(await clock.textContent(),/第\s*1\s*日.*07:07/);
  A.equal(await p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state.worldMinutes),427);
  p.once('dialog',dialog=>dialog.accept());
  await p.goto(url+'&start=new',{waitUntil:'domcontentloaded'});
  A.match(await clock.textContent(),/第\s*1\s*日.*08:00/);
  A.deepEqual(errors,[]);
  console.log('City HUD starts Day 1 08:00 with no save; normal reload keeps 07:07; explicit new game restarts at 08:00.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
