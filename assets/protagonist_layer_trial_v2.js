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
  img.src=new URL('./assets/protagonist-layer-trial-'+key+'-v1.webp',location.href).href;
 });
 async function create(){
  const expressionKeys=['sad','laugh','smile','think','surprise','alert'];
  const [base,side,back,uniform,...variants]=await Promise.all(
   ['base','side','back','uniform',...expressionKeys].map(load));
  const top=topMask(222,238,true),bottom=topMask(222,238,false),face=skinMask(),faceWithoutBrow=skinMask(true);
  const heads={A:raster(side,top),B:raster(base,top),C:raster(back,top)};
  const outfits={home:raster(base,bottom),uniform:raster(uniform,bottom)};
  const expressions=Object.fromEntries(expressionKeys.map((key,i)=>[key,{withBrow:raster(variants[i],face),eyeOnly:raster(variants[i],faceWithoutBrow)}]));
  const work=canvas(),ctx=work.getContext('2d');
  return ({hair,outfit,expression})=>{
   ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='source-over';
   ctx.drawImage(outfits[outfit],0,0);
   // Complementary opacity ramps sum to a fully opaque neck seam.
   ctx.globalCompositeOperation='lighter';ctx.drawImage(heads[hair],0,0);
   ctx.globalCompositeOperation='source-over';
   if(expressions[expression])ctx.drawImage(expressions[expression][hair==='B'?'withBrow':'eyeOnly'],0,0);
   return work.toDataURL('image/png');
  };
 }
 window.DungeonProtagonistLayerTrialV1={create};
})();
