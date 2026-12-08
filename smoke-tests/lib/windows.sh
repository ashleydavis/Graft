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
# Prints how many processes with the image name are running. The experiment uses it to see whether
# the app and its browser survive a teardown.
# Usage: windows_process_count <image name>
#
windows_process_count() {
    tasklist //fo csv //nh 2>/dev/null | grep -c "\"$1\""
}

#
# Waits until the app and its WebView2 processes have gone, so the next scenario starts with the
# previous one's browser tree gone. Used only by the experiment, when ZIGGY_EXPERIMENT_WAIT_FOR_APP_EXIT
# is 1; a normal run returns as soon as the kill has been sent.
#
windows_wait_for_app_exit() {
    local waited=0
    local graft webview
    while true; do
        graft="$(windows_process_count graft.exe)"
        webview="$(windows_process_count msedgewebview2.exe)"
        if [ "$graft" -eq 0 ] && [ "$webview" -eq 0 ]; then
            echo "WAIT app gone after $((waited / 2)) seconds"
            return 0
        fi
        if [ "$waited" -ge 120 ]; then
            echo "WAIT app did not exit after 60 seconds: graft=$graft webview=$webview" >&2
            return 1
        fi
        sleep 0.5
        waited=$((waited + 1))
    done
}

ziggy_platform_stop() {
    local test_dir="$1"
    local stopped_pid=""
    if [ -f "$test_dir/$WINDOWS_PGID_FILE_NAME" ]; then
        stopped_pid="$(cat "$test_dir/$WINDOWS_PGID_FILE_NAME")"
        kill_process_group "$stopped_pid" || true
    fi
    if [ "${ZIGGY_EXPERIMENT_TREE_KILL:-}" = "1" ] && [ -n "$stopped_pid" ]; then
        kill_process_tree "$stopped_pid" || true
    fi
    echo "STOP $(basename "$test_dir") tree_kill=${ZIGGY_EXPERIMENT_TREE_KILL:-0} graft=$(windows_process_count graft.exe) webview=$(windows_process_count msedgewebview2.exe)"
    if [ "${2:-}" = "keep-device" ]; then
        # The app is about to start again on the same data. WebView2 refuses to create its controller while the first run's browser
        # process still holds the user data folder: the Windows job of Graft workflow failed scenario 17-ui-storage
        # on its restart with "ziggy native app: creating the WebView2 controller failed with HRESULT 0x800700AA" (ERROR_BUSY). So the
        # restart waits until no WebView2 process is left.
        local waited=0
        while tasklist //fo csv //nh //fi "IMAGENAME eq msedgewebview2.exe" | grep -q "msedgewebview2.exe"; do
            if [ "$waited" -ge 120 ]; then
                echo "A WebView2 process was still running 60 seconds after the app was stopped." >&2
                return 1
            fi
            sleep 0.5
            waited=$((waited + 1))
        done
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
