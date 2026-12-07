const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
async function run(day,kind){
 const p=await b.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:kind==='reduced'?'reduce':'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const f=p.frameLocator('#citySceneRenderer'),host=f.locator('#residenceLobbyLive');
 const actor=f.locator('[data-nora-day-walk]'),seats=f.locator('[data-nora-seated-hd]:visible');
 const button=name=>p.getByRole('button',{name,exact:true});
 const phase=()=>host.getAttribute('data-nora-ledger-cycle'),oil=()=>host.getAttribute('data-oil-lamp');
 const check=async(target)=>{for(let i=0;i<40;i++){if(await phase()===target)return;await p.clock.runFor(100);}throw Error(day+' '+kind+' at '+await phase()+' not '+target);};
 try{
  await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+2000));
  await p.goto(base,{waitUntil:'domcontentloaded'});
  const seed=await p.evaluate(({day,kind})=>{
   const city=window.DungeonCityOpeningV1,actor=city.create();
   city.act(actor,'door','leave');city.act(actor,'stairs','downstairs');
   const minute=kind==='late'?1298:kind==='end-window'?1297:1296;
   actor.worldMinutes=day*1440+minute;actor.cityInvestigated={};
   if(!window.DungeonCityCampaignSaveV1.write(localStorage,actor))throw Error('normal test fixture rejected');
   return actor.seed;
  },{day,kind});
  await p.reload({waitUntil:'domcontentloaded'});
  await host.waitFor({state:'visible'});
  A.match(await p.locator('#citySceneRenderer').getAttribute('src'),/nora-live-closing=1/);
  const open='從樓梯口回望大廳',back='轉回樓梯口';
  if(kind==='away'){
   if(await host.getAttribute('data-lobby-facing')==='counter')await button(back).tap();
   await p.clock.runFor(600);
   A.equal(await host.getAttribute('data-lobby-facing'),'stairs');
  }else{
   if(await button(open).isVisible())await button(open).tap();
   await p.clock.runFor(2500);
  }
  if(kind==='late'){
   await check('shift-closed');A.equal(await oil(),'off');A.equal(await actor.isVisible(),false);return;
  }
  if(kind!=='away'){
   A.equal(await phase(),'ledger-on-desk');A.equal(await oil(),'on');A.equal(await seats.count(),1);
  }
  // Normal investigation is a real two-minute world action and saves through the usual journal path.
  await button('調查／其他行動').tap();
  if(kind==='away'){
   await p.clock.runFor(700);
   await p.evaluate(()=>document.querySelector('#sceneDialogue:not(.hidden) button')?.click());
   await p.clock.runFor(850);
   if(await button(open).isVisible())await button(open).tap();
   await check('shift-closed');A.equal(await oil(),'off');return;
  }
  if(kind==='reduced'){await check('shift-closed');A.equal(await oil(),'off');return;}
  await check('close');A.equal(await oil(),'on');
  A.equal(await p.getByRole('button',{name:/測試：前往|測試：重看/}).count(),0);
  if(kind==='refresh'){
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});
   await check('shift-closed');A.equal(await oil(),'off');return;
  }
  if(kind==='turn'){
   await p.clock.runFor(750);
   await p.evaluate(()=>document.querySelector('#sceneDialogue:not(.hidden) button')?.click());
   await p.clock.runFor(500);
   await button(back).tap();await p.clock.runFor(500);await button(open).tap();
   await check('shift-closed');A.equal(await oil(),'off');return;
  }
  await check('rise');A.equal(await actor.isVisible(),true);A.equal(await seats.count(),0);
  A.equal(await actor.getAttribute('data-nora-day-walk-wardrobe'),day%2?'bun-moss':'braid-slate');
  await check('pick-up');A.equal(await oil(),'off');
  await check('leave');A.equal(await actor.isVisible(),true);
  await check('shift-closed');A.equal(await actor.isVisible(),false);
  const saved=await p.evaluate(()=>window.DungeonCityCampaignSaveV1.load(localStorage).state);
  A.equal(saved.worldMinutes,day*1440+(kind==='end-window'?1299:1298));A.equal(saved.seed,seed);
  A.equal(await p.evaluate(()=>Object.keys(localStorage).some(k=>/nora.*closing|nora-clock/.test(k))),false);
 }finally{try{A.deepEqual(errors,[]);console.log('checked',day,kind);}finally{await p.close();}}
}
try{
 await Promise.all([[0,'present'],[1,'end-window'],[0,'late'],[1,'refresh'],[0,'reduced'],[0,'turn'],[1,'away']].map(a=>run(...a)));
}finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
