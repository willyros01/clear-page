# Clear Page development roadmap

Work in small, reviewable steps. Keep one shared editor for all platforms.

Apple release jobs check that the packaged editor header, Menu and Help agree with the app bundle and `release.json` before upload or publication.

## 0.8.10 (34) — C++

C++ uses a bundled structural parser and clang-format in the shared editor worker. The Advanced menu exposes both actions without requiring a compiler or a network connection.

## 0.8.9 (33) — vi like real vim
vi is compared with real vim 9.1 in every build (208 commands); fixes for search, undo, deletes, :m/:t/:co/:&/:</:> and plain vim settings.

## 0.8.9 (32) — release documentation

The [code guide](CODE-GUIDE.md) follows the released source and maps the GitHub, tabs, Preview and syntax components. The online [Full User Guide](https://www.cuberoot-systems.com/ate/guide/) covers user workflows.

## 0.8.9 (30) — GitHub, super tabs and ATE blue
Owner tested the web test page (cuberoot-systems.com/ate/github-test/) on 26 November 2026 and approved building every platform: GitHub groups A–F with Sign in with GitHub, super tabs, the blue main colour, the rearranged GitHub page (prototype approved), branch tree. Apple builds on Xcode 27.0. Linux built from the same commit as the other platforms.

## 0.8.8 (29) — Preview, Java checking and 14 more languages
Owner approved the real-screen preview (ATE.v0.8.8.preview-mockup.pdf) on 22 November 2026: Preview for HTML/Markdown, Java checker (syntax only; C++ colour-only by owner decision), XML/TOML/INI checks. Desktop first, then iPhone/iPad, then App Store Connect drafts updated to build 29 after testing.

## 0.8.6 (27) — Vim mode in the bottom line
Owner approved option B from real-screen mock-ups on 15 November 2026; all platforms from one source.

## 0.8.5 (26) — editing space and Mac App Store C checking
Owner-approved layout from real-screen mock-ups; Clang hidden only inside the Mac App Store sandbox. Physical-device acceptance recorded separately from CI.

## 0.8.4 (25) — window fits the screen; all platforms on one source
Release 0.8.4 (25) from one merged source for web, Mac, Windows, Android, iPhone and iPad. Mac/Windows windows fit the screen. Physical-device acceptance is recorded separately from CI.

## Coordinated 0.6.0 (19) release
Owner authorized filename preservation, all supported language detection, offline Python/SQLite parsers and Markdown linting together. 42 Node tests and all platform native gates pass; TestFlight and all public website downloads are verified, including the signed Android APK. Physical-device acceptance remains separate. See TODO.md and RELEASE-0.6.0.md for current gates.

## Automatic language detection — included in 0.6.0
Implemented filename-first and conservative content detection across all supported languages, with manual overrides and stale automatic draft recovery covered by automated checks. Shared app build, language detection and filename-preservation regressions pass. The 0.6.0 distributions are rebuilt; physical-device acceptance remains separate. The earlier unsaved suffix report was not reproduced.

## Step 1 — Baseline
- Preserve the original standalone HTML/CSS/JavaScript editor as index.html.
- Current capabilities: 36px default text, 24–72px adjustment, light/dark appearance, focus/full-screen mode, text-file import/download, local browser draft recovery, word/character counts.
- Version 0.1.0 preserved the textarea baseline in Git history; 0.2.0 now uses CodeMirror.
- Drafts are local to a browser and device; they are not cloud backups.
- The existing ChatGPT-hosted version remains the current live preview. GitHub does not automatically deploy this repository yet.

## Step 2 — Shared code editor (implemented in 0.2.0; iPad acceptance pending)
Integrate CodeMirror with bundled dependencies, syntax highlighting, automatic indentation, line numbers, bracket matching, undo/redo, find/replace, and indent/unindent commands. Start with plain text, JavaScript, HTML, CSS, and Python. Preserve large text and accessible controls.

## Step 3 — Reliable files and web acceptance
Implement platform-aware Open, Save and Save As; protect unsaved work; verify draft recovery and offline operation. Test iPad touch and external keyboard behavior. Obtain device acceptance before platform packaging.

## Step 4 — Mobile
Package the shared editor using Capacitor for iOS/iPadOS and Android. Add native file adapters, CI builds, signing, and physical-device acceptance. Distribute through TestFlight/App Store review and Android APK downloads on Cuberoot.

## Step 5 — Desktop
Package the shared editor using Tauri for Windows and macOS. Add desktop file adapters and shortcuts, CI builds, signing and macOS notarization. Test installers on each OS before Cuberoot distribution.

## Verification record
Baseline JavaScript syntax check passes. Earlier browser checks verified typing, font adjustment, recovery after refresh, and full-screen mode. Native packages and offline installation have not yet been built or verified.

## 0.2.1 usability update
Compact toolbar and explicit exit choices implemented and browser checked. iPad acceptance pending.

## 0.2.2 usability update
Switchable text/icon controls and editor text sizes down to 10pt implemented and browser checked.

## 0.3.0 editing tools
Search/replace, Go to line, Select all/Copy, optional Vim and online Help implemented and browser checked. Physical iPad acceptance pending.

## 0.3.1 Vim command visibility
Explicit command-input contrast and sizing applied. Build/automated checks pass; browser preview was access-blocked, and iPad visual acceptance is pending.

## iOS build checkpoint
Capacitor shell and simulator workflow implemented on ios branch. See IOS-SETUP.md for release gates. Signed TestFlight distribution remains pending.

## Apple access checkpoint
Apple app registration and all four repository signing secret entries are configured. A read-only Apple API preflight is now available. Signing/export/upload and release-resource integration remain pending; see IOS-SETUP.md.

## First TestFlight release
Clear Page 0.3.1 (1) is signed, uploaded and processed by Apple (VALID). Release-resource packaging and archive checks passed. Next: tester assignment and physical iPad/iPhone acceptance; see IOS-SETUP.md for evidence.

## Internal tester access enabled
Clear Page Internal now contains the verified account holder and build 0.3.1 (1). Apple reports IN_BETA_TESTING. Invitation acceptance and physical-device acceptance remain pending.

## ATE 0.3.2
Product is now Another Text Editor (ATE). Approved minimalist writing icon and direct document-close behavior are implemented. Automated close/recovery checks and simulator launch pass. ATE 0.3.2 (3) is processed and assigned to the internal tester. Physical iPad acceptance is next.

## 0.4.0 coordinated Apple/desktop release
Implemented on `desktop`: shared editor with a Tauri desktop adapter, Windows installer, universal Mac build, iPad TestFlight job and Mac website/TestFlight export jobs. Existing mobile release branches are preserved. See DESKTOP-SETUP.md for signing gates and pending native acceptance. No Mac or Windows public download is claimed before its artifact is verified.

## Desktop regression, 11 November 2026
Mac 0.4.0 device feedback exposed missing CodeMirror styles and unreliable Vim. Launch-only checks did not establish editor usability. Version 0.4.1 passes the bundled style nonce into CodeMirror and requires browser behavior tests plus native webview checks before packaging. Physical Mac/Windows acceptance remains required. Investigate the Windows download rejection with the exact Windows message; the current public file is a valid installer with a matching checksum.

Verification update: run 43087543526 passed Chromium, WebKit and actual native Mac/Windows editor behavior; both native installer builds and launches passed. Public-download run 43087885350 passed Windows download/checksum/executable recognition/install/launch. Final signing/upload and publication are tracked by release run 43088542493. Device acceptance and the exact Windows rejection remain outstanding.

## Windows signing preparation
The user rejected Store distribution and approved trying verified code signing for direct Cuberoot downloads. The manual signing workflow and Tauri signing hook are prepared; no billable resources have been created. Real signing and publication await the owner's Azure account and Public Trust identity validation. See WINDOWS-SIGNING.md. Signing does not guarantee immediate SmartScreen reputation.

Final Windows decision: the owner declined paid signing after reviewing Basic at US$9.99/month. The unsubmitted Azure form was closed and zero signing accounts were confirmed. Keep code proprietary and direct downloads available. The owner subsequently completed the Windows download using Keep and confirmed editor functionality.

Mac 0.4.1 website recovery: Apple accepted notarization 06073ae2-3718-46f1-a9c2-9866b9606821. Recovery run 43103034568 verified the exact submitted disk image hash, stapled and validated the ticket, checked Developer ID/team/bundle ID, verified Intel/Apple silicon architectures and passed Gatekeeper. Publication is proceeding through the verified Cuberoot installer pipeline.

## Planned syntax checking
See [TODO.md](TODO.md) for language-aware syntax checking, free Clang/LLVM integration for C on Mac/Windows, platform limitations and task-by-task progress. Planning recorded on 11 November 2026; implementation not started (0/12 complete).

## Syntax checking implementation — 0.5.0
Implementation is on `syntax-checking`: shared parser workers and readable diagnostics, C Clang adapter/settings, additional language modes and bundled license notices. See TODO.md for per-task progress and remaining browser/native/device acceptance. Production downloads remain 0.4.1 pending verification.

Verification checkpoint: SYN-01–11 are verified at the scope recorded in TODO.md. Final run 43134841430 passed Chromium/WebKit, native Mac/Windows and a Mac sandbox probe. Implementation is in PR #1; 0.5.0 packaging, physical acceptance and publication remain outstanding.

## Optional C compiler setup approved
SYN-13 in TODO.md tracks an optional missing-compiler offer: official Apple Command Line Tools setup on Mac, or a verified official LLVM-MinGW download on Windows. Keep Later and Choose installed compiler options; no automatic install at launch. This is planned, not implemented.

## iPad-first syntax checking
The owner prioritized iPad. `ipad-syntax` bundles a basic C parser alongside the six existing parser-based checkers, adds a simulator native-worker/diagnostics gate, and uploads to TestFlight only after verification. Full compiler setup/download stays a desktop feature; the iPad UI explains its basic checker limits.

## iPad TestFlight 0.5.0 (15) complete
27 Node tests, Chromium/WebKit and 101 native iPad webview checks passed. The production archive verified its bundled C Wasm/worker assets and excluded the simulator test bridge. Apple processing is VALID and the build is assigned to the existing internal tester group. Packaging run 43141713621 reused the exact app source verified in native run 43139879836 after a packaging-script-only fix. Physical iPad acceptance remains pending; desktop website downloads remain 0.4.1. See TODO.md for evidence and remaining gates.

## Mac TestFlight 0.5.0
Mac-only release workflow verifies browser behavior, local Clang integration and the native Mac webview before universal distribution signing/upload. Universal Mac 0.5.0 (16) completed in run 43147595044: automated browser/compiler/native checks passed, Apple processing VALID, and existing internal tester assignment verified. Physical Mac acceptance remains pending.

## Windows 0.5.1 optional compiler
Implementing and verifying the approved optional LLVM-MinGW setup for Windows website distribution. Pinned release 20261104 (191,037,046 bytes), app-private install, retained upstream licenses, 3 GB free-space requirement, no admin/PATH change. Native/installer/publication results remain pending until CI completes. Mac/iPad 0.5.0 TestFlight builds are separate releases.

## 0.5.2 — common control sizing and Android document pickers
- Set shared menus/configuration/control text to 12pt, headings maximum 14pt; preserve document font preferences and touch targets.
- Android/Fire Open and Save now use native system file-manager intents instead of the iOS share sheet. Native cancellation preserves the recovery draft.
- Retain syntax checks and Windows optional verified Clang installation. All-platform verification, signing, TestFlight and website distribution are in progress.

## 0.5.2 release checkpoint — 12 November 2026

ATE **0.5.2 (17)** is processed VALID and assigned to the existing internal TestFlight groups for iPhone/iPad and universal Mac. Verified 0.5.2 Mac, Windows and Android downloads are published on Cuberoot. See [RELEASE-0.5.2.md](RELEASE-0.5.2.md) for exact build sources, native test runs, signatures and public-download hashes. Physical-device acceptance remains separate.
All native control-sizing and editor gates passed. Android 11 native verification additionally covered the system document pickers, cancellation, saving exact UTF-8 bytes and reopening. Source branches share the approved editor and thin native adapters. See TODO.md for remaining physical acceptance and Mac guided compiler setup.

## TestFlight visibility audit
12 November 2026: read-only run 43211972237 confirmed both iOS and Mac 0.5.2 (17) are IN_BETA_TESTING, VALID, unexpired and assigned to the existing installed tester. Notification delivery and device UI visibility were not verified. Added a read-only availability workflow for future checks; no binaries rebuilt or tester recipients changed.

## Lightweight compiler assessment — Zig 0.17.1

Native Windows x64, Intel Mac and Apple silicon assessment completed in run 43216011773. Zig embeds Clang 22.1.8; adapted direct syntax-check invocation passed 44 focused fixtures. The ordinary zig cc driver failed/timed out with ATE's syntax-only path. Final toolchain allocation is about 430–459 MB (Windows estimated), with 600 MB a practical toolchain/test-cache allowance and 1 GB free for fresh installation. No application integration or binary release occurred. See assessment/RESULTS.md and SYN-14 in TODO.md.

## Desktop 0.5.3 — offline C by default

Owner approved using the existing mobile C parser as the Mac/Windows default. Added an explicit persisted Basic/Advanced Clang selector; compiler setup is available only in Advanced mode. Browser CSP now comes from the actual Tauri configuration, which permits bundled worker/Wasm loading without enabling general unsafe evaluation. Native verification covers Basic checks without compiler IPC and explicit Advanced checks. Run 43222957484 passed all browser/compiler/native and desktop distribution gates. Universal Mac TestFlight 0.5.3 (18) is VALID and IN_BETA_TESTING in the existing group. Universal Mac website 0.5.3 is Developer ID signed, notarized and stapled; Windows 0.5.3 installed/launched in CI. Cuberoot publisher 43226821763 verified both live public downloads against their release hashes/bytes. Online/PDF guides are updated. Mobile distributions remain 0.5.2 (17); physical acceptance remains separate. See RELEASE-0.5.3.md.

### iOS tabs — 0.7.0 (20) released to TestFlight

0.7.0 (20): shared tab controller enabled on iOS first. Independent document states, save guards and recoverable workspaces implemented. Run 43613292921 passed 44 Node tests, Chromium/WebKit, 199 native assertions on each device and full iPhone/iPad XCUITest. Apple processing is VALID and IN_BETA_TESTING in the existing group. Physical device acceptance remains a separate step; see RELEASE-0.7.0.md. Other proposed features (backups/comparison, folder search, outline, formatting, reading controls) remain planned, not part of this release.

### iOS 0.8.0 — Basic/Advanced, projects and Shell

Authorized after owner acceptance of 0.7.0. Implementation is complete locally: mode preference, portable text projects, exact-name project saves and ZIP transfer, and shell recognition/highlighting/structural checks. Existing project file changes are guarded by revision hashes; removal only changes manifest membership. Regression/native functional verification and TestFlight processing are required before release. No project build/run or arbitrary command execution is included.

0.8.0 release repair: keep Projects navigation outside the scrolling content; the iPhone failure was an off-screen Back button. Preserve native UI gates and verify direct return to the editor after removal/export.

### iOS 0.8.1 (22) — large-text toolbar repair

Owner reported Save clipped at the right edge and status-bar overlap in 0.8.0 (21). Header reflow, wrapped notices and explicit CSS safe-area ownership implemented on ios-tabs. Preserve all 0.8.0 project/Shell functionality and document sizing. New layout amplification tests supplement actual simulator accessibility-size tests. Full browser, iPhone/iPad functional and Apple processing gates required before release; physical iPhone acceptance remains separate.

## iOS 0.8.1 (22) — verified TestFlight release

ATE **0.8.1 (22)** completed in [run 43651324829](https://github.com/willyros01/clear-page/actions/runs/43651324829) at tested source `bb0d4cbf8c23153393b06c2b24ca5281875619bc`. All 53 Node tests, Chromium/WebKit regression, 270 native WKWebView assertions on each device, three production XCUITest cases per device, and the separate largest-OS-accessibility-text toolbar/Save test on both iPhone and iPad passed before signing/upload. Apple processing is **VALID**, build `2b31ba5a-c8ad-4a90-ba7e-de081a878e48`, and **IN_BETA_TESTING** membership in the existing internal tester group was verified at 18:32 America/Toronto on 14 November 2026. Physical-device acceptance remains pending. See [RELEASE-0.8.1.md](RELEASE-0.8.1.md).

The subdirectory Add files/+ controls, Close project and cohesive Projects redesign were subsequently implemented and released in 0.8.2 (23); see the verified result below.


## iOS 0.8.2 (23) — implementation completed

Owner resumed this build on 15 November 2026. Includes project destination/+ controls, guarded Close project, cohesive single-scroll Projects page and aligned root/nested bottom rows; iPhone visual-viewport/menu return repair; a labelled contrasting filename field, Open files label and filename/content separation; general syntax-checker help; and unrestricted iOS file selection followed by strict text-byte validation so SQL/provider UTIs are selectable. Regression coverage includes SQL open/edit/save, metadata isolation, viewport changes, project save/cancel/discard/stale saves and enlarged layouts. Native iPhone/iPad and largest-OS-text gates passed before TestFlight. Physical Files-provider acceptance remains for owner testing. Previous stopped/pending statuses are superseded by this authorized work; the verified result below records release.


## Verified iOS 0.8.2 (23) release — 15 November 2026

ATE **0.8.2 (23)** is released to the existing internal TestFlight group. [Run 43684792345](https://github.com/willyros01/clear-page/actions/runs/43684792345) passed at tested source `93645a4cf237e7e615efeb3a19d052c8b3410919`. All 54 Node tests, Chromium/WebKit production regression, 291 native WKWebView assertions per device, all six production XCUITest cases per device, and both separate largest-OS-accessibility-text cases per device passed before archive/sign/upload. Apple processing is **VALID**, build `5e53acda-97ff-4272-8f44-f3768f9dfc9d`; existing-group **IN_BETA_TESTING** was verified at 01:59 America/Toronto on 15 November 2026 (06:59 UTC). Physical iPhone/iPad and individual Files-provider acceptance remain pending.

Includes iPhone visible-viewport/menu return repair; labelled contrasting filename card and Open files area; SQL/provider-type selection with strict UTF-8 validation; general syntax-checker information; project folder/root + destinations, guarded Close project, cohesive single-scroll page and aligned bottom rows. Document font and user zoom are preserved. Other published platform distributions were not rebuilt. See [RELEASE-0.8.2.md](RELEASE-0.8.2.md).


## iOS 0.8.3 (24) — approved Projects redesign, TestFlight released

Owner approved the reviewed mockup on 15 November 2026. The tree is the primary view: folder names select, arrows expand/collapse, filenames open an editor tab. Clear Open project / Close project controls; Open project also offers Create new project, ZIP import/export and secondary membership management. The selected-folder action bar offers Add file (Create file / Choose files), New folder and Delete folder; destination remains explicit. No scattered + buttons, Your projects section, always-visible filename/path form or per-file Remove boxes in the main tree. Projects uses larger 20px controls, 22px tablet/20px phone file labels, 24–28px headings and a compact 20px phone header; document font remains independent.

Folder deletion previews all contents (including unlisted on-disk files), refuses project root or unsaved affected tabs, detects changed contents before confirmation, stages the directory by rename, commits membership removal and rolls back on write failure before cleaning the staged directory. Clean affected tabs close only after successful deletion; other tabs, sibling folders, outside originals and other projects remain. Failed cleanup leaves a recovery copy and reports it. Regression and full iPhone/iPad native suites, plus largest-text checks, must pass before TestFlight upload. No change to the editor’s existing Close/Exit behavior is included in this Projects build. Physical-device acceptance follows TestFlight availability.


## Verified iOS 0.8.3 (24) release — 15 November 2026

ATE **0.8.3 (24)** is released to the existing internal TestFlight group. [Run 43719685778](https://github.com/willyros01/clear-page/actions/runs/43719685778) passed at tested source `b4eee097274214c87afd133566de44435d354bb8`. All **59 Node tests**, Chromium/WebKit production regression, **286 native WKWebView assertions per device**, the focused production Projects case, **all six full functional XCUITest cases per device**, and **both largest-OS-accessibility-text cases per device** passed before archive/sign/upload. Apple processing is **VALID**, build `f496fa71-3eb5-4361-850c-ddd63904427c`; existing-group **IN_BETA_TESTING** was verified at **09:24 America/Toronto on 15 November 2026** (14:24 UTC). Physical iPhone/iPad and individual Files-provider acceptance remain pending. See [RELEASE-0.8.3.md](RELEASE-0.8.3.md).

The WebKit dialog-return blocker is resolved by showing one Projects modal at a time. Syntax-worker startup has a separate 30-second initialization budget while parsing retains its eight-second post-readiness watchdog. Native timeouts remain failures; no test gate was bypassed. Existing editor Close/Exit behavior and the independent 36px document default are preserved.


## ATE 0.8.3 (24) — web, Android and desktop release in progress

Owner accepted iPhone/iPad build 24 and authorized web, signed APK, universal Mac TestFlight, notarized universal Mac and Windows builds. Share tabs, Basic/Advanced tools, filename/syntax fixes and the approved Projects design across platforms using thin storage adapters: native Capacitor filesystem on mobile, scoped app-data filesystem commands on desktop and IndexedDB in browsers. Preserve whole-app Exit on Mac/Windows/Android, with all-tab Save/Cancel protection; tab × remains a separate close action. iOS TestFlight is unchanged.

Gates: Node/browser regression including real browser storage and ZIP transfer, native Mac/Windows parser/editor/project storage tests, universal architecture/signature checks, Windows optional compiler and actual installer launch, Android 11 tablet and Android 15 phone process-recovery/native Files tests plus large-text navigation. Only clean production assets may be signed. Website publication must verify artifact provenance and exact public bytes. No physical-device acceptance is claimed by CI.


## Verified desktop/web 0.8.3 (24) publication — 15 November 2026

Mac TestFlight is VALID / IN_BETA_TESTING (Apple build `baa2893b-a90b-4785-9785-091735c21119`). Signed/notarized/stapled universal Mac and the exact tested Windows installer are live on Cuberoot with public hashes verified; the web app and all public assets passed live browser/hash checks. Native desktop source `f52d12ec97793e34c3b2471509b0d0094d6ae9b7` was preserved through artifact release 43734007478 rather than rebuilt. Android failures are handled by the independent `android-083.yml` workflow on `android`, with no further desktop cancellation/rebuild. The earlier requirement to hold all platform publication for Android was superseded by the owner's direction to publish the successful Mac/Windows builds. APK verification remains in progress; physical-device acceptance is not claimed. See [RELEASE-0.8.3-PLATFORMS.md](RELEASE-0.8.3-PLATFORMS.md).


## 0.8.7 (28) - App Store preparation special build

Owner authorized preparation on 16 November 2026 for iPhone, iPad and native universal Mac. Adds Fairpot-style mandatory first-use supplementary Terms, versioned local consent, Help/legal/support links, copy-ready listing and native screenshot capture. Existing 0.8.6 layout and editing behavior retained. New legal gates and full existing regression/native suites must pass before TestFlight; no App Review submission or public App Store availability claimed. See store/RELEASE-REQUIREMENTS.md.

## GitHub proof of concept (web only, branch github-poc)

- Menu → GitHub: connect with a fine-grained GitHub key kept in page memory only, choose repository and branch, open files into tabs, save with a note. A save counts only once GitHub confirms the commit; a file changed on GitHub since opening is refused. Not part of any release.

- Nov 26, 2026: full GitHub test build (A–F): Sign in with GitHub by code (no keys; web sign-in kept in page memory only, via a small sign-in relay in relay/worker.js), files (open, edit, show changes, save, several files in one change, history, restore, search, rename/move, delete, new), branches (create, merge, delete), pull requests (open, view changes, comment, merge), Actions (runs, why a run failed, start a workflow), issues, new repository. Every change counts only once GitHub confirms it; files changed elsewhere are never overwritten.
