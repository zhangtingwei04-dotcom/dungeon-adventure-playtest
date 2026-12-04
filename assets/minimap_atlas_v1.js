/* Local minimap atlas: add each floor with its scene nodes and same-floor route points.
 * Optional plan geometry uses grid coordinates. Walls and doors do not grant access.
 */
(function(root){'use strict';
 const floorPoint=([x,y])=>[13.4+x*20.8,3+y*6.3];
 const floorNode=(name,at,label)=>{
  const pos=floorPoint(at),labelAt=floorPoint(label);
  return {name,at:pos,labelDx:labelAt[0]-pos[0],labelDy:labelAt[1]-pos[1]};
 };
 const rects=[{"id":"rental-corridor","name":"二樓公共走廊","rect":[0.45,4,13.1,2],"shell":false},{"id":"rental-room","name":"主角出租屋","rect":[1,0,4,4],"shell":false},{"id":"resident-room:aino","name":"艾諾房","rect":[5,0,4,4],"shell":true},{"id":"resident-room:tenant-b","name":"住戶房","rect":[9,0,4,4],"shell":true},{"id":"storage-room","name":"共用儲物間","rect":[2,6,3,3],"shell":true},{"id":"rental-washroom-entry","name":"盥洗前室","rect":[9,6,3,2],"shell":false},{"id":"rental-washroom","name":"公共盥洗間","rect":[8,8,5,3],"shell":false}];
 const openings=[{"to":"rental-room","wallY":4,"centerX":3,"width":1},{"to":"resident-room:aino","wallY":4,"centerX":7,"width":1},{"to":"resident-room:tenant-b","wallY":4,"centerX":11,"width":1},{"to":"storage-room","wallY":6,"centerX":3.5,"width":1},{"to":"rental-washroom-entry","wallY":6,"centerX":10.5,"width":1},{"to":"rental-washroom","wallY":8,"centerX":10.5,"width":1.5}];
 const buildResidencePlan=roomRects=>({
  rooms:roomRects.map(r=>{
   const [x,y,w,h]=r.rect;
   const label=({'resident-room:aino':'艾諾房','resident-room:tenant-b':'住戶房','storage-room':'儲物間'})[r.id]||r.name;
   const [x1,y1]=floorPoint([x,y]),[x2,y2]=floorPoint([x+w,y+h]);
   const labelAt=r.shell&&y===0?floorPoint([x+w/2,.85]):null;
   return {id:r.id,label,shell:r.shell,labelAt,bounds:[x1,y1,x2,y2],...(r.outline?{outline:r.outline.map(floorPoint)}:{})};
  }),
  doors:openings.map(d=>{
   const left=floorPoint([d.centerX-d.width/2,d.wallY]);
   const right=floorPoint([d.centerX+d.width/2,d.wallY]);
   const kind=({'rental-room':'inward-door','rental-washroom-entry':'outward-door','rental-washroom':'slide'})[d.to]||null;
   return {id:d.to,x1:left[0],x2:right[0],y:left[1],shell:roomRects.some(r=>r.id===d.to&&r.shell),kind};
  })
 });
 const residencePlan=buildResidencePlan(rects);
 const trialResidencePlan=buildResidencePlan([
  ...rects.map(r=>{
   if(r.id==='storage-room')return {...r,rect:[1.2,6,3.8,5]};
   if(r.id==='rental-washroom-entry')return {...r,rect:[9,6,4,2]};
   return r;
  }),
  {id:'storage-side-room',name:'小房間',rect:[5,6,3,5],shell:true,
   outline:[[5,6],[9,6],[9,8],[8,8],[8,11],[5,11]]}
 ]);
 const route=(from,to,...points)=>({from,to,doorId:to,points:points.map(floorPoint)});
 const areas=[
  {
   id:'residence-floor-2',width:318,plan:residencePlan,
   nodes:{
    'rental-room':floorNode('出租屋',[3,2.8],[3,.85]),
    'rental-corridor':floorNode('二樓走廊',[8,5.55],[5.65,4.88]),
    'rental-washroom-entry':floorNode('前室',[10.5,7.7],[10.5,6.54]),
    'rental-washroom':floorNode('盥洗間',[10.5,10.25],[10.5,8.80])
   },
   routes:[
    route('rental-corridor','rental-room',[8,5.55],[3,5.55],[3,4],[3,2.8]),
    route('rental-corridor','rental-washroom-entry',[8,5.55],[10.5,5.55],[10.5,6],[10.5,7.7]),
    route('rental-washroom-entry','rental-washroom',[10.5,7.7],[10.5,8],[10.5,10.25])
   ]
  },
  {
   id:'residence-street',width:440,
   nodes:{'rental-street':{name:'城鎮街道',at:[277,50]}},
   routes:[]
  }
 ];
 const trialResidenceArea={...areas[0],plan:trialResidencePlan};
 const byScene=new Map();
 for(const area of areas)for(const id of Object.keys(area.nodes))byScene.set(id,area);
 root.DungeonMinimapAtlasV1=Object.freeze({areaForScene:(id,trial=false)=>{
  const area=byScene.get(id);
  return trial&&area===areas[0]?trialResidenceArea:area||null;
 }});
})(window);
