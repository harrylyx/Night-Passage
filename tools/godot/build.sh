#!/bin/bash
# macOS • Godot 4.6.3, matching export templates and Xcode CLI tools.
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT="$PWD"
GD="${GD:-/Applications/Godot.app/Contents/MacOS/Godot}"
OUT="${OUT:-$ROOT/build/godot}"
mkdir -p "$OUT"
node tools/godot/assets.cjs
node --test tests/engine.cjs tests/godot.cjs
"$GD" --headless --log-file "$OUT/import.log" --path godot --import
HOST=$(mktemp "$OUT/night-rules.XXXXXX")
trap 'rm -f "$HOST"' EXIT
clang -O2 -fobjc-arc -arch arm64 -arch x86_64 -framework Foundation -framework JavaScriptCore tools/godot/host.m -o "$HOST"
for edition in formal developer; do
  if [[ "$edition" == formal ]]; then
    title="夜航牌局"; mp="macOS"; wp="Web"; folder="web"; suffix=""
  else
    title="夜航牌局开发者版"; mp="macOS Developer"; wp="Web Developer"; folder="web-developer"; suffix="-Developer"
  fi
  APP="$OUT/$title.app"
  mkdir -p "$OUT/$folder"
  "$GD" --headless --log-file "$OUT/macos$suffix.log" --path godot --export-release "$mp" "$APP"
  BIN="$APP/Contents/MacOS"
  EXEC=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$APP/Contents/Info.plist")
  ditto "$HOST" "$BIN/night-rules"
  cp godot/CREDITS.txt godot/fonts/OFL-*.txt "$APP/Contents/Resources/"
  codesign --force --sign - --timestamp=none "$BIN/night-rules"
  codesign --force --sign - --timestamp=none "$APP"
  codesign --verify --deep --strict "$APP"
  "$BIN/$EXEC" --headless --log-file "$OUT/test$suffix.log" --fixed-fps 60 --quit-after 1600 -- --smoke
  grep -q 'PASS Godot' "$OUT/test$suffix.log"
  if grep -q '^SCRIPT ERROR:' "$OUT/test$suffix.log"; then exit 1; fi
  "$GD" --headless --log-file "$OUT/web$suffix.log" --path godot --export-release "$wp" "$OUT/$folder/index.html"
  if [[ "$edition" == developer ]]; then
    sed -i '' 's/<title>夜航牌局<\/title>/<title>夜航牌局 · 开发者版<\/title>/' "$OUT/$folder/index.html"
  fi
  cp godot/CREDITS.txt godot/fonts/OFL-*.txt "$OUT/$folder/"
done
