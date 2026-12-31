#!/usr/bin/env bash

# The Windows platform library of Graft's smoke tests. See common.sh for what it implements.
#
# Run it under Git Bash on Windows. The app opens a normal window on the desktop of the session, so no virtual display is
# needed. Each scenario points LOCALAPPDATA at its own directory, which is where the app keeps its data and WebView2 keeps
# its profile, so two scenarios never share either.

# The file the app's process group is recorded in, per scenario.
WINDOWS_PGID_FILE_NAME="app.pgid"

# The file the app's Windows process id is recorded in, per scenario.
WINDOWS_WINPID_FILE_NAME="app.winpid"

#
# Prints a path in the form a native Windows program understands (D:/a/...), and the path unchanged where there is no
# cygpath (a cross check from Linux).
#
windows_native_path() {
    if command -v cygpath > /dev/null 2>&1; then
        cygpath -m "$1"
    else
        printf '%s\n' "$1"
    fi
}

ziggy_platform_prepare() {
    local run_dir
    run_dir="$(windows_native_path "$1")"
    local build="${ZIGGY_SMOKE_BUILD:-}"
    if [ -z "$build" ]; then
        build="$run_dir/build"
        (cd "$ZIGGY_SMOKE_APP_DIR" && bun run build:windows --prefix "$build") || return 1
    fi
    if [ ! -f "$build/graft/graft.exe" ]; then
        echo "The Windows build $build has no graft/graft.exe." >&2
        return 1
    fi
    mkdir -p "$run_dir/app"
    cp -R "$build/graft/." "$run_dir/app/" || return 1
}

ziggy_platform_start() {
    local test_dir="$1"
    local app="$ZIGGY_SMOKE_RUN_DIR/app/graft.exe"
    local log="$test_dir/app.log"
    rm -f "$test_dir/$WINDOWS_WINPID_FILE_NAME"
    mkdir -p "$test_dir/data"
    # WebView2 refuses to create its controller while the browser process of an earlier run of the app on the same data still holds the
    # user data folder (ERROR_BUSY, HRESULT 0x800700AA), and that process can outlive the app. The browser holds the folder's lockfile
    # open with no sharing and deletes it when it closes, so the folder is free when the lockfile is gone or can be opened. Only this
    # scenario's own folder is looked at: the WebView2 processes of other scenarios and other programs have nothing to do with it.
    local webview_lockfile="$test_dir/data/au.com.codecapers.graft/WebView2/EBWebView/lockfile"
    local webview_waited=0
    while [ -e "$webview_lockfile" ] && ! ( : >> "$webview_lockfile" ) 2>/dev/null; do
        if [ "$webview_waited" -ge 120 ]; then
            echo "The WebView2 user data folder of the last run was still in use 60 seconds after the app was stopped: $webview_lockfile" >&2
            return 1
        fi
        sleep 0.5
        webview_waited=$((webview_waited + 1))
    done
    local pid pgid
    read -r pid pgid < <(launch_in_process_group "$log" env \
        LOCALAPPDATA="$(windows_native_path "$test_dir/data")" \
        GRAFT_CONFIG_DIR="$(windows_native_path "$test_dir/config")" \
        GRAFT_STATE_DIR="$(windows_native_path "$test_dir/state")" \
        ${ZIGGY_APP_PATH:+PATH="$ZIGGY_APP_PATH"} \
        "$app" ${ZIGGY_REMOTE_CONTROL:+--remote-control "$ZIGGY_REMOTE_CONTROL"} ${ZIGGY_THEME:+--theme "$ZIGGY_THEME"}) || return 1
    echo "$pgid" > "$test_dir/$WINDOWS_PGID_FILE_NAME"
    # Windows tools take the Windows pid, which is not the shell's pid of a native program. Until the shell has handed over to the
    # program the shell's pid can still name the launcher, so the Windows pid is read until it names the app's process.
    local waited=0
    until cat "/proc/$pid/winpid" > "$test_dir/$WINDOWS_WINPID_FILE_NAME" 2>/dev/null && windows_app_process_running "$test_dir"; do
        if ! kill -0 "$pid" 2>/dev/null; then
            echo "The app exited as it started. Its log:" >&2
            cat "$log" >&2
            return 1
        fi
        if [ "$waited" -ge 600 ]; then
            echo "Could not find the Windows process of the app (shell pid $pid) within 60 seconds." >&2
            return 1
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

#
# Gives the app's web view the focus, as a click into its window by a user does. The app's focus-window action brings the window
# to the front, and WM_SETFOCUS to the window runs the focus handover into the web view. WebView2 refuses clipboard writes while
# the document does not have focus, and the window is shown before the web view is visible, so that handover can be missed: the
# smoke tests' clicks come from inside the page and never give the document focus themselves.
#
ziggy_platform_focus() {
    local test_dir="$1"
    local winpid_file="$test_dir/$WINDOWS_WINPID_FILE_NAME"
    if [ ! -s "$winpid_file" ]; then
        return 1
    fi
    choose_menu_item focus-window
    powershell -NoProfile -ExecutionPolicy Bypass -File \
        "$(windows_native_path "$(dirname "${BASH_SOURCE[0]}")/windows-focus-web-view.ps1")" \
        "$(cat "$winpid_file")" > /dev/null
}

#
# Succeeds when the app's Windows process, whose Windows pid was recorded when it was started, is still running.
# Usage: windows_app_process_running <test_dir>
#
windows_app_process_running() {
    local winpid_file="$1/$WINDOWS_WINPID_FILE_NAME"
    if [ ! -s "$winpid_file" ]; then
        return 1
    fi
    tasklist //fo csv //nh //fi "PID eq $(cat "$winpid_file")" //fi "IMAGENAME eq graft.exe" | grep -q '"graft.exe"'
}

#
# Prints the Windows pids of the WebView2 processes that use the scenario's user data folder, joined by commas, and an empty line
# when there are none. Usage: windows_webview_pids <test_dir>
#
windows_webview_pids() {
    # The PowerShell text holds no double quotes, which can be lost on the way from Git Bash to a native Windows program.
    WEBVIEW_DATA_DIR="$(windows_native_path "$1/data")" powershell -NoProfile -Command "
        \$ErrorActionPreference = 'Stop'
        \$processes = Get-CimInstance Win32_Process | Where-Object { \$_.Name -eq 'msedgewebview2.exe' }
        \$own = @(\$processes | Where-Object { ([string]\$_.CommandLine).Replace('\\', '/').Contains(\$env:WEBVIEW_DATA_DIR) })
        (\$own | ForEach-Object { \$_.ProcessId }) -join ','
    " | tr -d '\r'
    return "${PIPESTATUS[0]}"
}

#
# Waits until every process in the comma-separated list of Windows pids has ended, and returns non-zero when one is still running
# after 30 seconds. Usage: windows_wait_for_pids_exit <pids>
#
windows_wait_for_pids_exit() {
    # PowerShell exits with 1 when its last command failed, as Get-Process does for a process that has already ended, so the text
    # ends with exit 0.
    powershell -NoProfile -Command "
        foreach (\$id in $1) {
            \$process = Get-Process -Id \$id -ErrorAction SilentlyContinue
            if (\$process -and -not \$process.WaitForExit(30000)) { exit 1 }
        }
        exit 0
    "
}

#
# Stops the app and everything it started. Signalling the process group ends the shell's view of the app at once, but the Windows
# process goes on running, and so do the WebView2 processes it started, which hold the scenario's user data folder. So the app's
# Windows process and its whole tree are ended by the Windows pid recorded when it was started, and the stop waits until it is gone.
# It then waits for the WebView2 processes, which can outlive the app: smk fails a test that leaves a process running.
#
ziggy_platform_stop() {
    local test_dir="$1"
    local webview_pids=""
    if [ -s "$test_dir/$WINDOWS_WINPID_FILE_NAME" ]; then
        webview_pids="$(windows_webview_pids "$test_dir")" || echo "Could not list the app's WebView2 processes, so the stop does not wait for them." >&2
    fi
    if windows_app_process_running "$test_dir"; then
        local winpid
        winpid="$(cat "$test_dir/$WINDOWS_WINPID_FILE_NAME")"
        if ! taskkill //PID "$winpid" //T //F > /dev/null && windows_app_process_running "$test_dir"; then
            echo "Could not end the app's Windows process $winpid and its tree." >&2
            return 1
        fi
    fi
    if [ -f "$test_dir/$WINDOWS_PGID_FILE_NAME" ]; then
        kill_process_group "$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")" || true
    fi
    local waited=0
    while windows_app_process_running "$test_dir"; do
        if [ "$waited" -ge 60 ]; then
            echo "The app's Windows process $(cat "$test_dir/$WINDOWS_WINPID_FILE_NAME") was still running 30 seconds after it was ended." >&2
            return 1
        fi
        sleep 0.5
        waited=$((waited + 1))
    done
    if [ -n "$webview_pids" ] && ! windows_wait_for_pids_exit "$webview_pids"; then
        echo "A WebView2 process of the app ($webview_pids) was still running 30 seconds after the app was ended." >&2
        return 1
    fi
}

ziggy_platform_data_dir() {
    printf '%s\n' "$1/data/au.com.codecapers.graft"
}

#
# Waits for the app to end: its process group and its Windows process both. Usage: ziggy_platform_wait_exit <test_dir> <seconds>
#
ziggy_platform_wait_exit() {
    local test_dir="$1"
    local seconds="$2"
    wait_for_process_group_exit "$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")" "$seconds" || return 1
    local deadline=$((SECONDS + seconds))
    while windows_app_process_running "$test_dir"; do
        if [ "$SECONDS" -ge "$deadline" ]; then
            return 1
        fi
        sleep 0.25
    done
}

ziggy_platform_is_running() {
    windows_app_process_running "$1"
}

#
# Succeeds when the developer tools are showing. WebView2 opens them as a window of their own, so the frontend's area does not change
# and they are found by their window's title, "DevTools - " and the frontend's address. Only the WebView2 processes' titles are read,
# because reading the window title of every process takes many seconds.
# Usage: ziggy_platform_devtools_visible <test_dir> <the frontend's area before they opened>
#
ziggy_platform_devtools_visible() {
    local windows
    windows="$(tasklist //v //fo csv //nh //fi "IMAGENAME eq msedgewebview2.exe")" || fail "could not list the WebView2 windows"
    printf '%s\n' "$windows" | grep -qF "DevTools - ziggy-app.invalid/"
}

ziggy_platform_leave_app() {
    choose_menu_item close-window
}

ziggy_platform_process_alive() {
    ziggy_platform_is_running "$1"
}
