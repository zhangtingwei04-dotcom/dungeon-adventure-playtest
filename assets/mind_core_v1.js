/* 心象核心 V1.0：獨立規則與資料，不自行改寫正式存檔／時間／戰鬥。 */
(function(root){
'use strict';
if(root.DungeonMindCoreV1)throw Error('Duplicate mind core');
root.DungeonMindCoreV1=(function buildCore(){
 const freeze=x=>{if(x&&typeof x==="object"&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
 const phases=freeze(["輝","熾","餘","影","滅","續"]);
 const branches=freeze({輝:["界","透","發"],熾:["衍","煉","變"],餘:["響","痕","殘"],影:["形","幻","映"],滅:["寂","斷","散"],續:["繫","傳","循"]});
 const realms=freeze(["覺心境","凝象境","顯象境","塑象境","化境","展界境","明我境"]);
 const basics=freeze(["燃","守","斂","流"]);
 const advanced=freeze(["聚","護","隱","附","察","衡","湧"]);
 const groups=[
 ["燈","燼武流","燼擊 踏火 鐵身","明心流","澄心 微察 止念","長明流","不熄 長息 定魂"],
 ["輝","引光流","導輝 流芒 引星","逐光流","穿星 極閃 破曉","展界流","無垠 界標 光環"],
 ["熾","化焰流","燃變 熾化 赤潮","萬化流","百鍊 鑄心 易質","轉輪流","易象 逆流 輪轉"],
 ["餘","留痕流","刻印 藏燼 封痕","拾憶流","溯痕 尋憶 遺念","殘響流","復鳴 餘震 再燃"],
 ["影","塑象流","造象 凝形 擬物","映心流","心映 留影 復景","幻形流","虛界 迷象 障目"],
 ["滅","歸寂流","靜寂 息火 沉默","斷律流","斷弦 離繫 截脈","無相流","歸無 崩象 化塵"],
 ["續","織律流","千繫 結網 交脈","繫命流","長繫 續息 命環","連心流","共鳴 通感 傳意"]];
 const schoolNames=["本心流","天輝流","萬生流","遺響流","映世流","歸寂流","長繫流"];
 const schoolMottos=["萬般變化，始於本心。","輝照天地，萬物得現。","因變而生，因生而變。","形有所逝，響有所存。","世有萬象，心有所映。","盛衰有時，終有所歸。","緣起相繫，綿延不息。"];
 const legacySchools=freeze(groups.flatMap((g,i)=>[0,1,2].map(j=>({id:"school-"+i+"-"+j,phase:g[0],name:g[j*2+1],draftMoves:g[j*2+2].split(" "),schoolId:"school-"+i}))));
 const schools=freeze(groups.map((g,i)=>({id:"school-"+i,phase:g[0],name:schoolNames[i],motto:schoolMottos[i],draftMoves:legacySchools.filter(s=>s.schoolId==="school-"+i).flatMap(s=>s.draftMoves)})));
 const migrateSchoolId=id=>legacySchools.find(s=>s.id===id)?.schoolId??id;
 function heritageOptions(p){const v=validateProfile(p);if(!v.ok)throw Error(v.errors.join(","));return v.school.draftMoves.slice();}

 const prototypeMechanics=[["集中於攻擊部位，接觸時釋放力量","將心火分配至下肢，輔助移動與步法","強化自身承受外力的能力","平復情緒及紊亂心火，提高控制穩定性","感知自身及周遭心火細微變化","收束雜念並集中注意力","衰弱時維持最低心火運作，不憑空補充","調節呼吸與心火運轉，降低不必要消耗","鞏固自身認知及意志，抵抗干擾"],["引導力量的作用方向","使力量沿指定路徑流動","將力量集中投射至指定位置","集中力量穿透阻隔","短時間快速釋放力量","高強度外展力量","擴大力量作用範圍","標定力量作用區域","形成環狀力量作用範圍"],["活化能量並促使轉變","提高物質或能量的活躍程度","使能量變化向周圍擴展","反覆淬鍊物質","淬鍊自身心火的運用品質","改變物質的特定性質","改變現有事物的狀態","在條件允許下逆轉部分轉化過程","使能量在不同狀態間反覆轉化"],["留下可辨識的心火印記","保留尚未消散的殘餘力量","保存特定存在痕跡","追溯事物留下的痕跡","感知殘留的記憶資訊","保存特定意念留下的影響","使既有回響再次呈現","利用作用後殘留的力量","重新利用尚存的殘餘心火"],["將心火構築為特定形象","穩定心火構成的形體","模擬已知物體的形態","將內心理解的形象映現","保留特定形象的映照","重新呈現已知景象","形成一定範圍內的虛幻景象","製造容易造成誤判的表象","干擾對真實形象的辨識"],["抑制特定力量的活動","使正在運作的心火作用停止","干擾特定心象技能的發動","切斷指定的力量連結","解除既有心火連結","阻斷特定能量傳遞路徑","使特定心象構造逐漸消解","破壞心象形體的穩定結構","使符合條件的物質結構逐漸瓦解"],["建立多個心火連結","使多個連結形成網絡","連接不同力量傳遞路徑","長時間維持特定連結","維持既有的心火運作","建立與生命活動相關的心火循環","使相連的心火產生呼應","透過連結傳遞感知資訊","透過心火連結傳遞意念"]];
 const prototypes=freeze(schools.flatMap((s,i)=>s.draftMoves.map((name,j)=>({id:"prototype-"+i+"-"+j,name,phase:s.phase,schoolId:s.id,mechanism:prototypeMechanics[i][j],status:"reference"}))));
 const methodMechanics=freeze({"燃":"喚起心火、調節輸出","守":"維持自身心象穩定","斂":"收束心火、減少外洩","流":"控制心火流動、技能銜接及相別切換","聚":"將心火集中於指定位置","護":"建立及強化防護","隱":"隱藏心火存在及性質","附":"使媒介承載心火","察":"感知及觀察心火變化","衡":"即時調整心火分配","湧":"短時間提高輸出速率"});
 function prototypeOptions(p){const v=validateProfile(p);if(!v.ok)throw Error(v.errors.join(","));return prototypes.filter(x=>x.phase==="燈"||(v.school.phase!=="燈"&&p.phases.includes(x.phase)));}
 // Reference selection does not grant learned abilities or executable effects.
 function masteryCatalog(p){const v=validateProfile(p);if(!v.ok)throw Error(v.errors.join(","));return [
  ...basics.map(name=>({id:"basic:"+name,name,kind:"基本功",eligible:true})),
  ...advanced.map(name=>({id:"advanced:"+name,name,kind:"進階功",eligible:true})),
  ...phases.map(name=>({id:"phase:"+name,name,kind:"相別",eligible:p.phases.includes(name)})),
  ...phases.flatMap(phase=>branches[phase].map(name=>({id:"branch:"+phase+":"+name,name,phase,kind:"衍象",eligible:v.school.phase!=="燈"&&p.phases.includes(phase)}))),
  ...prototypes.map(x=>({id:x.id,name:x.name,phase:x.phase,kind:"心象原型",eligible:prototypeOptions(p).some(y=>y.id===x.id)})),
  ...p.skills.map(x=>({id:"skill:"+x.id,name:x.name,kind:"個人技能",eligible:true}))];}
 function masteryLevel(p,id){const item=masteryCatalog(p).find(x=>x.id===id);if(!item)throw Error("UNKNOWN_MASTERY");const n=p.mastery?.[id]??0;if(!Number.isFinite(n)||n<0||n>100)throw Error("INVALID_MASTERY");return n;}
 // Explicit developer/test input; no automatic XP or combat timing formula.
 function setTrialMastery(p,id,level){const item=masteryCatalog(p).find(x=>x.id===id);if(!item?.eligible)throw Error("MASTERY_NOT_AVAILABLE");if(!Number.isFinite(level)||level<0||level>100)throw Error("INVALID_MASTERY");return {...p,mastery:{...p.mastery,[id]:level}};}
 // Historical profile migration is explicit; canonical phase keys use 輝.
 const migratePhase=p=>p==="光"?"輝":p==="熱"?"熾":p;
 function migrateProfile(p){
  if(!p||typeof p!=="object")throw Error("INVALID_PROFILE");
  const next={...p,schoolId:migrateSchoolId(p.schoolId),main:migratePhase(p.main),phases:Array.isArray(p.phases)?p.phases.map(migratePhase):p.phases,skills:Array.isArray(p.skills)?p.skills.map(s=>({...s,...(s.schoolId===undefined?{}:{schoolId:migrateSchoolId(s.schoolId)}),allocations:Array.isArray(s.allocations)?s.allocations.map(a=>({...a,phase:migratePhase(a.phase)})):s.allocations,displayPhases:Array.isArray(s.displayPhases)?s.displayPhases.map(migratePhase):s.displayPhases})):p.skills};
  const v=validateProfile(next);if(!v.ok)throw Error(v.errors.join(","));
  return next;
 }
 const validPhase=p=>phases.includes(p);
 const opposite=(a,b)=>validPhase(a)&&validPhase(b)&&Math.abs(phases.indexOf(a)-phases.indexOf(b))===3;
 function efficiency(main,phase){if(phase==="燈")return 100;if(!validPhase(main)||!validPhase(phase))throw Error("INVALID_PHASE");let d=Math.abs(phases.indexOf(main)-phases.indexOf(phase));return [100,75,40,0][Math.min(d,6-d)]}
 function legalPhases(list){return Array.isArray(list)&&list.length<=3&&new Set(list).size===list.length&&list.every((p,i)=>validPhase(p)&&!list.slice(0,i).some(q=>opposite(p,q)))}
 const combinations=freeze(Array.from({length:64},(_,mask)=>phases.filter((p,i)=>mask&(1<<i))).filter(legalPhases));
 const str=x=>typeof x==="string"&&x.trim().length>0;
 function validateProfile(p){
  const errors=[];const school=schools.find(s=>s.id===p?.schoolId);if(!school)errors.push("UNKNOWN_SCHOOL");
  const learned=p?.phases;if(!legalPhases(learned))errors.push("INVALID_LEARNED_PHASES");
  if(p?.main!==null&&!validPhase(p?.main))errors.push("INVALID_MAIN");
  if(Array.isArray(learned)&&((learned.length>0&&!learned.includes(p?.main))||(learned.length===0&&p?.main!==null)))errors.push("MAIN_NOT_LEARNED");
  if(school&&school.phase!=="燈"&&(!Array.isArray(learned)||!learned.includes(school.phase)))errors.push("SCHOOL_PHASE_NOT_LEARNED");
  if(school&&school.phase!=="燈"&&p?.main!==school.phase)errors.push("SCHOOL_MAIN_MISMATCH");
  if(!Array.isArray(p?.observations)||p.observations.some(x=>!str(x))||new Set(p.observations).size!==p.observations.length)errors.push("INVALID_OBSERVATIONS");
  if(!Array.isArray(p?.skills)||p.skills.some(s=>!s||!str(s.id))||new Set(p.skills.map(s=>s?.id)).size!==p.skills.length)errors.push("INVALID_SKILL_LIBRARY");
  return {ok:errors.length===0,errors,school};
 }
 function createProfile({schoolId,main=null,phases:learned=[]}){
  const p={schema:1,schoolId:migrateSchoolId(schoolId),main,phases:[...learned],observations:[],skills:[]};
  const v=validateProfile(p);if(!v.ok)throw Error(v.errors.join(","));return p;
 }
 function observe(p,id){
  const v=validateProfile(p);if(!v.ok)throw Error(v.errors.join(","));if(!str(id))throw Error("INVALID_OBSERVATION");
  return p.observations.includes(id)?p:{...p,observations:[...p.observations,id]};
 }
 function validateSkill(p,d){
  const profile=validateProfile(p),errors=[...profile.errors],school=profile.school;
  if(!d||!str(d.name)||!str(d.id))errors.push("INVALID_SKILL_ID_OR_NAME");
  const allocations=d?.allocations;let used=[],total=0,effective=0;const breakdown=[];
  if(!Array.isArray(allocations)||!allocations.length)errors.push("INVALID_ALLOCATION");
  else{
   for(const a of allocations){
    if(!a||!(a.phase==="燈"||validPhase(a.phase))||!Number.isFinite(a.share)||a.share<=0){errors.push("INVALID_ALLOCATION");continue}
    if(used.includes(a.phase))errors.push("DUPLICATE_ALLOCATION");used.push(a.phase);total+=a.share;
    if(a.phase!=="燈"&&!p?.phases?.includes?.(a.phase))errors.push("UNLEARNED_PHASE");
    if(a.branch!==undefined&&(!branches[a.phase]?.includes(a.branch)||school?.phase==="燈"))errors.push("BRANCH_NOT_ALLOWED");
    if(a.phase==="燈"||validPhase(p?.main)){let cap=efficiency(p.main,a.phase);if(!cap)errors.push("OPPOSED_PHASE");let value=a.share*cap/100;effective+=value;breakdown.push({phase:a.phase,share:a.share,cap,effective:value})}
   }
   if(Math.abs(total-100)>1e-8)errors.push("ALLOCATION_MUST_TOTAL_100");
   const usedPhases=used.filter(x=>x!=="燈");
   if(!legalPhases(usedPhases))errors.push("ILLEGAL_COMBINATION");
   if(school?.phase==="燈"&&usedPhases.length>1)errors.push("PURE_LAMP_NO_COMBINATION");
   if(school&&school.phase!=="燈"&&usedPhases.length>1&&!usedPhases.includes(school.phase))errors.push("SCHOOL_CORE_REQUIRED");
  }
  if(d?.prototypeIds!==undefined){
   const ids=d.prototypeIds;
   if(!Array.isArray(ids)||ids.some(x=>!str(x))||new Set(ids).size!==ids.length)errors.push("INVALID_PROTOTYPES");
   else if(profile.ok){
    const allowed=prototypeOptions(p);
    for(const id of ids){const x=allowed.find(y=>y.id===id);if(!x)errors.push("PROTOTYPE_NOT_AVAILABLE");else if(!used.includes(x.phase))errors.push("PROTOTYPE_PHASE_REQUIRED");}
   }
  }
  const materials=d?.materials;
  if(!Array.isArray(materials)||materials.some(x=>!str(x))||new Set(materials).size!==materials.length)errors.push("INVALID_MATERIALS");
  else if(materials.some(x=>!p?.observations?.includes?.(x)))errors.push("OBSERVATION_REQUIRED");
  if(d?.sourceId!=null&&!p?.skills?.some?.(s=>s.id===d.sourceId))errors.push("SOURCE_NOT_OWNED");
  if(d?.sourceId===d?.id||p?.skills?.some?.(s=>s.id===d?.id))errors.push("DUPLICATE_SKILL_ID");
  return {ok:errors.length===0,errors:[...new Set(errors)],breakdown,effective,loss:100-effective,displayPhases:used.filter(x=>x!=="燈").length?used.filter(x=>x!=="燈"):["燈"]};
 }
 function createSkill(p,d){
  const v=validateSkill(p,d);if(!v.ok)throw Error(v.errors.join(","));
  const skill={id:d.id,name:d.name,schoolId:p.schoolId,allocations:d.allocations.map(a=>({...a})),materials:[...d.materials],...(d.prototypeIds===undefined?{}:{prototypeIds:[...d.prototypeIds]}),sourceId:d.sourceId??null,displayPhases:v.displayPhases,kind:d.sourceId?"adaptation":"original"};
  return {...p,skills:[...p.skills,skill]};
 }
 return freeze({version:"1.4.0",prototypes,prototypeOptions,methodMechanics,masteryCatalog,masteryLevel,setTrialMastery,migratePhase,migrateSchoolId,migrateProfile,heritageOptions,legacySchools,phases,branches,realms,basics,advanced,schools,combinations,opposite,efficiency,legalPhases,validateProfile,createProfile,observe,validateSkill,createSkill});
})();
if(root.DungeonEngineV1)root.DungeonEngineV1.register({id:'mind.core',version:'1.4.0',requires:['engine.registry']});
})(window);
