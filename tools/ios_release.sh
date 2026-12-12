#!/bin/bash
# Run only on an ephemeral macOS runner, after tools/editor.py ios.
set -euo pipefail
: "${RUNNER_TEMP:?}" "${STAGE:?}"
umask 077
project="$STAGE/build/ios/proj/OneLife.xcodeproj"
products="$RUNNER_TEMP/products"
derived="$RUNNER_TEMP/DerivedData"
build=(-project "$project" -scheme OneLife-mobile -configuration Release
       -sdk iphoneos -destination generic/platform=iOS -derivedDataPath "$derived"
       ARCHS=arm64 ONLY_ACTIVE_ARCH=NO)
archive="$RUNNER_TEMP/OneLife.xcarchive"
# Do not pass secret values through to Xcode build scripts.
export -n APPLE_P12_BASE64 APPLE_P12_PASSWORD APPLE_PROVISIONING_PROFILE_BASE64 \
          ASC_API_KEY_ID ASC_API_KEY_ISSUER_ID ASC_API_KEY_BASE64

if [[ -z "${APPLE_P12_BASE64:-}${APPLE_P12_PASSWORD:-}${APPLE_PROVISIONING_PROFILE_BASE64:-}" ]]; then
  echo 'Building an unsigned iPhoneOS application'
  xcodebuild "${build[@]}" CODE_SIGNING_ALLOWED=NO build
  # Creator's Xcode generator overrides CONFIGURATION_BUILD_DIR.
  app="${project%/*}/Release-iphoneos/OneLife-mobile.app"
else
  : "${APPLE_P12_BASE64:?}" "${APPLE_P12_PASSWORD:?}" "${APPLE_PROVISIONING_PROFILE_BASE64:?}" "${IOS_BUNDLE_ID:?Set the IOS_BUNDLE_ID repository variable}"
  private=$(mktemp -d "$RUNNER_TEMP/signing.XXXXXX")
  keychain="$private/build.keychain-db"
  profile=''
  cleanup() {
    security delete-keychain "$keychain" >/dev/null 2>&1 || true
    if [[ -n "$profile" ]]; then rm -f "$profile"; fi
    rm -rf "$private"
  }
  trap cleanup EXIT
  printf '%s' "$APPLE_P12_BASE64" | base64 -D > "$private/dist.p12"
  printf '%s' "$APPLE_PROVISIONING_PROFILE_BASE64" | base64 -D > "$private/profile.mobileprovision"
  security cms -D -i "$private/profile.mobileprovision" > "$private/profile.plist"
  python3 - "$private" "$IOS_BUNDLE_ID" <<'PY'
from pathlib import Path
import sys, plistlib, uuid
folder, bundle = Path(sys.argv[1]), sys.argv[2]
profile = plistlib.loads((folder / 'profile.plist').read_bytes())
identifier = str(uuid.UUID(profile['UUID'])).upper()
team = profile['TeamIdentifier'][0]
entitlements = profile['Entitlements']
if entitlements['application-identifier'] != profile['ApplicationIdentifierPrefix'][0] + '.' + bundle:
    sys.exit('Distribution profile does not match IOS_BUNDLE_ID')
if entitlements.get('get-task-allow') or 'ProvisionedDevices' in profile or profile.get('ProvisionsAllDevices'):
    sys.exit('Use an App Store distribution profile')
options = dict(method='app-store-connect', destination='export', teamID=team,
               signingStyle='manual', signingCertificate='Apple Distribution',
               manageAppVersionAndBuildNumber=False, provisioningProfiles={bundle: identifier})
(folder / 'options.plist').write_bytes(plistlib.dumps(options))
(folder / 'uuid').write_text(identifier)
(folder / 'team').write_text(team)
PY
  identifier=$(cat "$private/uuid")
  team=$(cat "$private/team")
  profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
  mkdir -p "$profiles"
  test ! -e "$profiles/$identifier.mobileprovision"
  profile="$profiles/$identifier.mobileprovision"
  cp "$private/profile.mobileprovision" "$profile"
  pass=$(openssl rand -hex 32)
  security create-keychain -p "$pass" "$keychain"
  security set-keychain-settings -lut 7200 "$keychain"
  security unlock-keychain -p "$pass" "$keychain"
  security import "$private/dist.p12" -k "$keychain" -P "$APPLE_P12_PASSWORD" -f pkcs12 -T /usr/bin/codesign
  security set-key-partition-list -S apple-tool:,apple: -s -k "$pass" "$keychain" >/dev/null
  security list-keychains -d user -s "$keychain"
  unset pass APPLE_P12_PASSWORD APPLE_P12_BASE64 APPLE_PROVISIONING_PROFILE_BASE64
  xcodebuild "${build[@]}" -archivePath "$archive" DEVELOPMENT_TEAM="$team" \
    CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="Apple Distribution" \
    ONELIFE_PROFILE="$identifier" archive
  app="$archive/Products/Applications/OneLife-mobile.app"
  codesign --verify --deep --strict "$app"
  args=(-exportArchive -archivePath "$archive" -exportPath "$private/export"
        -exportOptionsPlist "$private/options.plist")
  if [[ -n "${ASC_API_KEY_ID:-}${ASC_API_KEY_ISSUER_ID:-}${ASC_API_KEY_BASE64:-}" ]]; then
    : "${ASC_API_KEY_ID:?}" "${ASC_API_KEY_ISSUER_ID:?}" "${ASC_API_KEY_BASE64:?}"
    printf '%s' "$ASC_API_KEY_BASE64" | base64 -D > "$private/AuthKey.p8"
    args+=(-authenticationKeyPath "$private/AuthKey.p8" -authenticationKeyID "$ASC_API_KEY_ID"
           -authenticationKeyIssuerID "$ASC_API_KEY_ISSUER_ID")
  fi
  xcodebuild "${args[@]}"
  cp "$private/export/"*.ipa "$products/OneLife.ipa"
  unzip -tq "$products/OneLife.ipa"
fi
echo "Verifying Release bundle: $app"
test -s "$app/Info.plist"
executable=$(plutil -extract CFBundleExecutable raw "$app/Info.plist")
test -x "$app/$executable"
xcrun lipo "$app/$executable" -verify_arch arm64
plutil -lint "$app/PrivacyInfo.xcprivacy"
test -s "$app/Assets.car"
test -s "$app/assets/main/cc.config.json"
ditto -c -k --keepParent "$app" "$products/OneLife.app.zip"
unzip -tq "$products/OneLife.app.zip"
ls -lh "$products"
