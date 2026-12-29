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

See the [compatibility follow-up](compatibility.md) for the later service, worker, browser and checker results.
