const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 const record=process.env.RECORD==='1';
 async function run({day=0,t=870,reduced=false,kind='normal'}){
  const filming=record&&kind==='normal'&&!reduced&&t===870;
  const p=await b.newPage({viewport:{width:1280,height:590},deviceScaleFactor:filming?4:1,isMobile:true,hasTouch:true,reducedMotion:reduced?'reduce':'no-preference'});
  const f=p.frameLocator('#citySceneRenderer'),host=f.locator('#residenceLobbyLive');
  const look=day%2?'bun-moss':'braid-slate',dir='/tmp/nora-page-take-'+look;
  const seat=f.locator('[data-nora-seated-wardrobe="'+look+'"]'), book=f.locator('[data-nora-day-book]');
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const button=name=>p.getByRole('button',{name,exact:true});
  const phase=()=>host.getAttribute('data-nora-ledger-cycle');
  const tick=(ms=85)=>p.clock.runFor(ms);
  async function until(target){
   for(let i=0;i<100;i++){if(await phase()===target)return;await tick();}
   throw Error(kind+' '+day+' phase '+await phase()+' not '+target);
  }
  if(filming)fs.mkdirSync(dir,{recursive:true});
  let frame=0;
  async function snap(){if(filming)await p.screenshot({path:dir+'/'+String(frame++).padStart(3,'0')+'.png',clip:{x:500,y:256,width:120,height:84}});}
  try{
   await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1800));
   await p.goto(base,{waitUntil:'domcontentloaded'});
   await p.evaluate(({day,t})=>{
    const city=window.DungeonCityOpeningV1,a=city.create();a.seed=58415;
    city.act(a,'door','leave');city.act(a,'stairs','downstairs');a.worldMinutes=day*1440+t;
    if(!window.DungeonCityCampaignSaveV1.write(localStorage,a,{replace:true}))throw Error('fixture');
   },{day,t});
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});
   A.equal(await button('測試：請諾拉查帳').count(),0);
   A.match(await p.locator('#citySceneRenderer').getAttribute('src'),/nora-live-closing=1/);
   if(kind==='outside'||reduced){
    const phases=new Set();
    for(let i=0;i<50;i++){await tick(140);phases.add(await phase());}
    A(!phases.has('consult-turn'));
   }else{
    await until('ledger-on-desk');await seat.waitFor({state:'visible'});
    const bounds=await seat.boundingBox(), bookBounds=await book.boundingBox();
    await until('consult-turn');
    const before=await seat.evaluate(c=>c.toDataURL());
    A.equal(await button('與櫃檯的諾拉交談').isVisible(),true);
    A.equal(await host.getAttribute('data-nora-closing-unavailable'),'0');
    A.equal(await host.getAttribute('data-nora-ledger-state'),'turning');
    if(kind==='talk'){
     await tick(300);await button('與櫃檯的諾拉交談').tap();
     A.equal(await p.locator('#sceneDialogue').isVisible(),false);
     await until('ledger-on-desk');await tick(1000);
     A.equal(await p.locator('#sceneDialogue').isVisible(),true);
    }else if(kind==='away'){
     await button('轉回樓梯口').tap();await tick(600);
     await button('從樓梯口回望大廳').tap();await tick(4400);
     A.equal(await phase(),'ledger-on-desk');
    }else{
     for(let i=0;i<31;i++){
      if(await phase()==='consult-turn'){
       A.deepEqual(await seat.boundingBox(),bounds);A.deepEqual(await book.boundingBox(),bookBounds);
       A.equal(await seat.evaluate(c=>c.toDataURL()),before);A.equal(await p.locator('#sceneDialogue').isVisible(),false);
      }
      await snap();await tick();
     }
    }
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick(6800);
    A.equal(await phase(),'ledger-on-desk');A.equal(await host.getAttribute('data-nora-ledger-state'),'turned');
   }
   const a=await p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state);
   A.equal(a.worldMinutes,day*1440+t);A.deepEqual(errors,[]);
   console.log({day,t,reduced,kind},'pass');
  }finally{await p.close();}
 }
 try{
  if(record)await Promise.all([run({day:0}),run({day:1})]);
  else await Promise.all([run({day:0,t:490}),run({day:0}),run({day:1}),run({day:1,kind:'talk'}),run({kind:'away'}),run({reduced:true}),run({t:945,kind:'outside'})]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
