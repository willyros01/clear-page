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
s = s.replace(line, line + "        SUPPORTS_MACCATALYST: YES\n        SUPPORTS_MAC_DESIGNED_FOR_IPHONE_IPAD: NO\n        DERIVE_MACCATALYST_PRODUCT_BUNDLE_IDENTIFIER: NO\n")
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


# ---------- shared: Developer ID identity, Apple's permission slip, signing ----------
# Willy, 5 Dec 2026 (option A): the Mac edition keeps the sign-in in the Mac's keychain,
# which needs Apple's permission slip (a "Developer ID" provisioning profile). The profile
# is made with ATE's Apple key (this repository's ASC_KEY_*), the same key ATE's Mac
# build uses. Keys and certificate are never printed, logged or uploaded.
APP_ID="io.github.willyros01.console"
need_secrets() {
  for v in MAC_DEVELOPER_ID_SIGNING ASC_KEY_ID ASC_ISSUER_ID ASC_KEY_P8 APPLE_TEAM_ID; do
    [ -n "${!v:-}" ] || { echo "RESULT: not started — the secret $v is not set in this repository."; exit 1; }
  done
}
import_identity() {   # sets KEYCHAIN, IDENTITY
  KEY_DIR="$TMP/keys"; mkdir -p "$KEY_DIR"; chmod 700 "$KEY_DIR"; export KEY_DIR
  node --input-type=module <<'JS'
import {writeFileSync} from 'node:fs';
let m;try{m=JSON.parse(process.env.MAC_DEVELOPER_ID_SIGNING)}catch{throw Error('Mac signing package could not be parsed')}
if(typeof m?.p12!=='string'||typeof m?.password!=='string'||m.password.length<20)throw Error('Invalid Mac signing package');
writeFileSync(process.env.KEY_DIR+'/certificate.p12',Buffer.from(m.p12,'base64'),{mode:0o600});
writeFileSync(process.env.KEY_DIR+'/password',m.password,{mode:0o600});
JS
  local kpw; kpw=$(openssl rand -hex 32)
  KEYCHAIN="$KEY_DIR/signing.keychain-db"
  security create-keychain -p "$kpw" "$KEYCHAIN" >/dev/null
  security unlock-keychain -p "$kpw" "$KEYCHAIN"
  security set-keychain-settings -lut 7200 "$KEYCHAIN"
  security list-keychains -d user -s "$KEYCHAIN" $(security list-keychains -d user | tr -d '"')
  ( umask 077
    openssl pkcs12 -in "$KEY_DIR/certificate.p12" -passin "file:$KEY_DIR/password" -nodes -out "$KEY_DIR/identity.pem" 2> "$KEY_DIR/p12.log" \
      || { echo "RESULT: the Mac signing package cannot be opened with its password"; exit 1; }
    openssl pkcs12 -export -in "$KEY_DIR/identity.pem" -out "$KEY_DIR/keychain-compatible.p12" \
      -passout "file:$KEY_DIR/password" -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1
    openssl x509 -in "$KEY_DIR/identity.pem" -noout -serial | cut -d= -f2 > "$KEY_DIR/serial"
    rm -f "$KEY_DIR/identity.pem" )
  security import "$KEY_DIR/keychain-compatible.p12" -k "$KEYCHAIN" -P "$(cat "$KEY_DIR/password")" -T /usr/bin/codesign >/dev/null
  curl --max-time 60 -fsSL https://www.apple.com/certificateauthority/DeveloperIDG2CA.cer -o "$KEY_DIR/intermediate.cer"
  security import "$KEY_DIR/intermediate.cer" -k "$KEYCHAIN" >/dev/null
  security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$kpw" "$KEYCHAIN" >/dev/null
  IDENTITY=$(security find-identity -v -p codesigning "$KEYCHAIN" | awk '/Developer ID Application:.*\(VXMLKHF72B\)/ {print $2}')
  [ -n "$IDENTITY" ] && [ "$(printf '%s\n' "$IDENTITY" | wc -l | tr -d ' ')" = 1 ] || { echo "RESULT: no single Developer ID identity found"; exit 1; }
  echo "  Done: your Developer ID certificate is ready for signing."
}
get_profile() {   # Apple's permission slip -> $TMP/embedded.provisionprofile
  printf '%s' "$ASC_KEY_P8" > "$KEY_DIR/AuthKey.p8"; chmod 600 "$KEY_DIR/AuthKey.p8"
  SERIAL=$(cat "$KEY_DIR/serial") OUT="$TMP/embedded.provisionprofile" node --input-type=module <<'JS'
import crypto from 'node:crypto'; import {readFileSync, writeFileSync} from 'node:fs';
const b64=(x)=>Buffer.from(x).toString('base64url'); const t=Math.floor(Date.now()/1000);
const head=b64(JSON.stringify({alg:'ES256',kid:process.env.ASC_KEY_ID.trim(),typ:'JWT'}));
const body=b64(JSON.stringify({iss:process.env.ASC_ISSUER_ID.trim(),iat:t,exp:t+900,aud:'appstoreconnect-v1'}));
const sig=crypto.sign('sha256',Buffer.from(head+'.'+body),{key:readFileSync(process.env.KEY_DIR+'/AuthKey.p8','utf8'),dsaEncoding:'ieee-p1363'});
const jwt=head+'.'+body+'.'+b64(sig); const API='https://api.appstoreconnect.apple.com/v1';
async function call(method, path, data){
  const r=await fetch(API+path,{method,headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){const e=(j.errors||[]).map(x=>x.detail||x.title).join('; ');throw Error('Apple refused '+method+' '+path.split('?')[0]+' ('+r.status+'): '+e);}
  return j;
}
const APP='io.github.willyros01.console', NAME='Console Mac Developer ID';
const bid=(await call('GET','/bundleIds?filter[identifier]='+APP+'&limit=20')).data.find(b=>b.attributes.identifier===APP);
if(!bid) throw Error('Apple has no app ID '+APP);
console.log('  Found the Console app ID at Apple ('+APP+').');
const serial=process.env.SERIAL.toUpperCase().replace(/^0+/,'');
const certs=(await call('GET','/certificates?limit=200')).data.filter(c=>/DEVELOPER_ID_APPLICATION/.test(c.attributes.certificateType));
const cert=certs.find(c=>String(c.attributes.serialNumber).toUpperCase().replace(/^0+/,'')===serial);
if(!cert) throw Error('Apple does not list the Developer ID certificate used for signing');
console.log('  Found your Developer ID certificate at Apple.');
let prof=(await call('GET','/profiles?filter[name]='+encodeURIComponent(NAME)+'&limit=20')).data
  .find(p=>p.attributes.profileState==='ACTIVE'&&p.attributes.profileType==='MAC_CATALYST_APP_DIRECT');
if(prof){console.log('  Reusing the existing permission slip ('+NAME+').');}
else{
  prof=(await call('POST','/profiles',{data:{type:'profiles',attributes:{name:NAME,profileType:'MAC_CATALYST_APP_DIRECT'},
    relationships:{bundleId:{data:{type:'bundleIds',id:bid.id}},certificates:{data:[{type:'certificates',id:cert.id}]}}}})).data;
  console.log('  Apple issued a new permission slip ('+NAME+').');
}
writeFileSync(process.env.OUT,Buffer.from(prof.attributes.profileContent,'base64'));
JS
  rm -f "$KEY_DIR/AuthKey.p8"
  [ -s "$TMP/embedded.provisionprofile" ] || { echo "RESULT: no permission slip from Apple"; exit 1; }
}
sign_app() {   # $1 = Console.app: Developer ID + permission slip + keychain permission
  cp "$TMP/embedded.provisionprofile" "$1/Contents/embedded.provisionprofile"
  /usr/libexec/PlistBuddy -c "Add :com.apple.application-identifier string $APPLE_TEAM_ID.$APP_ID" \
    -c "Add :com.apple.developer.team-identifier string $APPLE_TEAM_ID" \
    -c "Add :keychain-access-groups array" -c "Add :keychain-access-groups:0 string $APPLE_TEAM_ID.$APP_ID" \
    -c "Add :com.apple.security.network.client bool true" "$TMP/ent.plist" >/dev/null
  codesign --force --deep --sign "$IDENTITY" --keychain "$KEYCHAIN" --timestamp --options runtime --entitlements "$TMP/ent.plist" "$1"
  codesign --verify --deep --strict "$1"
  rm -f "$TMP/ent.plist"
}

if [ "$MODE" = test ]; then
  need_secrets
  echo "--- 2. Get your Developer ID certificate and Apple's permission slip (keeps the sign-in on the Mac)"
  import_identity
  get_profile

  echo "--- 3. Build the Console for the Mac tests (about 5 minutes; a line every minute)"
  ( while sleep 60; do echo "  $(TZ=America/Toronto date +%-I:%M) — still building the Console for the tests"; done ) & BEAT=$!
  xcodebuild build-for-testing "${MAC[@]}" -destination "platform=macOS,variant=Mac Catalyst" -derivedDataPath "$TMP/dd" \
    CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="-" DEVELOPMENT_TEAM="" PROVISIONING_PROFILE_SPECIFIER="" \
    > "$TMP/build-for-testing.log" 2>&1 || { kill $BEAT 2>/dev/null; tail -n 60 "$TMP/build-for-testing.log"; echo "RESULT: the Console did not build for the Mac tests"; exit 1; }
  kill $BEAT 2>/dev/null || true
  TEST_APP=$(find "$TMP/dd/Build/Products" -maxdepth 2 -name "Console.app" -path "*maccatalyst*" | head -1)
  [ -d "$TEST_APP" ] || { echo "RESULT: the Console built for the tests was not found"; exit 1; }
  sign_app "$TEST_APP"
  echo "  Done: the Console is built for the tests and signed like the real one (so its keychain works)."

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
    # Every failure line, without the file path and test name: e.g. "Failed to tap ... No matches found"
    grep -E "\.swift:[0-9]+: error: " "$LOG" | sed -E 's/^.*\] : //; s/^XCTAssert[A-Za-z]* failed - //; s/^failed - //' | head -n 5 || true
    mkdir -p console-mac-out && cp "$LOG" console-mac-out/mac-test.log || true
    echo "RESULT: the Mac tests FAILED — nothing will be built"; exit 1
  fi
  echo "RESULT: PASS — all Mac tests"; exit 0
fi

# ---- build: universal, unsigned first, then Developer ID signed like ATE ----
need_secrets
echo "--- 1. Build the universal Mac app (Console $VERSION, build $RUN_NUMBER)"
xcodebuild build "${MAC[@]}" -configuration Release -destination "generic/platform=macOS,variant=Mac Catalyst" \
  -derivedDataPath "$TMP/dd" ARCHS="arm64 x86_64" ONLY_ACTIVE_ARCH=NO \
  MARKETING_VERSION="$VERSION" CURRENT_PROJECT_VERSION="$RUN_NUMBER" \
  CODE_SIGNING_ALLOWED=NO > "$TMP/build.log" 2>&1 || { tail -n 80 "$TMP/build.log"; echo "RESULT: the Mac app did not build"; exit 1; }
APP=$(find "$TMP/dd/Build/Products" -maxdepth 2 -name "Console.app" -path "*maccatalyst*" | head -1)
[ -d "$APP" ] || { echo "RESULT: the built Mac app was not found"; exit 1; }
lipo -archs "$APP/Contents/MacOS/Console" | tee "$TMP/archs.txt"
grep -q arm64 "$TMP/archs.txt" && grep -q x86_64 "$TMP/archs.txt" || { echo "RESULT: the app is not universal"; exit 1; }

echo "--- 2. Sign with your Developer ID certificate and Apple's permission slip"
import_identity
get_profile
SIGNED="$TMP/export/Console.app"; mkdir -p "$TMP/export"
ditto "$APP" "$SIGNED"
sign_app "$SIGNED"
codesign -d --verbose=4 "$SIGNED" 2> "$TMP/signature.txt"
grep -q 'Authority=Developer ID Application:' "$TMP/signature.txt" && grep -q "TeamIdentifier=$APPLE_TEAM_ID" "$TMP/signature.txt" \
  || { echo "RESULT: Developer ID signature check failed"; exit 1; }
echo "  Done: signed."

echo "--- 3. Apple's check (notarization) and stapling"
printf '%s' "$ASC_KEY_P8" > "$KEY_DIR/AuthKey.p8"; chmod 600 "$KEY_DIR/AuthKey.p8"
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
