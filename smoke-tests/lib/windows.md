# lib/windows.sh

The Windows platform library of Graft's smoke tests, run under Git Bash. `setup.sh` and `common.sh` source it when the platform is `windows`, `setup.sh` calls it to put the app in place and `common.sh` to start and stop it. The app opens a normal window on the session's desktop.

- `windows_native_path <path>`: prints the path in the form a native Windows program reads (`D:/a/...`), or the path unchanged where `cygpath` is missing.
- `ziggy_platform_prepare <run dir>`: builds the app with `bun run build:windows` into the run directory, or takes the build in `ZIGGY_SMOKE_BUILD` when that is set, and copies it into the run directory.
- `ziggy_platform_start <test dir>`: starts `graft.exe` in a process group of its own, with `LOCALAPPDATA` in the test directory so the app's data and WebView2's profile belong to the test, and with its config and state in the test directory. It passes `--remote-control` when `ZIGGY_REMOTE_CONTROL` is set, `--theme` when `ZIGGY_THEME` is set and sets the app's `PATH` to `ZIGGY_APP_PATH` when that is set.
- `ziggy_platform_stop <test dir> [keep-device]`: stops the app's Windows process and everything it started, then waits until the app and the test's WebView2 processes have ended. `smk` fails a test that leaves a process running, and WebView2 can outlive the app.
- `ziggy_platform_data_dir <test dir>`: prints the directory the app keeps its data in.
- `ziggy_platform_wait_exit <test dir> <seconds>`: waits until the app's process group has ended, and returns 1 when it is still running after the seconds.
- `ziggy_platform_is_running <test dir>` and `ziggy_platform_process_alive <test dir>`: succeed while the app's process group is running.
- `ziggy_platform_devtools_visible <test dir> <area before>`: succeeds when the developer tools window is open, found by its title among the WebView2 processes' windows.
- `ziggy_platform_leave_app <test dir>`: closes the window through the menu.

## How it is invoked

`setup.sh` and `common.sh` source it:

```bash
source "$ZIGGY_SMOKE_DIR/lib/$ZIGGY_SMOKE_PLATFORM.sh"
```

## Arguments

It takes no arguments. It reads `ZIGGY_SMOKE_APP_DIR`, `ZIGGY_SMOKE_RUN_DIR` and `ZIGGY_SMOKE_BUILD` from the environment `smoker-environment.sh` sets, and `ZIGGY_REMOTE_CONTROL`, `ZIGGY_THEME` and `ZIGGY_APP_PATH` from `common.sh` and the smoke test.
