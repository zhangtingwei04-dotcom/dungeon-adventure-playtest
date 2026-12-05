// Opt-in city dialogue preview. Does not read, write, or change a character save.
(() => {
 const outfits={linen:'linen-r2.webp',henley:'henley-r2.webp'};
 const states={neutral:'head-01-v2.webp',tired:'head-05-v2.webp',sad:'head-07-v2.webp',surprise:'head-04-v2.webp',laugh:'head-08-v2.webp',fear:'head-17-v2.webp'};
 const rest=['smile','think','determined','alert','puzzled','resigned','drowsy','shy','angry','relieved','hurt','disgust'];
 const tileW=124,tileH=138,columns=4;
 const makeImage=(relative,width,height)=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{
   if(image.naturalWidth!==width||image.naturalHeight!==height)reject(Error('Invalid portrait dimensions'));
   else resolve(image);
  };
  image.onerror=reject;
  image.src=new URL('./assets/'+relative,location.href).href;
 });
 async function create(){
  const [skin,linen,henley,atlas,...heads]=await Promise.all([
   makeImage('portrait-underlayers/skin-r2.webp',400,500),
   ...Object.values(outfits).map(name=>makeImage('portrait-underlayers/'+name,400,500)),
   makeImage('portrait-head-rebuild/head-expressions-rest-v1.webp',columns*tileW,3*tileH),
   ...Object.values(states).map(name=>makeImage('portrait-head-rebuild/'+name,400,262))
  ]);
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=500;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const bodyClip=new Path2D('M0 0H400V264H300L292 297L280 351L257 355L227 313L173 283L130 264H0Z');
  ctx.save();ctx.clip(bodyClip);ctx.drawImage(skin,0,0);ctx.clearRect(0,0,400,262);ctx.restore();
  const body=ctx.getImageData(0,0,400,500),garment={linen,henley},head=Object.fromEntries(Object.keys(states).map((key,i)=>[key,heads[i]])),cache=new Map();
  const tiles=document.createElement('canvas');tiles.width=columns*tileW;tiles.height=3*tileH;
  const t=tiles.getContext('2d',{willReadFrequently:true});t.drawImage(atlas,0,0);
  const replacement=Object.fromEntries(rest.map((key,k)=>[
   key,t.getImageData((k%columns)*tileW,Math.floor(k/columns)*tileH,tileW,tileH)
  ]));
  return ({expression,outfit})=>{
   const key=outfit+':'+expression;
   if(!(Object.hasOwn(head,expression)||Object.hasOwn(replacement,expression))||!Object.hasOwn(garment,outfit))throw Error('Unknown aligned portrait state');
   if(!cache.has(key)){
    ctx.putImageData(body,0,0);ctx.drawImage(head[expression]||head.neutral,0,0);
    // Complete opaque face replacement in a fixed rectangle, not a translucent overlay.
    if(Object.hasOwn(replacement,expression))ctx.putImageData(replacement[expression],195,100);
    ctx.drawImage(garment[outfit],0,0);
    cache.set(key,canvas.toDataURL('image/png'));
   }
   return cache.get(key);
  };
 }
 window.DungeonProtagonistAlignedTrialV3={create};
})();
