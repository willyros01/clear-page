# Another Text Editor (ATE)

ATE **0.8.10 (34)** is a full-screen plain-text and code editor. The shared editor supports grouped tabs, local projects, optional GitHub access, offline syntax checks, HTML/Markdown Preview and Vim key bindings. Document text defaults to **27 pt / 36 px**, adjustable from 10 to 54 pt. Menu and Projects controls use 12 pt text with headings up to 14 pt.

[Web app](https://www.cuberoot-systems.com/ate/app/) · [Downloads](https://www.cuberoot-systems.com/ate/) · [Quick Start](https://www.cuberoot-systems.com/ate/quick-start/) · [Full User Guide](https://www.cuberoot-systems.com/ate/guide/)

## Editing and files

Use Menu for New, Open, Search / Replace and display options. Basic mode keeps everyday editing controls. Advanced adds syntax, Vim and Projects. Filename detection preserves the exact filename, including names without extensions.

Tabs are grouped by local project, GitHub repository and branch, or My files. ATE supports 30 open tabs with up to 12 per group. Local recovery retains drafts on this device. See [Projects](PROJECTS.md) for folder operations, manifest rules and ZIP transfer.

Save uses a native dialog on desktop and Android, the share sheet on iPhone/iPad, and a download in the browser. Project tabs write to their project and GitHub tabs commit to their selected branch. HTML and Markdown Preview renders the current buffer offline.

## GitHub

Use **Menu → GitHub** to sign in with a device code on GitHub. Select a repository and branch, then open, edit or search files. Review changes and add a commit note when saving. ATE rejects stale versions and supports committing the changed files in a tab group together. Branches, pull requests, Actions, issues and repository controls are available according to GitHub permissions. Local editing works without sign-in.

## Build, verify and distribute

Use Node.js 22 or newer. Run `npm ci`, `npm test`, `npm run build`, `npx playwright install --with-deps chromium webkit`, then `npm run test:browser`. Serve `dist/` with a static web server. See the [code guide](CODE-GUIDE.md) for module ownership, GitHub conflict handling, test commands and release workflows.

Cuberoot provides the web editor and Android, Mac, Windows and Linux downloads. Apple TestFlight access is invitation-based. See [CHANGELOG.md](CHANGELOG.md) for version changes and [ROADMAP.md](ROADMAP.md) for the development record.

ATE remains proprietary. Dependency licenses are included in [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt). Regenerate them with `node scripts/third-party-notices.mjs` after dependency changes. Platform setup: [iOS](IOS-SETUP.md), [desktop](DESKTOP-SETUP.md), [Android](ANDROID-SETUP.md) and [C checking](C-CHECKING.md).

## Offline C++ tools

In Advanced mode, open a C++ file or select C++ in the Language menu. **Check syntax** reports structural issues and lets you jump to the affected line. **Format C++** reformats the whole document using four-space indentation and preserves include order. One Undo restores the original text. Save explicitly to write the formatted file.

ATE recognizes `.cpp`, `.cc`, `.cxx`, `.hpp`, `.hh`, `.hxx`, `.ipp`, `.tpp`, `.inl`, `.ixx` and `.cppm`. The `.c` and `.h` extensions still open as C, including uppercase variants. Select C++ manually for a C++ header named `.h`. Both tools are bundled and work offline on documents of up to 512K characters. The syntax checker does not resolve headers, expand macros, check types or validate a specific C++ standard. Some constructs, including C++20 module declarations, may be flagged by the parser. Formatting uses a built-in LLVM style and does not read project `.clang-format` files.
