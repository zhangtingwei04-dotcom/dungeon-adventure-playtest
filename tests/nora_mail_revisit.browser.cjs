const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const base=(process.env.NORA_TEST_URL||'http://127.0.0.1:8978/game.html')+'?campaign=city';
 async function run(moss){
  const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const f=p.frameLocator('#citySceneRenderer'),host=f.locator('#residenceLobbyLive'),prop=f.locator('[data-nora-mail-prop]');
  const button=name=>p.getByRole('button',{name,exact:true});
  const item='未拆封的信',key='lantern:nora-mail-preview:v2:'+(moss?'moss':'blue');
  const facing=()=>host.getAttribute('data-lobby-facing');
  const saved=()=>p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),key);
  async function tick(n=800){await p.clock.runFor(n);}
  async function tap(name){await button(name).tap();await tick();}
  async function until(name){for(let n=0;n<15;n++){if(await button(name).isVisible())return;await tick(200);}throw Error('missing '+name);}
  async function checkBag(){
   await p.locator('[data-info-tab="inventory"]').evaluate(b=>b.click());
   const row=p.locator('.bag-item').filter({has:p.getByText(item,{exact:true})});
   A.equal(await row.count(),1);
   A.equal(await row.locator('.bag-item-quantity').textContent(),'×1');
  }
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  try{
   await p.clock.install();await p.clock.pauseAt(new Date(Date.now()+2000));
   await p.goto(base+'&nora-mail-test=1'+(moss?'&nora-outfit=moss':''),{waitUntil:'domcontentloaded'});
   await host.waitFor({state:'visible'});await tick(1800);
   if(moss){
    await until('轉身看看');await tap('轉身看看');await until('晚點再拿');
    A.equal(await facing(),'counter');A.equal(await prop.isVisible(),true);
    await tap('晚點再拿');A.equal(await prop.isVisible(),false);
   }else{
    await until('先不理會');await tap('先不理會');
    A.equal(await facing(),'stairs');A.equal(await prop.isVisible(),false);
    A.equal(await button('先不理會').isVisible(),false);
   }
   A.equal((await saved()).received,false);
   await tap('測試：等到收班後');
   if(await facing()==='stairs')await tap('從樓梯口回望大廳');
   A.equal(await button('找諾拉領信').count(),0);
   A.equal(await prop.isVisible(),false);A.equal((await saved()).received,false);
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick();
   A.equal((await saved()).stage,1);A.equal(await button('先不理會').isVisible(),false);
   await tap('測試：等到隔日值班');
   await until('轉身看看');await tap('先不理會');
   await tick(800);
   A.equal(await facing(),'stairs');A.equal(await button('先不理會').isVisible(),false);
   await tap('從樓梯口回望大廳');await tap('找諾拉領信');await until('收下信');
   A.equal(await prop.isVisible(),true);
   const frame=f.locator('[data-nora-seated-wardrobe="'+(moss?'braid-slate':'bun-moss')+'"]');
   A.equal(await frame.count(),1);
   await tap('收下信');await tick(1600);
   A.equal((await saved()).received,true);A.equal(await prop.isVisible(),false);
   A.equal(await button('找諾拉領信').count(),0);
   await checkBag();
   await p.reload({waitUntil:'domcontentloaded'});await host.waitFor({state:'visible'});await tick(1900);
   A.equal(await button('先不理會').isVisible(),false);A.equal(await button('找諾拉領信').count(),0);
   await checkBag();
   A.deepEqual(await p.evaluate(()=>Object.keys(localStorage)),[]);
   A.deepEqual(errors,[]);
   console.log(moss?'moss deferral':'blue ignore','close, reload, next shift, manual pickup, no repeat');
  }finally{await p.close();}
 }
 try{await Promise.all([run(false),run(true)]);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
