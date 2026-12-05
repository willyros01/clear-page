#!/usr/bin/env bash
# Mac edition of Willy's Console (5 Dec 2026). Usage: console-mac.sh test|build
# Same signing and notarizing as ATE's universal Mac version (build/mac-release.sh).
# The signing certificate and Apple key are never printed, logged or uploaded.
set -euo pipefail
MODE="${1:?test or build}"
SRC="$PWD/console-src"
TMP="$RUNNER_TEMP/console-mac"; mkdir -p "$TMP"
echo "Xcode: $(xcodebuild -version | head -1)"
command -v xcodegen >/dev/null || brew install xcodegen >/dev/null
VERSION=$(tr -d '[:space:]' < "$SRC/VERSION")
# The Mac edition is switched on only in this Mac build's own copy of the project,
# so the iPhone and iPad build (Marker repo) is not affected in any way.
echo "--- 1. Prepare the Console project for the Mac (Console $VERSION)"
python3 - "$SRC/project.yml" <<'PY'
import sys
p = sys.argv[1]; s = open(p).read()
line = "        CODE_SIGN_STYLE: Automatic\n"
assert s.count(line) == 2, "project.yml layout changed"
s = s.replace(line, line + "        SUPPORTS_MACCATALYST: YES\n        SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: NO\n")
open(p, "w").write(s)
PY
(cd "$SRC" && xcodegen generate --quiet)
MAC=(-project "$SRC/Console.xcodeproj" -scheme Console)

words() {   # plain words on the run page for each test
  python3 -c '
import re, sys
names = {"test1": "A wrong password is refused with a plain message",
         "test10": "App launcher: opens an app by its app ID, falls back to the address, says plainly when it cannot"}
for line in sys.stdin:
    m = re.search(r"Test Case .*[ .](test\d+)_\w+\]. (passed|failed)", line)
    if m:
        print(("PASS" if m.group(2) == "passed" else "FAIL") + " — Mac: " + names.get(m.group(1), m.group(1)))
' | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
}

if [ "$MODE" = test ]; then
  echo "--- 2. Prepare the test Mac like a logged-in Mac (an unlocked keychain for the sign-in)"
  # On GitHub's Mac nobody is logged in at the screen, so its own keychain is locked and the
  # Console cannot keep the sign-in (5 Dec 2026). On Willy's Mac it is unlocked while he is
  # logged in; this gives the test Mac the same.
  TEST_KC="$TMP/test.keychain-db"; TEST_KC_PW=$(openssl rand -hex 16)
  security create-keychain -p "$TEST_KC_PW" "$TEST_KC"
  security unlock-keychain -p "$TEST_KC_PW" "$TEST_KC"
  security set-keychain-settings "$TEST_KC"                     # no auto-lock during the tests
  security list-keychains -d user -s "$TEST_KC" $(security list-keychains -d user | tr -d '"')
  security default-keychain -d user -s "$TEST_KC"
  echo "  Done: an unlocked keychain is the default."

  echo "--- 3. Build the Console for the Mac tests (about 5 minutes; a line every minute)"
  ( while sleep 60; do echo "  $(TZ=America/Toronto date +%-I:%M) — still building the Console for the tests"; done ) & BEAT=$!
  xcodebuild build-for-testing "${MAC[@]}" -destination "platform=macOS,variant=Mac Catalyst" -derivedDataPath "$TMP/dd" \
    CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="-" DEVELOPMENT_TEAM="" PROVISIONING_PROFILE_SPECIFIER="" \
    > "$TMP/build-for-testing.log" 2>&1 || { kill $BEAT 2>/dev/null; tail -n 60 "$TMP/build-for-testing.log"; echo "RESULT: the Console did not build for the Mac tests"; exit 1; }
  kill $BEAT 2>/dev/null || true
  echo "  Done: the Console is built for the tests."

  echo "--- 4. Mac tests (Console $VERSION): each step and result is shown as it happens"
  LOG="$TMP/test.log"; : > "$LOG"
  xcodebuild test-without-building "${MAC[@]}" -destination "platform=macOS,variant=Mac Catalyst" -derivedDataPath "$TMP/dd" \
    -only-testing:ConsoleUITests/ConsoleUITests/test1_WrongPasswordIsRefusedWithAPlainMessage \
    -only-testing:ConsoleUITests/ConsoleUITests/test10_AppLauncherOpensAppsByIDWithTheAddressAsBackupAndCanBeHidden \
    -resultBundlePath "$TMP/tests.xcresult" > "$LOG" 2>&1 & PID=$!
  shown=0; still=0; size=0; tick=0
  while kill -0 "$PID" 2>/dev/null; do
    sleep 10; tick=$((tick + 10))
    # New plain-words lines from the tests: their steps, and each test's result
    n=$(grep -cE "^STEP: |Test Case .*(started|passed|failed)" "$LOG" 2>/dev/null || true); n=${n:-0}
    if [ "$n" -gt "$shown" ]; then
      grep -E "^STEP: |Test Case .*(started|passed|failed)" "$LOG" | sed -n "$((shown + 1)),${n}p" | python3 -c '
import re, sys
names = {"test1": "Test 1 of 2: a wrong password is refused with a plain message",
         "test10": "Test 2 of 2: the app launcher (open by app ID, address as backup, plain message)"}
for line in sys.stdin:
    line = line.rstrip()
    if line.startswith("STEP: "): print("    • " + line[6:]); continue
    m = re.search(r"[ .](test\d+)_\w+\]. (started|passed|failed)", line)
    if m:
        name = names.get(m.group(1), m.group(1))
        print({"started": "  ▶ " + name, "passed": "  PASS — " + name, "failed": "  FAIL — " + name}[m.group(2)])
'
      shown=$n
    elif [ $((tick % 60)) = 0 ]; then
      echo "  $(TZ=America/Toronto date +%-I:%M) — Mac tests running"
    fi
    now=$(wc -c < "$LOG"); if [ "$now" = "$size" ]; then still=$((still + 10)); else still=0; size=$now; fi
    if [ "$still" -ge 600 ]; then kill "$PID" 2>/dev/null || true; echo "RESULT: the Mac tests froze (no movement for 10 minutes)"; exit 1; fi
  done
  rc=0; wait "$PID" || rc=$?
  words < "$LOG" >/dev/null   # plain results on the run's summary page
  if [ "$rc" != 0 ]; then
    echo "--- What went wrong, in the test's own words:"
    grep -E "XCTAssert|failed - " "$LOG" | sed -E 's/.*(failed - |XCTAssert[A-Za-z]* failed[^-]*- )//' | head -n 5 || true
    mkdir -p console-mac-out && cp "$LOG" console-mac-out/mac-test.log || true
    echo "RESULT: the Mac tests FAILED — nothing will be built"; exit 1
  fi
  echo "RESULT: PASS — all Mac tests"; exit 0
fi

# ---- build: universal, unsigned first, then Developer ID signed like ATE ----
for v in MAC_DEVELOPER_ID_SIGNING ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_P8 APPLE_TEAM_ID; do
  [ -n "${!v:-}" ] || { echo "RESULT: not started — the secret $v is not set in this repository."; exit 1; }
done
echo "--- 1. Build the universal Mac app (Console $VERSION, build $RUN_NUMBER)"
xcodebuild build "${MAC[@]}" -configuration Release -destination "generic/platform=macOS,variant=Mac Catalyst" \
  -derivedDataPath "$TMP/dd" ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO \
  MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="$RUN_NUMBER" \
  CODE_SIGNING_ALLOWED=NO > "$TMP/build.log" 2>&1 || { tail -n 80 "$TMP/build.log"; echo "RESULT: the Mac app did not build"; exit 1; }
APP=$(find "$TMP/dd/Build/Products" -maxdepth 2 -name "Console.app" -path "*maccatalyst*" | head -1)
[ -d "$APP" ] || { echo "RESULT: the built Mac app was not found"; exit 1; }
lipo -archs "$APP/Contents/MacOS/Console" | tee "$TMP/archs.txt"
grep -q arm64 "$TMP/archs.txt" && grep -q x86_64 "$TMP/archs.txt" || { echo "RESULT: the app is not universal"; exit 1; }

echo "--- 2. Sign with the Developer ID certificate"
KEY_DIR="$TMP/keys"; mkdir -p "$KEY_DIR"; chmod 700 "$KEY_DIR"
export KEY_DIR
node --input-type=module <<'JS'
import {writeFileSync} from 'node:fs';
let m;try{m=JSON.parse(process.env.MAC_DEVELOPER_ID_SIGNING)}catch{throw Error('Mac signing package could not be parsed')}
if(typeof m?.p12!=='string'||typeof m?.password!=='string'||m.password.length<20)throw Error('Invalid Mac signing package');
writeFileSync(process.env.KEY_DIR+'/certificate.p12',Buffer.from(m.p12,'base64'),{mode:0o600});
writeFileSync(process.env.KEY_DIR+'/password',m.password,{mode:0o600});
JS
KEYCHAIN_PASSWORD=$(openssl rand -hex 32)
KEYCHAIN="$KEY_DIR/signing.keychain-db"
CERT_PASSWORD=$(cat "$KEY_DIR/password")
security create-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN" >/dev/null
security unlock-keychain -p "$KEYCHAIN_PASSWORD" "$KEYCHAIN"
security set-keychain-settings -lut 3600 "$KEYCHAIN"
security list-keychains -d user -s "$KEYCHAIN"
umask 077
openssl pkcs12 -in "$KEY_DIR/certificate.p12" -passin "file:$KEY_DIR/password" -nodes -out "$KEY_DIR/identity.pem" 2> "$KEY_DIR/p12.log" \
  || { echo "RESULT: the Mac signing package cannot be opened with its password"; exit 1; }
openssl pkcs12 -export -in "$KEY_DIR/identity.pem" -out "$KEY_DIR/keychain-compatible.p12" \
  -passout "file:$KEY_DIR/password" -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
rm -f "$KEY_DIR/identity.pem"
security import "$KEY_DIR/keychain-compatible.p12" -k "$KEYCHAIN" -P "$CERT_PASSWORD" -T /usr/bin/codesign >/dev/null
curl --max-time 60 -fsSL https://www.apple.com/certificateauthority/DeveloperIDG2CA.cer -o "$KEY_DIR/intermediate.cer"
security import "$KEY_DIR/intermediate.cer" -k "$KEYCHAIN" >/dev/null
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KEYCHAIN_PASSWORD" "$KEYCHAIN" >/dev/null
IDENTITY=$(security find-identity -v -p codesigning "$KEYCHAIN" | awk '/Developer ID Application:.*\(VXMLKHF72B\)/ {print $2}')
[ -n "$IDENTITY" ] && [ "$(printf '%s\n' "$IDENTITY" | wc -l | tr -d ' ')" = 1 ] || { echo "RESULT: no single Developer ID identity found"; exit 1; }
SIGNED="$TMP/export/Console.app"; mkdir -p "$TMP/export"
ditto "$APP" "$SIGNED"
# Network access only; the Mac's own keychain needs no extra permission.
/usr/libexec/PlistBuddy -c "Add :com.apple.security.network.client bool true" "$TMP/ent.plist" >/dev/null
codesign --force --deep --sign "$IDENTITY" --keychain "$KEYCHAIN" --timestamp --options runtime --entitlements "$TMP/ent.plist" "$SIGNED"
codesign --verify --deep --strict "$SIGNED"
codesign -d --verbose=4 "$SIGNED" 2> "$TMP/signature.txt"
grep -q 'Authority=Developer ID Application:' "$TMP/signature.txt" && grep -q "TeamIdentifier=$APPLE_TEAM_ID" "$TMP/signature.txt" \
  || { echo "RESULT: Developer ID signature check failed"; exit 1; }
unset CERT_PASSWORD KEYCHAIN_PASSWORD

echo "--- 3. Apple's check (notarization) and stapling"
printf '%s' "$ASC_KEY_P8" > "$KEY_DIR/AuthKey.p8"
mkdir -p console-mac-out
ZIP="console-mac-out/Console-$VERSION-mac.zip"
ditto -c -k --keepParent "$SIGNED" "$TMP/notarize.zip"
xcrun notarytool submit "$TMP/notarize.zip" --key "$KEY_DIR/AuthKey.p8" --key-id "$ASC_KEY_ID" --issuer "$ASC_ISSUER_ID" \
  --wait --timeout 20m --output-format json > "$TMP/notary.json"
node -e 'const r=require(process.argv[1]);if(r.status!=="Accepted"){console.log("Apple answered: "+r.status);process.exit(1)}' "$TMP/notary.json" \
  || { echo "RESULT: Apple did not accept the Mac app"; exit 1; }
xcrun stapler staple "$SIGNED"
xcrun stapler validate "$SIGNED"
ditto -c -k --keepParent "$SIGNED" "$ZIP"
rm -f "$KEY_DIR/AuthKey.p8"
node -e '
const fs=require("fs"),c=require("crypto");const [zip,v,b]=process.argv.slice(1);const bytes=fs.readFileSync(zip);
fs.writeFileSync("console-mac-out/build.json",JSON.stringify({app:"Console",platform:"mac-universal",version:v,build:Number(b),
 file:require("path").basename(zip),sha256:c.createHash("sha256").update(bytes).digest("hex"),bytes:bytes.length,
 signature:"developer-id",notarization:"Accepted",stapled:true,builtAt:new Date().toISOString()},null,2)+"\n")' "$ZIP" "$VERSION" "$RUN_NUMBER"
echo "RESULT: PASS — Console $VERSION for the Mac (universal), signed, notarized and stapled" | tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
