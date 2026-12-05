// Local presentation only: no character, equipment, quest, or save interaction.
(() => {
 const width=400,height=500;
 const canvas=()=>{
  const c=document.createElement('canvas');c.width=width;c.height=height;return c;
 };
 const raster=(image,mask)=>{
  const c=canvas(),ctx=c.getContext('2d');ctx.drawImage(image,0,0,width,height);
  if(mask){ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);}
  return c;
 };
 const topMask=(start,end,top)=>{
  const c=canvas(),ctx=c.getContext('2d'),grad=ctx.createLinearGradient(0,start,0,end);
  grad.addColorStop(0,top?'#fff':'transparent');grad.addColorStop(1,top?'transparent':'#fff');
  ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);return c;
 };
 const skinMask=(preserveBrow=false)=>{
  const c=canvas(),ctx=c.getContext('2d');
  // Keep the fringe, outer contour and nose from the chosen hair/head variant.
  const eyePatches=preserveBrow?[[237,148,24,9],[289,148,18,8]]:[[237,143,25,15],[289,145,19,13]];
  for(const [x,y,w,h] of [...eyePatches,[272,202,36,20]]){
   ctx.save();ctx.translate(x,y);ctx.scale(w,h);
   const g=ctx.createRadialGradient(0,0,.50,0,0,1);
   g.addColorStop(0,'#fff');g.addColorStop(1,'transparent');
   ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  return c;
 };
 const load=key=>new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;
  const version=key==='sad-face'||key==='think-face'?2:1;
  img.src=new URL('./assets/protagonist-layer-trial-'+key+'-v'+version+'.webp',location.href).href;
 });
 async function create(){
  const expressionKeys=['sad','laugh','smile','think','surprise','alert'];
  const [base,side,back,uniform,neutralEyes,thinkFace,sadFace,...variants]=await Promise.all(
   ['base','side','back','uniform','neutral-eyes','think-face','sad-face',...expressionKeys].map(load));
  const faceTile=(image,x,y)=>{
   const tile=document.createElement('canvas');
   tile.width=image.naturalWidth;tile.height=image.naturalHeight;
   const ctx=tile.getContext('2d');
   ctx.drawImage(image,0,0);
   return {x,y,width:tile.width,height:tile.height,pixels:ctx.getImageData(0,0,tile.width,tile.height).data};
  };
  const [sadWithOriginalHair,thinkWithOriginalHair]=await Promise.all(['sad-original-hair','think-original-hair'].map(load));
  const replacementExpressions={
   sad:faceTile(sadWithOriginalHair,201,134),
   think:faceTile(thinkWithOriginalHair,201,134)
  };
  const neutralBTiles=faceTile(neutralEyes,212,134);
  const bFaceTiles={neutral:neutralBTiles,think:faceTile(thinkFace,200,122),sad:faceTile(sadFace,200,122)};
  const top=topMask(222,238,true),bottom=topMask(222,238,false),face=skinMask(),faceWithoutBrow=skinMask(true);
  const heads={A:raster(side,top),B:raster(base,top),C:raster(back,top)};
  const outfits={home:raster(base,bottom),uniform:raster(uniform,bottom)};
  const expressions=Object.fromEntries(expressionKeys.map((key,i)=>[key,{withBrow:raster(variants[i],face),eyeOnly:raster(variants[i],faceWithoutBrow)}]));
  const work=canvas(),ctx=work.getContext('2d');
  const fit=canvas(),fitCtx=fit.getContext('2d');
  fitCtx.imageSmoothingQuality='high';
  // Shared portrait fit: fix the face above the chin and the chest below the
  // shoulders. Bring the collar up 7px across the neck band only, tapering the
  // displacement back to zero at the chest. No source layers or UI are resized.
  function fitCollar(faceTile,blend=false,hair=null){
   fitCtx.clearRect(0,0,width,height);
   for(const [start,end,top,bottom] of [[0,244,0,244],[244,292,244,285],[292,406,285,406],[406,height,406,height]]){
    fitCtx.drawImage(work,0,start,width,end-start,0,top,width,bottom-top);
   }
   if(faceTile){
    // Keep each outfit and the published silhouette; use only the registered facial RGB.
    const {x,y,width,height,pixels}=faceTile;
    const faceRegion=fitCtx.getImageData(x,y,width,height);
    for(let i=0;i<pixels.length;i+=4){
     if(!pixels[i+3])continue;
     if(!blend){
      faceRegion.data[i]=pixels[i];faceRegion.data[i+1]=pixels[i+1];faceRegion.data[i+2]=pixels[i+2];
      continue;
     }
     if(faceRegion.data[i+3]<250)continue;
     const factor=pixels[i+3]/255;
     {
      // The crossing bangs stay above the face in all three original haircuts.
      const px=x+(i/4)%width,py=y+Math.floor(i/(4*width));
      if(py<166&&((hair==='A'&&px>=254&&px<=282)||(hair==='B'&&px>=255&&px<=281)))continue;
     }
     for(let channel=0;channel<3;channel++){
      const j=i+channel;
      faceRegion.data[j]+=factor*(pixels[j]-faceRegion.data[j]);
     }
    }
    fitCtx.putImageData(faceRegion,x,y);
   }
   return fit.toDataURL('image/png');
  }
  return ({hair,outfit,expression})=>{
   ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='source-over';
   ctx.drawImage(outfits[outfit],0,0);
   // Complementary opacity ramps sum to a fully opaque neck seam.
   ctx.globalCompositeOperation='lighter';ctx.drawImage(heads[hair],0,0);
   ctx.globalCompositeOperation='source-over';
   const redraw=replacementExpressions[expression];
   if(redraw)return fitCollar(redraw,true,hair);
   if(expressions[expression])ctx.drawImage(expressions[expression][hair==='B'?'withBrow':'eyeOnly'],0,0);
   return fitCollar(hair==='B'?bFaceTiles[expression]:null);
  };
 }
 window.DungeonProtagonistLayerTrialV1={create};
})();
