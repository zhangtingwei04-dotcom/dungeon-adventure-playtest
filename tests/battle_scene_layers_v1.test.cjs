// Battle-only depth test against the real wreck composition.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};
for(const name of ['wreck_current_layout_v1','battle_scene_layers_v1'])
 new Function('window',fs.readFileSync(path.join(__dirname,'../assets',name+'.js'),'utf8'))(window);
const C=window.DungeonBattleSceneLayersV1;
const objects=window.DUNGEON_WRECK_CURRENT_LAYOUT.scenes.wreck.filter(o=>o.visible&&!o.previewOnly);
const layer=C.partition(objects);
let count=0;function ck(value,message){assert(value,message);count++;}
ck(layer.wagon.length===1,'one full wagon over the beast');
ck(layer.grass.length>=3,'actual vegetation exists below the beast');
ck(layer.scene.some(o=>o.assetId==='forest4_wheel_flat'),'detached wheel retains Y-based depth');
ck(layer.grass.every(o=>C.vegetation(o)),'all ground vegetation identified');
ck(layer.wagon.every(o=>C.wagon(o)),'wagon identified');
ck(layer.grass.length+layer.scene.length+layer.wagon.length===objects.length,'all source objects kept');
const set=new Set([...layer.grass,...layer.scene,...layer.wagon].map(o=>o.id));
ck(set.size===objects.length,'nothing drawn twice');
const html=fs.readFileSync(path.join(__dirname,'../wreck-battle-integration-preview.html'),'utf8');
ck(html.includes('DungeonBattleSceneLayersV1.partition(sceneObjects)'),'actual preview uses layering');
ck(html.includes('DungeonBattleSceneLayersV1.split(sceneLayers,point.y)'),'depth recalculates for moving monster');
for(const feetY of [150,190,216,235,275]){
 const out=C.split(layer,feetY),under=out.under.map(o=>o.id),over=out.over.map(o=>o.id),line=[...under,'MONSTER',...over];
 const pivot=line.indexOf('MONSTER');
 ck(layer.grass.every(o=>line.indexOf(o.id)<pivot),'grass below monster at '+feetY);
 ck(layer.wagon.every(o=>line.indexOf(o.id)>pivot),'wagon above monster at '+feetY);
 ck(line.length===objects.length+1&&new Set(line).size===line.length,'one draw each at '+feetY);
 ck(layer.scene.every(o=>((o.y*2.7<feetY)===under.includes(o.id))),'other props preserve feet-y sorting at '+feetY);
}
const original=JSON.stringify(objects);C.split(layer,210);ck(JSON.stringify(objects)===original,'source geometry untouched');
console.log('PASS: '+count+' battle scene depth checks');
