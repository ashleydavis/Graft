#!/usr/bin/env bash
#
# Runs one smoke test a number of times against one build, prints each run's output and fails when any run failed.
# Usage: repeat-smoke-test.sh <name of the experiment> <linux|macos> <smoke test> <runs>
#
set -uo pipefail
failures=0
for run in $(seq 1 "$4"); do
    echo "### $1 run $run of $4 $(date -u +%Y-%m-%dT%H:%M:%SZ)"
    bash smoke-tests/run.sh "$2" "$3" 2>&1 || failures=$((failures + 1))
done
echo "RESULT $1: $failures of $4 runs failed"
[ "$failures" -eq 0 ]
