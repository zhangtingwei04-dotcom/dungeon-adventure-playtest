/* Local minimap atlas. The map renderer does not know any room IDs.
 * To add a region/floor, add an area with a pixel width, named scene nodes
 * [x,y] in its 76px-tall map, and paths matching actual game routes.
 * Path points go from 'from' to 'to'. A portal may end at a local landing
 * rather than the other area's scene. drawFrom skips shared corridor segments
 * visually; it does not shorten the route used for movement.
 */
(function(root){'use strict';
 const areas=[
  {
   id:'residence-floor-2',width:610,
   nodes:{
    'rental-room':{name:'出租屋',at:[102,29],labelDx:43,labelDy:-12},
    'rental-corridor':{name:'二樓走廊',at:[235,50]},
    'rental-washroom-entry':{name:'盥洗前室',at:[376,50]},
    'rental-washroom':{name:'盥洗間',at:[516,50]}
   },
   routes:[
    {from:'rental-corridor',to:'rental-room',points:[[235,50],[102,50],[102,29]]},
    {from:'rental-corridor',to:'rental-washroom-entry',points:[[235,50],[376,50]]},
    {from:'rental-washroom-entry',to:'rental-washroom',points:[[376,50],[516,50]]},
    {from:'rental-corridor',to:'rental-street',points:[[235,50],[166,50],[166,66]],drawFrom:1,portal:'stairs'}
   ]
  },
  {
   id:'residence-street',width:440,
   nodes:{'rental-street':{name:'城鎮街道',at:[277,50]}},
   routes:[{from:'rental-street',to:'rental-corridor',points:[[277,50],[145,50]],portal:'stairs'}]
  }
 ];
 const byScene=new Map();
 for(const area of areas)for(const id of Object.keys(area.nodes))byScene.set(id,area);
 root.DungeonMinimapAtlasV1=Object.freeze({areaForScene:id=>byScene.get(id)||null});
})(window);
