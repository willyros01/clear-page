#!/usr/bin/env bash
# iPad/iPhone keyboard-case check. GitHub's Macs have no Simulator app, so no keyboard can be "connected".
# The test build keeps the cursor in the text and tells iOS not to draw its on-screen keyboard,
# exactly as with a keyboard case attached. Usage: ios-keyboard-case.sh <device id> <log file>
set -o pipefail
rm -rf "${RUNNER_TEMP:-/tmp}/ATEKeyboardCase.xcresult"
ATE_IOS_VERIFICATION=1 npm run build && node scripts/prepare-ios.mjs || exit 1
xcodebuild build-for-testing -project ios/App/App.xcodeproj -scheme ATEFunctional -configuration Debug -destination "platform=iOS Simulator,id=$1" -derivedDataPath "${RUNNER_TEMP:-/tmp}/DerivedData" CODE_SIGNING_ALLOWED=NO > "${RUNNER_TEMP:-/tmp}/keyboard-case-build.log" 2>&1 || { tail -60 "${RUNNER_TEMP:-/tmp}/keyboard-case-build.log"; exit 1; }
xcrun simctl terminate "$1" io.github.willyros01.clearpage || true
xcrun simctl uninstall "$1" io.github.willyros01.clearpage || true
xcrun simctl install "$1" "${RUNNER_TEMP:-/tmp}/DerivedData/Build/Products/Debug-iphonesimulator/App.app"
DATA=$(xcrun simctl get_app_container "$1" io.github.willyros01.clearpage data)
mkdir -p "$DATA/Documents" && echo '{}' > "$DATA/Documents/ate-keyboard-case-only.json"
xcodebuild test-without-building -project ios/App/App.xcodeproj -scheme ATEFunctional -configuration Debug -destination "platform=iOS Simulator,id=$1" -derivedDataPath "${RUNNER_TEMP:-/tmp}/DerivedData" -only-testing:ATEFunctionalTests/ATEFunctionalTests/testKeyboardCaseKeepsBottomLine -resultBundlePath "${RUNNER_TEMP:-/tmp}/ATEKeyboardCase.xcresult" CODE_SIGNING_ALLOWED=NO -test-timeouts-enabled YES -default-test-execution-time-allowance 600 -maximum-test-execution-time-allowance 900 2>&1 | tee "$2" | awk '/Test Case|PASS native|BOTTOM LINE|error:|failed|TEST SUCCEEDED/ { print; fflush() }'
