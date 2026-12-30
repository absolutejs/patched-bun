# AbsoluteJS patched Bun

Bun 1.5.0 plus four changes AbsoluteJS needs and upstream has not shipped, one patch file each in
[`patches/`](patches). Everything else is stock Bun 1.5.0; [Differences from stock Bun](#differences-from-stock-bun-150)
lists every behavior that changes.

1. **`reactFastRefresh` on `new Bun.Transpiler()`** ([oven-sh/bun#32919](https://github.com/oven-sh/bun/issues/32919),
   fix from the closed [oven-sh/bun#32951](https://github.com/oven-sh/bun/pull/32951)). Without it,
   React edits in `absolute dev` fall back to a full page reload and lose component state, because
   `Bun.Transpiler` never injects the `$RefreshReg$` / `$RefreshSig$` calls React Fast Refresh needs.
2. **`lockdown()` in `bun:jsc`** (since `1.4.4+absolute.2`). Inside a Worker it removes the `Bun`
   global and `ShadowRealm` and makes every later `import()` reject. Stock Bun gives sandboxed
   code in a Worker two ways back to host authority that JavaScript cannot close: `Bun` is
   non-configurable on every Worker global (indirect eval and the `Function` constructor reach it),
   and `import("node:child_process")` or `import("bun:ffi")` loads any module.
   `@absolutejs/isolated-jsc` calls it after hardening a Worker-backend isolate. Outside a Worker it
   throws.
3. **`sourcemap` on `new Bun.Transpiler()`** (since `1.4.5+absolute.1`;
   [oven-sh/bun#30538](https://github.com/oven-sh/bun/issues/30538), closed as not planned, patch
   from the unmerged [oven-sh/bun#30540](https://github.com/oven-sh/bun/pull/30540) rebased onto
   1.5.0). Stock Bun accepts the option and ignores it, so `transformSync` can never return a source
   map. AbsoluteJS transpiles each Angular file with `Bun.Transpiler`, because `Bun.build` ignores
   `experimentalDecorators` / `emitDecoratorMetadata` and is about 100 times slower per file; without
   a map, server stack traces point at the generated `.js` instead of the `.ts` you wrote.

4. **Monotonic `fs.watch` duplicate suppression** (since `1.4.5+absolute.2`;
   [oven-sh/bun#50166](https://github.com/oven-sh/bun/issues/50166)). POSIX file watchers
   used wall-clock milliseconds for their one-millisecond duplicate window. A backward clock
   adjustment suppressed real edits to the same path, permanently losing the update unless another
   edit arrived. The patch uses real monotonic time, preserving the duplicate window and distinct
   path/event delivery. The patch changes only the POSIX watcher.

## Differences from stock Bun 1.5.0

Besides the watcher correction below, code that does not use the three transpiler/sandbox
options behaves as on stock Bun 1.5.0.

| What you call | Stock Bun 1.5.0 | This build | Patch |
|---|---|---|---|
| `new Bun.Transpiler({ reactFastRefresh: true })` | option ignored; no `$RefreshReg$` / `$RefreshSig$` calls | calls are emitted, as `Bun.build` does | 0001 |
| POSIX `fs.watch` during a backward wall-clock adjustment | real edits can be discarded | real edits still emit; exact duplicates within 1 ms remain suppressed | 0004 |
| `lockdown` from `bun:jsc` | export does not exist | inside a Worker: removes `Bun` and `ShadowRealm`, later `import()` rejects; outside a Worker: throws | 0002 |
| `new Bun.Transpiler({ sourcemap: "inline" })` or `true` | option ignored; plain string | string ending in a `//# sourceMappingURL=data:application/json;base64,...` comment | 0003 |
| `new Bun.Transpiler({ sourcemap: "external" })` | option ignored; plain string | `{ code, map }`; `map` is the v3 source map as JSON text | 0003 |
| `new Bun.Transpiler({ sourcemap: "linked" })` | option ignored; plain string | `{ code, map }`; `code` also ends in a `//# sourceMappingURL=<name>.map` comment | 0003 |
| `sourcemap` unset, `false` or `"none"` | plain string | plain string, same bytes | 0003 |

The third patch is the only one that changes what an existing call returns: code that already
passed `sourcemap: "external"` or `"linked"` to `Bun.Transpiler` got a string on stock Bun and gets
an object here. `transform` (async) follows the same rules as `transformSync`. Because stock Bun
accepts the option silently, test for support by behavior (transform a line with
`sourcemap: "inline"` and look for `sourceMappingURL=`), not by whether the option is accepted.

The tagged template Unicode fix ([oven-sh/bun#8745](https://github.com/oven-sh/bun/issues/8745))
is included upstream.

## What is in this repo

Only the patches and the scripts that build and release it. Bun's source is fetched at the pinned
commit ([`VERSION`](VERSION)) into `~/.cache/patched-bun/`, outside this repo, and the patches are
applied fresh on every build. Binaries are attached to this repo's GitHub releases.

## Platforms

Every platform Bun's own release ships, built the way Bun builds them: all cross-compiled from one
Linux machine (Bun's release host does the same, see `.buildkite/ci.mjs` `buildPlatforms`), release
build type, LTO where Bun enables it, x64 targeting the nehalem baseline, same zip names and layout.

| Zip | | Zip | |
|---|---|---|---|
| `bun-linux-x64` | glibc | `bun-darwin-aarch64` | Apple Silicon |
| `bun-linux-aarch64` | glibc | `bun-darwin-x64` | Intel Mac |
| `bun-linux-x64-musl` | Alpine | `bun-windows-x64` | |
| `bun-linux-aarch64-musl` | Alpine | `bun-windows-aarch64` | |
| `bun-linux-x64-android` | | `bun-freebsd-x64` | |
| `bun-linux-aarch64-android` | | `bun-freebsd-aarch64` | |

Each also has a `-profile` zip (unstripped binary with symbols), as Bun's release does.

Differences from Bun's official binaries: macOS builds carry the build's ad-hoc signature (with
Bun's JIT entitlements) rather than a Developer ID signature, and Windows builds are not
Authenticode-signed. Both run normally when installed by the AbsoluteJS CLI or PAAS; a browser
download may show a Gatekeeper or SmartScreen prompt. Bun's link-order file (a small startup
optimization traced in Bun's CI) is not used.

## Who uses it

- **AbsoluteJS CLI**: on stock Bun, `absolute dev` offers to install the release for your platform
  into its own cache (Install now / Ask later / Don't ask again). Your `bun` on PATH is never
  touched; the CLI runs the dev server on the patched binary once it is installed.
- **PAAS images** (Studio, control plane): install the linux release, checked against
  `SHASUMS256.txt`.

## Build and release (from a Linux x64 machine, no CI)

```bash
sudo scripts/setup-cross.sh   # once: macOS SDK, Windows sysroot, glibc/musl/Android sysroots
scripts/preflight.sh          # toolchain, memory and disk check
scripts/build.sh              # every target; TARGETS="linux-x64 darwin-aarch64" for a subset
scripts/verify.sh             # formats, React refresh, lockdown and source map behavior (native, and Docker for musl/arm64), checksums
scripts/release.sh            # push this repo, GitHub release with every zip + SHASUMS256.txt
```

The release build passes `--trimmable=on` to Bun's build system. This supplies
the table Bun uses for ordinary standalone builds and for explicit `--trim`.
Applications still choose whether to enable experimental API trimming.

Use `RESUME=1` to reuse complete targets. The local `absolute-build` record
checks the target, pinned source, version, patch and recipe files, and both
archive hashes. Old version-only markers cannot skip a build. After a toolchain
or SDK change, rebuild without resume. The release script rejects stale records.
These records are cache checks. The release signature covers the archive hashes.

On Windows x64, run `./scripts/verify-windows.ps1 -Archive path/to/bun-windows-x64.zip` in PowerShell with the matching checksum list beside the archive. This runs the patched executable on Windows and exercises worker lockdown, Fast Refresh, source maps, IPC, file watching and the four compiler smoke tests. Use trusted local outputs or authenticate the checksum list first.

The first FreeBSD build downloads the 14.4 base archive per architecture, checks the SHA-256 pinned by Bun and caches the extracted sysroot under the user cache directory. Linux x64 verification includes JIT, standalone and trimmed AOT, and a separate AOT program executed by the matching runtime.

## When upstream ships the fixes

Drop a patch once Bun ships its equivalent; stop releasing this when all four are upstream. For the
refresh fix, search AbsoluteJS for `BUN-REACT-REFRESH-LEGACY` and remove every marked block, then
raise `engines.bun` to the first Bun release that contains it. For `lockdown()`, isolated-jsc
detects it at runtime, so only its docs and the `requireLockdown` error message need updating.
For the source map option, AbsoluteJS also detects it at runtime and keeps its old output on a
Bun without it; search AbsoluteJS for `BUN-TRANSPILER-SOURCEMAP-LEGACY` to remove the fallback.

## Build identity

This branch targets `1.5.0+absolute.1` (`bun-v1.5.0+absolute.1`). `bun -v`,
`bun --version`, and `Bun.version` embed that identity in the executable.
`bun --revision` appends the upstream commit within the build metadata.
The numeric upstream version remains unchanged for compatibility. Use BVM
0.1.5 or later to install the new labels; legacy releases remain supported.

`source.sh` stamps the version from `VERSION` after applying patches. Resume
builds only reuse artifacts stamped for the same release. Verification checks
the identity as well as React Fast Refresh, lockdown and source map behavior. Existing binaries are
unchanged until a new build is explicitly built and installed.

Clock regression verification: `scripts/verify-fs-watch-clock.sh /absolute/path/to/bun`
compiles a Linux-only test interposer and moves only that child process's wall clock forward and
backward. It does not change the machine clock. `1.4.5+absolute.1` fails the backward-step case;
the released `1.4.5+absolute.2` linux-x64 binary passes it, and `verify.sh` runs it before every
release. On that binary Bun's `fs.watch` suite gives the same results as stock Bun 1.4.5
(66 pass, 0 fail).
