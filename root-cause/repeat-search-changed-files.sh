#!/usr/bin/env bash
#
# Runs search-changed-files a number of times on macOS and fails when any run failed.
# Usage: repeat-search-changed-files.sh <name> <runs> <PATH for the app, or "" for the usual one>
#
set -uo pipefail
if [ -n "$3" ]; then
    export ZIGGY_APP_PATH="$3"
fi
failures=0
for run in $(seq 1 "$2"); do
    echo "### $1 run $run of $2"
    bash smoke-tests/run.sh macos search-changed-files || failures=$((failures + 1))
done
echo "RESULT $1: $failures of $2 runs failed"
[ "$failures" -eq 0 ]
