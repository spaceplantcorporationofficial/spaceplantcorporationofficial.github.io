#!/bin/zsh
# SpacePlant Secure Browser (Iriswake 3.4) — Verified Mac & Firm IT Installer
# Verifies Apple Stapled Notarization Ticket + Developer Team ID (4XWCC93XDL) before installing to /Applications.
set -euo pipefail

PRIMARY_URL="https://spaceplantcorporationofficial.github.io/games/downloads/SpacePlant-Secure-Browser-3.4-AppleSilicon.dmg"
FALLBACK_URL="https://spaceplant-site.pages.dev/games/downloads/SpacePlant-Secure-Browser-3.4-AppleSilicon.dmg"
TMP_DMG="$(mktemp -t sp-secure-browser-34).dmg"
MNT_DIR="$(mktemp -d -t sp-sb-mnt)"

cleanup() {
  hdiutil detach "$MNT_DIR" -quiet 2>/dev/null || true
  rm -f "$TMP_DMG"
  rmdir "$MNT_DIR" 2>/dev/null || true
}
trap cleanup EXIT

echo "→ Downloading Apple-Notarized SpacePlant Secure Browser v3.4 (3.2 MB)..."
if ! curl -fsSL "$PRIMARY_URL" -o "$TMP_DMG"; then
  curl -fsSL "$FALLBACK_URL" -o "$TMP_DMG"
fi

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

echo "✓ Installed SpacePlant Secure Browser v3.4.0 / Iriswake (Verified Apple-Notarized · Team 4XWCC93XDL)."
echo "  Launch anytime from Applications or run: open -a 'SpacePlant Secure Browser'"
echo "  Local MCP Server ready at: '/Applications/SpacePlant Secure Browser.app/Contents/MacOS/SpacePlantSecureBrowser' --mcp"
