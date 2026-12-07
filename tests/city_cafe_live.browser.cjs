const {chromium}=require('playwright'),A=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/tmp/nora-chrome/chrome',args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage({viewport:{width:932,height:430},deviceScaleFactor:1,hasTouch:true,isMobile:true,reducedMotion:'reduce'});
 const base=(process.env.CAFE_TEST_URL||'http://127.0.0.1:8992/game.html')+'?campaign=city';
 const f=page.frameLocator('#citySceneRenderer'),c=f.locator('.cafe-scene-live'),host=f.locator('#residenceLobbyLive');
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const button=(r)=>page.getByRole('button',{name:r});
 const dest=()=>page.evaluate(()=>{const s=DungeonCityCampaignSaveV1.load(localStorage).state;return [s.scene,s.worldMinutes,s.flags.residentialEntryV1];});
 async function seed(t,kind){
  await page.evaluate(({t,kind})=>{
   const C=DungeonCityOpeningV1,S=DungeonCityCampaignSaveV1,W=DungeonWeatherV1;
   const s=C.create();
   for(const a of [['door','leave'],['stairs','downstairs'],['street-door','exit-lobby']])if(!C.act(s,...a).ok)throw Error('Failed to set up street');
   s.worldMinutes=t;
   for(let i=1;i<10000;i++){s.seed=i*281657;if(W.at(W.seedFor(s),t+2,s.scene).kind===kind)break;}
   if(W.at(W.seedFor(s),t+2,s.scene).kind!==kind||!S.write(localStorage,s,{replace:true}))throw Error('fixture failed '+W.at(W.seedFor(s),t+2,s.scene).kind+' '+S.valid(s));
  },{t,kind});
  await page.goto(base,{waitUntil:'domcontentloaded'});
 }
 async function visit(t,kind){
  await seed(t,kind);
  await button(/沿對街巷口前往咖啡廳/).tap();
  await c.waitFor({state:'visible'});
  A.deepEqual(await dest(),['rental-cafe',t+2,'cafe-bend']);
  if(kind==='clear'&&t>=1200)await page.locator('#citySceneRenderer').contentFrame().locator('.cafe-scene-live:not([data-stars="0.000"])').waitFor({state:'visible'});
  const v=await c.evaluate(el=>Object.fromEntries(Object.entries(el.dataset).map(([k,v])=>[k,+v])));
  return v;
 }
 try{
  await page.goto(base,{waitUntil:'domcontentloaded'});
  let light=await visit(540,'clear');A.equal(light.street,0);A.equal(light.door,0);A.equal(light.shop,0);A.equal(light.stars,0);A.equal(light.home,0);
  if(process.env.CAFE_CAPTURE)await c.screenshot({path:process.env.CAFE_CAPTURE+'_day.png'});
  await page.reload({waitUntil:'domcontentloaded'});await c.waitFor({state:'visible'});A.deepEqual(await dest(),['rental-cafe',542,'cafe-bend']);
  await button(/沿原路返回對街/).tap();await host.waitFor({state:'visible'});await c.waitFor({state:'hidden'});
  A.deepEqual(await dest(),['rental-street',544,'street-cafe-return']);A.equal(await host.getAttribute('data-facing'),'front');
  // Let the preceding travel transition finish before giving another navigation input.
  await page.waitForTimeout(750);
  await button('轉向左側街道').click();
  await f.locator('#residenceLobbyLive[data-facing=left]').waitFor({state:'visible'});
  await button(/沿對街巷口前往咖啡廳/).waitFor({state:'hidden'});
  light=await visit(1138,'clear');A(light.street>.7&&light.door>.35&&light.shop>.1);A.equal(light.home,0);
  if(process.env.CAFE_CAPTURE)await c.screenshot({path:process.env.CAFE_CAPTURE+'_evening.png'});
  light=await visit(1260,'clear');A(light.street>.7&&light.door>.35&&light.stars>.7);A.equal(light.shop,0);A(light.home>.8);
  // Check rendered light, not just the star-opacity flag. The first bright star
  // is on open sky and should stand out from adjoining pixels at phone scale.
  const skyColor=await c.evaluate(el=>[...el.getContext('2d').getImageData(1060,20,1,1).data]);
  A(skyColor[0]<27&&skyColor[1]<43&&skyColor[2]>45);
  if(process.env.CAFE_CAPTURE)require('node:fs').writeFileSync(process.env.CAFE_CAPTURE+'_night.png',Buffer.from(await c.evaluate(el=>el.toDataURL('image/png').split(',')[1]),'base64'));
  const edge=await c.evaluate(el=>{
   const g=el.getContext('2d');
   return [[632,16],[648,12]].map(([x,y])=>[...g.getImageData(x,y,1,1).data]);
  });
  A(edge.every(([r,g,b])=>r<40&&g<52&&b>38),'the small opening uses the same navy sky: '+JSON.stringify(edge));
  const contrast=(el)=>{
   const g=el.getContext('2d'),x=Math.floor(839*1280/1100),y=Math.floor(87*720/620);
   const l=(a,b)=>{const p=g.getImageData(a,b,1,1).data;return (p[0]+p[1]+p[2])/3;};
   return Math.max(l(x,y),l(x+1,y),l(x,y+1),l(x+1,y+1))-l(x+7,y);
  };
  A(await c.evaluate(contrast)>45);
  light=await visit(1260,'cloudy');A.equal(light.stars,0);A(await c.evaluate(contrast)<25);
  light=await visit(1260,'rain');A.equal(light.stars,0);A(light.wet>0&&light.street>.7);
  light=await visit(1400,'clear');A.equal(light.home,0);A(light.street>.7&&light.stars>.7);
  A.deepEqual(errors,[]);console.log('PASS cafe: access from front only, time, save/reload, reverse arrival, day/open-evening/closed-night/rain rendering');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
