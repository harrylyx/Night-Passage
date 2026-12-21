#!/bin/bash
# macOS, Godot 4.6.3 with matching templates and Xcode command line tools.
set -euo pipefail
cd "$(dirname "$0")/../.."
GD="${GD:-/Applications/Godot.app/Contents/MacOS/Godot}"
OUT="${OUT:-$PWD/build/godot}"
editions=(formal)
if [[ $# == 1 && "$1" == --all ]]; then
  editions+=(developer)
elif [[ $# != 0 ]]; then
  echo "Usage: bash tools/godot/build.sh [--all]" >&2
  exit 2
fi
work=$(mktemp -d "${TMPDIR:-/tmp}/night-passage.XXXXXXXX")
trap 'rm -rf "$work"' EXIT
node tools/godot/assets.cjs
node --test tests/engine.cjs tests/godot.cjs tests/editions.cjs
"$GD" --headless --log-file "$work/import.log" --path godot --import
clang -O2 -fobjc-arc -arch arm64 -arch x86_64 -framework Foundation -framework JavaScriptCore tools/godot/host.m -o "$work/night-rules"
products=()
for edition in "${editions[@]}"; do
  if [[ "$edition" == formal ]]; then
    title="夜航牌局"; mp="macOS"; wp="Web"; folder="web"
  else
    title="夜航牌局开发者版"; mp="macOS Developer"; wp="Web Developer"; folder="web-developer"
  fi
  app="$work/$title.app"
  "$GD" --headless --log-file "$work/mac-$edition.log" --path godot --export-release "$mp" "$app"
  bin="$app/Contents/MacOS"
  exe=$(/usr/libexec/PlistBuddy -c 'Print CFBundleExecutable' "$app/Contents/Info.plist")
  ditto "$work/night-rules" "$bin/night-rules"
  cp godot/CREDITS.txt godot/fonts/OFL-*.txt "$app/Contents/Resources/"
  codesign --force --sign - --timestamp=none "$bin/night-rules"
  codesign --force --sign - --timestamp=none "$app"
  codesign --verify --deep --strict "$app"
  log="$work/test-$edition.log"
  "$bin/$exe" --headless --log-file "$log" --fixed-fps 60 --quit-after 1600 -- --smoke
  grep -q 'PASS Godot' "$log"
  if grep -q '^SCRIPT ERROR:' "$log"; then exit 1; fi
  products+=("$title.app")
  if [[ $# == 0 ]]; then continue; fi
  mkdir -p "$work/$folder"
  "$GD" --headless --log-file "$work/web-$edition.log" --path godot --export-release "$wp" "$work/$folder/index.html"
  if [[ "$edition" == developer ]]; then
    sed -i '' 's/<title>夜航牌局<\/title>/<title>夜航牌局 · 开发者版<\/title>/' "$work/$folder/index.html"
  fi
  cp godot/CREDITS.txt godot/fonts/OFL-*.txt "$work/$folder/"
  products+=("$folder")
done

# Publish only validated products. No build logs or dated copies in the output directory.
mkdir -p "$OUT"
for product in "${products[@]}"; do
  if [[ -L "$OUT/$product" ]]; then
    echo "Refusing to replace a symbolic link: $OUT/$product" >&2
    exit 1
  fi
  rsync -a --delete "$work/$product/" "$OUT/$product/"
  echo "$OUT/$product"
done
