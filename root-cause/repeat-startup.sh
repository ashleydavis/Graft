#!/usr/bin/env bash
#
# Runs the startup performance scenario a number of times beside watch-clock.py and fails when any run failed.
# Usage: repeat-startup.sh <name> <runs>
#
set -uo pipefail
python3 -u root-cause/watch-clock.py > "clock-$1.log" &
watcher=$!
failures=0
for run in $(seq 1 "$2"); do
    echo "### $1 run $run of $2"
    bash perf-tests/run.sh startup > "startup-$1.log" 2>&1 || failures=$((failures + 1))
    grep -aE "ends at|^FAILED|^PASSED|splash shown" "startup-$1.log"
done
kill "$watcher"
echo "CLOCK $1: $(grep -c STEP "clock-$1.log") steps"
head -40 "clock-$1.log"
echo "RESULT $1: $failures of $2 runs failed"
[ "$failures" -eq 0 ]
