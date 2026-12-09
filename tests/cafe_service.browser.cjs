const {chromium}=require('playwright'),A=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/cafe-guests/live.js'),'utf8');
const schedule=vm.runInNewContext(source.split(' const assetRoot=')[0]+' return guestsAt; })()');
function fixture(table,kind){
 for(let seed=1;seed<40;seed++)for(let minute=510;minute<1150;minute++){
  const before=schedule(seed,minute-1),after=schedule(seed,minute);
  const at=(all,t)=>all.filter(p=>p.table===t);
  const event=(t)=>{
   const old=at(before,t),next=at(after,t);
   if(!old.length&&next.length&&next[0].start===minute)return next.length===1?'solo-arrival':'pair-arrival';
   if(old.length&&!next.length&&old.some(p=>p.food))return 'clear';
   if(old[0]?.start===next[0]?.start&&next.some(p=>p.food&&!old.some(o=>o.chair===p.chair&&o.food)))return 'serve';
  };
  if(event(table)===kind&&[0,1,2,3,4].every(t=>t===table||(!kind.endsWith('arrival')&&event(t)?.endsWith('arrival'))||!event(t))&&at(before,table).every(p=>p.food===(kind==='clear')))return {seed,minute};
 }
 throw Error('No suitable fixture: '+table+' '+kind);
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH,args:['--no-sandbox']});
 try{
  const p=await b.newPage({viewport:{width:932,height:430},deviceScaleFactor:1,isMobile:true,hasTouch:true});
  const issues=[];p.on('pageerror',e=>issues.push(e.message));p.on('console',m=>{if(m.type()==='error'&&m.text().startsWith('Café'))issues.push(m.text())});
  const url=(process.env.CAFE_TEST_URL||'http://127.0.0.1:8992/game.html')+'?campaign=city';
  const canvas=p.locator('#cafeInteriorLive');
  const data=k=>canvas.getAttribute('data-'+k);
  const btn=name=>p.getByRole('button',{name,exact:true});
  const click=el=>el.evaluate(e=>e.click());
  const matching=async(key,t)=>(await data(key)).split(',').filter(x=>x&&Math.floor(+x/2)===t);
  const state=async(f)=>{
   await p.goto(url,{waitUntil:'domcontentloaded'});
   await p.evaluate(({seed,minute})=>{
    const S=DungeonCityCampaignSaveV1,C=DungeonCityOpeningV1,s=C.create();
    localStorage.clear(); // Only this isolated test browser origin, never a player save.
    for(const a of [['door','leave'],['stairs','downstairs'],['street-door','exit-lobby'],['cafe-lane','visit-cafe']]){
     if(s.scene==='rental-cafe')break;
     if(!C.act(s,...a).ok)throw Error('cannot reach street');
    }
    s.seed=seed;s.worldMinutes=minute-1;s.scene='rental-cafe';s.visits={...s.visits,'rental-cafe':1};s.flags.residentialEntryV1='cafe-bend';
    if(!S.write(localStorage,s,{replace:true}))throw Error('cannot write fixture');
   },f);
   await p.reload({waitUntil:'domcontentloaded'});
   await btn('走進咖啡廳').tap();
   await p.locator('#cafeInteriorLive[data-center-art="true"]').waitFor({state:'visible'});
   await p.waitForTimeout(650);
  };
  await p.clock.install();
  if(!process.env.CAFE_ARRIVALS_ONLY)for(const table of process.env.CAFE_TABLES?process.env.CAFE_TABLES.split(',').map(Number):[0,1,2,3,4])for(const kind of ['serve','clear']){
   await state(fixture(table,kind));
   await p.clock.pauseAt(await p.evaluate(()=>Date.now())+100);
   const wait=n=>p.clock.fastForward(n);
   A.equal(await data('center-service'),'idle');
   A.equal((await matching('order-slots',table)).length>0,kind==='clear');
   const minuteBefore=await data('center-minute');
   await wait(500);
   await click(btn('稍等片刻'));
   if(await data('center-service')!==kind) console.log('debug',table,kind,fixture(table,kind),minuteBefore,await data('center-minute'),await data('service-table'),issues);
   A.equal(await data('center-service'),kind);A.equal(await data('service-table'),''+table);
   await wait(1100);A.equal(await data('center-staff'),'true');
   if(kind==='serve'){
    A.deepEqual(await matching('order-slots',table),[]);await wait(720);
    A((await matching('order-slots',table)).length>0);
   }else{
    await wait(390);A.deepEqual(await matching('order-slots',table),[]);
    A((await matching('pose-slots',table)).length>0);
    await wait(1150);A.equal(await data('center-staff'),'false');
    A((await matching('pose-slots',table)).length>0);
   }
   if(table===3&&kind==='clear'){
    await p.clock.resume();await p.reload({waitUntil:'domcontentloaded'});await canvas.waitFor({state:'visible'});
   }else {await wait(1850);await p.clock.resume();}
   A.equal(await data('center-service'),'idle');
   if(kind==='clear'){A.deepEqual(await matching('pose-slots',table),[]);A.deepEqual(await matching('order-slots',table),[]);}
   console.log('PASS café '+table+' '+kind);
  }
  for(const [table,kind] of [[2,'solo-arrival'],[3,'pair-arrival'],[4,'pair-arrival']]){
   const f=fixture(table,kind);
   await state(f);
   await p.clock.pauseAt(await p.evaluate(()=>Date.now())+100);
   await p.clock.fastForward(500);
   const alphas=async ()=>Object.fromEntries((await data('guest-alpha')).split(',').filter(Boolean).map(pair=>pair.split(':').map(Number)));
   const here=a=>Object.entries(a).filter(([slot])=>Math.floor(+slot/2)===table).map(([,alpha])=>alpha);
   const other=a=>Object.fromEntries(Object.entries(a).filter(([slot])=>Math.floor(+slot/2)!==table));
   const cap=()=>canvas.evaluate(el=>el.toDataURL());
   const before=await alphas();
   A.deepEqual(here(before),[]);A(Object.values(before).every(v=>v===1));
   await click(btn('稍等片刻'));
   A.equal(await data('center-minute'),String(f.minute));
   const begun=await alphas(),start=here(begun);
   A.equal(start.length,kind==='solo-arrival'?1:2);
   A(start.every(v=>v===start[0]&&v>0&&v<.5));A.deepEqual(other(begun),other(before));
   const shot=await cap();
   await p.clock.fastForward(430);
   const mid=here(await alphas());A(mid.every(v=>v===mid[0]&&v>start[0]&&v<1));
   A.notEqual(await cap(),shot,'guest pixels should fade, not just labels');
   A.equal(await data('center-minute'),String(f.minute));
   if(table===4){await p.clock.resume();await p.reload({waitUntil:'domcontentloaded'});await canvas.waitFor({state:'visible'});}
   else{await p.clock.fastForward(700);await p.clock.resume();}
   const done=await alphas();
   A.deepEqual(here(done),start.map(()=>1));A.deepEqual(other(done),other(before));
   A.equal(await data('center-minute'),String(f.minute));
   A.equal((await matching('order-slots',table)).length,0);
   console.log('PASS café '+table+' '+kind+' at unchanged game minute');
  }
  A.deepEqual(issues,[]);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
