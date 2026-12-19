// Older Android/Fire WebViews need these worker-local standard APIs.
import 'core-js/actual/object/has-own.js';
import 'core-js/actual/string/replace-all.js';
import 'core-js/actual/array/at.js';
import 'core-js/actual/string/at.js';
import {shellDialect} from './languages.js';
import {checkSyntax} from './syntax.js';
import {createPythonChecker} from './python-syntax.js';
import {createCChecker} from './c-syntax.js';
import {createCppFormatter} from './cpp-format.js';
const trace=__ATE_WORKER_VERIFICATION__?(...args)=>console.info('ATE_VERIFY_WORKER',...args):()=>{};
if(__ATE_WORKER_VERIFICATION__)self.addEventListener('unhandledrejection',event=>trace('unhandled rejection',event.reason?.stack||String(event.reason)));
const loadAsset=async name=>{
 trace('asset start',name);
 const response=await fetch(new URL(name,self.location.href));
 if(!response.ok)throw Error('Could not load bundled asset '+name);
 const bytes=new Uint8Array(await response.arrayBuffer());trace('asset loaded',name,bytes.length);return bytes;
};
const checkC=createCChecker(loadAsset,trace),checkPython=createPythonChecker(loadAsset),checkShell=createCChecker(loadAsset,trace,'tree-sitter-bash.wasm','Shell');
const checkCpp=createCChecker(loadAsset,trace,'tree-sitter-cpp.wasm','C++');
const formatCpp=createCppFormatter(loadAsset);
self.onmessage=async({data})=>{
 trace('request',data.id,data.request.language);
 try{self.postMessage({id:data.id,result:data.request.operation==='format'?await formatCpp(data.request):data.request.language==='shell'?( ['bash','sh','dash','ash'].includes(shellDialect(data.request.name,data.request.text))?await checkShell(data.request):{status:'unavailable',diagnostics:[],message:'This shell dialect is recognized, but only POSIX/Bash structural checking is included. The script has not been checked or executed.'}):data.request.language==='c'?await checkC(data.request):data.request.language==='cpp'?await checkCpp(data.request):data.request.language==='python'?await checkPython(data.request):checkSyntax(data.request)})}
 catch(error){console.error('Bundled checker failed:',error?.name,error?.message);self.postMessage({id:data.id,result:{status:'unavailable',diagnostics:[],message:data.request.operation==='format'?'C++ formatting could not complete. Your text is unchanged.':'The checker could not process this document. Editing and saving still work.'}})}
};

// Report module initialization separately from the bounded parsing request.
self.postMessage({ready:true});
