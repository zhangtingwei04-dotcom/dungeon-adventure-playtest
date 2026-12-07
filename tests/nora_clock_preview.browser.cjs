const {chromium}=require('playwright');
const A=require('node:assert/strict');
const fs=require('node:fs');
const url=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
async function run(caseName,moss,reduce=false){
 const p=await b.newPage({viewport:{width:844,height:390},deviceScaleFactor:process.env.RECORD==='1'?5:2,isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const frame=p.frameLocator('#citySceneRenderer'),host=frame.locator('#residenceLobbyLive');
 const actor=frame.locator('[data-nora-day-walk]'),seat=frame.locator('[data-nora-seated-hd]');
 const phase=()=>host.getAttribute('data-nora-ledger-cycle'),oil=()=>host.getAttribute('data-oil-lamp');
 const choice=(name)=>p.getByRole('button',{name,exact:true});
 const record=process.env.RECORD==='1'&&caseName==='present';
 const dir='/tmp/nora-clock-'+(moss?'moss':'blue');if(record)fs.mkdirSync(dir,{recursive:true});
 let n=0,awaited=0;
 async function step(ms){await p.clock.runFor(ms);awaited+=ms;}
 async function until(expect,max=16000,cb){
  const stop=awaited+max;
  while(awaited<=stop){
   const name=await phase();
   if(cb)await cb(name);
   if(expect===name)return;
   await step(100);
  }
  throw new Error(caseName+': expected '+expect+', got '+await phase());
 }
 try{
  await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+2000));
  await p.goto(url+(caseName==='formal'?'':'&nora-day-test=1&nora-clock-test=1'+(moss?'&nora-outfit=moss':'')),{waitUntil:'domcontentloaded'});
  if(caseName==='formal'){
   const scene=p.locator('#citySceneRenderer');
   await scene.waitFor({state:'attached'});
   A.doesNotMatch(await scene.getAttribute('src'),/nora-(day|clock)-test/);
   await step(9500);
   A.equal(await actor.isVisible(),false);A.equal(await p.evaluate(()=>Object.keys(sessionStorage).filter(k=>k.includes('nora-clock')).length),0);A.deepEqual(errors,[]);console.log('formal route isolated');return;
  }
  await host.waitFor({state:'visible'});await step(400);
  await until('ledger-on-desk',2500);A.equal(await oil(),'on');A.match(p.url(),/nora-clock-test=1/);
  A.equal(await p.getByRole('button',{name:/測試：前往|測試：重看|測試：請諾拉/}).count(),0);
  if(caseName==='late'){
   await choice('轉回樓梯口').tap();await step(10300);
   await choice('從樓梯口回望大廳').tap();await step(500);
   A.equal(await phase(),'shift-closed');A.equal(await oil(),'off');A.equal(await seat.isVisible(),false);
  }else if(caseName==='reduced'){
   await until('shift-closed');A.equal(await oil(),'off');A.equal(await actor.isVisible(),false);
  }else {
   await until('close');A.equal(await oil(),'on');
   if(caseName==='refresh'){
    await step(900);await p.reload({waitUntil:'domcontentloaded'});
    await host.waitFor({state:'visible'});await until('shift-closed',1300);A.equal(await oil(),'off');
   }else if(caseName==='turn'){
    await step(900);await choice('轉回樓梯口').tap();await step(800);
    await choice('從樓梯口回望大廳').tap();await step(550);
    A.equal(await phase(),'shift-closed');A.equal(await oil(),'off');
   }else{
    const seen=new Set();
    await until('shift-closed',10000,async name=>{
     seen.add(name);
     A(!(await actor.isVisible()&&await seat.isVisible()),'overlap');
     if(['pick-up','leave'].includes(name))A.equal(await oil(),'off');
     if(name==='rise')A.equal(await actor.getAttribute('data-nora-day-walk-wardrobe'),moss?'bun-moss':'braid-slate');
     if(record)await p.screenshot({path:dir+'/'+String(n++).padStart(3,'0')+'.png',clip:{x:311,y:147,width:125,height:81},animations:'allow'});
    });
    for(const name of ['close','rise','extinguish','pick-up','leave'])A(seen.has(name),name);
    A.equal(await oil(),'off');
    await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await until('shift-closed',1800);A.equal(await oil(),'off');
   }
  }
  A.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[]);
  A.deepEqual(errors,[]);
  console.log(caseName,moss?'moss':'blue','passed');
 }finally{await p.close();}
}
try{await Promise.all([run('present',false),run('present',true),run('late',false),run('refresh',true),run('turn',false),run('reduced',true,true),run('formal',false)]);}
finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
