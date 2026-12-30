# setup.sh

Builds Graft once for the platform it runs on and puts the app in the run directory, so every smoke test starts the same build. When the build fails, no smoke test runs.

## How it is invoked

`smk` runs it before the smoke tests, with the `SMK_` variables set.

## Arguments

It takes no arguments. `ZIGGY_SMOKE_BUILD` names a directory the platform's build script already built the app into, to use in place of a new build: `bin/graft` (Linux, `--prefix`), `graft/graft.exe` (Windows, `--prefix`) or `xcode/Build/Products/Release/Graft.app` (macOS, `--build-dir <dir>/xcode`).
