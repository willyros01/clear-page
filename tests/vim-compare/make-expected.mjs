// Run every case in real vim and save the results as expected.json. Needs vim installed: node tests/vim-compare/make-expected.mjs
import {writeFileSync,readFileSync,mkdtempSync} from 'node:fs';import {execFileSync} from 'node:child_process';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {FILE,TESTS} from './cases.mjs';
const dir=mkdtempSync(join(tmpdir(),'vimcmp-'));
const toVim=k=>{let out='';const re=/<(Esc|CR|BS|C-[a-z]|Wait)>|([\s\S])/g;let m;while((m=re.exec(k))){if(m[1]==='Wait')continue;if(m[1])out+=`\\<${m[1]}>`;else if(m[2]==='"'||m[2]==='\\')out+='\\'+m[2];else if(m[2]==='<')out+='\\<lt>';else out+=m[2]}return out};
const version=execFileSync('vim',['--version']).toString().split('\n')[0];const res={};
for(const [name,keys] of TESTS){
 writeFileSync(join(dir,'f.c'),FILE+'\n');
 writeFileSync(join(dir,'s.vim'),`set nocompatible\nset nomore\ncall feedkeys("${toVim(keys)}", "xt")\ncall writefile(getline(1,'$'), '${dir}/text.out')\ncall writefile([line('.').' '.col('.')], '${dir}/pos.out')\nqa!\n`);
 try{execFileSync('vim',['-N','-u','NONE','-i','NONE','-n','--not-a-term','-S',join(dir,'s.vim'),join(dir,'f.c')],{timeout:10000,stdio:'ignore',env:{...process.env,TERM:'xterm'}})}catch{}
 res[name]={text:readFileSync(join(dir,'text.out'),'utf8').replace(/\n$/,''),pos:readFileSync(join(dir,'pos.out'),'utf8').trim()};
 execFileSync('rm',['-f',join(dir,'text.out'),join(dir,'pos.out')]);
}
writeFileSync(new URL('./expected.json',import.meta.url),JSON.stringify({vim:version,results:res},null,1)+'\n');
console.log(`Saved real vim results for ${Object.keys(res).length} cases (${version})`);
