**New in `1.4.5+absolute.2`: file watching survives backward clock corrections.**
Tracked upstream as [oven-sh/bun#50166](https://github.com/oven-sh/bun/issues/50166).
POSIX `fs.watch` deduplicated events using wall-clock elapsed time. A backward
adjustment made a real change look like a duplicate and silently dropped it.
The watcher now uses real monotonic time; the one-millisecond duplicate window
and distinct path/event delivery remain intact. Regression tests shift only
the test process's wall clock, not the host clock. Windows already uses libuv's
monotonic loop clock and is unchanged.

Bun 1.4.5 with four changes AbsoluteJS needs and upstream has not shipped. Everything else is
stock Bun 1.4.5 (oven-sh/bun@a7733435).

**Base moved from Bun 1.4.4 to 1.4.5.** Bun 1.4.5 is a security release: it updates lsquic,
c-ares, SQLite, llhttp, BoringSSL, zlib and zstd. This build has all of it. None of it touches
the code the patches change.

**Since `1.4.5+absolute.1`: `sourcemap` on `new Bun.Transpiler()`.** Stock Bun accepts the option
and ignores it. Here:

- `sourcemap: "inline"` or `true`: `transformSync` / `transform` return the code as a string with
  a `//# sourceMappingURL=data:application/json;base64,...` comment appended.
- `sourcemap: "external"`: they return `{ code, map }`, where `map` is the v3 source map as JSON
  text and `code` has no comment.
- `sourcemap: "linked"`: they return `{ code, map }`, and `code` ends in a
  `//# sourceMappingURL=<name>.map` comment.
- unset, `false` or `"none"`: a plain string, the same bytes as before.

This is the one change that alters what an existing call returns: `"external"` and `"linked"`
returned a string on stock Bun and return an object here. The patch is upstream's unmerged
[oven-sh/bun#30540](https://github.com/oven-sh/bun/pull/30540) rebased onto 1.4.5, for
[oven-sh/bun#30538](https://github.com/oven-sh/bun/issues/30538) (closed as not planned).
AbsoluteJS uses it to make server stack traces from Angular pages point at the `.ts` source.

**Carried over, unchanged:**

- `reactFastRefresh` on `new Bun.Transpiler()`, the fix for
  [oven-sh/bun#32919](https://github.com/oven-sh/bun/issues/32919) from the closed
  [oven-sh/bun#32951](https://github.com/oven-sh/bun/pull/32951). Stock Bun 1.4.5 still ignores
  the option.
- `lockdown()` in `bun:jsc` (since `1.4.4+absolute.2`): inside a Worker it removes the `Bun`
  global and `ShadowRealm` and makes every later `import()` reject; outside a Worker it throws.

**Not fixed here:** raw strings of a tagged template or `String.raw` with non-ASCII text still
carry escapes ([oven-sh/bun#8745](https://github.com/oven-sh/bun/issues/8745)), as on stock Bun
1.4.5. Upstream fixed it for Bun 1.4.6.

Built for every platform Bun's release ships, the way Bun builds them: cross-compiled from one
Linux machine, release build, LTO where Bun enables it, nehalem baseline on x64, same zip names
and layout. Each zip has a `-profile` companion with the unstripped binary and symbols.

- macOS: `bun-darwin-aarch64`, `bun-darwin-x64`
- Windows: `bun-windows-x64`, `bun-windows-aarch64`
- Linux (glibc): `bun-linux-x64`, `bun-linux-aarch64`
- Linux (musl, Alpine; needs `libgcc libstdc++`, as stock Bun does): `bun-linux-x64-musl`, `bun-linux-aarch64-musl`
- Android: `bun-linux-x64-android`, `bun-linux-aarch64-android`
- FreeBSD: `bun-freebsd-x64`, `bun-freebsd-aarch64`

Verified before release: every binary has the right format for its platform; React Fast Refresh,
lockdown and the source map option behave correctly on linux x64, x64 musl, arm64 and arm64 musl;
Bun's transpiler suite and lockdown tests pass; the `fs.watch` clock test passes on linux x64; Bun's `bun:jsc`, Worker and `fs.watch` suites fail
the same tests as stock Bun 1.4.5 and no others; checksums in `SHASUMS256.txt`.

The AbsoluteJS CLI installs the right one for you; you do not need to download it by hand. macOS
binaries carry the build's ad-hoc signature (with Bun's JIT entitlements), not a Developer ID
signature, and Windows binaries are not Authenticode-signed, so a browser download may show a
Gatekeeper or SmartScreen prompt. Verify a manual download with `sha256sum -c SHASUMS256.txt`.

Build identity: `bun -v` and `Bun.version` report `1.4.5+absolute.2`. Install with BVM 0.1.5 or
later. The `+absolute.2` suffix is SemVer build metadata, preserving upstream version precedence.
