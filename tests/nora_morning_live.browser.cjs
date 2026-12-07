const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 async function run({kind='seed',minute=490,reduced=false}={}){
  const filming=process.env.RECORD==='1'&&kind==='fresh';
  const p=await b.newPage({viewport:{width:1280,height:590},isMobile:true,hasTouch:true,deviceScaleFactor:filming?3:1,reducedMotion:reduced?'reduce':'no-preference'});
  const host=p.frameLocator('#citySceneRenderer').locator('#residenceLobbyLive'),clock=p.locator('#worldClock');
  const dialogue=p.locator('#sceneDialogue'), phase=()=>host.getAttribute('data-nora-ledger-cycle');
  const button=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const tick=(ms=90)=>kind==='fresh'?p.waitForTimeout(ms):p.clock.runFor(ms);
  async function until(wanted){
   for(let i=0;i<100;i++){if(await phase()===wanted)return;await tick();}
   throw Error(kind+' '+minute+' wanted '+wanted+' saw '+await phase());
  }
  try{
   if(kind!=='fresh'){await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1800));}
   await p.goto(base,{waitUntil:'domcontentloaded'});
   if(kind==='fresh'){
    A.match(await clock.textContent(),/第\s*1\s*日.*08:00/);
    await button(/前往二樓公共走廊|出門到公共走廊|前往公共走廊/).first().tap({timeout:7000});
    const downstairs=button(/前往一樓大廳|下樓到一樓大廳/).first();
    for(let i=0;i<45&&!await downstairs.isVisible();i++){
     await tick(300);
     if(await button('繼續').first().isVisible())await button('繼續').first().tap();
    }
    if(!await downstairs.isVisible())throw Error('Fresh route: '+(await p.getByRole('button').allTextContents()).join('|'));
    await downstairs.tap({timeout:7000});
    await tick(900);
   }else{
    await p.evaluate(minute=>{
     const c=window.DungeonCityOpeningV1,a=c.create();a.seed=434799;
     c.act(a,'door','leave');c.act(a,'stairs','downstairs');
     a.worldMinutes=minute;
     if(!window.DungeonCityCampaignSaveV1.write(localStorage,a,{replace:true}))throw Error('fixture');
    },minute);
    await p.reload({waitUntil:'domcontentloaded'});
   }
   await host.waitFor({state:'visible'});
   if(kind==='fresh'){
    const t=(await p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state)).worldMinutes;
    A(t>=480&&t<495,'real route within morning window: '+t);
   }
   if(kind==='later'||kind==='next-day'||reduced){
    const phases=new Set();for(let i=0;i<70;i++){await tick();phases.add(await phase());}
    A(!phases.has('place')&&!phases.has('open'));
    if(kind==='next-day')A.equal(await button('與櫃檯的諾拉交談').isVisible(),false);
    else A(phases.has('ledger-on-desk'),[...phases].join(','));
   }else{
    await until('place');
    A.equal(await host.getAttribute('data-nora-closing-unavailable'),'0');
    A.equal(await button('與櫃檯的諾拉交談').isVisible(),true);
    if(kind==='talk'){
     await button('與櫃檯的諾拉交談').tap();
     A.equal(await dialogue.isVisible(),false);
     await until('open');await tick(2300);
     A.equal(await dialogue.isVisible(),true);
    }else if(filming){
     fs.mkdirSync('/tmp/nora-morning-film',{recursive:true});
     for(let i=0;i<25;i++){
      await p.screenshot({path:'/tmp/nora-morning-film/'+String(i).padStart(3,'0')+'.png',clip:{x:500,y:256,width:120,height:84}});
      await tick();
     }
     await until('ledger-on-desk');
    }else{
     await until('open');await until('ledger-on-desk');
    }
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});
    const phases=new Set();for(let i=0;i<70;i++){await tick();phases.add(await phase());}
    A(!phases.has('place')&&!phases.has('open'),'replayed setup');
    A(phases.has('ledger-on-desk'));
   }
   const snap=await p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state);
   if(kind!=='fresh')A.equal(snap.worldMinutes,minute);
   A.deepEqual(errors,[]);console.log(kind,minute,reduced,'passed');
  }finally{await p.close();}
 }
 try{if(process.env.RECORD==='1')await run({kind:'fresh'});
 else await Promise.all([run({kind:'fresh'}),run(),run({kind:'talk'}),run({kind:'later',minute:505}),run({kind:'next-day',minute:6*1440+490}),run({reduced:true})]);}
 finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
