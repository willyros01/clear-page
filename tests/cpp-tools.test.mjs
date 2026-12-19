import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCChecker} from '../src/c-syntax.js';
import {createCppFormatter} from '../src/cpp-format.js';
import {languageForDocument} from '../src/languages.js';
import {checkableLanguages,MAX_CHECK_LENGTH} from '../src/syntax-common.js';

const packages={
 'tree-sitter-c.wasm':'tree-sitter-c',
 'tree-sitter-cpp.wasm':'tree-sitter-cpp',
 'web-tree-sitter.wasm':'web-tree-sitter',
 'clang-format.wasm':'@wasm-fmt/clang-format'
};
const loadAsset=name=>readFile(new URL('../node_modules/'+packages[name]+'/'+name,import.meta.url));

test('C++ extensions use the bundled checker and C extensions keep C',()=>{
 for(const ext of ['cpp','cc','cxx','hpp','hh','hxx','ipp','tpp','inl','ixx','cppm','CPP'])assert.equal(languageForDocument('demo.'+ext),'cpp',ext);
 for(const ext of ['c','h','C','H'])assert.equal(languageForDocument('demo.'+ext,'namespace test {}'),'c',ext);
 assert.ok(checkableLanguages.has('cpp'));
});

test('C++ structural checking reports missing tokens and retains the C grammar',async()=>{
 const cpp=createCChecker(loadAsset,undefined,'tree-sitter-cpp.wasm','C++');
 const c=createCChecker(loadAsset);
 const source='template <class T>\nT twice(T v) { return v + v; }';
 const good=await cpp({text:source});
 assert.deepEqual(good.diagnostics,[]);
 assert.match(good.message,/Basic C\+\+ syntax check/);
 const bad=await cpp({text:source.replace('v + v;','v + v')});
 assert.equal(bad.diagnostics[0].line,2);
 assert.match(bad.diagnostics[0].message,/Missing ";"/);
 for(const [text,count] of [['int main(void) { return 0; }',0],['int main(void) { return 0 }',1]]){
  const result=await c({text});
  assert.equal(result.diagnostics.length,count);
  assert.match(result.message,/Basic C syntax check/);
 }
});

test('offline clang-format preserves include order, text literals and macros',async()=>{
 const format=createCppFormatter(loadAsset);
 const text='#include <vector>\n#include <array>\n#define SQUARE(n) ((n) * (n))\nint twice(int n){\n// café ☕\nif(n>0){return n+n;}\nreturn 0;\n}\n';
 const result=await format({text});
 assert.equal(result.status,'formatted');
 assert.equal(result.text,'#include <vector>\n#include <array>\n#define SQUARE(n) ((n) * (n))\nint twice(int n) {\n    // café ☕\n    if (n > 0) {\n        return n + n;\n    }\n    return 0;\n}\n');
 assert.equal((await format({text:result.text})).text,result.text);
 assert.equal((await format({text:'x'.repeat(MAX_CHECK_LENGTH+1)})).status,'skipped');
});
