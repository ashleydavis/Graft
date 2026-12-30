#!/usr/bin/env bash
#
# Runs the changes performance scenario on the medium repo a number of times and fails when any run failed or went over
# the budget of "changes pane lists updated". The other timings have budgets of their own and are left out of the count.
# Usage: repeat-changes.sh <name> <runs>
#
set -uo pipefail
export PERF_CHANGES_SIZES=medium
failures=0
grep -m1 "model name" /proc/cpuinfo
for run in $(seq 1 "$2"); do
    echo "### $1 run $run of $2"
    bash perf-tests/run.sh changes > "changes-$1.log" 2>&1
    if ! grep -q "^PASSED: changes" "changes-$1.log" || grep -qE "lists updated .*OVER BUDGET" "changes-$1.log"; then
        failures=$((failures + 1))
    fi
    grep -aE "MARKS|^FAILED|^PASSED|changes pane lists" "changes-$1.log" | sed -E 's/;-[^;]*//g'
done
echo "RESULT $1: $failures of $2 runs failed"
[ "$failures" -eq 0 ]
