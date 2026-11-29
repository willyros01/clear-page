// Real vim searches from the end of the file back round to the top ("wrapscan").
// The vim copy inside ATE did not do that for a search typed on the ":" line,
// e.g. :'<,'>/node/ said "Pattern not found" although "node" was in the file.
// This esbuild plugin adds the wrap-around when ATE is built; the build stops if the library text changes.
import {readFile} from 'node:fs/promises';
const before=`          if (forward) {
            cursor.findNext(); 
          } else {
            cursor.findPrevious(); 
          }
          var nextPos = cursor.from();
          if (!nextPos) {
            throw new Error("Pattern not found" + query);
          }`;
const after=`          if (forward) {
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
          updateSearchQuery(cm, queryString, true, true);`;
// Real vim: a line range with no command (e.g. :3,7 or :'<,'>/node/) puts the cursor on the LAST line given.
const moveBefore=`        motionArgs: { forward: false, explicitRepeat: true, linewise: true },
        repeatOverride: params.line+1`;
const moveAfter=`        motionArgs: { forward: false, explicitRepeat: true, linewise: true },
        repeatOverride: (params.lineEnd ?? params.line)+1`;
export function patchVimSource(text){
 for(const part of [before,moveBefore])if(!text.includes(part))throw Error('vim patch: library text changed, check build/vim-search-wrap.mjs');
 return text.replace(before,after).replace(moveBefore,moveAfter);
}
export const vimSearchWrap={name:'vim-search-wrap',setup(b){
 b.onLoad({filter:/codemirror-vim-core[\\/]vim\.js$/},async args=>({contents:patchVimSource(await readFile(args.path,'utf8')),loader:'js'}));
}};
