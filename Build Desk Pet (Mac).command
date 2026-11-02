#!/bin/bash
# Double-click me on your Mac. I install what's missing, build Desk Pet,
# put it in /Applications and start it. Everything I print is also saved
# to build-log.txt next to me.

cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.cargo/bin:$PATH"
LOG="$PWD/build-log.txt"
exec > >(tee "$LOG") 2>&1

pause() { echo; read -r -p "Press Enter to close this window..." _; }

echo "🌱 Building Desk Pet — first build takes ~3-6 minutes, after that it's fast."
echo

# 1. Apple's command line tools (compiler)
if ! xcode-select -p >/dev/null 2>&1; then
  echo "→ Installing Apple's command line tools. A popup will appear — click Install."
  xcode-select --install
  echo "When that finishes, double-click this file again."
  pause; exit 1
fi

# 2. Rust
if ! command -v cargo >/dev/null 2>&1; then
  echo "→ Installing Rust (the language the app's engine is written in)..."
  curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal || { echo "❌ Rust install failed"; pause; exit 1; }
  source "$HOME/.cargo/env"
fi
echo "✓ Rust $(rustc --version | cut -d' ' -f2)"

# 3. Node (only used to run the build tool)
if ! command -v npm >/dev/null 2>&1; then
  if command -v brew >/dev/null 2>&1; then
    echo "→ Installing Node.js with Homebrew..."
    brew install node || { echo "❌ Node install failed"; pause; exit 1; }
  else
    echo "❌ Node.js is needed. Opening nodejs.org — install the LTS version, then double-click me again."
    open "https://nodejs.org/en/download"
    pause; exit 1
  fi
fi
echo "✓ Node $(node --version)"
echo

# 4. Build
echo "→ Getting the build tool..."
npm install --no-audit --no-fund || { echo "❌ npm install failed"; pause; exit 1; }

echo "→ Bundling the pixel font..."
mkdir -p src/fonts
for w in 400 500 600 700; do
  cp "node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-$w-normal.woff2" src/fonts/ 2>/dev/null \
    || echo "  (couldn't find weight $w — the app will fall back to another font)"
done

echo "→ Compiling (grab a snack)..."
if ! npx tauri build --bundles app; then
  echo
  echo "❌ Build failed. Tell Claude: \"read build-log.txt in the desk-pet folder\" and it'll fix it."
  pause; exit 1
fi

APP="src-tauri/target/release/bundle/macos/Desk Pet.app"
if [ ! -d "$APP" ]; then
  echo "❌ Couldn't find the built app. Tell Claude to read build-log.txt."
  pause; exit 1
fi

# 4b. Sign with a stable local certificate so macOS remembers your permissions
#     (Accessibility / Screen Recording) between updates.
IDENT="Desk Pet Local Signing"
KC="$HOME/Library/Keychains/login.keychain-db"
FIRST_SIGN=""
if ! security find-certificate -c "$IDENT" "$KC" >/dev/null 2>&1; then
  echo "→ Creating a local signing certificate (one time only)..."
  T=$(mktemp -d)
  cat > "$T/cfg" <<'CFG'
[req]
distinguished_name=dn
prompt=no
[dn]
CN=Desk Pet Local Signing
[ext]
basicConstraints=critical,CA:false
keyUsage=critical,digitalSignature
extendedKeyUsage=critical,codeSigning
CFG
  /usr/bin/openssl req -x509 -newkey rsa:2048 -nodes -keyout "$T/k.pem" -out "$T/c.pem" -days 3650 -config "$T/cfg" -extensions ext >/dev/null 2>&1 \
    && /usr/bin/openssl pkcs12 -export -inkey "$T/k.pem" -in "$T/c.pem" -out "$T/i.p12" -passout pass:deskpet -name "$IDENT" >/dev/null 2>&1 \
    && security import "$T/i.p12" -k "$KC" -P deskpet -T /usr/bin/codesign >/dev/null 2>&1 \
    && FIRST_SIGN=1
  rm -rf "$T"
fi
if codesign --force --deep --sign "$IDENT" "$APP" >/dev/null 2>&1; then
  echo "✓ Signed with your local certificate (permissions now stick between updates)"
  if [ -n "$FIRST_SIGN" ]; then
    tccutil reset Accessibility com.deskpet.app >/dev/null 2>&1
    tccutil reset ScreenCapture com.deskpet.app >/dev/null 2>&1
    echo "  One last time: turn Accessibility / Screen Recording back on from the pet's Settings."
  fi
else
  echo "  (Couldn't sign with a local certificate. macOS may ask for permissions again after updates.)"
fi

# 5. Install + launch
osascript -e 'quit app "Desk Pet"' >/dev/null 2>&1
sleep 1
pkill -f "Desk Pet.app/Contents/MacOS" >/dev/null 2>&1
sleep 0.5
rm -rf "/Applications/Desk Pet.app"
cp -R "$APP" /Applications/ && echo "✓ Installed to /Applications/Desk Pet.app"
SIZE=$(du -sh "/Applications/Desk Pet.app" | cut -f1)
echo "  App size: $SIZE"
open "/Applications/Desk Pet.app"

echo
echo "🎉 BUILD OK — your pet is on screen."
echo "Right-click the pet (or use the menu-bar icon) → Settings to pick a pet, turn on"
echo "Open at login, and more."
echo
echo "You can close this window."
exit 0
