#!/usr/bin/env bash
set -e

VERSION=$(node -p "require('./package.json').version")

APK_PATH=$(find src-tauri/gen/android -iname "*release*.apk" | head -1)

if [ -z "$APK_PATH" ]; then
  echo "No APK found — did the build run first?"
  exit 1
fi

mkdir -p dist
DEST="dist/pokeatlas-${VERSION}.apk"
cp "$APK_PATH" "$DEST"

ABS_DEST="$(cd dist && pwd)/pokeatlas-${VERSION}.apk"

GREEN='\033[0;32m'
NC='\033[0m' # reset

echo -e "    ${GREEN}Finished${NC} Copied 1 APK at:"
echo -e "\t$ABS_DEST"