# lib/smoker-environment.sh

Sets the `ZIGGY_` variables the smoke test libraries and tests read, from the `SMK_` variables `smk` gives each script. The performance tests use the same libraries without `smk` and set these variables in `perf-tests/run.sh`.

| Variable | Value |
| --- | --- |
| `ZIGGY_SMOKE_DIR` | The `smoke-tests/` directory. |
| `ZIGGY_SMOKE_APP_DIR` | The project directory. |
| `ZIGGY_SMOKE_PLATFORM` | `linux`, `macos` or `windows`, from `uname`. |
| `ZIGGY_SMOKE_RUN_DIR` | The directory `setup.sh` puts the built app in. |
| `ZIGGY_TEST_DIR` | The test's own directory. Set only in a test. |
| `ZIGGY_THEME` | The theme the app starts in: `light` unless it is already set. |

## How it is invoked

`setup.sh` and `lib/common.sh` source it:

```bash
source "$SMK_SUITE_DIR/lib/smoker-environment.sh"
```

## Arguments

It takes no arguments.
