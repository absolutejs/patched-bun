# Included by build and verification. Hash relative paths so the checkout may move.
build_identity() (
  cd "$ROOT" || exit 1
  {
    printf '%s\n' "$UPSTREAM_COMMIT" "$PATCHED_VERSION" "$1"
    sha256sum VERSION patches/*.patch scripts/{build,build-state,source,env,freebsd-sysroot}.sh scripts/stamp-version.ts || exit 1
  } | sha256sum | cut -d' ' -f1
)

build_state() {
  build_identity "$1" || return 1
  (cd "$SOURCE_DIR/build/dist" && sha256sum "bun-$1.zip" "bun-$1-profile.zip")
}

current_build() {
  local state
  state=$(build_state "$1") || return 1
  [[ -f "$SOURCE_DIR/build/$1/absolute-build" ]] &&
    [[ $(cat "$SOURCE_DIR/build/$1/absolute-build") == "$state" ]]
}
