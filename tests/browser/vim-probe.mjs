import {acceptTerms} from './legal-helper.mjs';import {createServer} from 'node:http';import {readFile} from 'node:fs/promises';import {webkit,chromium} from 'playwright';
import {FILE} from '../vim-compare/cases.mjs';
const server=createServer(async(req,res)=>{try{const p=req.url.split('?')[0];const data=await readFile(new URL('../../dist/'+(p==='/'?'index.html':p.slice(1)),import.meta.url));res.setHeader('Content-Type',p.endsWith('.js')?'application/javascript':p.endsWith('.wasm')?'application/wasm':'text/html');res.end(data)}catch{res.writeHead(404);res.end()}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
for(const [name,engine] of [['webkit',webkit],['chromium',chromium]]){
const b=await engine.launch();const page=await b.newPage({viewport:{width:1180,height:900}});
await page.goto(`http://127.0.0.1:${server.address().port}`);await acceptTerms(page);await page.waitForSelector('.cm-content');
await page.locator('#menuButton').click();await page.locator('#advancedMode').click();await page.locator('#editingMode').selectOption('vim');await page.locator('#closeMenu').click();
await page.locator('#tabs [aria-selected=true]').locator('..').locator('button').last().click().catch(()=>{});if(await page.locator('#exitDialog').isVisible())await page.locator('#discardExit').click();
await page.locator('#file').setInputFiles({name:'fixture.c',mimeType:'text/plain',buffer:Buffer.from(FILE)});await page.waitForTimeout(500);
await page.locator('.cm-content').click({position:{x:5,y:5}});await page.keyboard.press('Escape');await page.keyboard.type('gg0');
const state=()=>page.evaluate(()=>{const s=getSelection(),n=s.focusNode;let pos='?';try{const line=(n.nodeType===1?n:n.parentElement).closest('.cm-line'),lines=[...document.querySelectorAll('.cm-content .cm-line')],r=document.createRange();r.setStart(line,0);r.setEnd(n,s.focusOffset);pos=`${lines.indexOf(line)+1} ${r.toString().length+1}`}catch{}
 const fat=document.querySelector('.cm-fat-cursor');return pos+' fat='+(fat?Math.round(fat.getBoundingClientRect().left)+','+Math.round(fat.getBoundingClientRect().top):'none')+' active='+document.activeElement?.className+' panel='+JSON.stringify(document.querySelector('.cm-vim-panel')?.textContent||'')});
for(const [label,gap,beforeEnter] of [['fast 25ms',25,25],['fast but 150ms before Enter',25,150],['human 80ms',80,80]]){
 await page.keyboard.type('gg0');await page.waitForTimeout(200);await page.keyboard.type('G');await page.waitForTimeout(gap);
 for(const k of '/include'){await page.keyboard.type(k);await page.waitForTimeout(gap)}
 await page.waitForTimeout(beforeEnter-gap>0?beforeEnter-gap:0);await page.keyboard.press('Enter');await page.waitForTimeout(400);
 console.log(name,label,await state());await page.keyboard.press('Escape');
}
await b.close()}
server.close();
