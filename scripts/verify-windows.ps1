# Run with a local Windows x64 release zip and its adjacent checksum list.
param([Parameter(Mandatory=$true)][string]$Archive)
$ErrorActionPreference = 'Stop'
$zip = Get-Item -LiteralPath $Archive
if ($zip.Name -cne 'bun-windows-x64.zip') { throw 'Expected bun-windows-x64.zip' }
$manifest = Join-Path $zip.DirectoryName 'SHASUMS256.txt'
$hash = (Get-FileHash -LiteralPath $zip.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
if ((Get-Content -LiteralPath $manifest) -cnotcontains "$hash  $($zip.Name)") {
    throw 'Archive checksum mismatch'
}
$previous = $env:PATCHED_VERSION
$dir = Join-Path ([IO.Path]::GetTempPath()) ("patched-bun-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $dir | Out-Null
try {
    $tag = Get-Content (Join-Path $PSScriptRoot '../VERSION') | Where-Object { $_ -match '^RELEASE_TAG=' }
    $env:PATCHED_VERSION = $tag -replace '^RELEASE_TAG=bun-v', ''
    Expand-Archive -LiteralPath $zip.FullName -DestinationPath $dir
    $bin = Join-Path $dir 'bun-windows-x64/bun.exe'
    foreach ($script in 'verify-behavior.mjs', 'verify-compile.mjs', 'verify-bundler.mjs', 'verify-runner.mjs') {
        Copy-Item (Join-Path $PSScriptRoot $script) $dir
        & $bin (Join-Path $dir $script)
        if ($LASTEXITCODE -ne 0) { throw "$script failed ($LASTEXITCODE)" }
    }
} finally {
    $env:PATCHED_VERSION = $previous
    Remove-Item -Recurse -Force -LiteralPath $dir
}
