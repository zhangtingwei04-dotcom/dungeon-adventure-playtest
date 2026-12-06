/* Opt-in NPC portrait trial. Fixed 400×500 dialogue registration; no save access. */
((root) => {
 'use strict';
 const W=400,H=500;
 // Match the current protagonist expression identifiers. Small deformations
 // sample one face; nothing from a second face is composited over it.
 // Parameters: eyelid opening, inner brow rise, outer brow rise, mouth corners,
 // mouth parting, mouth width, asymmetric expression and cheek lift.
 const expressions=Object.freeze({
  neutral:['平靜',0,0,0,0,0,0,0,0],smile:['微笑',-.18,0,.15,2,0,.08,.3,1],
  think:['思考',-.17,1.1,-.7,-.45,0,-.08,-.80,0],surprise:['驚訝',.32,2.3,1.8,-1.25,2.25,-.33,0,0],
  tired:['疲憊',-.48,-.4,-.5,-1.4,0,-.07,.25,0],determined:['堅定',-.17,-1.7,.4,-.80,0,.02,0,0],
  sad:['難過',-.27,2.15,-1.15,-2.2,0,-.14,0,0],laugh:['笑出聲',-.65,.35,.65,3.0,2.3,.14,0,1.5],
  alert:['警戒',.20,-1.25,.5,-.7,0,-.09,-.12,0],puzzled:['疑惑',.05,1.2,1.15,-.4,.3,-.03,1.2,0],
  resigned:['無奈',-.37,1.8,-.65,-1.1,0,.02,-.55,0],drowsy:['睡意',-.73,.10,-1.1,-.7,.55,-.14,0,0],
  shy:['害羞',-.23,.6,-.5,1.15,0,-.18,.4,.4],angry:['生氣',-.24,-2.6,.95,-1.45,.4,.06,0,0],
  relieved:['鬆一口氣',-.39,.65,.20,1.3,.55,-.02,0,.6],hurt:['忍痛',-.51,1.55,-1.1,-1.75,1.40,.05,.7,0],
  fear:['害怕',.29,2.75,-.5,-1.6,1.20,.10,0,0],disgust:['嫌惡',-.31,-1.1,.7,-.8,.3,-.10,-1.25,0]
 });
 Object.values(expressions).forEach(Object.freeze);
 const hair=Object.freeze({braid:'側分低辮',bun:'側分低髮髻'});
 const outfits=Object.freeze({slate:'石板藍背心',moss:'苔綠工作背心'});
 const initial=Object.freeze({expression:'neutral',hair:'braid',outfit:'slate'});
 function select(state,field,value){
  const group={expression:expressions,hair,outfit:outfits}[field];
  if(!group||!Object.hasOwn(group,value))throw RangeError('Unknown Nora portrait option');
  return {...state,[field]:value};
 }
 const api={expressions,hair,outfits,initial,select,create};
 if(typeof module==='object'&&module.exports){module.exports=api;return;}
 root.DungeonNoraPortraitTrialV1=Object.freeze(api);
 const assetRoot=new URL('nora-portrait/',document.currentScript.src);
 function surface(){const n=document.createElement('canvas');n.width=W;n.height=H;return n.getContext('2d',{willReadFrequently:true});}
 function img(file){return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>i.naturalWidth===W&&i.naturalHeight===H?resolve(i):reject(Error('Unregistered portrait'));i.onerror=reject;i.src=new URL(file,assetRoot).href;});}
 const headBPath='M0 0H400V282H327L313 293L288 282L273 272L258 262L239 261L222 267L202 277L189 288L167 292L146 302L126 301L112 302L87 303L59 302L0 303Z';
 // Switch the bun including the original braid's area. Both outfits use the
 // same registered shoulders; the alternate waistcoat overlays only fabric.
 const braidRegion='M0 0H400V279H301L270 260L249 252L221 266L196 290L173 299L143 292L127 285L112 289L91 301H0Z';
 function putClip(ctx,image,path){ctx.save();ctx.clip(new Path2D(path));ctx.drawImage(image,0,0);ctx.restore();}
 function clearClip(ctx,path){ctx.save();ctx.clip(new Path2D(path));ctx.clearRect(0,0,W,H);ctx.restore();}
 function build(ctx,art,{hair,outfit}){
  // The outfit reference owns the fixed shoulders. Swap the head only when
  // hair changes, preserving that outfit's body and collar.
  const body=outfit==='moss'?art.bun:art.braid;
  const head=hair==='bun'?art.bun:art.braid;
  ctx.clearRect(0,0,W,H);ctx.drawImage(body,0,0);
  if(body!==head){
   const path=hair==='bun'?headBPath:braidRegion;
   clearClip(ctx,path);putClip(ctx,head,path);
  }
 }
 const fall=(v)=>{const t=Math.min(1,Math.max(0,1-v));return t*t*(3-2*t);};
 function paintExpression(ctx,id){
  if(id==='neutral')return;
  const [,eye,brow,outer,corner,part,width,asym,cheek]=expressions[id];
  // Keep all sampling away from the hairline, nose profile, jaw and collar.
  // Centers mirror the 3/4 projection rather than an artificial symmetric face.
  const x0=181,y0=111,w=113,h=103;
  const source=ctx.getImageData(x0,y0,w,h),out=ctx.createImageData(w,h);
  const s=source.data,d=out.data;
  const eyeCenters=[[213,142,1],[271,136,-1]];
  for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
   const x=ix+x0,y=iy+y0;let dx=0,dy=0;
   for(const [ex,ey,sgn] of eyeCenters){
    const u=x-ex,v=y-ey;
    const lid=fall((u/(sgn===1?21:18))**2+(v/12)**2);
    dy-=v*(eye+sgn*asym*.075)*lid;
    const browY=ey-12+sgn*u*.105;
    const browMask=fall((u/23)**2+((y-browY)/7.6)**2);
    const inward=Math.min(1,Math.max(0,.5+sgn*u/31));
    dy+=(brow*inward+outer*(1-inward)+asym*sgn*.46)*browMask;
    dy+=cheek*fall((u/26)**2+((y-ey-13)/13)**2)*.8;
   }
   const mx=x-250,my=y-(195-mx*.12);
   const lip=fall((mx/25)**2+(my/13)**2);
   const ends=Math.min(1,Math.abs(mx)/14);
   dx-=mx*width*lip;
   dy+=(corner*ends+asym*(mx/17)+my*part*.058)*lip;
   let X=Math.max(0,Math.min(w-1.001,ix+dx)),Y=Math.max(0,Math.min(h-1.001,iy+dy));
   const xx=Math.floor(X),yy=Math.floor(Y),u=X-xx,v=Y-yy;
   const j=(iy*w+ix)*4,k=(yy*w+xx)*4;
   const a=(1-u)*(1-v),b=u*(1-v),c=(1-u)*v,e=u*v;
   for(let t=0;t<4;t++)d[j+t]=s[k+t]*a+s[k+4+t]*b+s[k+w*4+t]*c+s[k+w*4+4+t]*e;
  }
  ctx.putImageData(out,x0,y0);
  if(part>.85){
   const half=id==='surprise'?7.2: id==='laugh'?13.1:9.2, mx=250,my=195;
   ctx.save();ctx.translate(mx,my);ctx.rotate(-.12);
   ctx.beginPath();ctx.moveTo(-half,-corner*.24);ctx.quadraticCurveTo(0,-part*.67,half,-corner*.24);ctx.quadraticCurveTo(1,part*1.95,-half,-corner*.24);ctx.closePath();
   const fill=ctx.createLinearGradient(0,-part,0,part*2);
   fill.addColorStop(0,'rgba(64,32,32,.91)');fill.addColorStop(1,'rgba(134,68,58,.84)');ctx.fillStyle=fill;ctx.fill();
   if(id==='laugh'){
    ctx.clip();ctx.fillStyle='rgba(220,190,166,.86)';ctx.beginPath();ctx.ellipse(0,-.6,9.8,1.25,0,0,Math.PI*2);ctx.fill();
   }
   ctx.restore();
  }
 }
 async function create(){
  const [braid,bun]=await Promise.all([img('braid.webp'),img('bun.webp')]);
  const c=surface(),cache=new Map(),art={braid,bun};
  return state=>{
   const opts={...initial,...state};
   for(const field of ['expression','hair','outfit'])select(opts,field,opts[field]);
   const key=[opts.hair,opts.outfit,opts.expression].join(':');
   if(!cache.has(key)){
    build(c,art,opts);paintExpression(c,opts.expression);
    if(cache.size>=18)cache.delete(cache.keys().next().value);
    cache.set(key,c.canvas.toDataURL('image/webp',.96));
   }
   return cache.get(key);
  };
 }
})(typeof window==='object'?window:globalThis);
