// Reversible dialogue art test. It never reads or writes a character save.
(() => {
 const width=400,height=500,faceX=200,faceY=121,tileWidth=114,tileHeight=104;
 const keys=['neutral','smile','laugh','surprise','sad','think','alert','puzzled',
             'resigned','tired','drowsy','relieved','shy','angry'];
 const canvas=(w=width,h=height)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
 };
 const load=url=>new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;
  img.src=new URL(url,location.href).href;
 });
 function band(start,end,upper){
  const c=canvas(),ctx=c.getContext('2d'),g=ctx.createLinearGradient(0,start,0,end);
  g.addColorStop(0,upper?'#fff':'transparent');g.addColorStop(1,upper?'transparent':'#fff');
  ctx.fillStyle=g;ctx.fillRect(0,0,width,height);return c;
 }
 function raster(img,mask){
  const c=canvas(),ctx=c.getContext('2d');ctx.imageSmoothingQuality='high';
  ctx.drawImage(img,0,0,width,height);ctx.globalCompositeOperation='destination-in';ctx.drawImage(mask,0,0);return c;
 }
 function protectFringe(hair,x,y){
  if(y>166||x<248||x>286)return 1;
  if(hair==='C')return 1;
  // Keep the crossing original front locks, even when the eye aperture is wider.
  const start=hair==='A'?253:255,end=hair==='A'?281:279;
  const edge=Math.min(x-start,end-x);
  return 1-Math.max(0,Math.min(1,(edge+2)/4));
 }
 async function create(){
  const [base,side,back,uniform,atlas]=await Promise.all([
   ...['base','side','back','uniform'].map(k=>load('./assets/protagonist-layer-trial-'+k+'-v1.webp')),
   load('./assets/protagonist-expression-atlas-v1.webp')
  ]);
  if(atlas.naturalWidth!==tileWidth*4||atlas.naturalHeight!==tileHeight*4)throw Error('Incomplete expression atlas');
  const upper=band(222,238,true),lower=band(222,238,false);
  const heads={A:raster(side,upper),B:raster(base,upper),C:raster(back,upper)};
  const clothes={home:raster(base,lower),uniform:raster(uniform,lower)};
  const raw=canvas(),rawCtx=raw.getContext('2d');
  const fixed=canvas(),fixedCtx=fixed.getContext('2d',{willReadFrequently:true});
  fixedCtx.imageSmoothingQuality='high';
  // Cache one immutable head/outfit fit for each valid combination.
  const neutralPixels={};
  for(const hair of Object.keys(heads))for(const outfit of Object.keys(clothes)){
   rawCtx.clearRect(0,0,width,height);rawCtx.globalCompositeOperation='source-over';rawCtx.drawImage(clothes[outfit],0,0);
   rawCtx.globalCompositeOperation='lighter';rawCtx.drawImage(heads[hair],0,0);
   fixedCtx.clearRect(0,0,width,height);
   for(const [from,to,top,bottom] of [[0,244,0,244],[244,292,244,285],[292,406,285,406],[406,500,406,500]]){
    fixedCtx.drawImage(raw,0,from,width,to-from,0,top,width,bottom-top);
   }
   neutralPixels[hair+':'+outfit]=fixedCtx.getImageData(0,0,width,height);
  }
  const a=canvas(atlas.naturalWidth,atlas.naturalHeight).getContext('2d',{willReadFrequently:true});
  a.drawImage(atlas,0,0);
  const faces=Object.fromEntries(keys.map((k,i)=>[k,a.getImageData((i%4)*tileWidth,Math.floor(i/4)*tileHeight,tileWidth,tileHeight).data]));
  const output=canvas(),out=output.getContext('2d');
  const results=new Map();
  return ({hair,outfit,expression})=>{
   const baseKey=hair+':'+outfit,key=baseKey+':'+expression;
   if(results.has(key))return results.get(key);
   const face=faces[expression],original=neutralPixels[baseKey];
   if(!face||!original)throw Error('Unknown portrait state');
   const pixels=new ImageData(new Uint8ClampedArray(original.data),width,height);
   for(let j=0;j<face.length;j+=4){
    if(!face[j+3])continue;
    const n=j/4,x=faceX+n%tileWidth,y=faceY+Math.floor(n/tileWidth),i=(y*width+x)*4;
    if(pixels.data[i+3]<250)continue;
    const opacity=face[j+3]/255*protectFringe(hair,x,y);
    for(let c=0;c<3;c++)pixels.data[i+c]+=opacity*(face[j+c]-pixels.data[i+c]);
   }
   out.putImageData(pixels,0,0);
   const url=output.toDataURL('image/png');results.set(key,url);
   return url;
  };
 }
 window.DungeonProtagonistExpressionTrialV12={create,keys:[...keys]};
})();
