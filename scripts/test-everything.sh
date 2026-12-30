#!/usr/bin/env bash

# Runs the checks whose watched files changed since each last passed, as what-changed reports them,
# all at once, and stops at the first one that fails.
# Each check's own package.json command records its baseline when it passes, so this script only
# decides what to run. See test-everything.md.

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"

source "$APP_DIR/smoke-tests/lib/process-control.sh"

# How long a stopped check has to shut down before it is killed. The smoke test runner uses the time
# to stop the app it started, which can take longer than the library's usual second.
PROCESS_CONTROL_TERM_GRACE_SECONDS=10

FORCE=false
PLAN_ONLY=false

for ARGUMENT in "$@"; do
    case "$ARGUMENT" in
        --force)
            FORCE=true
            ;;
        --plan)
            PLAN_ONLY=true
            ;;
        *)
            echo "Unknown option \"$ARGUMENT\". Known options: --force, --plan." >&2
            exit 1
            ;;
    esac
done

#
# Runs the command of one what-changed target. A target in what-changed.yaml with no command here
# is a mistake in this script, so it stops the run.
#
run_target() {
    case "$1" in
        compile)
            bun run compile
            ;;
        test)
            bun run test
            ;;
        test-zig)
            bun run test:zig
            ;;
        test-smoke)
            bun run test:smoke
            ;;
        *)
            echo "ERROR: what-changed.yaml has the target '$1', which test-everything.sh has no command for. Add it to run_target." >&2
            exit 1
            ;;
    esac
}

cd "$APP_DIR"

if [ "$FORCE" = true ]; then
    REPORT="$(what-changed targets list)"
else
    REPORT="$(what-changed targets)"
fi

TARGETS=()
while IFS= read -r LINE; do
    if [ -n "$LINE" ]; then
        TARGETS+=("$LINE")
    fi
done <<< "$REPORT"

if [ ${#TARGETS[@]} -eq 0 ]; then
    echo "Nothing to run: no watched file changed since each check last passed. Use --force to run every check."
    exit 0
fi

echo "Checks to run: ${TARGETS[*]}"
if [ "$PLAN_ONLY" = true ]; then
    echo "--plan given, running nothing."
    exit 0
fi

#
# Stops the checks still running and removes the logs. It runs on every exit, Ctrl+C included, so no
# check outlives this script.
#
stop_checks() {
    local index
    for index in "${!TARGET_PIDS[@]}"; do
        if [ "${TARGET_STATUSES[$index]}" = "running" ]; then
            kill_process_tree "${TARGET_PIDS[$index]}"
        fi
    done
    wait 2> /dev/null
    rm -rf "$LOG_DIR"
}

# The process id of each check and how it stands (running or finished), in the order of TARGETS.
TARGET_PIDS=()
TARGET_STATUSES=()

# Each run has a directory of its own, so two runs at once keep separate logs.
mkdir -p "$APP_DIR/tmp"
LOG_DIR="$(mktemp -d "$APP_DIR/tmp/test-everything.XXXXXX")"
trap stop_checks EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

for TARGET_NAME in "${TARGETS[@]}"; do
    run_target "$TARGET_NAME" > "$LOG_DIR/$TARGET_NAME.log" 2>&1 < /dev/null &
    TARGET_PIDS+=("$!")
    TARGET_STATUSES+=("running")
done

#
# Waits until every check has passed or one has failed, and prints each check's output as it ends.
# `wait -n` would do the waiting, but it needs bash 4.3 and macOS ships 3.2.
#
RUNNING_COUNT=${#TARGETS[@]}
while [ "$RUNNING_COUNT" -gt 0 ]; do
    sleep 0.2
    for INDEX in "${!TARGETS[@]}"; do
        if [ "${TARGET_STATUSES[$INDEX]}" != "running" ]; then
            continue
        fi
        if kill -0 "${TARGET_PIDS[$INDEX]}" 2> /dev/null; then
            continue
        fi
        TARGET_NAME="${TARGETS[$INDEX]}"
        TARGET_STATUSES[$INDEX]="finished"
        RUNNING_COUNT=$((RUNNING_COUNT - 1))
        STATUS=0
        wait "${TARGET_PIDS[$INDEX]}" || STATUS=$?
        echo "=== $TARGET_NAME ==="
        cat "$LOG_DIR/$TARGET_NAME.log"
        if [ "$STATUS" -ne 0 ]; then
            echo "FAILED: $TARGET_NAME (exit $STATUS). Stopping the checks still running." >&2
            exit 1
        fi
        echo "PASSED: $TARGET_NAME"
    done
done

echo "Passed: ${TARGETS[*]}"
