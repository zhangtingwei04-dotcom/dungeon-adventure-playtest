// Wreck environmental depth shared by original game and preview.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const window={};
for(const name of ['wreck_current_layout_v1','battle_scene_layers_v1'])
 new Function('window',fs.readFileSync(path.join(__dirname,'../assets',name+'.js'),'utf8'))(window);
const C=window.DungeonBattleSceneLayersV1;
const objects=window.DUNGEON_WRECK_CURRENT_LAYOUT.scenes.wreck.filter(o=>o.visible&&!o.previewOnly);
const layers=C.partition(objects),original=JSON.stringify(objects);
let count=0;function ck(value,message){assert(value,message);count++;}
const wagon=objects.find(o=>C.wagon(o)),grass=objects.find(o=>o.id==='v4-grass_a12'),wheel=objects.find(o=>o.assetId==='forest4_wheel_flat');
ck(!!wagon&&!!grass&&!!wheel,'real wagon, grass, wheel');
ck(grass.x===74.5&&grass.y===77.5&&grass.width===8,'grass B side-rear placement, original size');
ck(C.split(layers,216).under.includes(grass),'middle-distance front paws in front of grass');
ck(C.split(layers,190).over.includes(grass),'far-distance environment depth preserved');
const node=(o)=>({dataset:{objectId:o.id},style:{top:o.y+'%',zIndex:String(10+o.z)},classList:{contains:k=>k==='forest-v4-object'}});
const props=objects.map(node),actor={dataset:{},style:{},classList:{contains:()=>false}};
const layer={classList:{contains:k=>k==='forest-v4-layer'},children:[...props,actor]};
actor.parentElement=layer;
for(const y of [50,65,69.8,72,78.5,79.99,80,80.01,83,85.7,87.037,99]){
 const out=C.split(layers,y*2.7);
 ck(out.under.length+out.over.length===objects.length,'one draw per object at '+y);
 ck(new Set([...out.under,...out.over].map(o=>o.id)).size===objects.length,'no duplicate at '+y);
 ck(out.under.every(o=>o.y<y)&&out.over.every(o=>o.y>=y),'all props use ground anchor at '+y);
 ck(C.sortDom(layer,actor,y),'same parent layer at '+y);
 ck(props.every(n=>(Number(n.style.zIndex)<Number(actor.style.zIndex))===out.under.some(o=>o.id===n.dataset.objectId)),'canvas and DOM agree at '+y);
}
for(const o of [wagon,grass,wheel]){
 ck(C.split(layers,(o.y-1)*2.7).over.includes(o),'behind '+o.id);
 ck(C.split(layers,(o.y+1)*2.7).under.includes(o),'in front of '+o.id);
}
C.resetDom(layer);
ck(props.every((n,i)=>n.style.zIndex===String(10+objects[i].z)&&n.dataset.wreckBaseZ===undefined),'restore original scene z on rebuild');
ck(!C.sortDom(null,actor,80),'safe nonforest fallback');
ck(JSON.stringify(objects)===original,'layout unchanged');
console.log('PASS: '+count+' ground-depth checks');
const game=fs.readFileSync(path.join(__dirname,'../game.html'),'utf8'),html=fs.readFileSync(path.join(__dirname,'../wreck-battle-integration-preview.html'),'utf8'),motion=fs.readFileSync(path.join(__dirname,'../assets/encounter_motion_v1.js'),'utf8');
assert(game.includes('(depthLayer||el).appendChild(b)')&&game.includes('resetDom(child)'),'live actor shares the scene layer and is removed before rebuild');
assert(html.includes('split(sceneLayers,point.y+(motion?.y||0))'),'preview follows actual idle ground position');
assert(motion.includes('sortDom(n.parentElement,n,v.y)'),'live movement updates depth');
new Function('window',motion);
console.log('PASS: integration wiring and motion syntax');
