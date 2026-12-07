const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 try{
  await p.goto(base,{waitUntil:'domcontentloaded'});
  for(const [minute,expected,talk] of [
   [725,'櫃檯休息中',false],[845,'諾拉暫離櫃檯',false],[852,'櫃檯值班中',true],
   [1092,'諾拉暫離櫃檯',false],[1100,'櫃檯值班中',true],[1298,'櫃檯收班',false],
   [1323,'櫃檯收班',false],[2532,'諾拉暫離櫃檯',false]
  ]){
   await p.evaluate(minute=>{
    const city=window.DungeonCityOpeningV1,actor=city.create();actor.seed=123456;
    for(const [id,key] of [['door','leave'],['stairs','downstairs']]){
     if(!city.act(actor,id,key).ok)throw Error('route '+id);
    }
    actor.worldMinutes=minute;
    if(!window.DungeonCityCampaignSaveV1.write(localStorage,actor,{replace:true}))throw Error('fixture');
   },minute);
   await p.reload({waitUntil:'domcontentloaded'});
   const f=p.frameLocator('#citySceneRenderer');
   const h=f.locator('#residenceLobbyLive[data-lobby-facing="counter"]');
   await h.waitFor({state:'visible'});
   const status=p.locator('[data-live-lobby-status]').filter({hasText:expected});
   await status.waitFor({state:'visible',timeout:5000});
   A.equal(await p.getByRole('button',{name:'與櫃檯的諾拉交談',exact:true}).isVisible(),talk);
   if([1092,2532].includes(minute)){
    A.match(await status.textContent(),/大廳壁燈亮著.*諾拉暫離櫃檯.*櫃檯油燈亮著/);
    A.equal(await h.getAttribute('data-oil-lamp'),'on');
   }
   console.log(minute,expected,talk?'talk available':'no talk');
  }
  A.deepEqual(errors,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
