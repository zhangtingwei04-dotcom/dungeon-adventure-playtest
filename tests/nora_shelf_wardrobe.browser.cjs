const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 const record=process.env.RECORD==='1';
 async function run(moss,reduce=false){
  const p=await browser.newPage({viewport:{width:1280,height:590},deviceScaleFactor:record?3:1,isMobile:true,hasTouch:true,reducedMotion:reduce?'reduce':'no-preference'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  const look=moss?'bun-moss':'braid-slate';
  const dir='/tmp/nora-shelf-film-'+(moss?'moss':'blue');
  if(record&&!reduce)fs.mkdirSync(dir,{recursive:true});
  const frame=p.frameLocator('#citySceneRenderer'),host=frame.locator('#residenceLobbyLive');
  const actor=frame.locator('.lobby-nora-shelf-actor'),seat=frame.locator('[data-nora-look="'+look+'"]');
  const button=(value)=>p.getByRole('button',{name:value,exact:true});
  try{
   await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+1800));
   await p.goto(base+'&nora-shelf-test=1'+(moss?'&nora-outfit=moss':''),{waitUntil:'domcontentloaded'});
   await host.waitFor({state:'visible'});
   await p.clock.runFor(3100);
   A.equal(await host.getAttribute('data-nora-scene-look'),look);
   A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
   A.equal(await actor.getAttribute('data-nora-shelf-wardrobe'),look);
   A.equal(await seat.isVisible(),true);
   if(record&&!reduce)await p.screenshot({path:dir+'/000.png',clip:{x:480,y:225,width:172,height:116}});
   await button('測試：送來一本帳冊').tap();
   const phases=new Set();
   for(let i=1;i<=48;i++){
    await p.clock.runFor(85);
    const phase=await host.getAttribute('data-nora-shelf-pose');
    phases.add(phase);
    if(phase!=='idle'){
     A.equal(await actor.isVisible(),true);A.equal(await seat.isVisible(),false);
     const hasInk=await actor.evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((x,i)=>i%4===3&&x>128));
     A.equal(hasInk,true);
    }
    if(record&&!reduce)await p.screenshot({path:dir+'/'+String(i).padStart(3,'0')+'.png',clip:{x:480,y:225,width:172,height:116}});
   }
   for(const phase of reduce?['idle']:['turn','shelve','return','idle'])A(phases.has(phase),phase);
   A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
   A.equal(await actor.isVisible(),false);
   A.equal(await seat.isVisible(),true);
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});
   await p.clock.runFor(5100);
   A.equal(await host.getAttribute('data-nora-shelf-pose'),'idle');
   A.equal(await host.getAttribute('data-nora-shelf-book'),'aligned');
   A.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[]);
   A.deepEqual(errors,[]);
   console.log(look,reduce?'reduced motion':'three poses and anchor', 'saved shelf state, unchanged campaign save');
  }finally{await p.close();}
 }
 try{await Promise.all([run(false),run(true),run(true,true)]);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
