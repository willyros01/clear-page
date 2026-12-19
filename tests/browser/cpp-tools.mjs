import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';
import {acceptTerms} from './legal-helper.mjs';

const config=JSON.parse(await readFile(new URL('../../src-tauri/tauri.conf.json',import.meta.url),'utf8'));
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 const file=path==='/'?'index.html':path.slice(1);
 if(!/^[\w.-]+$/.test(file)){res.writeHead(404).end();return;}
 try{
  const data=await readFile(new URL('../../dist/'+file,import.meta.url));
  const type=file.endsWith('.wasm')?'application/wasm':file.endsWith('.js')?'application/javascript':'text/html';
  res.writeHead(200,{'Content-Type':type,'Content-Security-Policy':config.app.security.csp}).end(data);
 }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const url='http://127.0.0.1:'+server.address().port;
const engines={chromium,webkit};
try{
 for(const [name,engine] of Object.entries(engines)){
  if(process.env.ATE_BROWSER&&name!==process.env.ATE_BROWSER)continue;
  const chromiumPath=process.env.CHROMIUM_PATH;
  const browser=await engine.launch(name==='chromium'&&chromiumPath?{executablePath:chromiumPath}:{});
  try{
   const context=await browser.newContext({viewport:{width:390,height:844}});
   const external=[];
   await context.route('**/*',route=>{
    const request=route.request().url();
    if(new URL(request).origin===url)return route.continue();
    external.push(request);
    return route.abort();
   });
   const page=await context.newPage();
   const $=id=>page.locator('#'+id);
   const menu=()=> $('menuButton').click();
   const open=async(file,text)=>$('file').setInputFiles({name:file,mimeType:'text/plain',buffer:Buffer.from(text)});
   const content=()=>page.locator('.cm-line').allTextContents().then(lines=>lines.join('\n'));
   await page.goto(url);
   await acceptTerms(page);
   await menu();
   await $('advancedMode').click();
   await $('autoCheck').uncheck();
   await $('closeMenu').click();

   const original='int twice(int n){\nif(n>0){return n+n;}\nreturn 0;\n}';
   const malformed=original.replace('return 0;','return 0');
   await open('example.cpp',malformed);
   await menu();
   assert.equal(await $('language').inputValue(),'cpp');
   await $('checkSyntax').click();
   await page.waitForFunction(()=>document.querySelector('#syntaxIssues button'));
   assert.match(await $('syntaxIssues').innerText(),/Line 3, column 9.*Missing ";"/);
   await $('syntaxIssues').getByRole('button').first().click();
   assert.equal(await $('syntaxDialog').evaluate(d=>d.open),false);

   await open('valid.cc',original);
   await menu();
   await $('checkSyntax').click();
   await page.waitForFunction(()=>document.getElementById('syntaxSummary').textContent.includes('C++: no syntax errors'));
   await $('closeSyntax').click();
   await menu();
   await $('formatCpp').click();
   await page.waitForFunction(()=>document.getElementById('notice').textContent.startsWith('C++ formatted.'));
   const formatted='int twice(int n) {\n    if (n > 0) {\n        return n + n;\n    }\n    return 0;\n}';
   assert.equal(await content(),formatted);
   await page.keyboard.press('ControlOrMeta+z');
   assert.equal(await content(),original);

   for(const [file,source,valid] of [
    ['source.c','int main(void) { return 0 }',false],
    ['header.h','int answer(void);',true]
   ]){
    await open(file,source);
    await menu();
    assert.equal(await $('language').inputValue(),'c');
    assert.equal(await $('formatCpp').isVisible(),false);
    await $('checkSyntax').click();
    await page.waitForFunction(ok=>document.getElementById('syntaxSummary').textContent.includes(ok?'C: no syntax errors':'syntax issue'),valid);
    assert.match(await $('syntaxDetails').innerText(),/Basic C syntax check/);
    await $('closeSyntax').click();
   }
   assert.deepEqual(external,[]);
   console.log(name+': PASS offline C++ diagnostics, formatting and Undo, and C regression');
  }finally{await browser.close();}
 }
}finally{await new Promise(resolve=>server.close(resolve));}
