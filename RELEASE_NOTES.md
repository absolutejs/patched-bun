# Bun 1.5.0+absolute.1

Based on [Bun 1.5.0](https://github.com/oven-sh/bun/commit/9749a871ac9f4fec0bc51eea60116890314e5e37).
The four existing [AbsoluteJS patches](README.md#differences-from-stock-bun-150)
carry forward from 1.4.5+absolute.2.

- React Fast Refresh registration remains opt-in on Bun.Transpiler. When
  requesting React Fast Refresh in Bun.build, set development to true.
- Worker lockdown continues to restrict dynamic imports and remove runtime
  globals. Calling lockdown outside a Worker throws.
- The transpiler supports inline, external and linked source maps. External
  and linked modes return an object with code and map fields.
- POSIX file watchers use monotonic time for duplicate suppression.

Builds follow upstream release LTO settings across the twelve targets.
FreeBSD cross-builds use the 14.4 sysroots. Verify the signed checksums
before installation. macOS builds use ad hoc signatures and Windows
builds have no Authenticode signature.

For rollback, select the previous signed 1.4.5+absolute.2 runtime and
restore applications built with that version. Keep runtime-free AOT
programs paired with the exact runtime that compiled them.

## Validation

This build includes the trim tables used by `bun build --compile --aot --trim`.
Native Windows x64 and Linux x64 passed the compile, bundler and test
runner checks. Linux x64 musl ran in Alpine. Both Linux ARM64 variants
passed behavior checks under QEMU. macOS, Android, FreeBSD and Windows
ARM64 received format and version checks only.

The [signed build record](https://github.com/absolutejs/patched-bun/blob/bun-v1.5.0%2Babsolute.1/evidence/1.5.0%2Babsolute.1/release.txt)
lists all archive hashes. Use BVM 0.1.5 or later for this release label.
