#!/bin/bash
# Make a release of Desk Pet for Mac:   ./release.sh 1.1.0 "What's new, in a line or two"
# Add --dry to build everything into ./release without putting it on GitHub.
#
# Every copy of Desk Pet out there finds it by itself (see src-tauri/src/update.rs).
# Needs, on this Mac only: the "Desk Pet Local Signing" certificate (so macOS keeps people's
# permissions) and ~/.tauri/deskpet.key (updates signed with any other key are refused, so
# keep a copy of that file somewhere safe and never put it in the project).
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.cargo/bin:$PATH"
V="${1:?which version? e.g. ./release.sh 1.1.0 \"What is new\"}"; NOTES="${2:?what is new?}"; DRY="${3:-}"
[[ "$V" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "A version looks like 1.2.0"; exit 1; }
KEY="$HOME/.tauri/deskpet.key"; [ -f "$KEY" ] || { echo "The update key is missing: $KEY"; exit 1; }
if [ "$DRY" != "--dry" ]; then
  [ -z "$(git status --porcelain)" ] || { echo "Commit your changes first."; exit 1; }
  [ -z "${DESKPET_SIGN:-}" ] || { echo "DESKPET_SIGN is only for --dry runs."; exit 1; }
  [ "$(git branch --show-current)" = main ] || { echo "Releases are made from main."; exit 1; }
  if gh release view "v$V" >/dev/null 2>&1; then echo "v$V is already out."; exit 1; fi
fi

python3 - "$V" <<'PY'
import re, sys
v = sys.argv[1]
for p, pat in [("src-tauri/tauri.conf.json", r'("version": ")[^"]+'), ("package.json", r'("version": ")[^"]+'), ("src-tauri/Cargo.toml", r'(?m)^(version = ")[^"]+')]:
    s = open(p).read(); open(p, "w").write(re.sub(pat, lambda m: m[1] + v, s, count=1))
PY

echo "→ Testing and building $V"
(cd src-tauri && cargo test -q)
npx tauri build --bundles app
APP="src-tauri/target/release/bundle/macos/Desk Pet.app"
codesign --force --deep --sign "${DESKPET_SIGN:-Desk Pet Local Signing}" "$APP" # (DESKPET_SIGN=- for a throwaway test build)
codesign --verify "$APP"

echo "→ Packing"
OUT=release; rm -rf "$OUT"; mkdir -p "$OUT/dmg"
ARCH=$(uname -m); [ "$ARCH" = arm64 ] && ARCH=aarch64
UP="Desk-Pet_${V}_$ARCH.app.tar.gz"
COPYFILE_DISABLE=1 tar -czf "$OUT/$UP" -C "$(dirname "$APP")" "Desk Pet.app"
npx tauri signer sign -f "$KEY" -p "" --app-version "$V" "$OUT/$UP" >/dev/null
cp -R "$APP" "$OUT/dmg/"; ln -s /Applications "$OUT/dmg/Applications"
hdiutil create -quiet -volname "Desk Pet" -srcfolder "$OUT/dmg" -ov -format UDZO "$OUT/Desk-Pet_$V.dmg"
rm -rf "$OUT/dmg"
python3 - "$V" "$NOTES" "$ARCH" "$OUT" "$UP" <<'PY'
import datetime, json, sys
v, notes, arch, out, up = sys.argv[1:]
json.dump({"version": v, "notes": notes, "pub_date": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
  "platforms": {f"darwin-{arch}": {"signature": open(f"{out}/{up}.sig").read(), "url": f"https://github.com/Kindnetteth/desk-pet/releases/download/v{v}/{up}"}}}, open(f"{out}/latest.json", "w"), indent=2)
PY
ls -lh "$OUT" | awk 'NR>1{print "  " $5, $9}'
[ "$DRY" = "--dry" ] && { echo "Dry run: it's all in ./$OUT, nothing was published."; exit 0; }

echo "→ Publishing"
git diff --quiet || git commit -qam "Desk Pet $V"
git push -q origin main
gh release create "v$V" "$OUT/Desk-Pet_$V.dmg" "$OUT/$UP" "$OUT/latest.json" --target main --title "Desk Pet $V" --notes "$NOTES"
echo "✓ $V is out"
