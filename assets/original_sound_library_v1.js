/* Lantern original procedural sound library. No external recordings. */
(function(root){'use strict';root.DungeonOriginalSoundsV1=(function makeLibrary(){
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const tau=2*Math.PI;
 const catalog=[
 ["rain-light","細雨","天氣",4,true,"柔和的窗外雨聲"],
 ["rain-heavy","大雨","天氣",4,true,"密集雨滴與低沉雨幕"],
 ["thunder","雷鳴","天氣",3.6,false,"短促雷響與逐漸消散的轟鳴"],
 ["wind","風聲","環境",5,true,"起伏的風聲"],
 ["stream","溪流","環境",5,true,"細碎流動的水聲"],
 ["waterfall","瀑布","環境",5,true,"連續水幕與水霧聲"],
 ["drip","滴水","環境",.75,false,"清脆水滴"],
 ["door-open","木門開啟","家具",1.2,false,"木門鉸鏈摩擦"],
 ["door-close","木門關閉","家具",.65,false,"木門落入門框"],
 ["wardrobe-open","衣櫃開啟","家具",.85,false,"較輕的木製門板"],
 ["chest-open","木箱開啟","家具",.9,false,"木箱蓋及鉸鏈"],
 ["step-wood","木地板腳步","角色",.36,false,"木板上的腳步"],
 ["step-stone","石地腳步","角色",.28,false,"石質表面的短促腳步"],
 ["cloth","衣物摩擦","角色",.7,false,"布料移動聲"],
 ["bird","小鳥鳴叫","生物",1.5,false,"原創合成鳥鳴"],
 ["insect","昆蟲鳴叫","生物",2.5,true,"細小規律的振鳴"],
 ["beast","苔棘鬃獸低鳴","生物",1.8,false,"低沉粗糙的虛構生物聲"],
 ["ui-select","選擇按鍵","介面",.12,false,"短促柔和的提示音"],
 ["item-pickup","取得物品","介面",.45,false,"原創短音提示"]
 ].map(([id,name,category,duration,loop,description])=>Object.freeze({id,name,category,duration,loop,description,source:"original-procedural",version:1,externalAssets:false}));
 function synth(id,{rate=24000,seed=20261129}={}){
  const item=catalog.find(x=>x.id===id);if(!item)throw Error("Unknown sound: "+id);
  rate=clamp(Math.floor(rate)||24000,8000,48000);let state=seed>>>0;const noise=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/2147483648-1;};
  const n=Math.round(rate*item.duration),out=new Float32Array(n);let low=0,mid=0,fast=0;
  const pulse=(t,at,k)=>t>=at?Math.exp(-(t-at)*k):0;
  for(let i=0;i<n;i++){
   const t=i/rate, x=t/item.duration, white=noise();low+=.018*(white-low);mid+=.12*(white-mid);fast+=.48*(white-fast);
   const hiss=white-fast, osc=f=>Math.sin(tau*f*t);let y=0;
   switch(id){
    case "rain-light":y=.16*hiss+.18*fast+.09*mid+(.09*white*Math.pow(Math.max(0,osc(17)),18));break;
    case "rain-heavy":y=.29*fast+.19*hiss+.29*mid+.13*low;break;
    case "thunder":y=(.72*low+.33*mid+.15*white*Math.exp(-t*12))*(.65+.35*osc(3.7))*pulse(t,0,1.25)+.16*mid*pulse(t,.36,3);break;
    case "wind":y=(.5*low+.28*mid+.07*hiss)*(.42+.29*osc(.6)+.18*osc(1.2));break;
    case "stream":y=.19*fast+.17*hiss+.12*mid+.035*osc(460+35*osc(2))*Math.max(0,osc(11));break;
    case "waterfall":y=.36*mid+.24*fast+.12*hiss+.3*low;break;
    case "drip":y=.42*Math.sin(tau*(630*t-170*t*t))*pulse(t,.035,12)+.13*fast*pulse(t,.03,32);break;
    case "door-open":case "wardrobe-open":case "chest-open":{
     const f=id==="door-open"?95:id==="wardrobe-open"?170:130;const e=Math.sin(Math.PI*x);
     y=e*(.12*mid+.16*Math.sin(tau*(f*t+35*t*t))+.08*Math.sin(tau*(2*f*t+46*t*t)))*(.65+.35*osc(12))+.2*fast*pulse(t,.08,26)+.18*mid*pulse(t,item.duration*.83,25);break;}
    case "door-close":y=(.36*low+.25*mid+.17*osc(115))*pulse(t,.08,15)+.2*fast*pulse(t,.065,60)+.08*osc(220)*pulse(t,.1,22);break;
    case "step-wood":y=(.32*mid+.21*osc(125)+.09*osc(215))*pulse(t,.025,19)+.13*fast*pulse(t,.012,45);break;
    case "step-stone":y=(.27*fast+.13*hiss+.12*osc(240))*pulse(t,.018,28);break;
    case "cloth":y=(.22*fast+.16*hiss)*Math.pow(Math.sin(Math.PI*x),2)*(.5+.5*osc(8));break;
    case "bird":{for(const at of [.1,.47,.91]){const d=t-at;if(d>=0&&d<.22){const e=Math.sin(Math.PI*d/.22);y+=.22*e*Math.sin(tau*(1150*d+1800*d*d+100*Math.sin(tau*4*d)/(tau*4)));}}break;}
    case "insect":y=.11*Math.pow(Math.max(0,osc(8)),4)*(osc(3150)+.32*osc(4100));break;
    case "beast":y=Math.sin(Math.PI*x)*(.24*osc(83)+.12*osc(137)+.42*low+.22*mid)*(.7+.3*osc(7));break;
    case "ui-select":y=.2*osc(620)*pulse(t,0,33);break;
    case "item-pickup":y=.17*osc(523)*pulse(t,0,12)+.16*osc(784)*pulse(t,.12,10);break;
   }
   const fade=Math.min(1,i/(rate*.012),(n-1-i)/(rate*.035));
   out[i]=clamp(y*fade,-.92,.92);
  }
  if(item.loop){const f=Math.min(Math.round(rate*.08),Math.floor(n/4));for(let i=0;i<f;i++){const a=i/f;out[n-f+i]=out[n-f+i]*(1-a)+out[i]*a;}}
  return {samples:out,rate,item};
 }
 return Object.freeze({version:"1.0.0",catalog:Object.freeze(catalog),synth});
})();})(typeof window!=='undefined'?window:globalThis);
