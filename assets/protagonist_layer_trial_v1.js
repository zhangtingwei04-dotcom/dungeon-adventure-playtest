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
 const skinMask=()=>{
  const c=canvas(),ctx=c.getContext('2d');
  // Keep the fringe, outer contour and nose from the chosen hair/head variant.
  for(const [x,y,w,h] of [[237,143,25,15],[289,145,19,13],[272,202,36,20]]){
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
  const [base,side,uniform,sad,laugh]=await Promise.all(['base','side','uniform','sad','laugh'].map(load));
  const top=topMask(222,238,true),bottom=topMask(222,238,false),face=skinMask();
  const heads={A:raster(side,top),B:raster(base,top)};
  const outfits={home:raster(base,bottom),uniform:raster(uniform,bottom)};
  const expressions={sad:raster(sad,face),laugh:raster(laugh,face)};
  const work=canvas(),ctx=work.getContext('2d');
  return ({hair,outfit,expression})=>{
   ctx.clearRect(0,0,width,height);ctx.globalCompositeOperation='source-over';
   ctx.drawImage(outfits[outfit],0,0);
   // Complementary opacity ramps sum to a fully opaque neck seam.
   ctx.globalCompositeOperation='lighter';ctx.drawImage(heads[hair],0,0);
   ctx.globalCompositeOperation='source-over';
   if(expressions[expression])ctx.drawImage(expressions[expression],0,0);
   return work.toDataURL('image/png');
  };
 }
 window.DungeonProtagonistLayerTrialV1={create};
})();
