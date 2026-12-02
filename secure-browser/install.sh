#!/bin/zsh
# SpacePlant Secure Browser — Verified Mac & Firm IT Installer
# Verifies Apple Notarization Ticket + Developer Team ID (4XWCC93XDL) before installing to /Applications.
set -euo pipefail

DMG_URL="https://spaceplantcorporationofficial.github.io/games/downloads/SpacePlant-Secure-Browser-1.0-AppleSilicon.dmg"
TMP_DMG="$(mktemp -t sp-secure-browser).dmg"
MNT_DIR="$(mktemp -d -t sp-sb-mnt)"

cleanup() {
  hdiutil detach "$MNT_DIR" -quiet 2>/dev/null || true
  rm -f "$TMP_DMG"
  rmdir "$MNT_DIR" 2>/dev/null || true
}
trap cleanup EXIT

echo "→ Downloading Apple-Notarized SpacePlant Secure Browser (960 KB)..."
curl -fsSL "$DMG_URL" -o "$TMP_DMG"

echo "→ Verifying Apple Stapled Notarization Ticket..."
xcrun stapler validate "$TMP_DMG" >/dev/null

echo "→ Mounting & verifying SpacePlant Corporation signature (4XWCC93XDL)..."
hdiutil attach "$TMP_DMG" -mountpoint "$MNT_DIR" -nobrowse -readonly -quiet

APP_SRC="$MNT_DIR/SpacePlant Secure Browser.app"
TEAM_CHECK="$(codesign -dv "$APP_SRC" 2>&1 | grep "TeamIdentifier=4XWCC93XDL" || true)"
if [[ -z "$TEAM_CHECK" ]]; then
  echo "ERROR: Signature TeamIdentifier mismatch. Aborting."
  exit 1
fi

echo "→ Installing to /Applications/SpacePlant Secure Browser.app..."
rm -rf "/Applications/SpacePlant Secure Browser.app"
cp -R "$APP_SRC" "/Applications/SpacePlant Secure Browser.app"

echo "✓ Installed SpacePlant Secure Browser v1.0 (Verified Apple-Notarized · Team 4XWCC93XDL)."
echo "  Launch anytime from Applications or run: open -a 'SpacePlant Secure Browser'"
