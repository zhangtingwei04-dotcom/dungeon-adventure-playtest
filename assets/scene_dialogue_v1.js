window.DungeonSceneDialogueV1 = {
 // Explicit kind wins; legacy narration remains compatible. "你" is spoken
 // dialogue unless the caller explicitly marks a thought.
 normalizeLine(line){
  const speaker=String(line.speaker||'').slice(0,24);
  const kind=['narration','thought','speech'].includes(line.kind)?line.kind:
   speaker==='心聲'?'thought':!speaker||speaker==='旁白'?'narration':'speech';
  return {kind,speaker:kind==='narration'?'':kind==='thought'?'心聲':speaker,text:line.text,
   portrait:kind==='speech'&&line.portrait==='protagonist'?'protagonist':null,
   portraitStyle:kind==='speech'&&line.portraitStyle==='cutout'?'cutout':null,
   expression:typeof line.expression==='string'?line.expression:null,
   image:kind==='speech'?line.image||null:null};
 },
 create({ $, syncDialogueInputLock, endLabels, onComplete, resolveProtagonistPortrait }) {
  const sceneDialogueState={lines:[],index:0,open:false,purpose:null,choices:[]};
  let portraitRevision=0;
  function renderSceneDialogue(){
   const box=$('sceneDialogue'), revision=++portraitRevision;
   if(!sceneDialogueState.open||!sceneDialogueState.lines.length){
    delete box.dataset.dialoguePortrait;box.classList.add('hidden');$('app').classList.remove('scene-dialogue-active');syncDialogueInputLock();return;
   }
   const line=sceneDialogueState.lines[sceneDialogueState.index];
   box.dataset.dialogueKind=line.kind;
   const isPlayer=line.kind==='speech'&&(line.portrait==='protagonist'||line.speaker==='你'||line.speaker==='主角');
   const portrait=$('sceneDialoguePortrait'),pic=$('sceneDialoguePortraitImage');
   function showPortrait(url,cutout=false){
    if(revision!==portraitRevision||!sceneDialogueState.open)return;
    portrait.hidden=!url;box.classList.toggle('has-speaker-portrait',Boolean(url));
    if(url&&cutout)box.dataset.dialoguePortrait='cutout';
    else delete box.dataset.dialoguePortrait;
    if(url&&pic.getAttribute('src')!==url)pic.src=url;
   }
   if(line.image)showPortrait(line.image,line.portraitStyle==='cutout');
   else if(isPlayer&&resolveProtagonistPortrait){
    const resolved=resolveProtagonistPortrait(line);
    if(resolved&&typeof resolved.then==='function'){
     showPortrait(null);
     // Reserve the same text layout while the first layered portrait loads.
     box.classList.add('has-speaker-portrait');
     resolved.then(url=>showPortrait(url,Boolean(url))).catch(()=>showPortrait(null));
    }else showPortrait(resolved,Boolean(resolved));
   }else showPortrait(isPlayer?window.DUNGEON_PROTAGONIST_PORTRAIT:null);
   const name=$('sceneDialogueName');name.textContent=line.speaker;name.hidden=!line.speaker;
   box.setAttribute('aria-label',line.kind==='thought'?'主角心聲':line.kind==='narration'?'場景敘述':'場景對話');
   $('sceneDialogueText').textContent=line.text;$('sceneDialogueText').scrollTop=0;
   const last=sceneDialogueState.index===sceneDialogueState.lines.length-1;
   $('sceneDialogueNext').textContent=last?(endLabels[sceneDialogueState.purpose]?.[0]||(line.kind==='speech'?'結束對話':'繼續')):'點擊繼續';
   $('sceneDialogueNext').setAttribute('aria-label',last?(endLabels[sceneDialogueState.purpose]?.[1]||'結束場景對話'):'下一句');
   const options=$('sceneDialogueChoices');
   options.replaceChildren();
   const choices=last?sceneDialogueState.choices:[];
   options.hidden=!choices.length;
   $('sceneDialogueNext').hidden=!!choices.length;
   for(const choice of choices){
    const button=document.createElement('button');button.type='button';button.textContent=choice.label;
    button.onclick=()=>{closeSceneDialogue();choice.fn?.();};
    options.appendChild(button);
   }
   box.classList.remove('hidden');
   $('app').classList.toggle('scene-dialogue-active',!['dock-feedback','investigation-entry'].includes(sceneDialogueState.purpose));
   syncDialogueInputLock();
  }
  function openSceneDialogue(lines,purpose=null,choices=[]){
   if(!Array.isArray(lines)||!lines.length)return;
   const validLines=lines.filter(line=>line&&typeof line.text==='string'&&line.text.trim()).map(line=>window.DungeonSceneDialogueV1.normalizeLine(line));
   if(!validLines.length)return;
   sceneDialogueState.lines=validLines;
   sceneDialogueState.index=0;sceneDialogueState.open=true;sceneDialogueState.purpose=purpose;sceneDialogueState.choices=choices;renderSceneDialogue();
  }
  function closeSceneDialogue(){
   sceneDialogueState.open=false;sceneDialogueState.lines=[];sceneDialogueState.index=0;sceneDialogueState.purpose=null;sceneDialogueState.choices=[];
   renderSceneDialogue();
  }
  function nextSceneDialogue(){
   if(!sceneDialogueState.open)return;
   if(sceneDialogueState.index<sceneDialogueState.lines.length-1){
    sceneDialogueState.index++;renderSceneDialogue();
   }else if(!sceneDialogueState.choices.length){const purpose=sceneDialogueState.purpose;closeSceneDialogue();onComplete(purpose);}
  }
  // Blank-space taps may advance narration, but never choose a gameplay decision.
  function advanceBlank(){
   if(!sceneDialogueState.open)return false;
   if(sceneDialogueState.index<sceneDialogueState.lines.length-1||!sceneDialogueState.choices.length){nextSceneDialogue();return true;}
   const choices=sceneDialogueState.choices;
   if(choices.length===1&&choices[0].tapToContinue===true){const choice=choices[0];closeSceneDialogue();choice.fn?.();return true;}
   return false;
  }
  return {sceneDialogueState, openSceneDialogue, closeSceneDialogue, nextSceneDialogue, advanceBlank};
 }
};
