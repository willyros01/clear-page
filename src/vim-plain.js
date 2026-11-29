// Make ATE's vi mode behave like plain vim on a Unix machine (vim 9.1, no vimrc).
// Every rule here is checked against real vim by tests/vim-compare (run in every build).
import {Vim, CodeMirror, getCM} from '@replit/codemirror-vim';
import {EditorState, Annotation, Prec} from '@codemirror/state';
import {keymap, EditorView} from '@codemirror/view';
import {indentUnit, indentService} from '@codemirror/language';
import {undo, redo, undoDepth, isolateHistory} from '@codemirror/commands';

// Searches use vim's own patterns (as vim does), not JavaScript patterns.
Vim.setOption('pcre', false);

const fromU=Annotation.define();
const lineUndo=new WeakMap();// editor -> {line, text}: what U puts back
const firstNonBlank=(cm,line)=>{const m=/\S/.exec(cm.getLine(line));return m?m.index:0};
const toLine=(cm,line)=>{line=Math.max(cm.firstLine(),Math.min(line,cm.lastLine()));cm.setCursor(line,firstNonBlank(cm,line))};
const insertPlainNewline=view=>{view.dispatch(view.state.replaceSelection('\n'),{scrollIntoView:true,userEvent:'input'});return true};

export function trackLineUndo(update){
 if(!update.docChanged||update.transactions.some(t=>t.annotation(fromU)))return;
 const view=update.view;let line=null,single=true;
 update.changes.iterChanges((fromA,toA,_fromB,_toB,inserted)=>{const a=update.startState.doc.lineAt(fromA).number,b=update.startState.doc.lineAt(toA).number;if(a!==b||inserted.lines>1||(line!==null&&line!==a))single=false;line=a});
 if(!single||line===null){lineUndo.delete(view);return}
 const old=update.startState.doc.line(line),now=update.state.doc.lineAt(update.changes.mapPos(old.from)).number,saved=lineUndo.get(view);
 if(saved&&saved.line===line)saved.line=now;else lineUndo.set(view,{line:now,text:old.text});
}

// >> << :> :< - shift by 8 columns (vim's shiftwidth), indent written with tabs (noexpandtab), empty lines left alone.
const shiftLines=function(from,to,right,times=1){const view=this.cm6,doc=view.state.doc,changes=[];
 for(let i=from;i<=to;i++){const line=doc.line(i+1),ws=/^[ \t]*/.exec(line.text)[0];if(!line.text.length)continue;
  let cols=0;for(const c of ws)cols=c==='\t'?cols+8-cols%8:cols+1;
  for(let t=0;t<times;t++)cols=right?cols+8:Math.max(0,cols-8);
  changes.push({from:line.from,to:line.from+ws.length,insert:'\t'.repeat(Math.floor(cols/8))+' '.repeat(cols%8)})}
 if(changes.length)view.dispatch({changes})};

// Vim's undo: one u undoes one whole vi command (a change plus everything typed until Escape).
// units: where each command's changes start in the editor's undo history, and where vim puts the cursor.
const undoInfo=new WeakMap();// view -> {units:[{depth,S}], redo:[], open, ex}
const views=new Set();
const info=view=>{let i=undoInfo.get(view);if(!i){i={units:[],redo:[],open:false};undoInfo.set(view,i)}return i};
const lineOf=(state,pos)=>state.doc.lineAt(pos).number-1;
const fnbText=text=>{const m=/\S/.exec(text);return m?m.index:0};
const playingMacro=()=>!!Vim.getVimGlobalState_?.()?.macroModeState?.isPlaying;
const startUnit=EditorState.transactionExtender.of(tr=>{
 if(!tr.docChanged||tr.isUserEvent('undo')||tr.isUserEvent('redo'))return null;
 const view=[...views].find(v=>v.state===tr.startState);if(!view)return null;
 const i=info(view);i.redo=[];if(i.open)return null;
 i.open=true;const cm=getCM(view),st=tr.startState,sel=st.selection.main;let first=null;tr.changes.iterChanges((fromA,toA,_fB,_tB,ins)=>{if(first===null)first={fromA,toA,ins:ins.toString()}});
 const firstLine=st.doc.lineAt(first.fromA);let S;
 if(cm?.state?.ateEx){
  // vim's ":" commands: :s leaves the cursor at the line start, whole-line commands (:d, :g/../d) on its first non-blank
  const wholeLine=first.fromA===firstLine.from&&first.toA>firstLine.to;
  S={line:firstLine.number-1,ch:wholeLine?fnbText(firstLine.text):0};
 }else if(first.ins==='\n'&&first.toA===first.fromA&&i.idle){S={...i.idle}}// o / O: vim remembers the cursor from before the command
 else{const from=st.doc.lineAt(sel.from),to=st.doc.lineAt(sel.to);
  const wholeLines=!sel.empty&&sel.from===from.from&&(sel.to===to.from&&to.number>from.number||sel.to===st.doc.length);
  S={line:from.number-1,ch:wholeLines?fnbText(from.text):sel.from-from.from}}
 i.units.push({depth:undoDepth(st),S});
 return {annotations:isolateHistory.of('before')};
});
const watchUndoChanges=[];
const undoWatcher=EditorView.updateListener.of(u=>{if(!watchUndoChanges.length)return;for(const tr of u.transactions)if(tr.docChanged&&(tr.isUserEvent('undo')||tr.isUserEvent('redo')))watchUndoChanges[watchUndoChanges.length-1].push(tr.changes)});
function firstChangedLine(view,changeSets){let pos=null;
 changeSets.forEach((cs,k)=>{let p=null;cs.iterChanges((_a,_b,fromB)=>{if(p===null)p=fromB});if(p===null)return;for(let j=k+1;j<changeSets.length;j++)p=changeSets[j].mapPos(p,-1);if(pos===null||p<pos)pos=p});
 return pos===null?null:view.state.doc.lineAt(pos).number-1}
// vim's cursor after u and Ctrl-R: on the first changed line - at the remembered column when the change began on that line, else at its first non-blank.
function placeCursor(view,unit,changes){const L=unit.noop?unit.S.line:firstChangedLine(view,changes);if(L===null||L>=view.state.doc.lines)return;
 const line=view.state.doc.line(L+1),col=unit.S.line===L?Math.min(unit.S.ch,Math.max(0,line.length-1)):fnbText(line.text);
 view.dispatch({selection:{anchor:line.from+col}})}
function ateUndo(times){const view=this.cm6,i=info(view),vim=this.state.vim;i.open=false;

 for(let n=0;n<times;n++){
  const unit=i.units.pop();if(!unit){undo(view);continue}
  const before=undoDepth(view.state);watchUndoChanges.push([]);
  if(!unit.noop)while(undoDepth(view.state)>unit.depth&&undo(view)){}
  const changes=watchUndoChanges.pop();i.redo.push({unit,count:before-undoDepth(view.state)});placeCursor(view,unit,changes);
 }}
function ateRedo(times){const view=this.cm6,i=info(view);i.open=false;
 for(let n=0;n<times;n++){const r=i.redo.pop();if(!r){redo(view);continue}
  watchUndoChanges.push([]);for(let k=0;k<r.count;k++)redo(view);const changes=watchUndoChanges.pop();i.units.push(r.unit);placeCursor(view,r.unit,changes)}}
// A vi command has finished: the next change starts a new undo step (not while a recording @a plays, which vim undoes as one).
function commandDone(cm,view){const vim=cm.state.vim,i=info(view);if(!vim||vim.insertMode||cm.state.ateEx||playingMacro())return;
 i.open=false;const c=cm.getCursor();i.idle={line:c.line,ch:c.ch}}
function ateCommandDone(){const view=this.cm6;if(view)commandDone(this,view)}
export function watchVimEditor(view){views.add(view);const cm=getCM(view);if(!cm||cm.ateWatched)return;cm.ateWatched=true;
 cm.on('vim-command-done',()=>commandDone(cm,view));
 cm.on('vim-mode-change',e=>{if(e?.mode==='normal')commandDone(cm,view)})}

let installed=false;
export function installPlainVim(){
 if(installed)return;installed=true;
 CodeMirror.prototype.ateShiftLines=shiftLines;
 CodeMirror.prototype.ateUndo=ateUndo;CodeMirror.prototype.ateRedo=ateRedo;CodeMirror.prototype.ateCommandDone=ateCommandDone;
 // o and O start the new line at the left edge (vim's noautoindent).
 CodeMirror.commands.newlineAndIndent=cm=>insertPlainNewline(cm.cm6);
 // U: undo all latest changes on the last changed line; U again redoes them.
 Vim.defineAction('ateUndoLine',cm=>{const view=cm.cm6,saved=lineUndo.get(view);if(!saved||saved.line>view.state.doc.lines)return;
  const line=view.state.doc.line(saved.line),current=line.text,col=Math.min(cm.getCursor().ch,Math.max(0,saved.text.length-1));
  view.dispatch({changes:{from:line.from,to:line.to,insert:saved.text},selection:{anchor:line.from+col},annotations:fromU.of(true)});saved.text=current});
 Vim.mapCommand('U','action','ateUndoLine',{},{context:'normal'});

 if(!Vim.ateExCommands)return;// only the built app carries build/vim-fixes.mjs (plain unit tests load the library unpatched)
 const ex=Vim.ateExCommands();
 const range=(cm,p)=>{const num=v=>typeof v==='number'&&!isNaN(v);const a=num(p.line)?p.line:num(p.selectionLine)?p.selectionLine:cm.getCursor().line,b=num(p.line)?(num(p.lineEnd)?p.lineEnd:a):num(p.selectionLineEnd)?p.selectionLineEnd:a;return [Math.min(a,b),Math.max(a,b)]};
 // A target line for :m and :t - a number, . (this line), $ (last line), 'x (a mark), with +n/-n after it.
 const address=(cm,text)=>{const s=(text||'').trim();const m=/^(\d+|\.|\$|'[a-z<>])?((?:\s*[+-]\s*\d*)*)$/.exec(s);if(!m||!s)throw Error('E14: Invalid address');
  let line=m[1]===undefined||m[1]==='.'?cm.getCursor().line:m[1]==='$'?cm.lastLine():m[1][0]==="'"?(cm.state.vim.marks[m[1][1]]?.find()?.line??NaN):Number(m[1])-1;
  for(const o of (m[2].match(/[+-]\s*\d*/g)||[]))line+=(o[0]==='+'?1:-1)*(Number(o.slice(1).trim()||1));
  if(isNaN(line)||line<-1||line>cm.lastLine())throw Error('E16: Invalid range');return line};
 const lines=(cm,a,b)=>{const out=[];for(let i=a;i<=b;i++)out.push(cm.getLine(i));return out};
 const replaceLines=(cm,from,to,newLines)=>{const view=cm.cm6,doc=view.state.doc,start=doc.line(from+1).from,end=doc.line(to+1).to;view.dispatch({changes:{from:start,to:end,insert:newLines.join('\n')}})};
 // :m - move lines below another line (0 = to the top).
 const internalMove=ex.move;
 Vim.defineEx('move','m',(cm,p)=>{if(!p.commandName)return internalMove.call(ex,cm,p);
  const [a,b]=range(cm,p),dest=address(cm,p.argString);if(dest>=a&&dest<b)throw Error('E134: Cannot move a range of lines into itself');
  if(dest===a-1||dest===b){toLine(cm,b);return}
  const moving=lines(cm,a,b);let last;
  if(dest>b){replaceLines(cm,a,dest,[...lines(cm,b+1,dest),...moving]);last=dest}
  else{replaceLines(cm,dest+1,b,[...moving,...lines(cm,dest+1,a-1)]);last=dest+moving.length}
  toLine(cm,last)});
 // :t and :co - copy lines below another line (0 = to the top).
 const copy=(cm,p)=>{const [a,b]=range(cm,p),dest=address(cm,p.argString),copied=lines(cm,a,b),view=cm.cm6,doc=view.state.doc;
  if(dest<0)view.dispatch({changes:{from:0,insert:copied.join('\n')+'\n'}});else view.dispatch({changes:{from:doc.line(dest+1).to,insert:'\n'+copied.join('\n')}});
  toLine(cm,dest+copied.length)};
 Vim.defineEx('copy','co',copy);Vim.defineEx('t','t',copy);
 // :& - repeat the last :s on this line (or the lines given).
 Vim.defineEx('&','&',(cm,p)=>{const [a,b]=range(cm,p);Vim.handleEx(cm,`${a+1},${b+1}s`)});
 // :> and :< - shift lines right or left (:>> twice), cursor on the last line like vim.
 const shift=right=>(cm,p)=>{const [a,b]=range(cm,p),times=1+((p.argString||'').match(right?/>/g:/</g)||[]).length;
  cm.ateShiftLines(a,b,right,times);toLine(cm,b)};
 Vim.defineEx('>','>',shift(true));Vim.defineEx('<','<',shift(false));
 // Where vim leaves the cursor after :d, :s, :sort and :j.
 const after=(name,place)=>{const orig=ex[name];ex[name]=function(cm,p){const before=place.before?.(cm,p);const result=orig.call(this,cm,p);place(cm,p,before);return result}};
 after('delete',(cm,p)=>toLine(cm,range(cm,p)[0]));
 after('join',(cm,p)=>toLine(cm,range(cm,p)[0]));
 after('sort',(cm,p)=>toLine(cm,p.line===undefined?cm.firstLine():range(cm,p)[0]));
 const subst=(cm,p,before)=>{if(!before)return;for(let i=before.b;i>=before.a;i--)if(i<=cm.lastLine()&&cm.getLine(i)!==before.text[i-before.a]){toLine(cm,i);return}};
 subst.before=(cm,p)=>{const [a,b]=p.line===undefined?[cm.getCursor().line,cm.getCursor().line]:[p.line,isNaN(p.lineEnd)?p.line:p.lineEnd];return {a,b,text:lines(cm,a,b)}};
 after('substitute',subst);
}

// Settings that only apply while vi mode is on: tab indents 8 wide (vim's shiftwidth/tabstop),
// no automatic indenting (vim's noautoindent), no automatic closing brackets.
export const plainVimSettings=[
 Prec.highest(indentUnit.of('\t')),
 Prec.highest(EditorState.tabSize.of(8)),
 Prec.highest(indentService.of(()=>null)),
 Prec.highest(EditorState.languageData.of(()=>[{closeBrackets:{brackets:[]}}])),
 startUnit,undoWatcher,
 Prec.highest(keymap.of([{key:'Enter',run:view=>getCM(view)?.state?.vim?.insertMode?insertPlainNewline(view):false}])),
];
