const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 async function run({day=0,t=945,reduced=false,kind='complete'}){
  const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});
  const f=p.frameLocator('#citySceneRenderer'),host=f.locator('#residenceLobbyLive');
  const actor=f.locator('.lobby-nora-shelf-actor');
  const look=day%2?'bun-moss':'braid-slate';
  const seat=f.locator('[data-nora-seated-wardrobe="'+look+'"]');
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true});
  const shelf=()=>host.getAttribute('data-nora-shelf-pose');
  const storage=()=>p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state);
  async function waitForPhase(ph){
   for(let i=0;i<80;i++){if(await shelf()===ph)return;await p.clock.runFor(85);}
   throw Error('expected '+ph+', saw '+await shelf());
  }
  try{
   await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1800));
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.evaluate(({day,t})=>{
    const c=window.DungeonCityOpeningV1,a=c.create();a.seed=73119;
    c.act(a,'door','leave');c.act(a,'stairs','downstairs');
    a.worldMinutes=day*1440+t;
    if(!window.DungeonCityCampaignSaveV1.write(localStorage,a,{replace:true}))throw Error('fixture');
   },{day,t});
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});
   A.equal(await button('測試：送來一本帳冊').count(),0);
   A.match(await p.locator('#citySceneRenderer').getAttribute('src'),/nora-live-closing=1/);
   if(kind==='not-time'||reduced){
    await p.clock.runFor(7000);
    A.equal(await actor.isVisible(),false);A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
   }else{
    await waitForPhase('turn');A.equal(await actor.getAttribute('data-nora-shelf-wardrobe'),look);
    A.equal(await actor.isVisible(),true);A.equal(await seat.isVisible(),false);
    if(kind==='talk'){
     await button('與櫃檯的諾拉交談').tap();
     await waitForPhase('shelve');
     await p.clock.runFor(3400);
     A.equal(await p.locator('#sceneDialogue').isVisible(),true);
     A.equal(await actor.isVisible(),false);
    }else if(kind==='turn-away'){
     await button('轉回樓梯口').tap();await p.clock.runFor(1000);
     A.equal(await actor.isVisible(),false);
     await button('從樓梯口回望大廳').tap();await p.clock.runFor(4900);
     A.equal(await actor.isVisible(),false);
    }else{
     await waitForPhase('shelve');await waitForPhase('return');await waitForPhase('idle');
     A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
     A.equal(await seat.isVisible(),true);
    }
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await p.clock.runFor(6600);
    A.equal(await actor.isVisible(),false);A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
   }
   const loaded=await storage();A.equal(loaded.worldMinutes,t+day*1440);
   A.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>/nora-shelf/.test(k))),false);
   A.deepEqual(errors,[]);
   console.log({day,t,kind,reduced},'pass');
  }finally{await p.close();}
 }
 try{await Promise.all([{day:0},{day:1,kind:'talk'},{day:1,kind:'turn-away'},{reduced:true},{t:870,kind:'not-time'},{t:1092,kind:'not-time'}].map(run));}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
