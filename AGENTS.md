# Clear Page development instructions

- Preserve the default 36px editor text and adjustable document sizing. The owner specified 12pt menu/configuration/control text (14pt maximum for headings) on 12 November 2026; retain touch targets of at least 44px.
- Work in small steps and report completed work, checks, and remaining limitations accurately.
- Keep shared editor behavior in one codebase, with thin platform adapters for file handling and native features.
- Planned editor: CodeMirror. Planned mobile shells: Capacitor. Planned desktop shells: Tauri.
- Never commit credentials, signing keys, user documents, or draft contents.
- Test meaningful behavior before publishing. Do not claim native or device acceptance from browser tests.
- Keep ROADMAP.md and CHANGELOG.md current.

## Required App Design Guideline

Before starting or resuming any coding work in this repository, read the root `App-Design-Guideline.txt` in full and follow it. This applies to planning, code reviews, scripts, bug fixes, tests, builds, and deployments. If the file is missing or unreadable, pause and tell Willy before proceeding.