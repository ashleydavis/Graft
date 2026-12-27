#!/usr/bin/env bash

#
# Runs Graft's performance test scenarios on Linux: generates the performance test repos when they
# are missing or were made by an older generator, builds Graft once, runs each scenario, which
# appends its results lines to the results file, trims that file back to its cap and prints the
# results at a glance. The results file is perf-tests/results.jsonl on a machine and a file under
# the project's tmp/ on GitHub Actions, whose job uploads it as its artifact. See run.md.
#

set -u

#
# The perf-tests/ directory this script is in, which holds the scenarios and the results file, and
# the project directory above it, which the repos, the build and the commit are read from.
#
PERF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="$(cd "$PERF_DIR/.." && pwd)"

#
# The smoke tests' directory, whose libraries start, drive and stop Graft for the scenarios too.
#
SMOKE_DIR="$APP_DIR/smoke-tests"

#
# The script that generates the performance test repos. Its hash decides when they are made again.
#
GENERATOR="$APP_DIR/scripts/test/generate-perf-test-repos.sh"

source "$SMOKE_DIR/lib/test-lib.sh"
source "$SMOKE_DIR/lib/test-timeout.sh"
source "$SMOKE_DIR/lib/process-control.sh"

#
# Seconds one scenario may run before it is treated as stuck: 30 minutes. The open-repo scenario
# starts Graft afresh for every run on every repo size, so it needs longer than the smoke tests'
# timeout on a slow machine.
#
PERF_SCENARIO_TIMEOUT_SECONDS=1800

#
# Prints how to run the script, for a run with no arguments or too many.
#
print_usage() {
    if [ "$#" -ne 0 ]; then
        echo "Assertion failed in run.sh: print_usage takes no arguments and was given $#." >&2
        exit 3
    fi
    if [ ! -d "$PERF_DIR" ]; then
        echo "Assertion failed in run.sh: the performance tests directory $PERF_DIR is missing." >&2
        exit 3
    fi
    echo "Usage: run.sh <all|scenario name>"
    echo "Runs every performance test scenario in $PERF_DIR, or the one named, and prints the results."
}

if [ "$#" -ne 1 ]; then
    print_usage >&2
    exit 2
fi

#
# The scenario to run, from the only argument, or all to run every scenario.
#
SCENARIO_FILTER="$1"
if [ "$SCENARIO_FILTER" != "all" ]; then
    if [ ! -f "$PERF_DIR/$SCENARIO_FILTER/test.sh" ]; then
        echo "There is no performance test scenario $SCENARIO_FILTER in $PERF_DIR." >&2
        print_usage >&2
        exit 2
    fi
fi

#
# Graft's start time is read from /proc, which only Linux has, so the scenarios run on Linux only.
#
if [ "$(uname -s)" != "Linux" ]; then
    echo "The performance tests run on Linux only, and this is $(uname -s)." >&2
    exit 2
fi

#
# The repos are generated under the project's tmp/, so each worktree has its own. The generator's
# hash is kept beside them, so a change to the generator makes them again.
#
export PERF_REPOS_DIR="$APP_DIR/tmp/perf-test-repos"
generator_hash="$(sha256sum "$GENERATOR" | cut -d ' ' -f 1)"
stored_generator_hash=""
if [ -f "$PERF_REPOS_DIR/generator.sha256" ]; then
    stored_generator_hash="$(cat "$PERF_REPOS_DIR/generator.sha256")"
fi
if [ "$stored_generator_hash" != "$generator_hash" ]; then
    rm -f "$PERF_REPOS_DIR/generator.sha256"
    "$GENERATOR" all "$PERF_REPOS_DIR" || {
        echo "FAILED: could not generate the performance test repos." >&2
        exit 1
    }
    printf '%s\n' "$generator_hash" > "$PERF_REPOS_DIR/generator.sha256"
fi

#
# The results file the scenarios append their lines to. A run on GitHub Actions writes its own
# results file under the project's tmp/, which the job uploads as its artifact, so the results a CI
# runner made are never added to the committed perf-tests/results.jsonl. Every other run appends to
# the committed file, which is this machine's record of its own results.
#
if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
    export PERF_RESULTS_FILE="$APP_DIR/tmp/perf-test-results/results.jsonl"
    mkdir -p "$APP_DIR/tmp/perf-test-results" || {
        echo "FAILED: could not make the directory for the run's results file." >&2
        exit 1
    }
else
    export PERF_RESULTS_FILE="$PERF_DIR/results.jsonl"
fi

#
# What every scenario records in its results lines: this machine's id and the commit checked out.
# The id is a hash, not the host name, because the results file is committed and a host name can
# hold the developer's name. The results module keeps the run's results and budgets under the
# workflow's name in CI and under this id everywhere else.
#
export PERF_MACHINE
PERF_MACHINE="$("$APP_DIR/scripts/test/perf-machine-id.sh")" || {
    echo "FAILED: could not work out this machine's id." >&2
    exit 1
}
export PERF_COMMIT
PERF_COMMIT="$(git -C "$APP_DIR" rev-parse HEAD)" || {
    echo "FAILED: could not read the commit checked out in $APP_DIR." >&2
    exit 1
}

#
# Every process this run starts is recorded as it is launched, so it can be checked for leaks and
# cleaned up at the end, as the smoke tests do. Every scenario runs in the light theme unless
# ZIGGY_THEME sets another, as in the smoke tests, so the Linux app never waits on the session bus
# to read the system's theme.
#
export ZIGGY_LAUNCHED_GROUPS
ZIGGY_LAUNCHED_GROUPS="$(mktemp "${TMPDIR:-/tmp}/graft-launched-XXXXXX")"
RUN_DIR="$(ziggy_test_temp_dir "graft-perf-run")"
export ZIGGY_SMOKE_RUN_DIR="$RUN_DIR"
export ZIGGY_SMOKE_DIR="$SMOKE_DIR"
export ZIGGY_SMOKE_PLATFORM="linux"
export ZIGGY_THEME="${ZIGGY_THEME:-light}"
export ZIGGY_SMOKE_APP_DIR="$APP_DIR"

#
# Stops every process this run started, however the run ends. A process group it could not stop
# fails the run, after kill_process_group has printed why.
#
cleanup_run() {
    if [ ! -f "$ZIGGY_LAUNCHED_GROUPS" ]; then
        echo "Assertion failed in run.sh: the list of launched processes $ZIGGY_LAUNCHED_GROUPS is missing." >&2
        exit 3
    fi
    local kind
    local pgid
    local stop_failed=0
    while read -r kind pgid; do
        if [ "$kind" = "pgid" ]; then
            if [ -z "$pgid" ]; then
                echo "Assertion failed in run.sh: a launched process group was recorded with no id." >&2
                exit 3
            fi
            if ! kill_process_group "$pgid"; then
                echo "FAILED: process group $pgid, which this run started, could not be stopped. See the message above." >&2
                stop_failed=1
            fi
        fi
    done < "$ZIGGY_LAUNCHED_GROUPS"
    rm -f "$ZIGGY_LAUNCHED_GROUPS"
    if [ "$stop_failed" -ne 0 ]; then
        exit 1
    fi
}
trap cleanup_run EXIT

source "$SMOKE_DIR/lib/linux.sh"

echo "Building Graft for Linux..."
if ! ziggy_platform_prepare "$RUN_DIR"; then
    echo "FAILED: could not build Graft for Linux." >&2
    exit 1
fi

#
# The count of scenarios that passed and failed, the names of those that failed, and the comma-joined
# names of the scenarios that ran, for the summary at the end and the budget check.
#
passed=0
failed=0
failed_names=""
ran_names=""
for scenario_dir in "$PERF_DIR"/*/; do
    scenario_name="$(basename "$scenario_dir")"
    if [ ! -f "$scenario_dir/test.sh" ]; then
        continue
    fi
    if [ "$SCENARIO_FILTER" != "all" ]; then
        if [ "$SCENARIO_FILTER" != "$scenario_name" ]; then
            continue
        fi
    fi
    if [ -n "$ran_names" ]; then
        ran_names="$ran_names,$scenario_name"
    else
        ran_names="$scenario_name"
    fi
    test_dir="$(ziggy_test_temp_dir "graft-perf-$scenario_name")"
    echo "--- $scenario_name"
    ZIGGY_TEST_DIR="$test_dir" run_test_with_timeout "$PERF_SCENARIO_TIMEOUT_SECONDS" bash "$scenario_dir/test.sh" < /dev/null
    status=$?
    if [ "$status" -eq 0 ]; then
        echo "PASSED: $scenario_name"
        passed=$((passed + 1))
    else
        echo "FAILED: $scenario_name (exit $status). Its files are in $test_dir."
        failed=$((failed + 1))
        failed_names="$failed_names $scenario_name"
    fi
done

#
# The processes this run started that are still running after every scenario, which fail the run.
#
leaked="$(list_leaked_launches)"
if [ -n "$leaked" ]; then
    echo "FAILED: processes this run started are still running:" >&2
    echo "$leaked" >&2
    failed=$((failed + 1))
fi

#
# Checks the results against the budgets, for the scenarios that ran: a median over its budget fails
# the run, a timing with no budget prints the budget 125% of its median would set, and locally a
# median more than 10% slower than the last run's prints a warning. The check runs only when every
# scenario passed, because a failed scenario has no fresh results to check.
#
if [ "$failed" -eq 0 ]; then
    echo "--- budgets"
    if ! bun "$PERF_DIR/lib/check-results.ts" check --machine "$PERF_MACHINE" --results-file "$PERF_RESULTS_FILE" --budgets-file "$PERF_DIR/budgets.json" --scenarios "$ran_names"; then
        echo "FAILED: a median is over its budget, or the results could not be checked. See the messages above." >&2
        failed=$((failed + 1))
    fi
fi

#
# Keeps the results file within the cap the results module sets, so the committed file stops growing
# by one line per scenario per run. It runs whatever happened to the scenarios, because a run that
# recorded anything still leaves those lines behind. It runs before the results are printed, so what
# the developer sees is the file the run leaves.
#
if ! bun "$PERF_DIR/lib/check-results.ts" trim --results-file "$PERF_RESULTS_FILE"; then
    echo "FAILED: the results file could not be kept within its cap. See the message above." >&2
    failed=$((failed + 1))
fi

#
# Prints the results at a glance, for the workflow's name on GitHub Actions and for this machine
# elsewhere, from the results file the run wrote. A report that cannot be printed fails the run,
# because a run that shows no results has not shown its numbers to anyone.
#
if [ "$passed" -gt 0 ]; then
    echo
    if [ "${GITHUB_ACTIONS:-}" = "true" ]; then
        "$APP_DIR/scripts/test/show-perf-results.sh" "${GITHUB_WORKFLOW:-}" "$PERF_RESULTS_FILE" || {
            echo "FAILED: could not print the results at a glance. See the messages above." >&2
            failed=$((failed + 1))
        }
    else
        "$APP_DIR/scripts/test/show-perf-results.sh" "$PERF_MACHINE" || {
            echo "FAILED: could not print the results at a glance. See the messages above." >&2
            failed=$((failed + 1))
        }
    fi
fi

echo "Passed $passed, failed $failed."
if [ "$failed" -ne 0 ]; then
    echo "Failed:$failed_names"
    exit 1
fi
exit 0
