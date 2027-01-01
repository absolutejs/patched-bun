# x64 compatibility follow-up, 2026-12-29

These checks used the existing four-patch candidate `1.5.0+absolute.1.9749a871a` identified in [the signed record](x64.txt). The record predates these results and does not sign this report. No new Bun build or patch is required by the findings below.

## Reproduction

Use a verified candidate from the appropriate archive. The Linux and Windows verification scripts now include two offline probes. The bundler probe covers JSX source and development precedence, two plugin namespaces, a nested virtual import and browser CSS targets. The runner probe exercises shell and package script selection, an unsettled top-level await (exit 13), hoisting, isolated modules, fake timers, snapshot comparison and an intentionally failing asynchronous matcher. Both probes passed on Linux and Windows.

Run the optional checks from the repository root. The addon probe installs pinned direct dependencies in a new temporary directory with lifecycle scripts disabled. The services script uses Docker on Linux x64 with an internal network and no exposed ports.

~~~bash
export BUN_BINARY=/absolute/path/to/bun
"$BUN_BINARY" scripts/verify-bundler.mjs
"$BUN_BINARY" scripts/verify-runner.mjs
"$BUN_BINARY" scripts/verify-addons.mjs
bash scripts/verify-services.sh
~~~

- Linux and Windows x64 loaded sharp 0.35.3 and lightningcss 1.33.0. Both generated and decoded a PNG and minified CSS.
- Linux passed certificate-verified TLS, streamed HTTP, WebSocket echo, a PostgreSQL 18 transaction and rollback, and Redis 8 set/get/delete. A loopback HTTP fixture checked S3 request methods, path, signing header presence and body round trip. It does not independently verify the signature or exercise a cloud account.
- JSX precedence depends on the project directory. From the fixture root the explicit import source wins. When the entry is in a different project outside the working directory, its own tsconfig supplied the source in both JSX and TSX probes. Launch builds from the project root and retest any future multi-root bundler before relying on overrides.

## Consumers

| Consumer | Checks on the candidate |
| --- | --- |
| AbsoluteJS 5593e0f8 | Native Windows x64 ran the six-route production smoke test and 15 build tests. Chrome passed Angular localization in dev and production (174 assertions) and five mixed React, Svelte, Vue and HTML island HMR tests (25 assertions). |
| isolated-jsc c03dd56 | Worker backend passed 200 tests. The 19 skipped tests require the optional FFI backend. |
| sync 74619ac | 46 passed, one FFI skip in sandboxedMutation, browserEntries and mutationRetry. |
| ai 2a04c6c | 18 of 19 initially passed. A short loop measured zero thread CPU time. See the repeat checks below. |
| angular-check 0345652 | Four cache tests and type checking passed. Angular 22.2.6 and TypeScript 6.0.3 matched ngc output and exit status using both Node 26.15.1 and Bun workers on a clean template, a TS2339 error, a repeated error and a repair. |

Windows used the Linux-packaged dist with the Windows frozen install and a package junction to the checkout. The temporary browser fixtures linked that node_modules directory as a junction, used taskkill on the test process tree in place of POSIX cleanup and launched Playwright with the Chrome channel. No assertion changes. The full browser suite was run only on Linux. The Windows run logged a path warning during Angular startup. Both localized modes served and hydrated successfully.

## Worker telemetry

A raw worker reproduced zero from bun:jsc heapSize() on patched 1.4.5, stock 1.5 and patched 1.5. A second cheap read could also return zero. Bun's heapStats() collects when the estimate is zero. [isolated-jsc 3162d1e](https://github.com/absolutejs/isolated-jsc/commit/3162d1e) uses that fallback for the watchdog, explicit reads and execution metrics after measuring CPU time. The updated package passed its full package check with 201 worker tests and the same 19 skips.

[AI e3286d5](https://github.com/absolutejs/ai/commit/e3286d5) increases the arithmetic workload to 25 million iterations and checks the result. Both positive telemetry assertions remain. The package passed its pinned dependency suite once, but isolated-jsc 0.15.2 can still report zero heap bytes. With the local worker fix, codeModeTool and codeExecutionTool passed all 19 tests and 32 further telemetry repetitions on each of the three runtimes. Adopt the fixed worker package when available. Neither package was published.

## Distribution

Keep existing runtime pins and checksums until release verification. The AbsoluteJS runtime selector and patched HMR workflow use the published patched release through BVM. The publishing installer independently checks the release zip digest. Installed binary hashes for glibc and musl deployments are distinct from archive hashes. This check does not cover the ten pending targets, the full Vue benchmark pair, hosted service integrations or full-site AOT.
