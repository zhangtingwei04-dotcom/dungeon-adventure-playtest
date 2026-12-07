const {test}=require('node:test'),assert=require('node:assert/strict');
const {stateAt,frontLevels}=require('../assets/residence_street_weather_v1.js');
const s=(minute,kind='clear',extras={})=>stateAt({minute,weather:{kind},light:{outsideBrightness:.8},...extras});
test('one solar direction turns through noon, shadow vanishes in rain and darkness',()=>{
 const am=s(510),noon=s(720),pm=s(1015);
 assert(am.cast[0]>0&&pm.cast[0]<0);
 assert(Math.hypot(...noon.cast)<Math.min(Math.hypot(...am.cast),Math.hypot(...pm.cast)));
 assert.equal(s(720,'rain').castStrength,0);
 assert.ok(s(720,'cloudy').castStrength<s(720).castStrength);
 assert.equal(s(1200).castStrength,0);
});
test('night lamps use the game clock including the midnight boundary',()=>{
 assert.equal(s(1079).lamp,0);assert(s(1086).lamp>0&&s(1086).lamp<1);
 assert.equal(s(1093).lamp,1);assert.equal(s(1440).lamp,1);
 assert(s(353).lamp>0&&s(353).lamp<1);assert.equal(s(360).lamp,0);
});
test('cloud buildup precedes rain, puddles follow weather history rather than particles',()=>{
 assert(s(720,'clear',{approach:.8}).cloud>.5);
 const newRain=s(720,'rain',{weather:{kind:'rain',rain:.8},actual:{wet:0,puddles:0}});
 const formerRain=s(720,'clear',{actual:{wet:.40,puddles:.2}});
 assert.equal(newRain.water,0);assert(formerRain.water>.2&&formerRain.rain===0);
 assert.equal(s(720,'clear',{actual:{wet:0,puddles:0}}).water,0);
 assert.equal(stateAt({minute:720,weather:{kind:'rain',rain:.9},actual:{puddles:1},mode:'rain'},{water:.48,wet:.6}).water,.48);
});

test('front and left views share a lamp clock regardless of preview weather',()=>{
 for(const t of [0,347,355,360,720,1079,1080,1087,1093,1200,1450])
  for(const kind of ['clear','rain','snow','storm']) assert.equal(frontLevels(t,kind).lamp,s(t,kind).lamp);
 assert.equal(frontLevels(720,'clear').dark,0);
 assert.equal(frontLevels(1200,'rain').dark,1);
 assert(frontLevels(720,'rain').weather<frontLevels(720,'clear').weather);
});

test('storm fills additional hollows over time and recedes after the storm',()=>{
 const {readFileSync}=require('node:fs'),{runInNewContext}=require('node:vm');
 const ctx={window:{}};runInNewContext(readFileSync(require.resolve('../assets/weather_system_v1.js'),'utf8'),ctx);
 const w=ctx.window.DungeonWeatherV1;
 const profile=w.profileFor('rental-street');
 const steadyRain=w.environmentStep({},'rain',18,180,profile);
 const storm=w.environmentStep({},'storm',18,180,profile);
 const laterRain=w.environmentStep(storm,'rain',18,75,profile);
 assert(steadyRain.puddles>0);assert.equal(steadyRain.stormOverflow,0);
 assert.equal(w.environmentStep({},'storm',18,0,profile).stormOverflow,0);
 assert(storm.stormOverflow>=.45&&storm.stormOverflow<=storm.puddles);
 assert(laterRain.stormOverflow>0&&laterRain.stormOverflow<storm.stormOverflow);
 assert.equal(s(720,'rain',{actual:steadyRain}).overflow,0);
 assert.equal(s(720,'storm',{actual:storm}).overflow,1);
 const preview=stateAt({mode:'storm',weather:{kind:'storm'},actual:storm},{water:.40,overflow:.18});
 assert.equal(preview.water,.40);assert.equal(preview.overflow,.18);
});

test('the right curb takes warm reflections only while wet and lamps are on',()=>{
 const {rightCurbReflection}=require('../assets/residence_street_weather_v1.js');
 assert.deepEqual(rightCurbReflection({water:1,lamp:0,t:720}),{lamp:0,window:0});
 assert.deepEqual(rightCurbReflection({water:0,lamp:1,t:1200}),{lamp:0,window:0});
 assert.deepEqual(rightCurbReflection({water:1,lamp:1,t:1200}),{lamp:1,window:1});
 assert.deepEqual(rightCurbReflection({water:1,lamp:1,t:1300}),{lamp:1,window:1});
});

test('same light and water show progressively thicker sky decks with rain intensity',()=>{
 const d=s(720,'drizzle',{weather:{kind:'drizzle',rain:.32},actual:{puddles:.3}});
 const r=s(720,'rain',{weather:{kind:'rain',rain:.82},actual:{puddles:.3}});
 const t=s(720,'storm',{weather:{kind:'storm',rain:1},actual:{puddles:.3}});
 assert(d.cover<r.cover&&r.cover<t.cover);
 assert(d.bank<r.bank&&r.bank<t.bank);
 assert.equal(d.water,t.water);
 assert.equal(r.cloud,t.cloud);
 assert(s(720,'clear',{approach:.8}).cover>.5);
});

test('thin street mist preserves puddles and softens far lamps more than near lamps',()=>{
 const {mistLamp}=require('../assets/residence_street_weather_v1.js');
 const fog=s(720,'fog',{weather:{kind:'fog',fog:.31},actual:{puddles:.2}});
 const dry=s(720,'fog',{weather:{kind:'fog',fog:.31},actual:{puddles:0}});
 assert(fog.mist>.65);assert.equal(fog.washFog,0);
 assert.equal(fog.water,s(720,'clear',{actual:{puddles:.2}}).water);
 assert.equal(dry.water,0);assert.equal(dry.rain,0);
 assert.equal(s(720,'storm',{weather:{kind:'storm',fog:.12}}).mist,0);
 assert.equal(mistLamp(393,fog.mist).core,1);
 assert(mistLamp(98,fog.mist).core<.8);
 assert(mistLamp(98,fog.mist).halo>mistLamp(302,fog.mist).halo);
});

test('foreground mist is especially visible in the fog preview without adding water',()=>{
 const sample={minute:720,weather:{kind:'fog',fog:.31,rain:0},actual:{puddles:0}};
 const natural=stateAt(sample),preview=stateAt({...sample,mode:'fog'});
 assert(natural.frontMist>.35&&natural.frontMist<natural.mist);
 assert(preview.frontMist>natural.frontMist*2);
 assert.equal(preview.water,0);
 assert.equal(stateAt({...sample,mode:'rain',weather:{kind:'rain',fog:.095,rain:.82}}).frontMist,0);
});

test('the connected right mist bank drifts left and fades cleanly at the seam',()=>{
 const {rightMistBank}=require('../assets/residence_street_weather_v1.js');
 const first=rightMistBank(0,true),next=rightMistBank(5,true);
 assert(first.x>next.x&&first.alpha>.9&&next.alpha>.9);
 const wrap=(1-.22)/.062;
 assert(rightMistBank(wrap-.02,true).alpha<.005);
 assert(rightMistBank(wrap+.02,true).alpha<.005);
 assert.deepEqual(rightMistBank(2,false),rightMistBank(310,false));
});

test('blizzard reuses drifting street mist without a full-screen fog wash',()=>{
 const at=(kind,snow)=>s(720,kind,{weather:{kind,snow,fog:.24},actual:{snowCover:.73}});
 const light=at('blizzard',.48),heavy=at('blizzard',1);
 assert(heavy.mist>light.mist&&heavy.frontMist>light.frontMist);
 assert(heavy.mist>.8&&heavy.frontMist>.8);
 assert.equal(heavy.washFog,0);
 assert.equal(heavy.snowCover,.73);
 assert.equal(at('snow',1).frontMist,0);
});

test('street windows fade independently and a few remain lit after midnight',()=>{
 const {windowAt,windows}=require('../assets/residence_street_weather_v1.js');
 const count=t=>windows.filter(w=>windowAt(w,t)>.01).length;
 assert.equal(count(720),0);
 assert(count(1070)>0&&count(1070)<count(1140));
 assert.equal(count(1140),windows.length);
 assert(count(0)>0&&count(0)<windows.length);
 assert.equal(count(60),1);
 assert.equal(count(360),0);
 assert.equal(windowAt(windows[0],1350),1);
 assert(windowAt(windows[0],354)>0&&windowAt(windows[0],354)<1);
});

test('rental arch follows the actual lobby wall lamp, not the counter or a household timer',()=>{
 const {lobbyWindowLevel}=require('../assets/residence_street_weather_v1.js');
 assert.equal(lobbyWindowLevel({wallOn:false,wallStrength:1,counterOil:true},1),0);
 assert.equal(lobbyWindowLevel({wallOn:true,wallStrength:.72,counterOil:false},1),.72);
 assert(lobbyWindowLevel({wallOn:true,wallStrength:1},0)<.25);
 assert.equal(lobbyWindowLevel(null,1),0);
});

test('preview stars follow the night clock and cloud cover, regardless of street lamp schedule',()=>{
 const {starVisibility}=require('../assets/residence_street_weather_v1.js');
 const v=(t,kind='clear',cover=0,night=1)=>starVisibility({t,kind,cover,night});
 assert.equal(v(840),0);assert.equal(v(440),0);assert.equal(v(1100),0);
 assert(v(1150)>0&&v(1150)<1);assert.equal(v(1245),1);assert.equal(v(30),1);
 assert(v(350)>0&&v(350)<1);
 assert(v(1245,'cloudy',.64)>0&&v(1245,'cloudy',.64)<.5);
 assert.equal(v(1245,'cloudy',1),0);
 for(const kind of ['rain','drizzle','storm','snow','blizzard','fog'])assert.equal(v(1245,kind,0),0);
 assert.equal(v(1245,'clear',0,0),0);
});
