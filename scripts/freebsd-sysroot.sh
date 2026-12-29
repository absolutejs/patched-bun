#!/usr/bin/env bash
# Matches pins.freebsd in Bun 1.5 scripts/build/ci-images/spec.ts.
set -euo pipefail
case "${1:-}" in
  x64) arch=amd64; digest=769f60a6eea2938ad6b7943cfbcc17dfaf7d1f7ba59a32b869a00349302df853 ;;
  aarch64) arch=arm64; digest=c456bf75ee3d0b4da0b0b527402b0a9e61497f02756b2cc5801b51e80b3f90c4 ;;
  *) echo 'Expected x64 or aarch64' >&2; exit 1 ;;
esac
root="${XDG_CACHE_HOME:-$HOME/.cache}/patched-bun/freebsd-14.4-$arch"
if [[ ! -f "$root/.verified-$digest" ]]; then
  tmp=$(mktemp -d /tmp/patched-bun-freebsd.XXXXXXXX)
  trap 'rm -rf "$tmp"' EXIT
  path="$arch/14.4-RELEASE/base.txz"
  curl --fail --location --retry 2 "https://download.freebsd.org/releases/$path" -o "$tmp/base.txz" ||
    curl --fail --location "https://archive.freebsd.org/old-releases/$path" -o "$tmp/base.txz"
  echo "$digest  $tmp/base.txz" | sha256sum --check >&2
  mkdir -p "$root"
  tar -C "$root" -xJf "$tmp/base.txz" ./usr/include ./usr/lib ./lib
  touch "$root/.verified-$digest"
fi
printf '%s\n' "$root"
