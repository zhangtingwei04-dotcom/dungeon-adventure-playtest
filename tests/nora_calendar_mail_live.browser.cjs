const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 const all=[];
 async function exercise(kind){
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  let errors=[];p.on('pageerror',e=>errors.push(e.message));
  const frame=p.frameLocator('#citySceneRenderer'),host=frame.locator('#residenceLobbyLive');
  const button=name=>p.getByRole('button',{name,exact:true});
  const prop=frame.locator('[data-nora-mail-prop]');
  const tick=(ms=900)=>p.clock.runFor(ms);
  async function seed(t,id=null,fromFront=false,keep=false){
   await p.evaluate(({t,id,fromFront,keep})=>{
    const c=window.DungeonCityOpeningV1,save=window.DungeonCityCampaignSaveV1;
    const a=keep?save.load(localStorage).state:c.create();
    if(!keep){c.act(a,'door','leave');c.act(a,'stairs','downstairs');}
    if(fromFront){
     c.act(a,'street-door','exit-lobby');c.act(a,'return','return');
    }
    a.worldMinutes=t;
    if(id&&!window.DungeonNoraCounterMailV1.enqueue(a,id))throw Error('queue fixture');
    if(!save.write(localStorage,a,{replace:true}))throw Error('save fixture');
   },{t,id,fromFront,keep});
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick(1350);
  }
  async function until(label){
   for(let i=0;i<35;i++){if(await button(label).isVisible())return;await tick(200);}
   throw Error(kind+' missing '+label);
  }
  const save=()=>p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state);
  const action=async l=>{await button(l).tap();await tick(650);};
  const visible=label=>button(label).isVisible();
  try{
   await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1800));
   await p.goto(base,{waitUntil:'domcontentloaded'});
   if(kind==='calendar'){
    const cases=[
     [1*1440+470,'週二','櫃檯休息中',false],
     [1*1440+492,'週二','櫃檯值班中',true],
     [5*1440+492,'週六','櫃檯值班中',true],
     [5*1440+870,'週六','櫃檯休息中',false],
     [5*1440+1298,'週六','櫃檯休息中',false],
     [6*1440+492,'週日','櫃檯今日休息',false],
     [6*1440+1308,'週日','櫃檯今日休息',false],
     [7*1440+492,'週一','櫃檯值班中',true]
    ];
    for(const [time,weekday,description,available] of cases){
     await seed(time);await tick(400);
     const text=await p.locator('[data-live-lobby-status]').textContent();
     A(text.includes(weekday)&&text.includes(description),text);
     A.equal(await visible('與櫃檯的諾拉交談'),available);
     A.equal(await visible('找諾拉領信'),false);
     A.equal(await visible('先不理會'),false);
     A.equal((await save()).noraMailV1,undefined);
    }
   }else if(kind==='no-letter'){
    await seed(850+20);await tick(6000);
    A.equal(await visible('先不理會'),false);A.equal(await visible('找諾拉領信'),false);
    A.equal(await prop.isVisible(),false);
   }else{
    await seed(5*1440+516,'fixture-weekend',true);
    A.equal(await host.getAttribute('data-lobby-facing'),'stairs');
    await until('轉身看看');await action('先不理會');
    A.equal(await host.getAttribute('data-lobby-facing'),'stairs');
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick(4100);
    A.equal(await visible('先不理會'),false);
    await seed(6*1440+525,null,false,true);await tick(4500);
    A.equal(await visible('先不理會'),false);A.equal(await visible('找諾拉領信'),false);
    let a=await save();A.equal(a.noraMailV1.letters[0].received,false);A.equal(a.items.includes('未拆封的信'),false);
    await seed(7*1440+516,null,false,true);
    await until('轉身看看');await action('轉身看看');await until('收下信');
    A.equal(await host.getAttribute('data-lobby-facing'),'counter');
    A.equal(await prop.isVisible(),true);
    await action('晚點再拿');A.equal(await prop.isVisible(),false);
    await action('找諾拉領信');await until('收下信');await action('收下信');
    a=await save();
    A.equal(a.noraMailV1.letters[0].received,true);
    A.equal(a.items.filter(x=>x==='未拆封的信').length,1);
    A.equal(await prop.isVisible(),false);
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick(4500);
    A.equal(await visible('找諾拉領信'),false);
    A.equal((await save()).items.filter(x=>x==='未拆封的信').length,1);
   }
   A.deepEqual(errors,[]);
   all.push(kind);
   console.log(kind,'PASS');
  }finally{await p.close();}
 }
 try{await Promise.all(['calendar','no-letter','delivery'].map(exercise));A.equal(all.length,3);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
