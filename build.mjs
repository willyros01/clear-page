import {build} from 'esbuild';
import {vimFixes} from './build/vim-fixes.mjs';
import {mkdir,copyFile,readFile,writeFile,appendFile} from 'node:fs/promises';
const release=JSON.parse(await readFile('release.json','utf8'));
for(const file of ['package.json','src-tauri/tauri.conf.json'])if(JSON.parse(await readFile(file,'utf8')).version!==release.version)throw Error('Release version mismatch: '+file);
if(process.env.ATE_BUILD_NUMBER&&Number(process.env.ATE_BUILD_NUMBER)!==release.build)throw Error('Release build number mismatch');
if(!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?$/.test(release.version)||!Number.isSafeInteger(release.build)||release.build<1)throw Error('Invalid release label');
const index=(await readFile('index.html','utf8')).split('{{ATE_RELEASE}}');
if(index.length!==4)throw Error('Expected version labels in the header, Menu and Help');
await mkdir('dist',{recursive:true});
const appEntry=(process.env.ATE_IOS_VERIFICATION==='1'||process.env.ATE_ANDROID_VERIFICATION==='1')?{stdin:{contents:"import './src/app.js'; import './tests/ios-native.js';",resolveDir:process.cwd()}}:{entryPoints:['src/app.js']};
await build({...appEntry,plugins:[vimFixes],bundle:true,minify:true,format:'iife',outfile:'dist/app.js',target:['safari15','chrome80'],legalComments:'linked'});
await build({entryPoints:['src/syntax-worker.js'],bundle:true,minify:true,format:'iife',outfile:'dist/syntax-worker.js',target:['safari15','chrome80'],legalComments:'linked',external:['fs/promises','module','fs','path','url'],define:{'import.meta.url':'""',__ATE_WORKER_VERIFICATION__:JSON.stringify(process.env.ATE_ANDROID_VERIFICATION==='1')}});
await build({entryPoints:['src/java-check.js'],bundle:true,minify:true,format:'iife',outfile:'dist/java-check.js',target:['safari15','chrome80'],legalComments:'linked'});
await copyFile('node_modules/web-tree-sitter/web-tree-sitter.wasm','dist/web-tree-sitter.wasm');
await copyFile('node_modules/tree-sitter-c/tree-sitter-c.wasm','dist/tree-sitter-c.wasm');
await copyFile('node_modules/tree-sitter-bash/tree-sitter-bash.wasm','dist/tree-sitter-bash.wasm');
await copyFile('node_modules/tree-sitter-cpp/tree-sitter-cpp.wasm','dist/tree-sitter-cpp.wasm');
await copyFile('node_modules/@wasm-fmt/clang-format/clang-format.wasm','dist/clang-format.wasm');
await copyFile('node_modules/@astral-sh/ruff-wasm-web/ruff_wasm_bg.wasm','dist/ruff_wasm_bg.wasm');
await writeFile('dist/index.html',index.join(`${release.version} (${release.build})`));

await copyFile('THIRD-PARTY-NOTICES.txt','dist/THIRD-PARTY-NOTICES.txt');

// Keep the redistributed formatter, LLVM, WASI and grammar licenses with the app.
for(const file of [
 'tree-sitter-cpp/LICENSE',
 '@wasm-fmt/clang-format/LICENSE',
 '@wasm-fmt/clang-format/LICENSE-Bridge.txt',
 '@wasm-fmt/clang-format/LICENSE-LLVM.txt',
 '@wasm-fmt/clang-format/LICENSE-WASI.txt'
]){
 const license=await readFile('node_modules/'+file,'utf8');
 await appendFile('dist/THIRD-PARTY-NOTICES.txt','\n\n===== '+file+' =====\n'+license);
}
