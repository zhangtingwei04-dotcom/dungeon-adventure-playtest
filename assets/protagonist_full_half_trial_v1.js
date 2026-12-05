// Reversible dialogue art test. It never reads or writes a character save.
(() => {
 const width=400,height=500,faceX=202,faceY=116,tileWidth=114,tileHeight=106;
 const keys=['neutral','smile','think','surprise','tired','determined','sad','laugh',
             'alert','puzzled','resigned','drowsy','shy','angry','relieved'];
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
 async function create(){
  const [base,side,back,uniform,...atlases]=await Promise.all([
   ...['base','side','back','uniform'].map(k=>load('./assets/protagonist-layer-trial-'+k+'-v1.webp')),
   ...['a','b','c'].map(k=>load('./assets/protagonist-full-half-faces-'+k+'-v1.webp'))
  ]);
  if(atlases.some(atlas=>atlas.naturalWidth!==tileWidth*4||atlas.naturalHeight!==tileHeight*4))throw Error('Incomplete expression atlas');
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
  const faces=Object.fromEntries(atlases.map((atlas,index)=>{
   const a=canvas(atlas.naturalWidth,atlas.naturalHeight).getContext('2d',{willReadFrequently:true});
   a.drawImage(atlas,0,0);
   return ['ABC'[index],Object.fromEntries(keys.map((k,i)=>[
    k,a.getImageData((i%4)*tileWidth,Math.floor(i/4)*tileHeight,tileWidth,tileHeight).data
   ]))];
  }));
  const output=canvas(),out=output.getContext('2d');
  const results=new Map();
  return ({hair,outfit,expression})=>{
   const baseKey=hair+':'+outfit,key=baseKey+':'+expression;
   if(results.has(key))return results.get(key);
   const face=faces[hair]?.[expression],original=neutralPixels[baseKey];
   if(!face||!original)throw Error('Unknown portrait state');
   const pixels=new ImageData(new Uint8ClampedArray(original.data),width,height);
   for(let j=0;j<face.length;j+=4){
    if(!face[j+3])continue;
    const n=j/4,x=faceX+n%tileWidth,y=faceY+Math.floor(n/tileWidth),i=(y*width+x)*4;
    if(pixels.data[i+3]<250)continue;
    const opacity=face[j+3]/255;
    for(let c=0;c<3;c++)pixels.data[i+c]+=opacity*(face[j+c]-pixels.data[i+c]);
   }
   out.putImageData(pixels,0,0);
   const url=output.toDataURL('image/png');results.set(key,url);
   return url;
  };
 }
 window.DungeonProtagonistFullHalfTrialV1={create,keys:[...keys]};
})();
