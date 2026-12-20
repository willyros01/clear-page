# Clear Page development instructions

- Preserve the default 36px editor text and adjustable document sizing. The owner specified 12pt menu/configuration/control text (14pt maximum for headings) on 12 November 2026; retain touch targets of at least 44px.
- Owner approved on 15 November 2026 (evening, superseding the larger Projects sizes approved earlier that day): Projects uses the same sizes as the Menu — 12pt (16px) controls and 14pt headings — and keeps its full folder tree. The editing screen uses one top row (Menu, tabs, Exit, Save), the full "Opened …" message in a slim bottom line, and hides that line while the on-screen keyboard is up. Keep the independent 36px editor default and 44px touch targets.
- Work in small steps and report completed work, checks, and remaining limitations accurately.
- Keep shared editor behavior in one codebase, with thin platform adapters for file handling and native features.
- Planned editor: CodeMirror. Planned mobile shells: Capacitor. Planned desktop shells: Tauri.
- Never commit credentials, signing keys, user documents, or draft contents.
- Test meaningful behavior before publishing. Do not claim native or device acceptance from browser tests.
- Keep ROADMAP.md and CHANGELOG.md current.
- Generate the visible version and build number from `release.json`. Apple release scripts must run `build/check-release-version.py` on the packaged app before upload or website publication. Build 34's native metadata said 34 while Menu and Help said 31; neither a successful archive nor browser screenshots alone verify this. Do not bypass the package check.

## Required App Design Guideline

Before starting or resuming any coding work in this repository, read the root `App-Design-Guideline.txt` in full and follow it. This applies to planning, code reviews, scripts, bug fixes, tests, builds, and deployments. If the file is missing or unreadable, pause and tell Willy before proceeding.