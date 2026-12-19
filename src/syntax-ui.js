import {setupCompilerInstall} from './compiler-setup-ui.js';
import {createCheckRunner} from './check-runner.js';
import {checkableLanguages,MAX_CHECK_LENGTH} from './syntax-common.js';
import {languageLabels} from './languages.js';

export function setupSyntax({editor,notice,getDocument,nativeCheck,chooseCompiler,chooseProject,compilerSetupInfo,installCCompiler,cancelCompilerSetup,desktop,isSandboxed=null,keepIdleWorker=false,isEnabled=()=>true}) {
 const $=id=>document.getElementById(id),settingsKey='ate-syntax-preferences-v1';
 // Clang runs only in desktop builds that may start other programs (not the Mac App Store sandbox).
 let clang=desktop;
 let revision=0,timer,diagnostics=[],settings={automatic:true,cChecker:'basic',standard:'c17',includes:'',defines:''};
 try{Object.assign(settings,JSON.parse(localStorage.getItem(settingsKey))||{})}catch{}
 $('autoCheck').checked=settings.automatic!==false;
 $('cChecker').value=clang&&settings.cChecker==='clang'?'clang':'basic';
 $('cCheckerLabel').hidden=!clang;
 $('cStandard').value=['c99','c11','c17','c23'].includes(settings.standard)?settings.standard:'c17';
 $('cIncludes').value=typeof settings.includes==='string'?settings.includes:'';
 $('cDefines').value=typeof settings.defines==='string'?settings.defines:'';
 $('cSettingsButton').textContent=desktop?'Syntax / C settings':'About syntax checking';$('cSettingsTitle').textContent='Syntax checking';
 $('chooseCompiler').disabled=$('chooseProject').disabled=!clang;
 function updateMode(){
  const advanced=clang&&$('cChecker').value==='clang';
  $('cAdvanced').hidden=!advanced;
  $('cPlatformNote').textContent=advanced?'Advanced checks use a local Clang compiler. Choose a project folder for relative headers; paths and macros are optional.':'Basic C syntax checking is included and works offline. No compiler download is needed. It checks C structure, but not headers, macro expansion, types or C-standard conformance.';
 }
 updateMode();
 if(!desktop)for(const id of ['chooseCompiler','compilerChoice','chooseProject','projectChoice','cStandard','cIncludes','cDefines'])($(id).closest('label')||$(id)).hidden=true;
 const runner=createCheckRunner({workerFactory:()=>new Worker(new URL('syntax-worker.js',document.baseURI)),nativeCheck:desktop?nativeCheck:null,keepIdleWorker});
 function options(){return {cChecker:clang?$('cChecker').value:'basic',standard:$('cStandard').value,includes:$('cIncludes').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean),defines:$('cDefines').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)}}
 const compilerInstall=setupCompilerInstall({desktop,info:compilerSetupInfo,install:installCCompiler,cancel:cancelCompilerSetup,chooseCompiler,ready:()=>check(),enabled:()=>clang&&$('cChecker').value==='clang'});
 function render(result) {
  compilerInstall.missing(result.setupNeeded===true);
  diagnostics=result.diagnostics||[];editor.diagnostics(diagnostics);
  const count=diagnostics.length,label=languageLabels[getDocument().language];
  const lint=getDocument().language==='markdown';
  const summary=result.status==='checked'?(count?`${count} ${lint?'lint':'syntax'} issue${count===1?'':'s'}`:`${label}: ${lint?'no lint issues found':'no syntax errors found'}`):result.status==='checking'?'Checking syntax…':result.status==='pending'?'Syntax: not checked':'Syntax: check unavailable';
  $('syntaxStatus').textContent=summary;$('syntaxSummary').textContent=summary;
  $('syntaxDetails').textContent=result.message||'';
  $('syntaxIssues').textContent='';
  for(const d of diagnostics){
   const item=document.createElement('li'),button=document.createElement('button');
   button.textContent=`Line ${d.line}, column ${d.column} — ${d.severity}: ${d.message}`;
   button.onclick=()=>{$('syntaxDialog').close();editor.jumpTo(d.from,d.to)};
   item.append(button);$('syntaxIssues').append(item);
  }
 }
 async function check() {
  if(!isEnabled())return;
  clearTimeout(timer);const current=++revision;runner.cancel();
  const request={...getDocument(),...options()};
  if(request.text.length>MAX_CHECK_LENGTH){render({status:'skipped',message:'Checking is limited to 512K characters. Editing and saving still work.'});return;}
  if(!checkableLanguages.has(request.language)){render({status:'unavailable',message:request.language==='plain'?'Choose a code language in Menu to check syntax.':`${languageLabels[request.language]} highlighting is available, but its checker is not implemented.`});return;}
  render({status:'checking'});
  try {const result=await runner.run(request);if(current===revision&&result.status!=='cancelled')render(result)}
  catch{if(current===revision)render({status:'unavailable',message:'The syntax check could not complete. Editing and saving still work.'})}
 }
 async function formatCpp() {
  const request={...getDocument(),operation:'format'};
  if(!isEnabled()||request.language!=='cpp')return;
  $('menu').close();editor.focus();
  if(!request.text.trim()){notice('There is no C++ code to format.');return;}
  clearTimeout(timer);
  const current=++revision;
  notice('Formatting C++…');
  try{
   const result=await runner.run(request);
   if(current!==revision||!isEnabled()||result.status==='cancelled')return;
   if(result.status!=='formatted'){notice(result.message);return;}
   if(request.text===result.text){notice('C++ is already formatted.');return;}
   editor.replace(result.text);notice('C++ formatted. Undo to restore the previous text.');
  }catch{if(current===revision)notice('C++ formatting could not complete. Your text is unchanged.');}
  finally{if(current===revision&&$('autoCheck').checked)timer=setTimeout(check,700);}
 }
 function changed() {
  $('formatCpp').hidden=getDocument().language!=='cpp';
  revision++;if(getDocument().text)runner.cancel();else runner.dispose();clearTimeout(timer);render({status:'pending'});
  if(!isEnabled()){runner.dispose();return}
  if($('autoCheck').checked&&checkableLanguages.has(getDocument().language))timer=setTimeout(check,700);
 }
 function saveSettings(){try{localStorage.setItem(settingsKey,JSON.stringify({automatic:$('autoCheck').checked,cChecker:clang?$('cChecker').value:'basic',standard:$('cStandard').value,includes:$('cIncludes').value,defines:$('cDefines').value}))}catch{}changed()}
 $('cChecker').onchange=()=>{updateMode();compilerInstall.refresh();saveSettings()};
 for(const id of ['autoCheck','cStandard','cIncludes','cDefines'])$(id).onchange=saveSettings;
 $('formatCpp').onclick=formatCpp;
 $('checkSyntax').onclick=()=>{$('menu').close();if(!$('syntaxDialog').open)$('syntaxDialog').showModal();check()};
 $('syntaxStatus').onclick=()=>{if(!$('syntaxDialog').open)$('syntaxDialog').showModal()};
 $('checkAgain').onclick=check;
 $('closeSyntax').onclick=()=>{$('syntaxDialog').close();editor.focus()};
 $('cSettingsButton').onclick=()=>{$('menu').close();compilerInstall.refresh();if(!$('cSettings').open)$('cSettings').showModal()};
 $('closeCSettings').onclick=()=>{$('cSettings').close();saveSettings();editor.focus()};
 for(const [id,choose,label] of [['chooseCompiler',chooseCompiler,'compilerChoice'],['chooseProject',chooseProject,'projectChoice']])$(id).onclick=async()=>{
  try{const path=await choose();if(path){$(label).textContent=path;changed()}}catch{$(label).textContent='Selection could not complete. Please try again.'}
 };
 if(desktop&&isSandboxed)Promise.resolve().then(isSandboxed).then(sandboxed=>{if(sandboxed!==true)return;clang=false;$('cChecker').value='basic';$('cCheckerLabel').hidden=true;$('chooseCompiler').disabled=$('chooseProject').disabled=true;for(const id of ['chooseCompiler','compilerChoice','chooseProject','projectChoice','cStandard','cIncludes','cDefines'])($(id).closest('label')||$(id)).hidden=true;updateMode();compilerInstall.refresh();changed()}).catch(()=>{});
 changed();return {changed,check};
}
