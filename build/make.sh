#!/bin/sh
# Builds the Windows app and its installer on any computer: npm ci, then sh build/make.sh
set -e
cd "$(dirname "$0")/.."
node build/lists.js
sh build/clip/make.sh "$PWD/build/bin"
sh build/edge/make.sh "$PWD/build/bin"
sh build/cover/make.sh "$PWD/build/bin"
sh build/setup/make.sh
VERSION=$(node -p "require('./package.json').version")
SAID=$(node -p "require('./src/main/version').said(require('./package.json').version)") # what people read
rm -rf dist
npx electron-builder --win dir --x64 --publish never
if command -v makensis >/dev/null; then MAKE=makensis; else
  NSIS=$(ls -d "$HOME"/.cache/electron-builder/nsis-3*/nsis-3* | head -1)
  MAKE="$NSIS/linux/makensis"; [ "$(uname)" = Darwin ] && MAKE="$NSIS/mac/makensis"
  chmod +x "$MAKE"
  export NSISDIR="$NSIS"
fi
"$MAKE" -V2 -DVERSION="$VERSION" -DSAID="$SAID" -DNUMBERS="${VERSION%%-*}" -DFROM="$PWD/dist/win-unpacked" -DBYTES="$(find dist/win-unpacked -type f -exec cat {} + | wc -c | tr -d " ")" -DOUT="$PWD/dist/Hummingbird-Browser-Setup-$VERSION.exe" build/installer.nsi
ls -la dist
