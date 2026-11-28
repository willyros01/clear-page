import test from 'node:test';import assert from 'node:assert/strict';
import {createKeyboardWatch,screenIsLandscape} from '../src/keyboard-line.js';
const sim=(start,land=false)=>{let h=start,l=land,up=null;const w=createKeyboardWatch({height:()=>h,landscape:()=>l,onChange:v=>{up=v}});w();return {set:(nh,nl=l)=>{h=nh;l=nl;w();return up}}};
test('Fire HD 8 (portrait 600×960): keyboard makes the page wider than tall — still seen as keyboard up',()=>{
 const d=sim(960);assert.equal(d.set(470),true,'keyboard up');assert.equal(d.set(960),false,'keyboard down');
});
test('phone portrait and a real turn to landscape',()=>{
 const d=sim(844);assert.equal(d.set(500),true);assert.equal(d.set(844),false);
 assert.equal(d.set(390,true),false,'turning sideways is not a keyboard');assert.equal(d.set(180,true),true,'keyboard in landscape');
});
test('orientation is read from the screen',()=>{
 assert.equal(screenIsLandscape({screen:{orientation:{type:'portrait-primary'},width:800,height:1280}}),false);
 assert.equal(screenIsLandscape({screen:{orientation:{type:'landscape-primary'}}}),true);
 assert.equal(screenIsLandscape({orientation:90,screen:{}}),true);
 assert.equal(screenIsLandscape({screen:{width:1280,height:800}}),true);
});
test('a smaller window with nothing being typed (another screen coming and going) is not the keyboard',()=>{
 let h=900,typing=false,up=null;const w=createKeyboardWatch({height:()=>h,landscape:()=>false,editing:()=>typing,onChange:v=>{up=v}});w();
 h=500;w();assert.equal(up,null,'no change reported while nothing is focused');
 typing=true;w();assert.equal(up,true,'editor focused and window smaller: keyboard up');
 typing=false;w();assert.equal(up,false,'focus left: bottom line comes back');
});
test('iPad held sideways with a keyboard case: a brief upright resize while switching apps does not hide the bottom line',()=>{
 let w=1366,h=1024,up=null;const k=createKeyboardWatch({height:()=>h,width:()=>w,landscape:()=>true,onChange:v=>{up=v}});k();
 w=1024;h=1366;k();            // iPadOS resizes the app upright for its snapshot, still reporting sideways
 w=1366;h=1024;k();            // back to sideways
 assert.notEqual(up,true,'no keyboard: the bottom line stays');
 h=600;k();assert.equal(up,true,'a real on-screen keyboard still hides it');
});
