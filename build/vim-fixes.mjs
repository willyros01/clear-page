// Fixes to the vim copy inside ATE so it behaves like real vim (checked against vim 9.1 by tests/vim-compare).
// esbuild applies them while building ATE; the build stops if the library text ever changes.
import {readFile} from 'node:fs/promises';

const patches=[
 // 1. A search on the ":" line (:/inc) goes round to the top like real vim, becomes the search n and N repeat,
 //    and says "Pattern not found: inc" only when the text really is not there.
 [`          if (forward) {
            cursor.findNext();
          } else {
            cursor.findPrevious();
          }
          var nextPos = cursor.from();
          if (!nextPos) {
            throw new Error("Pattern not found" + query);
          }`,
 `          if (forward) {
            cursor.findNext();
          } else {
            cursor.findPrevious();
          }
          var nextPos = cursor.from();
          if (!nextPos) {
            /* ATE: wrap round like real vim */
            cursor = cm.getSearchCursor(query, forward ? new Pos(cm.firstLine(), 0) : new Pos(cm.lastLine() + 1, 0));
            if (forward) cursor.findNext(); else cursor.findPrevious();
            nextPos = cursor.from();
          }
          if (!nextPos) {
            throw new Error("Pattern not found: " + queryString);
          }
          /* ATE: like real vim, a search on the ":" line (:/inc) becomes the search that n and N repeat */
          getSearchState(cm).setReversed(!forward);
          vimGlobalState.searchHistoryController.pushInput(queryString);
          vimGlobalState.searchHistoryController.reset();
          updateSearchQuery(cm, queryString, true, true);`],
 // 2. A line range with no command (:3,7 or :'<,'>/node/) puts the cursor on the LAST line given, like vim.
 [`        motionArgs: { forward: false, explicitRepeat: true, linewise: true },
        repeatOverride: params.line+1`,
 `        motionArgs: { forward: false, explicitRepeat: true, linewise: true },
        repeatOverride: (params.lineEnd ?? params.line)+1`],
 // 3. dG (and any whole-line delete down to the end of the file) leaves no empty line behind, like vim.
 [`        if (args.linewise &&
            head.line != cm.firstLine() &&
            anchor.line == cm.lastLine() &&
            anchor.line == head.line - 1) {`,
 `        if (args.linewise &&
            head.line != cm.firstLine() &&
            head.line > cm.lastLine() /* ATE: any whole-line delete reaching the end of the file */) {`],
 // 4. ci" (and di", ca"...) on a line without quotes does nothing, like vim (it used to start typing).
 [`    // nothing found
    if (!start || !end) {
      return { start: cur, end: cur };
    }`,
 `    // nothing found
    if (!start || !end) {
      return null; /* ATE: like vim, no quotes on the line means the command does nothing */
    }`],
 // 5. di{ / ci{ / yi{ on a block whose braces sit on their own lines works on whole lines, like vim.
 [`      if (!tmp) {
        // No valid text object, don't move.
        return null;
      }
`,
 `      if (!tmp) {
        // No valid text object, don't move.
        return null;
      }
      /* ATE: like vim, an inner block whose braces sit on their own lines works on the whole lines between them */
      if (mirroredPairs[character] && !inclusive && !vim.visualMode && tmp.start.line < tmp.end.line &&
          tmp.start.ch >= lineLength(cm, tmp.start.line) &&
          tmp.end.ch <= findFirstNonWhiteSpaceCharacter(cm.getLine(tmp.end.line))) {
        if (tmp.end.line - tmp.start.line < 2) return null;
        if (vim.inputState.operatorArgs) vim.inputState.operatorArgs.linewise = true;
        motionArgs.linewise = true;
        tmp = {start: new Pos(tmp.start.line + 1, 0), end: new Pos(tmp.end.line - 1, lineLength(cm, tmp.end.line - 1))};
      }
`],
 // 6. vim's rule for "exclusive" motions that end in column 1 (d\`a, d}, y}, d/pattern...): see vim's :help exclusive.
 [`          linewise = motionArgs.linewise || operatorArgs.linewise;
          if (linewise) {
            // Expand selection to entire line.
            expandSelectionToLine(cm, curStart, curEnd);
          } else if (motionArgs.forward) {
            // Clip to trailing newlines only if the motion goes forward.
            clipToLine(cm, curStart, curEnd);
          }`,
 `          linewise = motionArgs.linewise || operatorArgs.linewise;
          /* ATE: vim's :help exclusive - an exclusive motion ending in column 1 stops at the end of the line before,
             and becomes whole lines when it starts at or before the first non-blank of its line */
          var ateExclusiveRule = !linewise && !motionArgs.inclusive && curEnd.ch == 0 && curEnd.line > curStart.line;
          if (ateExclusiveRule) {
            curEnd = new Pos(curEnd.line - 1, lineLength(cm, curEnd.line - 1));
            if (curStart.ch <= findFirstNonWhiteSpaceCharacter(cm.getLine(curStart.line))) linewise = true;
          }
          if (linewise) {
            // Expand selection to entire line.
            expandSelectionToLine(cm, curStart, curEnd);
          } else if (motionArgs.forward && !ateExclusiveRule) {
            // Clip to trailing newlines only if the motion goes forward.
            clipToLine(cm, curStart, curEnd);
          }`],
 // 7. :3,5j joins all the lines given (it joined one line too few).
 [`      cm.setCursor(new Pos(line, 0));
      actions.joinLines(cm, {repeat: lineEnd - line}, cm.state.vim);`,
 `      cm.setCursor(new Pos(line, 0));
      actions.joinLines(cm, {repeat: Math.max(2, lineEnd - line + 1)}, cm.state.vim); /* ATE: join every line given */`],
 // 8. P puts the cursor on the last character pasted, like vim (it was one column too far).
 [`              curPosFinal.ch += text.length - (actionArgs.after ? 1 : 0);`,
  `              curPosFinal.ch += text.length - 1; /* ATE: on the last character pasted, like vim */`],
 // 9. After a block insert (Ctrl-V ... I), Escape puts the cursor at the top-left of the block, like vim.
 [`      if (vim.visualMode) {
        exitVisualMode(cm);
      }
      selectForInsert(cm, head, height);`,
 `      if (vim.visualMode) {
        exitVisualMode(cm);
      }
      vim.ateBlockInsertStart = height > 1 ? copyCursor(head) : null; /* ATE */
      selectForInsert(cm, head, height);`],
 [`    if (!keepCursor) {
      cm.setCursor(cm.getCursor().line, cm.getCursor().ch-1);
    }`,
 `    if (!keepCursor) {
      if (vim.ateBlockInsertStart) cm.setCursor(vim.ateBlockInsertStart); /* ATE: block insert ends at the block's top-left */
      else cm.setCursor(cm.getCursor().line, cm.getCursor().ch-1);
    }
    vim.ateBlockInsertStart = null;`],
 // 10. :normal ends each line with vim's Escape (the cursor steps back onto the last character typed).
 [`          cm.setCursor(i, 0);
          doKeyToKey(cm, params.argString.trimStart(), {noremap});
          if (cm.state.vim.insertMode) {
            exitInsertMode(cm, true);
          }`,
 `          cm.setCursor(i, 0);
          doKeyToKey(cm, params.argString.trimStart(), {noremap});
          if (cm.state.vim.insertMode) {
            exitInsertMode(cm); /* ATE: like vim's Escape */
          }`],
 [`        doKeyToKey(cm, params.argString.trimStart(), {noremap});
        if (cm.state.vim.insertMode) {
          exitInsertMode(cm, true);
        }
      }`,
 `        doKeyToKey(cm, params.argString.trimStart(), {noremap});
        if (cm.state.vim.insertMode) {
          exitInsertMode(cm); /* ATE: like vim's Escape */
        }
      }`],
 // 12. ":3m5" - a command name is letters only, so the number after it is its argument (like vim).
 [`      var commandMatch = inputStream.match(/^(\\w+|!!|@@|[!#&*<=>@~])/);`,
  `      var commandMatch = inputStream.match(/^([a-zA-Z]+|\\w+|!!|@@|[!#&*<=>@~])/); /* ATE: :3m5, :4t0 */`],
 // 13. A whole-line change (cc, S, ci{ on whole lines) starts at the left edge - vim's noautoindent.
 [`        if (args.linewise) {
          anchor = new Pos(anchor.line, findFirstNonWhiteSpaceCharacter(cm.getLine(anchor.line)));`,
 `        if (args.linewise) {
          anchor = new Pos(anchor.line, 0); /* ATE: vim's noautoindent */`],
 // 14. >> and << shift by 8 columns with tabs and leave empty lines alone, like vim.
 [`      } else if (cm.indentMore) {
        for (var j = 0; j < repeat; j++) {
          if (args.indentRight) cm.indentMore();
          else cm.indentLess();
        }
      } else {`,
 `      } else if (cm.indentMore && false) { /* ATE: shifting is done line by line below, like vim */
      } else if (cm.ateShiftLines) {
        var ateFrom = cursorMin(ranges[0].anchor, ranges[0].head), ateTo = cursorMax(ranges[0].anchor, ranges[0].head);
        var ateStart = ateFrom.line, ateEnd = ateTo.line;
        if (args.linewise && ateTo.ch == 0 && ateEnd > ateStart) ateEnd--;
        cm.ateShiftLines(ateStart, ateEnd, args.indentRight, repeat);
      } else {`],
 // 15. u and Ctrl-R undo/redo one whole vi command at a time (cw + typing is ONE change), like vim; see src/vim-plain.js.
 [`    undo: function(cm, actionArgs) {
      cm.operation(function() {
        repeatFn(cm, CM.commands.undo, actionArgs.repeat)();
        cm.setCursor(clipCursorToContent(cm, cm.getCursor('start')));
      });
    },
    redo: function(cm, actionArgs) {
      repeatFn(cm, CM.commands.redo, actionArgs.repeat)();
    },`,
 `    undo: function(cm, actionArgs) {
      cm.operation(function() {
        if (cm.ateUndo) { cm.ateUndo(actionArgs.repeat || 1); return; } /* ATE */
        repeatFn(cm, CM.commands.undo, actionArgs.repeat)();
        cm.setCursor(clipCursorToContent(cm, cm.getCursor('start')));
      });
    },
    redo: function(cm, actionArgs) {
      if (cm.ateRedo) { cm.ateRedo(actionArgs.repeat || 1); return; } /* ATE */
      repeatFn(cm, CM.commands.redo, actionArgs.repeat)();
    },`],
 [`    processCommand(cm, input, opt_params) {
      var that = this;
      cm.operation(function () {
        if (cm.curOp) cm.curOp.isVimOp = true;
        that._processCommand(cm, input, opt_params);
      });
    }`,
 `    processCommand(cm, input, opt_params) {
      var that = this;
      cm.state.ateEx = (cm.state.ateEx || 0) + 1; /* ATE: a ":" command is running (for vim's undo rules) */
      try {
      cm.operation(function () {
        if (cm.curOp) cm.curOp.isVimOp = true;
        that._processCommand(cm, input, opt_params);
      });
      } finally { cm.state.ateEx--; if (!cm.state.ateEx && cm.ateCommandDone) cm.ateCommandDone(); }
    }`],
 // 11. Let ATE add the ":" commands vim has but this copy lacked, and set the cursor after them like vim.
 [`    defineEx: function(name, prefix, func){`,
 `    ateExCommands: function(){ return exCommands; }, /* ATE */
    defineEx: function(name, prefix, func){`],
];

export function patchVimSource(text){
 text=text.replace(/[ \t]+$/gm,'');// trailing spaces carry no meaning; dropping them keeps the patches exact
 for(const [before] of patches)if(!text.includes(before))throw Error('vim fixes: the vim library text changed; check build/vim-fixes.mjs near: '+before.slice(0,80));
 for(const [before,after] of patches)text=text.replace(before,after);
 return text;
}
export const vimFixes={name:'vim-fixes',setup(b){
 b.onLoad({filter:/codemirror-vim-core[\\/]vim\.js$/},async args=>({contents:patchVimSource(await readFile(args.path,'utf8')),loader:'js'}));
}};
