/* Resident prop display: simple grouped life traces.
 * Coordinates use the approved 1280x720 scene artwork. No inventory mutations. */
(function(root){'use strict';
 const art={bag:'assets/interiors/furniture/travel-bag-realistic-v2.svg?v=1'};
 // Keep one recognizable trace, not a collection of tiny accessories.
 const positions={'entry-bench':{bag:[219,406,112,96]}};
 function layout(items,scene,legacy=false){
  if(scene!=='rental-washroom-entry')return [];
  return items.filter(v=>v.scene===scene&&v.key==='bag'&&v.status==='placed'&&v.location==='entry-bench').slice(0,1).map(v=>({...v,rect:positions['entry-bench'].bag,src:art.bag}));
 }
 function create({entry,inner,legacy=()=>false}){
  const doc=entry.ownerDocument,nodes=new Map();
  function paint(items,scene,lit=true){
   const visible=layout(items,scene,legacy()),keep=new Set(visible.map(v=>v.id));
   for(const [id,node] of nodes)if(!keep.has(id))node.hidden=true;
   for(const item of visible){
    const parent=scene==='rental-washroom-entry'?entry:inner.parentElement;
    let node=nodes.get(item.id);
    if(!node){node=doc.createElement('img');node.alt='';node.setAttribute('aria-hidden','true');node.dataset.npcPersonalProp=item.id;node.src=item.src;Object.assign(node.style,{position:'absolute',pointerEvents:'none',objectFit:'contain',zIndex:'2'});nodes.set(item.id,node);}
    const [x,y,w,h]=item.rect;
    if(node.parentElement!==parent){if(scene==='rental-washroom-entry')entry.insertBefore(node,entry.querySelector('.entry-opening'));else inner.after(node);}
    Object.assign(node.style,{left:x/12.8+'%',top:y/7.2+'%',width:w/12.8+'%',height:h/7.2+'%',filter:(scene==='rental-washroom-entry'&&!lit?'brightness(.29) saturate(.72) ':'')+({bag:'hue-rotate(19deg) saturate(.72) brightness(.88)',shoes:'saturate(.8) brightness(.83)',towel:'sepia(.45) hue-rotate(85deg) saturate(.68)',bottle:'hue-rotate(35deg) saturate(.65)',cup:'sepia(.25) saturate(.7)',brush:'saturate(.75)',powder:'sepia(.18)',soap:'saturate(.72)'}[item.key]||'none')});
    node.hidden=false;
   }
  }
  return Object.freeze({paint,layers:()=>[...nodes.values()].filter(n=>!n.hidden),hit:(x,y)=>[...nodes.values()].reverse().find(n=>{if(n.hidden)return false;const r=n.getBoundingClientRect();return r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;})?.dataset.npcPersonalProp||null});
 }
 root.DungeonNpcPersonalArtV1=Object.freeze({layout,create,positions});
})(window);
