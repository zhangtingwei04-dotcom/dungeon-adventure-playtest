/* Original furniture acoustic prototypes. No sampled recordings. */
(function(root){'use strict';root.DungeonFurnitureSoundsV2=(function furnitureLibrary(){
 const tau=2*Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const defs=[
 ["door-open-v2","木門開啟 V2",1.15,"門閂鬆開、沉重鉸鏈摩擦、木板震動",false,"door"],
 ["door-close-v2","木門關閉 V2",1.1,"鉸鏈移動、門框碰撞、門閂扣合",true,"door"],
 ["wardrobe-open-v2","衣櫃開啟 V2",.85,"輕木門、短促鉸鏈與門板共振",false,"wardrobe"],
 ["wardrobe-close-v2","衣櫃關閉 V2",.8,"薄木板碰合與扣件",true,"wardrobe"],
 ["chest-open-v2","木箱開啟 V2",1.0,"箱扣鬆開、掀蓋摩擦與箱體共鳴",false,"chest"],
 ["chest-close-v2","木箱關閉 V2",.9,"厚木蓋落下及箱扣閉合",true,"chest"]
 ];
 const catalog=Object.freeze(defs.map(([id,name,duration,description])=>Object.freeze({id,name,category:"家具",duration,loop:false,description,source:"original-procedural",version:2,externalAssets:false})));
 const profiles={door:{modes:[103,183,297,473,791],decay:[13,21,35,56,90],weight:[1,.62,.32,.18,.09],f:410,rough:.8,body:.92},wardrobe:{modes:[211,362,581,913,1367],decay:[23,35,48,74,110],weight:[.8,.72,.4,.23,.12],f:740,rough:.55,body:.53},chest:{modes:[147,258,426,682,1109],decay:[18,24,37,58,100],weight:[1,.55,.39,.18,.10],f:510,rough:.78,body:.78}};
 function synth(id,{rate=24000,seed=20261129}={}){
 const index=defs.findIndex(d=>d[0]===id);if(index<0)throw Error("Unknown furniture sound "+id);
 const item=catalog[index],close=defs[index][4],p=profiles[defs[index][5]];
 rate=clamp(Math.floor(rate)||24000,8000,48000);const n=Math.round(rate*item.duration),out=new Float32Array(n);let s=seed>>>0;
 const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return (s+.5)/4294967296;},noise=()=>2*rand()-1,coef=f=>1-Math.exp(-tau*f/rate);
 function impact(t,amp,metal=false){
 const start=Math.round(t*rate),end=Math.min(n,start+Math.round(rate*(metal?.11:.26)));
 const modes=metal?[1180,2370,3710]:p.modes,decay=metal?[44,79,126]:p.decay,weights=metal?[.6,.36,.16]:p.weight;
 const f=modes.map(v=>v*(.97+rand()*.06));let low=0;const a=coef(metal?2800:940);
 for(let k=start;k<end;k++){if(k<0)continue;const u=(k-start)/rate;const attack=Math.min(1,u*1900);let y=0;for(let j=0;j<f.length;j++)y+=weights[j]*Math.sin(tau*f[j]*u)*Math.exp(-decay[j]*u);
 low+=a*(noise()-low);out[k]+=amp*attack*(.45*y+.43*low*Math.exp(-u*(metal?115:55)));}
 }
 // Short, irregular clusters of stick-slip impulses drive damped hinge resonances.
 function creak(t,len,intensity){
 const end=t+len;let at=t;const drift=rand()*tau;let prev=0;
 while(at<end){
 const u=(at-t)/len,velocity=Math.pow(Math.sin(Math.PI*u),.75);const rough=.60+rand()*.75;
 const pitch=p.f*(.68+.46*velocity+.13*Math.sin(u*7+drift))*(.88+.24*rand());
 const frequency=clamp(18+velocity*95+rand()*24,12,145);
 at+=(1/frequency)*(.55+rand()*.95);if(at>end)break;
 const amp=intensity*velocity*(.22+rand()*.78)*rough;
 const start=Math.floor(at*rate),dur=Math.min(.043,.012+rand()*.026),count=Math.round(dur*rate);
 const f2=pitch*(1.9+rand()*.48),f3=pitch*(3.1+rand()*.75);let low=0;const a=coef(1700);
 for(let j=0;j<count&&start+j<n;j++){const x=j/rate;low+=a*(noise()-low);const env=Math.min(1,x*2500)*Math.exp(-x*(90+35*p.rough));const v=.49*Math.sin(tau*pitch*x)+.20*Math.sin(tau*f2*x)+.10*Math.sin(tau*f3*x)+.30*low;out[start+j]+=amp*env*v;}
 if(rand()<.12&&at-prev>.04){impact(at,.018*intensity);prev=at;}
 }
 }
 const D=item.duration;
 if(close){creak(.055,D*.56,.11*p.rough);impact(D*.69,.34*p.body);impact(D*.705,.10*p.body);impact(D*.79,.14,true);impact(D*.82,.055,true);}
 else{impact(.035,.11,true);impact(.073,.065,true);impact(.115,.055*p.body);creak(.13,D*.64,.13*p.rough);impact(D*.83,.105*p.body);if(defs[index][5]==="chest")impact(D*.87,.065,true);}
 // Short room reflections, independently synthesized rather than using recordings.
 for(const [d,g] of [[.019,.11],[.043,.065]]){const k=Math.round(d*rate);for(let i=n-1;i>=k;i--)out[i]+=out[i-k]*g;}
 let peak=0;for(let i=0;i<n;i++){out[i]*=Math.min(1,i/(rate*.008),(n-1-i)/(rate*.025));peak=Math.max(peak,Math.abs(out[i]));}
 const target=close?.64:.42,gain=Math.min(target/Math.max(peak,1e-8),3.5);for(let i=0;i<n;i++)out[i]=clamp(out[i]*gain,-.8,.8);
 return {samples:out,rate,item};
 }
 return Object.freeze({version:"2.0.0",catalog,synth});
})();})(typeof window!=='undefined'?window:globalThis);
