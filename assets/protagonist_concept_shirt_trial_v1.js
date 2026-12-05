// Fixed reference outfit trial, independent of the game character and save.
(() => {
 const width=512,height=500,tx=235,ty=157,tw=144,th=136;
 const keys=['neutral','smile','think','surprise','tired','determined',
  'sad','laugh','alert','puzzled','resigned','drowsy','shy','angry','relieved'];
 const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const load=name=>new Promise((resolve,reject)=>{
  const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;
  image.src=new URL('./assets/'+name,location.href).href;
 });
 async function create(){
  const [base,atlas]=await Promise.all([
   load('protagonist-concept-shirt-base-v1.webp'),load('protagonist-concept-shirt-expressions-v1.webp')
  ]);
  if(base.naturalWidth!==width||base.naturalHeight!==height||atlas.naturalWidth!==tw*4||atlas.naturalHeight!==th*4)throw Error('Incomplete concept portrait assets');
  const c=canvas(width,height),out=c.getContext('2d',{willReadFrequently:true});
  out.drawImage(base,0,0);
  const reference=out.getImageData(0,0,width,height);
  const a=canvas(tw*4,th*4).getContext('2d',{willReadFrequently:true});a.drawImage(atlas,0,0);
  const expressions=Object.fromEntries(keys.map((key,i)=>[key,a.getImageData((i%4)*tw,Math.floor(i/4)*th,tw,th).data]));
  const cache=new Map();
  return ({expression})=>{
   if(cache.has(expression))return cache.get(expression);
   const source=expressions[expression];if(!source)throw Error('Unknown concept expression');
   const pixels=new ImageData(new Uint8ClampedArray(reference.data),width,height);
   for(let j=0;j<source.length;j+=4){
    if(!source[j+3])continue;
    const p=j/4,i=((ty+Math.floor(p/tw))*width+tx+p%tw)*4;
    if(pixels.data[i+3]<250)continue;
    pixels.data[i]=source[j];pixels.data[i+1]=source[j+1];pixels.data[i+2]=source[j+2];
   }
   out.putImageData(pixels,0,0);
   const src=c.toDataURL('image/png');cache.set(expression,src);return src;
  };
 }
 window.DungeonProtagonistConceptShirtTrialV1={create,keys:[...keys]};
})();
