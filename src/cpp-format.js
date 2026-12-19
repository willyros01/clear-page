import {createFormatter} from '@wasm-fmt/clang-format/factory';
import {MAX_CHECK_LENGTH} from './syntax-common.js';

const style='{BasedOnStyle: LLVM, IndentWidth: 4, SortIncludes: Never, ReflowComments: Never}';

export function createCppFormatter(loadAsset) {
 let ready;
 return async ({text})=>{
  if(text.length>MAX_CHECK_LENGTH)return {status:'skipped',message:'C++ formatting is limited to 512K characters. Your text is unchanged.'};
  ready??=loadAsset('clang-format.wasm').then(createFormatter).catch(error=>{ready=null;throw error});
  const formatter=await ready;
  // Use the selected language even for .h, .txt and unnamed documents.
  return {status:'formatted',text:formatter.format(text,'document.cpp',style)};
 };
}
