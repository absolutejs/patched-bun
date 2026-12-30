#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/.." && pwd)
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -r "$repo"/{VERSION,scripts,patches} "$tmp/"
export PATCHED_BUN_SOURCE="$tmp/source"
. "$tmp/scripts/env.sh"
. "$ROOT/scripts/build-state.sh"
dist="$SOURCE_DIR/build/dist"
dir="$SOURCE_DIR/build/linux-x64"
mkdir -p "$dir" "$dist"
stale() {
  if current_build linux-x64 2>/dev/null; then echo "accepted stale $1"; exit 1; fi
}
echo "$PATCHED_VERSION" > "$dir/absolute-version"
echo main > "$dist/bun-linux-x64.zip"
echo profile > "$dist/bun-linux-x64-profile.zip"
stale version
build_state linux-x64 > "$dir/absolute-build"
current_build linux-x64
sed -i 's/--trimmable=on/--trimmable=off/' "$ROOT/scripts/build.sh"
stale flags
cp "$repo/scripts/build.sh" "$ROOT/scripts/build.sh"
current_build linux-x64
echo changed >> "$dist/bun-linux-x64.zip"
stale main
echo main > "$dist/bun-linux-x64.zip"
current_build linux-x64
echo changed >> "$dist/bun-linux-x64-profile.zip"
stale profile
rm "$dist/bun-linux-x64-profile.zip"
stale missing
echo "Build state checks passed"
