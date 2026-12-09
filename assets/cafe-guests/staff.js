(() => {
'use strict';
const home=new URL('./',document.currentScript.src);
window.DungeonCafeStaffV1={
 async create(g,room){
  const load=async name=>{const i=new Image();i.src=new URL('service-'+name+'.webp',home);await i.decode();return i;};
  const [staff,call,service,emptyBend]=await Promise.all(['staff-cutout','serve-call','serve-table-poses','clear-empty-bend'].map(load));
const ease=(a,b,t)=>{let q=Math.min(1,Math.max(0,(t-a)/(b-a)));return q*q*(3-2*q);};
function box(im,area,threshold=64){
 const [left,width]=area,c=document.createElement('canvas');c.width=width;c.height=im.height;
 const c2=c.getContext('2d');c2.drawImage(im,left,0,width,im.height,0,0,width,im.height);
 const pixels=c2.getImageData(0,0,width,im.height).data;
 let minX=width,minY=im.height,maxX=-1,maxY=-1;
 for(let y=0;y<im.height;y++)for(let x=0;x<width;x++)if(pixels[(y*width+x)*4+3]>=threshold){
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
 }
 return [minX+left,minY,maxX-minX+1,maxY-minY+1];
}
const ownerRect=[890.8,289.4,68.4,210.6];
const ownerIdle=[272,31,313,967],ownerSignal=box(call,[0,Math.floor(call.width/2)]);
function poseFor(img,i){
 const l=Math.floor(img.width*i/3),r=Math.floor(img.width*(i+1)/3);
 const src=box(img,[l,r-l]),y=src[1]+Math.round(src[3]*.86),c=document.createElement('canvas');c.width=src[2];c.height=src[1]+src[3]-y;
 const cp=c.getContext('2d');cp.drawImage(img,src[0],y,c.width,c.height,0,0,c.width,c.height);
 const pixels=cp.getImageData(0,0,c.width,c.height).data;
 let lo=c.width,hi=0;
 for(let j=0;j<c.height;j++)for(let x=0;x<c.width;x++)if(pixels[(j*c.width+x)*4+3]>75){lo=Math.min(lo,x);hi=Math.max(hi,x);}
 return {img,src,anchor:(lo+hi)/2};
}
// Standing empty, reaching empty, reaching loaded, standing loaded.
const poses=[poseFor(service,2),poseFor(emptyBend,1),poseFor(service,1),poseFor(service,0)];
const actor=document.createElement('canvas');actor.width=278;actor.height=393;
const staging=actor.getContext('2d');
const bar=new Path2D('M805 367 L843 356 L855 369 L866 374 L878 373 L882 380 L891 379 L893 389 L904 391 L908 385 L907 375 L916 373 L919 362 L927 361 L931 369 L938 375 L951 378 L949 388 L956 394 L1096 394 L1099 523 L805 523 Z');
const ownerLayer=document.createElement('canvas');ownerLayer.width=313;ownerLayer.height=967;
const og=ownerLayer.getContext('2d');
function owner(t,kind){
 const q=kind==='serve'?ease(300,510,t)*(1-ease(900,1120,t)):0;
 g.save();g.beginPath();g.rect(0,0,1672,419);g.clip();
 og.clearRect(0,0,313,967);
 og.drawImage(staff,...ownerIdle,0,0,313,967);
 og.save();og.beginPath();og.rect(0,0,313,148);og.clip();og.clearRect(0,0,313,148);og.globalCompositeOperation='lighter';
 og.globalAlpha=1-q;og.drawImage(staff,...ownerIdle,0,0,313,967);
 if(q){og.globalAlpha=q;og.drawImage(call,...ownerSignal,0,0,313,967);}
 og.restore();og.globalAlpha=1;og.globalCompositeOperation='source-over';
 g.save();g.filter='sepia(.20) saturate(1.16)';g.imageSmoothingQuality='high';g.drawImage(ownerLayer,...ownerRect);g.restore();
 g.save();g.clip(bar);g.beginPath();g.rect(...ownerRect);g.clip();g.drawImage(room,0,0);g.restore();g.restore();
}
const chairAndGuest=new Path2D('M791 528 Q799 505 818 504 Q826 510 828 527 Q830 497 842 488 L854 482 Q848 473 852 453 Q862 430 883 433 Q902 435 908 452 Q907 465 903 475 L892 491 Q910 501 921 518 L925 565 L934 604 L918 683 L903 705 L819 711 Q803 704 801 697 L802 653 L800 614 L792 554 Z');
// Feet fixed in scene coordinates; rear tables use a shorter projected height.
const stations=[
 [436,568,211,-1],[1481,565,213,-1],[487,823,327,-1],[1149,825,331,1],[777,675,288,1]
];
function waiter(t,kind,table=4){
 const isServe=kind==='serve';
 if(!isServe&&kind!=='clear')return;
 const on=isServe?t>=780&&t<2920:t>=380&&t<2510;
 if(!on)return;
 const lower=isServe?ease(990,1540,t):ease(620,1160,t);
 const transfer=isServe?ease(1560,1690,t):ease(1180,1330,t);
 const recover=isServe?ease(1930,2510,t):ease(1540,2100,t);
 const pose=isServe?[recover,transfer*(1-recover),lower*(1-transfer),1-lower]
                   :[1-lower,lower*(1-transfer),transfer*(1-recover),recover];
 const [groundX,groundY,height,face]=stations[table];const scale=height/poses[0].src[3];
 g.save();g.translate(groundX,groundY-1);g.scale(36*height/288,8*height/288);
 const f=g.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,'rgba(49,22,10,.38)');f.addColorStop(1,'rgba(49,22,10,0)');
 g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();
 const mainPose=pose.indexOf(Math.max(...pose));
 staging.clearRect(0,0,actor.width,actor.height);staging.globalCompositeOperation='lighter';
 for(let i=0;i<4;i++){
  if(pose[i]===0||(table!==4&&i!==mainPose))continue;
  const {img,src,anchor}=poses[i];staging.globalAlpha=table===4?pose[i]:1;staging.imageSmoothingQuality='high';
  staging.drawImage(img,...src,98-anchor*scale,365-src[3]*scale,src[2]*scale,src[3]*scale);
 }
 staging.globalAlpha=1;staging.globalCompositeOperation='source-over';
 g.save();
 const behind=new Path2D();behind.rect(0,0,1672,941);behind.addPath(chairAndGuest);
 if(table===4)g.clip(behind,'evenodd');g.filter='sepia(.20) saturate(1.16)';g.translate(groundX,groundY);g.scale(face,1);g.drawImage(actor,-98,-365);g.restore();
}

 return {owner,waiter};
 }
};
})();
