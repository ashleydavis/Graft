#!/usr/bin/env bash
#
# Runs the startup performance scenario a number of times and fails when the scenario failed in any run. The budget check that
# follows a scenario that passed is left out of the count: it is a different failure.
# Usage: repeat-startup.sh <name> <runs> <directory to put first on PATH, or "">
#
set -uo pipefail
if [ -n "$3" ]; then
    export PATH="$PWD/$3:$PATH"
fi
echo "date is $(command -v date): $(date --version | head -1)"
failures=0
for run in $(seq 1 "$2"); do
    echo "### $1 run $run of $2"
    bash perf-tests/run.sh startup > "startup-$1.log" 2>&1
    grep -aE "ends at|^FAILED: (startup|could)|^PASSED|splash shown" "startup-$1.log"
    if ! grep -q "^PASSED: startup" "startup-$1.log"; then
        failures=$((failures + 1))
    fi
done
echo "RESULT $1: $failures of $2 runs failed"
[ "$failures" -eq 0 ]
