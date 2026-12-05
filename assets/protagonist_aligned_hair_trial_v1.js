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
 async function create({outfitTest=false,neckFit=false,pendantTest=false,bureauTest=false}={}){
  const [skin,linen,henley,atlas,headB,headC,atlasB,atlasC,uniform,pendantArt,bureauCoat,...heads]=await Promise.all([
   makeImage('portrait-underlayers/skin-r2.webp',400,500),
   ...Object.values(outfits).map(name=>makeImage('portrait-underlayers/'+name,400,500)),
   makeImage('portrait-head-rebuild/head-expressions-rest-v1.webp',columns*tileW,3*tileH),
   ...alternatives.map(k=>makeImage('portrait-head-rebuild/hair-test-'+k.toLowerCase()+'-head-v1.webp',400,262)),
   ...alternatives.map(k=>makeImage('portrait-head-rebuild/hair-test-'+k.toLowerCase()+'-expressions-v1.webp',5*tileW,4*tileH)),
   outfitTest&&!bureauTest?makeImage('protagonist-layer-trial-uniform-v1.webp',400,500):null,
   pendantTest?makeImage('portrait-head-rebuild/pendant-henley-trial-v4.svg',400,500):null,
   bureauTest?makeImage('portrait-bureau/coat-v1.webp',400,500):null,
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
  // Cut the original Henley texture at the stitched inner collar edge.
  // The source raster included skin on both sides of the V opening.
  const cleanHenley=pendantTest?document.createElement('canvas'):null;
  if(cleanHenley){
   cleanHenley.width=400;cleanHenley.height=500;
   const shirt=cleanHenley.getContext('2d',{willReadFrequently:true});
   // Follow the stitched edge through the turn into the placket. Using one
   // continuous tangent around the V avoids a small skin-coloured step there.
   shirt.save();
   shirt.clip(new Path2D('M0 0H143V268C165 283 190 298 221 307C235 311.7 244.4 315 249.5 319.2C255 323.8 257.7 333.2 261.7 343.9Q264.1 350.2 266.2 345.2C268 340.7 269.2 331 270.3 323.5Q284 315 277 306Q270 293 259 282L264 279V0H400V500H0Z'));
   shirt.drawImage(henley,0,0);
   shirt.restore();
   // Remove the faint matte haze around the shoulder/sleeve silhouette and
   // shave remaining pink pixels at the transparent neckline edge only.
   const frame=shirt.getImageData(0,0,400,500), pixels=frame.data;
   const source=new Uint8ClampedArray(pixels);
   for(let y=257;y<500;y++)for(let x=0;x<400;x++){
    const i=(y*400+x)*4,alpha=source[i+3];
    if(!alpha)continue;
    if(alpha<10){pixels[i+3]=0;continue;}
    if(x<144||x>265||y>350)continue;
    let edge=false;
    for(let dy=-1;dy<=1&&!edge;dy++)for(let dx=-1;dx<=1;dx++){
     if(source[((y+dy)*400+x+dx)*4+3]<20){edge=true;break;}
    }
    if(edge&&source[i]-source[i+1]>30&&source[i]-source[i+2]>43){
     pixels[i+3]=Math.round(alpha*.27);
    }
   }
   shirt.putImageData(frame,0,0);
  }
  // Prepare the actual garment layer, with exactly the same fit on and off.
  const fittedHenley=pendantArt&&neckFit?document.createElement('canvas'):null;
  const collarBacking=fittedHenley?document.createElement('canvas'):null;
  if(collarBacking){
   collarBacking.width=400;collarBacking.height=500;
   const backing=collarBacking.getContext('2d');
   backing.clip(new Path2D('M254 272H259Q269 278 276 288L281 300L273 314L257 310Z'));
   // Continue the original skin shading behind the removed far collar fringe.
   for(const [from,to,top,bottom] of bands){
    backing.drawImage(skin,0,from,400,to-from,10,top,400,bottom-top);
   }
  }
  if(fittedHenley){
   fittedHenley.width=400;fittedHenley.height=500;
   const shirt=fittedHenley.getContext('2d');
   shirt.drawImage(cleanHenley,0,0,400,248,0,0,400,248);
   for(const [from,to,top,bottom] of bands){
    shirt.drawImage(cleanHenley,0,from,400,to-from,0,top,400,bottom-top);
   }
  }
  const bodyClip=new Path2D('M0 0H400V264H300L292 297L280 351L257 355L227 313L173 283L130 264H0Z');
  if(pendantTest)bodyClip.addPath(new Path2D('M140 259H270L289 350H208L145 300Z'));
  ctx.save();ctx.clip(bodyClip);ctx.drawImage(skin,0,0);ctx.clearRect(0,0,400,262);ctx.restore();
  const body=ctx.getImageData(0,0,400,500),garment={linen,henley},head=Object.fromEntries(Object.keys(states).map((key,i)=>[key,heads[i]])),cache=new Map();
  if(bureauCoat){
   // Tailor the coat only. Anchor collar and hem to the existing portrait grid;
   // give the sloping shoulders and upper chest more room without moving the head.
   const tailored=document.createElement('canvas');tailored.width=400;tailored.height=500;
   const fabric=tailored.getContext('2d');fabric.imageSmoothingQuality='high';
   fabric.drawImage(bureauCoat,0,0,400,272,0,0,400,272);
   const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*(3-2*t);};
   for(let y=272;y<500;y++){
    const extra=.10*ease((y-272)/65)*ease((495-y)/110);
    fabric.drawImage(bureauCoat,0,y,400,1,-155*extra,y,400*(1+extra),1);
   }
   // Shape the standing collar on this coat layer only. Trim the upturned
   // far corner, close the long slit, and preserve the placket beneath it.
   fabric.save();
   fabric.globalCompositeOperation='destination-out';
   fabric.fill(new Path2D('M247 247H266V262Q263 261.9 261.1 263Q258 264.9 253 265.4L247 266Z'));
   fabric.restore();
   const collarShape=new Path2D('M225 263.2Q233 264.4 237.4 267.2Q240.2 269.3 243 273Q245.2 269.1 250.6 267.5Q256.8 266 261.9 262.2Q263.1 262.5 263.1 264L264.6 280.7Q259.9 287.1 245 291.4L240.5 290.2Q232 288 224.5 285.3Z');
   const wool=fabric.createLinearGradient(0,263,0,292);
   wool.addColorStop(0,'#49403a');wool.addColorStop(.2,'#302a29');wool.addColorStop(.83,'#282525');wool.addColorStop(1,'#211f20');
   fabric.save();fabric.clip(collarShape);
   // Blend the replacement into the existing wool on both sides of the notch.
   const join=fabric.createLinearGradient(222,0,264,0);
   join.addColorStop(0,'#0000');join.addColorStop(.21,'#000');join.addColorStop(.8,'#000');join.addColorStop(1,'#0000');
   const front=document.createElement('canvas');front.width=400;front.height=500;
   const top=front.getContext('2d');
   top.fillStyle=wool;top.fillRect(222,258,45,36);
   top.globalCompositeOperation='destination-in';top.fillStyle=join;top.fillRect(222,258,45,36);
   fabric.drawImage(front,0,0);fabric.restore();
   const piping=new Path2D('M225.5 263.5Q233 264.7 237.4 267.5Q240.3 269.6 243 273Q245.6 269.3 250.8 267.8Q257.1 266.2 262.1 262.9');
   fabric.save();fabric.lineCap='round';fabric.lineJoin='round';
   fabric.lineWidth=1.75;fabric.strokeStyle='#49372e';fabric.stroke(piping);
   fabric.lineWidth=.85;fabric.strokeStyle='#937861';fabric.stroke(piping);
   fabric.lineWidth=.75;fabric.strokeStyle='#171516';fabric.stroke(new Path2D('M243 273Q243.2 282.1 245 291'));
   fabric.restore();
   garment.bureau=tailored;
  }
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
    if(id==='uniform'||id==='bureau'){
     t.save();
     t.clip(new Path2D('M152 262H262L259 283L249 297L243 300L159 274Z'));
     t.drawImage(skin,0,0);
     t.restore();
    }else t.putImageData(body,0,0);
    if(id!=='bureau')t.drawImage(clothes,0,0);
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
  const necklaceStage=pendantArt?document.createElement('canvas'):null;
  if(necklaceStage){necklaceStage.width=400;necklaceStage.height=500;}
  const necklaceCtx=necklaceStage?.getContext('2d');
  const pendantOffsets={center:[0,0],up:[0,-5],down:[0,5],left:[-4,0],right:[4,0]};
  return ({expression,outfit,hair='A',pendant=false,pendantPosition='center'})=>{
   const safePosition=Object.hasOwn(pendantOffsets,pendantPosition)?pendantPosition:'center';
   const layerFit=cleanHenley&&outfit==='henley';
   const accessory=layerFit&&pendant;
   const key=hair+':'+outfit+':'+expression+(accessory?':pendant:'+safePosition:'');
   if(!order.includes(expression)||!Object.hasOwn(garment,outfit)||!['A','B','C'].includes(hair))throw Error('Unknown portrait variant');
   if(!cache.has(key)){
    ctx.putImageData(body,0,0);
    const replacementFrame=hair==='A'?replacement[expression]:alternateFrames[hair][expression];
    ctx.drawImage(hair==='A'?(head[expression]||head.neutral):alternateHead[hair],0,0);
    // Replace the registered face region as complete pixels; preserve that hairstyle's foreground.
    if(replacementFrame)ctx.putImageData(replacementFrame,195,100);
    if(!layerFit){
     if(outfit!=='bureau')ctx.drawImage(garment[outfit],0,0);
     if(outfitTest)ctx.putImageData(fixedTorsos[outfit],0,262);
    }
    if(cache.size>=24)cache.delete(cache.keys().next().value);
    if(fitCtx){
     fitCtx.clearRect(0,0,400,500);
     fitCtx.drawImage(canvas,0,0,400,248,0,0,400,248);
     for(const [from,to,top,bottom] of bands){
      fitCtx.drawImage(canvas,0,from,400,to-from,0,top,400,bottom-top);
     }
    }
    if(outfit==='bureau'){
     const surface=fitCtx||ctx;
     surface.drawImage(garment.bureau,0,0);
    }
    if(layerFit){
     const surface=fitCtx||ctx;
     if(collarBacking){
      surface.save();
      surface.globalCompositeOperation='destination-over';
      surface.drawImage(collarBacking,0,0);
      surface.restore();
     }
     // Body → entire necklace → shirt. Alpha of the shirt decides what shows.
     if(accessory){
      necklaceCtx.clearRect(0,0,400,500);
      necklaceCtx.drawImage(pendantArt,...pendantOffsets[safePosition]);
      // An adjusted chain cannot protrude past the character silhouette.
      necklaceCtx.globalCompositeOperation='destination-in';
      necklaceCtx.drawImage(surface.canvas,0,0);
      necklaceCtx.globalCompositeOperation='source-over';
      surface.drawImage(necklaceStage,0,0);
     }
     surface.drawImage(fittedHenley||cleanHenley,0,0);
    }
    cache.set(key,(fitted||canvas).toDataURL('image/png'));
   }
   return cache.get(key);
  };
 }
 window.DungeonProtagonistAlignedHairTrialV1={create};
})();
