#!/usr/bin/env bash
# Process-local clock fault injection; never changes the host's clock.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BINARY="${1:?Usage: verify-fs-watch-clock.sh /absolute/path/to/bun}"
[ "$(uname -s)" = Linux ] || { echo 'Clock injection requires Linux'; exit 1; }
PRIVATE="$(mktemp -d)"
trap 'rm -rf "$PRIVATE"' EXIT
cc -shared -fPIC -O2 -Wall -Werror "$ROOT/scripts/fixtures/fs-watch-clock.c" -ldl -o "$PRIVATE/clock.so"
printf '0' > "$PRIVATE/offset"
HMR_CLOCK_OFFSET_FILE="$PRIVATE/offset" LD_PRELOAD="$PRIVATE/clock.so" "$BINARY" "$ROOT/scripts/fixtures/fs-watch-clock.mjs"
