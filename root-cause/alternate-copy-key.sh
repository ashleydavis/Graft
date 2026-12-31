#!/usr/bin/env bash
#
# Runs copy-key in pairs on one machine: once as it is, then once with only the wait for each copy to take effect, so both sides
# get the same machine at the same speed. Prints each run's output and how many runs of each side failed.
# Usage: alternate-copy-key.sh <linux|macos> <pairs> <busy processes per core>
#
set -uo pipefail
cores="$(getconf _NPROCESSORS_ONLN)"
for busy in $(seq 1 "$((cores * $3))"); do
    yes > /dev/null &
done
trap 'kill $(jobs -p)' EXIT
echo "$cores cores, $((cores * $3)) busy processes"
present_failures=0
removed_failures=0
for pair in $(seq 1 "$2"); do
    echo "### cause-present pair $pair of $2"
    bash smoke-tests/run.sh "$1" copy-key 2>&1 || present_failures=$((present_failures + 1))
    echo "### cause-removed pair $pair of $2"
    EXPERIMENT_WAIT_FOR_COPY=1 bash smoke-tests/run.sh "$1" copy-key 2>&1 || removed_failures=$((removed_failures + 1))
done
echo "RESULT cause-present: $present_failures of $2 runs failed"
echo "RESULT cause-removed: $removed_failures of $2 runs failed"
