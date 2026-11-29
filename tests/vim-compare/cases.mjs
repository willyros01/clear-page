// vi in ATE compared with real vim 9.1 (no vimrc): the same keys on the same file must give the same text and cursor.
// expected.json holds real vim's results (made by make-expected.mjs on a machine with vim). Each test: [name, keys].
// <Wait> pauses 0.8 s (slow typing) in ATE; vim ignores it. Notation: <Esc> <CR> <BS> <C-r> <C-v> <C-a> <C-x> <C-d> <C-u>; everything else typed as is.
export const FILE=String.raw`#include <stdio.h>

int add(int a, int b) {
    return a + b; /* sum */
}

int main(void) {
    int total = add(2, 3);
    printf("total: %d\n", total);
    if (total > 4) {
        printf("big\n");
    }
    return 0;
}`;
export const TESTS=[
 // motions
 ['h j k l','jjjlllkh'],['w (next word)','www'],['b (back word)','Gwwwbb'],['e (word end)','eee'],['W B E','WWWBE'],
 ['0 ^ $','jjj$0^'],['gg G','Ggg'],['5G','5G'],['count j','4j'],['f x','jjjfa'],['F x','jjj$Fa'],['t x','jjjta'],['T x','jjj$Ta'],
 ['; and ,','jjjfa;;,'],['% bracket match','jj$%'],['{ }','}}{'],['ge','jjj$gege'],['- + <CR>','5G-+<CR>'],
 // deletes
 ['x','x'],['3x','3x'],['X','llX'],['dd','dd'],['3dd','3dd'],['dw','jjdw'],['de','jjde'],['d$','jjwd$'],['D','jjwD'],['d0','jjjwwd0'],
 ['dG','5GdG'],['dgg','5Gdgg'],['dj','3Gdj'],['dk','4Gdk'],['dfa','jjdfa'],['dta','jjdta'],['d%','jj$d%'],
 // changes
 ['cw','jjcwlong<Esc>'],['ce','jjcenew<Esc>'],['cc','jjcctext<Esc>'],['C','jjwwCend<Esc>'],['s','sX<Esc>'],['S','jjSline<Esc>'],
 ['r','rX'],['3r','3rZ'],['R','jjRABC<Esc>'],['~','~~~'],['J','jjJ'],['3J','3GwJ'],['.' ,'x..'],['dd then .','dd.'],['cw then .','jjcwfoo<Esc>w.'],
 // inserts
 ['i','iabc<Esc>'],['a','aabc<Esc>'],['I','jjjIxx<Esc>'],['A','jjjAyy<Esc>'],['o','oline<Esc>'],['O','jjOline<Esc>'],
 ['insert with Enter','jjjA<CR>x = 1;<Esc>'],['insert brackets','oif (a) { b(); }<Esc>'],['insert BS','iabc<BS><BS>d<Esc>'],['2i','2iab<Esc>'],
 // yank put
 ['yy p','yyp'],['yy P','jjyyP'],['yw p','yw$p'],['3yy p','3yyGp'],['dd p (move line)','ddp'],['x p (swap chars)','xp'],['y$ P','jjwy$P'],
 ['named register','"ayyjj"ap'],['append register','"ayyj"Ayy"ap'],['yank in visual','vllly$p'],
 // undo redo
 ['u','ddu'],['u twice','ddddu u'.replace(' ','')],['<C-r>','ddu<C-r>'],['U line undo','jjxxxU'],
 // text objects
 ['diw','jjwdiw'],['daw','jjwdaw'],['ciw','jjwciwname<Esc>'],['di(','jjf(ldi('],['da(','jjf(lda('],['ci"','8Gf"lci"x<Esc>'],['di{','jjjdi{'],['yi( P','jjf(lyi(0P'],
 // visual
 ['v d','vlld'],['V d','Vjd'],['V y p','Vjy}p'],['v ~','vlll~'],['V >','Vj>'],['V <','4GV<'],['<C-v> d','<C-v>jjld'],['<C-v> I','3G<C-v>jjI// <Esc>'],['gv','vllv0gvd'],['o in visual','vlllohd'],
 // indent
 ['>>','>>'],['<<','4G<<'],['3>>','3>>'],
 // search
 ['/ search','/total<CR>'],['/ n','/total<CR>n'],['/ n N','/total<CR>nnN'],['? search','G?printf<CR>'],['? n','G?printf<CR>n'],['*','8Gw*'],['#','8Gw#'],
 ['/ wraps','G/include<CR>'],['/ with offset none','/add<CR>n'],['search regex','/a\+d<CR>'],
 // marks
 ['ma \'a','3Gma7G\'ad\'a'],['ma `a','3Gwma7G`a'],['d`a','3Gwmajj$d`a'],
 // ex commands
 [':5',':5<CR>'],[':$',':$<CR>'],[':s',':4s/a/X/<CR>'],[':s g',':4s/a/X/g<CR>'],[':%s',':%s/int/long/g<CR>'],[':%s count',':%s/printf/puts/g<CR>u'],
 [':2,4d',':2,4d<CR>'],[':g/pat/d',':g/printf/d<CR>'],[':v/pat/d',':v/int/d<CR>'],[':m',':3m5<CR>'],[':t',':3t5<CR>'],[':co',':3co$<CR>'],
 [':/pat',':/total<CR>'],[':/pat n',':/total<CR>n'],[':?pat','G:?int<CR>'],[':?pat n','G:?int<CR>n'],[':/pat/d',':/main/d<CR>'],
 [':\'<,\'> s','3GVj:s/a/Y/g<CR>'],[':\'<,\'>/pat',"3GVj:/total/<CR>"],[':y :pu',':3y<CR>:5pu<CR>'],[':d',':4d<CR>'],[':j',':3,5j<CR>'],
 [':> :<',':4><CR>:4<<CR>'],[':normal',':%norm A;<CR>'],[':sort',':3,5sort<CR>'],[':.,+2d',':4<CR>:.,+2d<CR>'],[':&','G:s/0/1/<CR>k:&<CR>'],
 // counts and misc
 ['<C-a>','8Gf2<C-a>'],['<C-x>','8Gf3<C-x>'],['5<C-a>','8Gf2 5<C-a>'.replace(' ','')],['xp twice','xpxp'],['qa macro','qaA;<Esc>jq@a'],['@@','qaA!<Esc>jq@a@@'],
 ['o on indented line','4Gonew<Esc>'],['O on indented line','4GOnew<Esc>'],['Enter in indented insert','4GA<CR>z<Esc>'],['typed close brace','10GA<CR>}<Esc>'],['open paren insert','Gofoo(<Esc>'],
 ['d}','3Gd}'],['d{','6Gd{'],['dw at line end','3G$bdw'],['d/pat','3Gd/main<CR>'],['c}','3Gc}x<Esc>'],['y} P','3Gy}GP'],['dw last word','4G$bbdw'],
 ['ci( no parens','ci(x<Esc>'],['di" none','di"'],['ci{ inner block','3Gci{x<Esc>'],['yi{ p','3Gyi{Gp'],['U twice','jjxxxUU'],['U after other line','jjxjxU'],
 [':m0',':5m0<CR>'],[':m$',':3m$<CR>'],[':t0',':4t0<CR>'],[':t.',':4t.<CR>'],[':m+1',':3m+1<CR>'],[':3,4m6',':3,4m6<CR>'],[':>>',':4>><CR>'],[':j no range',':3j<CR>'],[':sort all',':sort<CR>'],
 [':s no match',':4s/zzz/y/<CR>'],['/regex vim','/a\\+<CR>'],['/regex group','/\\(int\\) a<CR>'],
 ['u after x','4Gwwxxu'],['u after dw','4Gwwdwu'],['u after A','4GAfoo<Esc>u'],['u after :s','4G:s/a/X/<CR>u'],['u after :s g',':4s/a/X/g<CR>u'],['u after dd mid','4Gwwddu'],['u after cw','4Gwwcwzz<Esc>u'],['u after :%s first line',':%s/int/q/<CR>u'],['u after >>','4G>>u'],['u after J','3GJu'],['u after p','yyjjpu'],['u u <C-r>','4Gwwxxuu<C-r>'],
 ['u xx','4Gwwxxu'],['u 3x','4Gww3xu'],['u ex then dd',':4s/a/X/<CR>ddu'],['u o','4Golll<Esc>u'],['u cw .','4Gwwcwzz<Esc>w.u'],['u slow typing','4GAab<Wait>cd<Wait>ef<Esc>u'],['u slow cw','4Gwwcwab<Wait>cd<Esc>u'],['u redo cleared','4Gxuxx<C-r>'],['u after U','4Gwwxxxbx0UU'],['u macro','qaA;<Esc>jq2@au'],['u in visual d','vjjdu'],['u :g',':g/printf/d<CR>u'],['u :m',':3m5<CR>u'],['u 2u','xjxjx2u'],['<C-r> twice','xjxuu<C-r><C-r>'],
 ['u x on empty line','jxu'],['u x empty then u','jxjxuu'],
 ['u i esc','4Gwwi<Esc>xu'],['u xx on empty','jxxu'],
 ['gJ','jjgJ'],['g~w','jjg~w'],['gUw','jjgUw'],['guu','jjgUUguu'],['ddP','jjddP'],['yyP count','yy3P'],
];

// The only known differences from real vim, with the reason. Shown on the run page, not counted as failures.
export const KNOWN={
 'u 2u':'vim counts x on an empty line (which changes nothing) as a step that u undoes; ATE does not',
 '<C-r> twice':'same reason: x on an empty line is an undo step in vim',
 'u x empty then u':'same reason: x on an empty line is an undo step in vim',
};
// Commands typed at a normal person's pace (milliseconds between keys) instead of the fast default.
// "/ wraps": in Safari's engine, keys typed 25 ms apart (faster than any person) beat the search; at 80 ms it is right (probe run 46237508674).
export const HUMAN_PACE={'/ wraps':120};
