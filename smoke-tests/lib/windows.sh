#!/usr/bin/env bash

# The Windows platform library of Graft's smoke tests. See common.sh for what it implements.
#
# Run it under Git Bash on Windows. The app opens a normal window on the desktop of the session, so no virtual display is
# needed. Each scenario points LOCALAPPDATA at its own directory, which is where the app keeps its data and WebView2 keeps
# its profile, so two scenarios never share either.

# The file the app's process group is recorded in, per scenario.
WINDOWS_PGID_FILE_NAME="app.pgid"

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
    mkdir -p "$test_dir/data"
    local pgid
    read -r _ pgid < <(launch_in_process_group "$log" env \
        LOCALAPPDATA="$(windows_native_path "$test_dir/data")" \
        GRAFT_CONFIG_DIR="$(windows_native_path "$test_dir/config")" \
        GRAFT_STATE_DIR="$(windows_native_path "$test_dir/state")" \
        ${ZIGGY_APP_PATH:+PATH="$ZIGGY_APP_PATH"} \
        "$app" ${ZIGGY_REMOTE_CONTROL:+--remote-control "$ZIGGY_REMOTE_CONTROL"} ${ZIGGY_THEME:+--theme "$ZIGGY_THEME"}) || return 1
    echo "$pgid" > "$test_dir/$WINDOWS_PGID_FILE_NAME"
}

#
# TEMPORARY ROOT-CAUSE INSTRUMENTATION: prints every graft.exe and every msedgewebview2.exe with
# its parent, its start time and its command line, so the log shows which WebView2 process outlives
# its app, which process started it and which scenario's data folder it holds.
#
print_teardown_snapshot() {
    local label="$1"
    echo "TEARDOWN $label at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { \$_.Name -eq 'msedgewebview2.exe' -or \$_.Name -eq 'graft.exe' } | ForEach-Object { Write-Output (\"{0}|{1}|{2}|{3}|{4}\" -f \$_.Name, \$_.ProcessId, \$_.ParentProcessId, \$_.CreationDate.ToString('o'), \$_.CommandLine) }" || echo "TEARDOWN powershell failed"
}

#
# TEMPORARY ROOT-CAUSE EXPERIMENT: asks the app to quit through the File menu while the control
# connection is open, so the app shuts its WebView2 environment down itself, and waits for the
# process group to exit. The reply is not read because the app may exit before the server answers.
#
ziggy_platform_quit_app() {
    local test_dir="$1"
    local pgid
    pgid="$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME" 2>/dev/null || true)"
    if [ -z "$pgid" ] || ! process_group_alive "$pgid"; then
        return 0
    fi
    echo "TEARDOWN graceful-quit $(basename "$test_dir") at $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    ( printf '{"command":"menu","action":"quit"}\n' >&3 ) 2>/dev/null || true
    if ziggy_platform_wait_exit "$test_dir" 20; then
        echo "TEARDOWN graceful-quit exited $(basename "$test_dir")"
    else
        echo "TEARDOWN graceful-quit did not exit $(basename "$test_dir")"
    fi
    return 0
}

ziggy_platform_stop() {
    local test_dir="$1"
    local scenario_name
    scenario_name="$(basename "$test_dir")"
    print_teardown_snapshot "before-stop $scenario_name"
    ziggy_platform_quit_app "$test_dir"
    if [ -f "$test_dir/$WINDOWS_PGID_FILE_NAME" ]; then
        echo "TEARDOWN killing pgid $(cat "$test_dir/$WINDOWS_PGID_FILE_NAME") for $scenario_name"
        kill_process_group "$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")" || true
    fi
    print_teardown_snapshot "after-stop $scenario_name"
    if [ "${2:-}" = "keep-device" ]; then
        # The app is about to start again on the same data. WebView2 refuses to create its controller while the first run's browser
        # process still holds the user data folder: the Windows job of Graft workflow failed scenario 17-ui-storage
        # on its restart with "ziggy native app: creating the WebView2 controller failed with HRESULT 0x800700AA" (ERROR_BUSY). So the
        # restart waits until no WebView2 process is left.
        local waited=0
        local started_at
        started_at="$(date +%s)"
        while tasklist //fo csv //nh //fi "IMAGENAME eq msedgewebview2.exe" | grep -q "msedgewebview2.exe"; do
            # TEMPORARY ROOT-CAUSE EXPERIMENT: the normal limit is 120 half-seconds (60 seconds).
            # Experiment 1 measured the linger at about 60 seconds on every restart, so half of it
            # makes the same linger fail every restart instead of only on a slower run.
            if [ "$waited" -ge 60 ]; then
                echo "TEARDOWN wait-timed-out $scenario_name waited=$waited half-seconds elapsed=$(( $(date +%s) - started_at ))s" >&2
                print_teardown_snapshot "timed-out $scenario_name"
                echo "A WebView2 process was still running 30 seconds after the app was stopped." >&2
                return 1
            fi
            if [ "$((waited % 10))" -eq 0 ]; then
                print_teardown_snapshot "waiting $scenario_name waited=$waited half-seconds"
            fi
            sleep 0.5
            waited=$((waited + 1))
        done
        echo "TEARDOWN wait-ended $scenario_name waited=$waited half-seconds elapsed=$(( $(date +%s) - started_at ))s"
        print_teardown_snapshot "wait-done $scenario_name"
    fi
}

ziggy_platform_data_dir() {
    printf '%s\n' "$1/data/au.com.codecapers.graft"
}

ziggy_platform_wait_exit() {
    local test_dir="$1"
    local seconds="$2"
    local pgid
    pgid="$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")"
    local waited=0
    while process_group_alive "$pgid"; do
        if [ "$waited" -ge "$((seconds * 10))" ]; then
            return 1
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

ziggy_platform_is_running() {
    local test_dir="$1"
    process_group_alive "$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")"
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
