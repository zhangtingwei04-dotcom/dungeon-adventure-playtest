// Opt-in city dialogue preview. Does not read, write, or change a character save.
(() => {
 const outfits={linen:'linen-r2.webp',henley:'henley-r2.webp'};
 const states={neutral:'head-01-v2.webp',tired:'head-05-v2.webp',sad:'head-07-v2.webp',surprise:'head-04-v2.webp',laugh:'head-08-v2.webp',fear:'head-17-v2.webp'};
 const rest=['smile','think','determined','alert','puzzled','resigned','drowsy','shy','angry','relieved','hurt','disgust'];
 const tileW=124,tileH=138,columns=4;
 const order=['neutral','smile','think','surprise','tired','determined','sad','laugh','alert','puzzled','resigned','drowsy','shy','angry','relieved','hurt','fear','disgust'];
 const alternatives=['B','C'];
 const makeImage=(relative,width,height)=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{
   if(image.naturalWidth!==width||image.naturalHeight!==height)reject(Error('Invalid portrait dimensions'));
   else resolve(image);
  };
  image.onerror=reject;
  image.src=new URL('./assets/'+relative,location.href).href;
 });
 async function create({outfitTest=false,neckFit=false,pendantTest=false}={}){
  const [skin,linen,henley,atlas,headB,headC,atlasB,atlasC,uniform,pendantArt,pendantStone,...heads]=await Promise.all([
   makeImage('portrait-underlayers/skin-r2.webp',400,500),
   ...Object.values(outfits).map(name=>makeImage('portrait-underlayers/'+name,400,500)),
   makeImage('portrait-head-rebuild/head-expressions-rest-v1.webp',columns*tileW,3*tileH),
   ...alternatives.map(k=>makeImage('portrait-head-rebuild/hair-test-'+k.toLowerCase()+'-head-v1.webp',400,262)),
   ...alternatives.map(k=>makeImage('portrait-head-rebuild/hair-test-'+k.toLowerCase()+'-expressions-v1.webp',5*tileW,4*tileH)),
   outfitTest?makeImage('protagonist-layer-trial-uniform-v1.webp',400,500):null,
   pendantTest?makeImage('portrait-head-rebuild/pendant-henley-trial-v5.svg',400,500):null,
   pendantTest?makeImage('portrait-head-rebuild/pendant-henley-trial-v6.svg',400,500):null,
   ...Object.values(states).map(name=>makeImage('portrait-head-rebuild/'+name,400,262))
  ]);
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=500;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  // Remap only the composite below the jaw. All outfit layers use the same
  // fit, without moving the face or changing the portrait canvas bounds.
  const bands=[[248,264,248,263],[264,282,263,276],[282,308,276,293],
               [308,344,293,333],[344,395,333,390],[395,450,390,449],[450,500,449,500]];
  const fitted=neckFit?document.createElement('canvas'):null;
  if(fitted){fitted.width=400;fitted.height=500;}
  const fitCtx=fitted?.getContext('2d');
  // Mask only the chain with the fitted garment. The amber drop is drawn
  // separately on top so it stays visible.
  const chainLayer=pendantArt?document.createElement('canvas'):null;
  if(chainLayer){
   chainLayer.width=400;chainLayer.height=500;
   const chain=chainLayer.getContext('2d');
   chain.drawImage(pendantArt,0,0);
   chain.globalCompositeOperation='destination-out';
   if(neckFit){
    chain.drawImage(henley,0,0,400,248,0,0,400,248);
    for(const [from,to,top,bottom] of bands){
     chain.drawImage(henley,0,from,400,to-from,0,top,400,bottom-top);
    }
   }else chain.drawImage(henley,0,0);
  }
  const bodyClip=new Path2D('M0 0H400V264H300L292 297L280 351L257 355L227 313L173 283L130 264H0Z');
  ctx.save();ctx.clip(bodyClip);ctx.drawImage(skin,0,0);ctx.clearRect(0,0,400,262);ctx.restore();
  const body=ctx.getImageData(0,0,400,500),garment={linen,henley},head=Object.fromEntries(Object.keys(states).map((key,i)=>[key,heads[i]])),cache=new Map();
  if(uniform){
   // Keep only the original uniform. Its older face/skin must never enter the composite.
   const cut=document.createElement('canvas');cut.width=400;cut.height=500;
   const c=cut.getContext('2d');
   // On the new neck, the old rear collar opening projects past the throat.
   // Trim just that loop; retain the original seam, piping, and front placket.
   const collarEdge=neckFit
    ?'Q264 280 268 276Q272 273 275 277H400'
    :'Q279 272 263 267L265 263H400';
   c.clip(new Path2D('M0 250H148L154 252Q151 254 157 260C177 268 210 276 241 283Q250 285 251 295Q252 284 259 281'+collarEdge+'V500H0Z'));
   c.drawImage(uniform,0,0);
   const fit=document.createElement('canvas');fit.width=400;fit.height=500;
   const f=fit.getContext('2d');f.imageSmoothingQuality='high';
   for(let y=240;y<500;y++){
    const weight=Math.min(1,(500-y)/175),scale=1-.16*weight;
    f.drawImage(cut,0,y,400,1,214*(1-scale),y+Math.round(8*weight),400*scale,1);
   }
   garment.uniform=fit;
  }
  const fixedTorsos={};
  if(outfitTest){
   const torso=document.createElement('canvas');torso.width=400;torso.height=500;
   const t=torso.getContext('2d',{willReadFrequently:true});
   for(const [id,clothes] of Object.entries(garment)){
    t.clearRect(0,0,400,500);
    if(id==='uniform'){
     t.save();
     t.clip(new Path2D('M152 262H262L259 283L249 297L243 300L159 274Z'));
     t.drawImage(skin,0,0);
     t.restore();
    }else t.putImageData(body,0,0);
    t.drawImage(clothes,0,0);
    fixedTorsos[id]=t.getImageData(0,262,400,238);
   }
  }
  const tiles=document.createElement('canvas');tiles.width=columns*tileW;tiles.height=3*tileH;
  const t=tiles.getContext('2d',{willReadFrequently:true});t.drawImage(atlas,0,0);
  const replacement=Object.fromEntries(rest.map((key,k)=>[
   key,t.getImageData((k%columns)*tileW,Math.floor(k/columns)*tileH,tileW,tileH)
  ]));
  const alternateHead={B:headB,C:headC};
  const alternateFrames=Object.fromEntries([["B",atlasB],["C",atlasC]].map(([id,atlas])=>{
   const c=document.createElement('canvas');c.width=5*tileW;c.height=4*tileH;
   const pixels=c.getContext('2d',{willReadFrequently:true});pixels.drawImage(atlas,0,0);
   return [id,Object.fromEntries(order.map((key,k)=>[key,pixels.getImageData((k%5)*tileW,Math.floor(k/5)*tileH,tileW,tileH)]))];
  }));
  return ({expression,outfit,hair='A',pendant=false})=>{
   const accessory=chainLayer&&pendant&&outfit==='henley';
   const key=hair+':'+outfit+':'+expression+(accessory?':pendant':'');
   if(!order.includes(expression)||!Object.hasOwn(garment,outfit)||!['A','B','C'].includes(hair))throw Error('Unknown portrait variant');
   if(!cache.has(key)){
    ctx.putImageData(body,0,0);
    const replacementFrame=hair==='A'?replacement[expression]:alternateFrames[hair][expression];
    ctx.drawImage(hair==='A'?(head[expression]||head.neutral):alternateHead[hair],0,0);
    // Replace the registered face region as complete pixels; preserve that hairstyle's foreground.
    if(replacementFrame)ctx.putImageData(replacementFrame,195,100);
    ctx.drawImage(garment[outfit],0,0);
    if(outfitTest)ctx.putImageData(fixedTorsos[outfit],0,262);
    if(cache.size>=24)cache.delete(cache.keys().next().value);
    if(fitCtx){
     fitCtx.clearRect(0,0,400,500);
     fitCtx.drawImage(canvas,0,0,400,248,0,0,400,248);
     for(const [from,to,top,bottom] of bands){
      fitCtx.drawImage(canvas,0,from,400,to-from,0,top,400,bottom-top);
     }
    }
    if(accessory){
     const surface=fitCtx||ctx;
     surface.drawImage(chainLayer,0,0);
     surface.drawImage(pendantStone,0,0);
    }
    cache.set(key,(fitted||canvas).toDataURL('image/png'));
   }
   return cache.get(key);
  };
 }
 window.DungeonProtagonistAlignedHairTrialV1={create};
})();
