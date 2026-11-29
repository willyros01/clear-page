// vi in ATE compared with real vim 9.1, key for key, in Chrome and Safari's engine (WebKit).
// Every case opens the same C file, types the same keys, and must end with the same text and cursor as real vim.
import {acceptTerms} from './legal-helper.mjs';
import {createServer} from 'node:http';
import {readFile,appendFile} from 'node:fs/promises';
import {chromium, webkit} from 'playwright';
import {FILE,TESTS,KNOWN,HUMAN_PACE} from '../vim-compare/cases.mjs';

const expected=JSON.parse(await readFile(new URL('../vim-compare/expected.json',import.meta.url),'utf8'));
const server=createServer(async(req,res)=>{try{const p=req.url.split('?')[0];const data=await readFile(new URL('../../dist/'+(p==='/'?'index.html':p.slice(1)),import.meta.url));res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.wasm')?'application/wasm':p.endsWith('.css')?'text/css':'text/html');res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url=`http://127.0.0.1:${server.address().port}`;
const ctrl={'C-r':'Control+r','C-v':'Control+v','C-a':'Control+a','C-x':'Control+x','C-d':'Control+d','C-u':'Control+u'};
const engines=process.env.ATE_BROWSER==='chromium'?{chromium}:{chromium,webkit};
const missing=TESTS.filter(([n])=>!expected.results[n]).map(([n])=>n);
if(missing.length)throw Error('Real vim results missing for: '+missing.join(', ')+' - run node tests/vim-compare/make-expected.mjs');
const summary=[];let failed=0;

async function run(browser,[name,keys]){
 const context=await browser.newContext({viewport:{width:1180,height:900}});const page=await context.newPage();
 try{
  await page.goto(url);await acceptTerms(page);await page.waitForSelector('.cm-content');
  await page.locator('#menuButton').click();await page.locator('#advancedMode').click();await page.locator('#editingMode').selectOption('vim');await page.locator('#closeMenu').click();
  await page.locator('#tabs [aria-selected=true]').locator('..').locator('button').last().click().catch(()=>{});
  if(await page.locator('#exitDialog').isVisible())await page.locator('#discardExit').click();
  await page.locator('#file').setInputFiles({name:'fixture.c',mimeType:'text/plain',buffer:Buffer.from(FILE)});
  await page.waitForFunction(e=>[...document.querySelectorAll('.cm-line')].map(x=>x.textContent).join('\n')===e,FILE,{timeout:15000});
  await page.locator('.cm-content').click({position:{x:5,y:5}});await page.keyboard.press('Escape');await page.keyboard.type('gg0');
  const re=/<(Esc|CR|BS|C-[a-z]|Wait)>|([\s\S])/g;let m;
  while((m=re.exec(keys))){
   if(m[1]==='Wait')await page.waitForTimeout(800);
   else if(m[1]==='Esc')await page.keyboard.press('Escape');else if(m[1]==='CR')await page.keyboard.press('Enter');
   else if(m[1]==='BS')await page.keyboard.press('Backspace');else if(m[1])await page.keyboard.press(ctrl[m[1]]);else await page.keyboard.type(m[2]);
   await page.waitForTimeout(HUMAN_PACE[name]||25);
  }
  await page.waitForTimeout(250);
  return await page.evaluate(()=>{const text=[...document.querySelectorAll('.cm-content .cm-line')].map(e=>e.textContent).join('\n');const sel=getSelection();let pos='?';
   const lines=[...document.querySelectorAll('.cm-content .cm-line')];
   const at=(n,off)=>{const line=(n.nodeType===1?n:n.parentElement).closest('.cm-line'),r=document.createRange();r.setStart(line,0);r.setEnd(n,off);return `${lines.indexOf(line)+1} ${r.toString().length+1}`};
   // Read where vim draws its block cursor (the same in every browser engine); fall back to the text selection.
   try{const fat=document.querySelector('.cm-fat-cursor');if(fat){const b=fat.getBoundingClientRect(),x=b.left+Math.min(2,b.width/4),y=b.top+b.height/2;
    const c=document.caretRangeFromPoint?document.caretRangeFromPoint(x,y):(()=>{const p=document.caretPositionFromPoint(x,y);const r=document.createRange();r.setStart(p.offsetNode,p.offset);return r})();
    if(c&&c.startContainer.parentElement?.closest('.cm-line'))pos=at(c.startContainer,c.startOffset)}}catch{}
   let selPos='?';try{selPos=at(sel.focusNode,sel.focusOffset)}catch{}
   if(pos==='?')pos=selPos;
   return {text,pos,selPos}});
 }catch(e){return {text:'(could not run: '+e.message.split('\n')[0]+')',pos:'?'}}
 finally{await context.close()}
}

for(const [engineName,engine] of Object.entries(engines)){
 const label=engineName==='chromium'?'Chrome':'Safari engine';
 const browser=await engine.launch(engineName==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 const queue=[...TESTS],results={};
 await Promise.all([0,1,2,3,4,5].map(async()=>{while(queue.length){const t=queue.shift();results[t[0]]=await run(browser,t)}}));
 await browser.close();
 let same=0,known=0;
 for(const [name,keys] of TESTS){
  const want=expected.results[name],got=results[name];
  const textOk=want.text===got.text,posOk=want.pos===got.pos;
  if(textOk&&posOk){same++;console.log(`PASS ${label}: vi same as real vim - ${name} (keys ${keys})`);continue}
  const what=!textOk?'text differs':'cursor differs (vim line/column '+want.pos+', ATE '+got.pos+'; text cursor '+got.selPos+')';
  if(KNOWN[name]){known++;console.log(`NOTE ${label}: known difference from real vim - ${name}: ${KNOWN[name]}`);continue}
  failed++;console.log(`FAIL ${label}: vi NOT the same as real vim - ${name} (keys ${keys}): ${what}`);
  if(!textOk){const a=want.text.split('\n'),b=got.text.split('\n');for(let i=0;i<Math.max(a.length,b.length);i++)if(a[i]!==b[i]){console.log(`     line ${i+1}: vim ${JSON.stringify(a[i])}  ATE ${JSON.stringify(b[i])}`);}}
 }
 summary.push(`${label}: vi matches real vim (${expected.vim.replace(/ \(.*$/,'')}) on ${same} of ${TESTS.length} commands; ${known} known differences; ${TESTS.length-same-known} broken`);
}
server.close();
const text=summary.map(s=>'- '+s).join('\n');console.log(text);
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'## vi compared with real vim\n'+text+'\n'+Object.entries(KNOWN).map(([n,r])=>`- Known difference "${n}": ${r}`).join('\n')+'\n');
if(failed)process.exit(1);
