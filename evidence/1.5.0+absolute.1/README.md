# Local x64 candidate

The detached Ed25519 signature covers the complete text record, including
the artifact hashes. Use the trusted public key from BVM. Verify each
archive separately against the signed hash. This record covers two targets
and cannot serve as a release manifest.

From this directory, set BVM to a trusted checkout and DIST to the archive
directory, then run the following commands in Bash.

```bash
set -eo pipefail
{ printf 302a300506032b6570032100; cat "$BVM/keys/absolutejs-release-ed25519.pub.hex"; } |
  xxd -r -p | openssl pkeyutl -verify -pubin -inkey /dev/stdin -keyform DER -rawin \
    -in x64.txt -sigfile <(base64 -d x64.txt.sig)
tail -4 x64.txt | (cd "$DIST" && sha256sum -c -)
```

## Linux x64 rebuild with trim support

Use `linux-x64-trimmable.txt` and its matching signature for the rebuilt
Linux candidate. Substitute that filename for `x64.txt` in both commands
above and use `tail -2` for its two archive hashes. The earlier record
remains for comparison. Its Windows build predates the new configuration.
Do not mix archives from the two runs for release.

## Windows x64 rebuild with trim support

Use `windows-x64-trimmable.txt` and its matching signature with the same
two-archive verification procedure. The Windows and Linux rebuilds use
the same patched source tree. The earlier x64 record is historical.

See the [compatibility follow-up](compatibility.md) for service, worker,
browser and checker results on the earlier candidates.

## Release verification

[The signed release record](release.txt) binds all 24 archives to the
patched source tree, build identities and validation scope. Use the
commands above with `release.txt`, `release.txt.sig` and `tail -24`.
The earlier candidate records remain for provenance.

The [Windows Vue checks](https://github.com/absolutejs/vue-check/tree/70bafad54bae05c9bff319ccd1f3fb0ab5f30043/bench/results/patched-1.5-windows)
compare diagnostic output and exit codes from both runtimes.
