# ATE code guide

This guide describes ATE 0.8.9 (32) as shipped from the `desktop` branch. Cuberoot's [web build manifest](https://www.cuberoot-systems.com/ate/app/ate-web-build.json) records the source SHA and artifact checksums. The [release run](https://github.com/willyros01/clear-page/actions/runs/46197787530) covers the coordinated platforms. Linux uses its own [release run](https://github.com/willyros01/clear-page/actions/runs/46197787578). Historical verification and planned work are in [CHANGELOG.md](CHANGELOG.md) and [ROADMAP.md](ROADMAP.md).

## Shared editor and platform adapters

| Source | Responsibility |
| --- | --- |
| [`index.html`](index.html), [`src/app.js`](src/app.js) | Editor shell, built-in Help, menu actions, save routing, close handling and workspace initialization. |
| [`src/editor.js`](src/editor.js), [`src/languages.js`](src/languages.js) | CodeMirror state, syntax colors, indentation, Vim, filename-first language detection and bounded content detection. |
| [`src/document-tabs.js`](src/document-tabs.js), [`src/tab-groups.js`](src/tab-groups.js) | Per-tab state, recovery, group identity, 30-tab workspace limit and 12-tab group limit. |
| [`src/projects.js`](src/projects.js), [`src/project-ui.js`](src/project-ui.js), [`src/project-platform.js`](src/project-platform.js) | Local project manifests, folder/file actions, ZIP validation and storage routing. See [PROJECTS.md](PROJECTS.md). |
| [`src/platform.js`](src/platform.js), [`src/desktop.js`](src/desktop.js), [`src/android-files.js`](src/android-files.js) | Browser downloads, native desktop dialogs, iOS share export and Android file-provider integration. |
| [`native/android/DocumentFilesPlugin.java`](native/android/DocumentFilesPlugin.java), [`src-tauri/src/main.rs`](src-tauri/src/main.rs) | Capacitor Android file picker and Tauri commands for desktop files, platform actions and supported external links. |
| [`src/ios-viewport.js`](src/ios-viewport.js), [`src/keyboard-line.js`](src/keyboard-line.js) | iOS viewport restoration and the decision to hide the bottom line while a software keyboard is visible. |
| [`build.mjs`](build.mjs), [`release.json`](release.json) | Bundle the shared editor, workers, Wasm and licenses. Stamp the application version/build. |

`save()` in `src/app.js` dispatches by tab origin. A GitHub reference goes to `githubUi.save()`, a project reference goes to the project save path, and ordinary files use the platform save/export path. A GitHub tab carries `kind`, owner, repository, branch, path, blob SHA and file mode in `projectRef`. The same state field also carries local project references. `groupOf()` keys GitHub groups by repository and branch, local groups by project, and the rest under My files. Recovery serializes buffer text and file references locally. CodeMirror undo state and GitHub sign-in stay in memory.

## GitHub integration

| Source or entry point | Responsibility |
| --- | --- |
| [`src/github-ui.js`](src/github-ui.js), `setupGitHub()` | Sign-in dialog, repository and branch selection, Files/Branches/Pull requests/Actions/Issues views, confirmation dialogs, group saves and copying a local tab to GitHub. |
| [`src/github.js`](src/github.js), `createGitHub()` | GitHub REST client, device-code polling, authorized repository listing, text decoding and blob cache, mutations and readback, bounded search and job-log normalization. |
| [`relay/worker.js`](relay/worker.js) | Cloudflare Worker for the two device authorization calls. Uses the public GitHub App client ID and allowlisted browser/native origins. |
| [`src/branch-tree.js`](src/branch-tree.js), `buildBranchTree()` | Infers likely ancestry from recent commit histories. The display is a heuristic and can differ from the actual point a branch was created. |
| [`src/line-diff.js`](src/line-diff.js), `lineDiff()`, `withContext()`, `parsePatch()` | Builds bounded local line diffs and reads GitHub patch hunks for display. |

### Sign-in and data flow

`startSignIn()` requests a device code through the Worker. The user enters the short code on github.com. `finishSignIn()` polls through the Worker, backs off when GitHub requests it and validates the returned credential with `/user`. The Worker forwards authorization fields only. Contents, commits, issues and other repository requests go from the app to GitHub's API. The token lives in the client closure, is cleared locally on sign-out or API expiry, and is excluded from recovery storage. Desktop links for sign-in, installation access and Actions jobs open through Tauri's allowlisted `open_public_link`.

### File commits and conflicts

`read()` returns decoded UTF-8 and a reference containing the original blob SHA. `commit()` reads the branch head and compares each pending path with its original SHA. A new path uses a null base SHA and must be vacant. A batch builds one Git tree and one commit, then updates the branch ref with `force: false`. A stale file, truncated tree or non-fast-forward update blocks the save. ATE reads back the committed tree before marking the tab saved. After an ambiguous network or readback failure, inspect the branch before repeating the operation. The group save uses one commit for changed tabs on that branch.

`search()` reads a bounded subset of the selected branch (up to 400 eligible files, 1 MiB per file, 8 MiB overall and 500 matches). `jobLog()` removes timestamps and terminal styling and retains the last 20,000 lines if needed. `startWorkflow()` supplies a ref and no custom inputs. `copy()` checks source limits and snapshots into new branches, verifies file paths and blob SHAs, and disables Actions before files are imported into a new destination repository. A failed copy can leave a new repository or already-created branches. The source history and repository settings stay in the source.

## Preview and syntax checking

- [`src/preview.js`](src/preview.js) renders the current buffer to a sandboxed iframe. Its document policy blocks remote resources and allows inline CSS and data images. The Markdown renderer escapes raw HTML. Closing the dialog removes the iframe. Tauri's `style-src` nonce exception lets Preview retain HTML styles, while the outer app keeps its script CSP.
- [`src/syntax-ui.js`](src/syntax-ui.js) presents results and jumps to diagnostics. [`src/check-runner.js`](src/check-runner.js) and [`src/android-check-runner.js`](src/android-check-runner.js) handle worker requests, cancellation and platform compatibility. [`src/syntax-worker.js`](src/syntax-worker.js) dispatches offline checks. [`src/more-syntax.js`](src/more-syntax.js) implements XML, TOML and INI checks. [`src/java-check.js`](src/java-check.js) loads on demand and reports the first Java 21 parse error.
- [`src/c-syntax.js`](src/c-syntax.js) provides bundled structural C checks. Supported website desktop builds can route optional syntax-only Clang checks through [`src-tauri/src/c_check.rs`](src-tauri/src/c_check.rs). Compiler setup and scope are in [C-CHECKING.md](C-CHECKING.md).
- The same Tree-sitter worker checks C++ using its own bundled grammar. [`src/cpp-format.js`](src/cpp-format.js) loads the bundled clang-format Wasm only when requested. The editor applies the returned text as one undoable transaction and discards replies after the active text or language changes. `build.mjs` stages both Wasm assets and the iOS release script checks their archive copies.
- [`build/vim-search-wrap.mjs`](build/vim-search-wrap.mjs) applies the bundled Vim command-line search fix for addresses typed after `:`, including Visual range prefixes.

## Verification and publication

Use Node.js 22 or newer. Run `npm ci`, `npm test`, `npm run build`, then install Playwright Chromium/WebKit and run `npm run test:browser`. Run `node tests/browser/cpp-tools.mjs` for the offline C/C++ editor checks. GitHub-specific browser coverage runs separately with `node tests/browser/github-poc.mjs`. [`tests/fake-github.mjs`](tests/fake-github.mjs) provides fixture data for GitHub integration tests, so the local tests need no real account or write access. The relay, graph, grouped tabs, supported languages and Preview have dedicated tests under [`tests/`](tests/).

The coordinated workflow is [`all-platforms.yml`](.github/workflows/all-platforms.yml). Linux packages are built with [`linux.yml`](.github/workflows/linux.yml). Release workflows run browser and platform-specific checks, exclude test drivers from artifacts, and record provenance. Keep native simulator/emulator results and physical-device acceptance distinct.

User-facing Help source lives in [`index.html`](index.html). The online [Quick Start](https://www.cuberoot-systems.com/ate/quick-start/) and [Full User Guide](https://www.cuberoot-systems.com/ate/guide/) live in the Cuberoot repository under `ate/`. Its `ate/guide-content.json` supplies the printable guides, built by `ate/build-guides.py`.
