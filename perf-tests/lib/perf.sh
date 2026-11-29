#!/usr/bin/env bash

#
# What every performance test scenario uses: start Graft fresh for each run, read the performance
# marks Graft records in test mode, record each run's timings and append the scenario's results
# line. It reuses the smoke tests' common.sh to start Graft and drive it. Graft times everything
# with its own marks, and the shell only reads them, because the wait_for_* helpers poll and would
# mostly measure the polling. See perf.md.
#

source "$ZIGGY_SMOKE_DIR/lib/common.sh"

#
# The scenario's name, its directory's name. common.sh names the scenario after the file that
# sources it, which is this library, so the name is taken again from the scenario's test.sh.
#
SCENARIO_NAME="$(basename "$(dirname "${BASH_SOURCE[1]}")")"

#
# The runs measured after the warm-up run, whose median and 95th percentile are reported. Five
# keeps the large repo's runs to a few minutes.
#
PERF_RUN_COUNT=5

#
# Tenths of a second a scenario waits for a mark before it fails: 60 seconds, as long as the smoke
# tests wait for the page, so a slow large repo is measured rather than failed.
#
PERF_MARK_WAIT_TENTHS=600

#
# The file each run's marks are gathered in, and the file each run's timings are recorded in, both
# in the scenario's own directory so two scenarios never share one.
#
PERF_MARKS_FILE="$ZIGGY_TEST_DIR/marks.jsonl"
PERF_TIMINGS_FILE="$ZIGGY_TEST_DIR/timings.jsonl"

#
# Fails the scenario with the message, for a broken invariant: a bug in the performance tests.
# Usage: fail_perf_assertion <message>
#
fail_perf_assertion() {
    [ -n "$1" ] || fail "Assertion failed in perf.sh with no message"
    fail "Assertion failed in perf.sh: $1"
}

#
# Prints the time Graft's process started, in milliseconds since the Unix epoch, read from /proc so
# the time the virtual display takes to start is left out. The kernel gives the start in clock ticks
# since boot, so the boot time is worked out from the uptime and the time now, read together.
# Usage: process_start_epoch_ms
#
process_start_epoch_ms() {
    local pgid
    pgid="$(cat "$ZIGGY_TEST_DIR/app.pgid")"
    [ -n "$pgid" ] || fail_perf_assertion "the app's process group is not recorded"
    local pid=""
    local waited=0
    while [ -z "$pid" ]; do
        [ "$waited" -lt "$PERF_MARK_WAIT_TENTHS" ] || fail "Graft's process never started in process group $pgid"
        pid="$(pgrep -g "$pgid" -x graft | head -n 1)"
        if [ -z "$pid" ]; then
            sleep 0.1
            waited=$((waited + 1))
        fi
    done
    local stat
    stat="$(cat "/proc/$pid/stat")"
    #
    # The process name, in brackets, may hold spaces, so the fields are read after its closing
    # bracket: the start time is the 20th of them, field 22 of the whole line.
    #
    local start_ticks
    start_ticks="$(printf '%s' "${stat##*) }" | cut -d ' ' -f 20)"
    local now_ms
    now_ms="$(date +%s%3N)"
    local uptime_seconds
    uptime_seconds="$(cut -d ' ' -f 1 /proc/uptime)"
    local ticks_per_second
    ticks_per_second="$(getconf CLK_TCK)"
    [ "$ticks_per_second" -gt 0 ] || fail_perf_assertion "the clock tick rate is $ticks_per_second"
    local start_ms
    start_ms="$(awk -v now="$now_ms" -v up="$uptime_seconds" -v ticks="$start_ticks" -v rate="$ticks_per_second" 'BEGIN { printf "%d", now - (up * 1000) + (ticks * 1000 / rate) }')"
    [ "$start_ms" -le "$now_ms" ] || fail_perf_assertion "Graft started at $start_ms, after now, $now_ms"
    printf '%s\n' "$start_ms"
}

#
# Starts Graft fresh for one run, as start_test_app does, with no marks gathered yet, and sets
# PERF_APP_START_MS to when its process started, in milliseconds since the Unix epoch. It sets a
# variable rather than printing the time, because a command substitution would run it in a
# subshell, and the remote control server and the control connection it opens must stay open in
# the scenario's own shell.
# Usage: start_measured_app
#
start_measured_app() {
    [ -n "$ZIGGY_TEST_DIR" ] || fail_perf_assertion "ZIGGY_TEST_DIR is empty"
    : > "$PERF_MARKS_FILE"
    [ ! -s "$PERF_MARKS_FILE" ] || fail_perf_assertion "the marks file $PERF_MARKS_FILE was not emptied"
    start_remote_control_server
    ziggy_platform_start "$ZIGGY_TEST_DIR" || fail "the app did not start"
    PERF_APP_START_MS="$(process_start_epoch_ms)"
    [ -n "$PERF_APP_START_MS" ] || fail_perf_assertion "Graft's start time is empty"
    open_control_connection
    wait_for_ready
}

#
# Stops Graft and its remote control server at the end of a run, so the next run starts it fresh.
# Usage: stop_measured_app
#
stop_measured_app() {
    [ "$#" -eq 0 ] || fail_perf_assertion "stop_measured_app takes no arguments and was given $#"
    [ -n "$ZIGGY_TEST_DIR" ] || fail_perf_assertion "ZIGGY_TEST_DIR is empty"
    exec 3>&-
    ziggy_platform_stop "$ZIGGY_TEST_DIR" || fail "the app did not stop cleanly at the end of a run"
    stop_remote_control_server
}

#
# Prints the time of the last mark with the name gathered in this run, in milliseconds since the
# Unix epoch, taking Graft's new marks with the perf-marks command until the mark is among them.
# Each poll only reads marks Graft has already recorded, so the polling does not change the time.
# Usage: wait_for_mark <name>
#
wait_for_mark() {
    [ -n "$1" ] || fail_perf_assertion "wait_for_mark was given no mark name"
    local waited=0
    local answer
    local time
    while [ "$waited" -lt "$PERF_MARK_WAIT_TENTHS" ]; do
        #
        # A Graft that has ended returns no result, so the scenario fails at once with its log
        # instead of waiting for each command to time out.
        #
        if ! ziggy_platform_process_alive "$ZIGGY_TEST_DIR"; then
            cat "$ZIGGY_TEST_DIR/app.log" >&2
            fail "Graft ended before it recorded the performance mark $1"
        fi
        answer="$(control '{"command":"perf-marks"}')"
        [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the perf-marks command failed: $answer"
        printf '%s' "$answer" | jq -c '.value | fromjson | .[]' >> "$PERF_MARKS_FILE"
        time="$(jq -r --arg name "$1" 'select(.name == $name) | .epochMs' "$PERF_MARKS_FILE" | tail -n 1)"
        if [ -n "$time" ]; then
            [[ "$time" =~ ^[0-9]+(\.[0-9]+)?$ ]] || fail_perf_assertion "the mark $1 has the time $time, which is not a number of milliseconds"
            printf '%s\n' "$time"
            return 0
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
    fail "Graft never recorded the performance mark $1"
}

#
# Records one run's timing, from the start time to the end time in milliseconds since the Unix
# epoch, under the name of the mark it ends at. Run 0 is the warm-up run.
# Usage: record_timing <run> <name> <start-epoch-ms> <end-epoch-ms>
#
record_timing() {
    [ "$1" -le "$PERF_RUN_COUNT" ] || fail_perf_assertion "run $1 is past the last run, $PERF_RUN_COUNT"
    [ "$1" -ge 0 ] || fail_perf_assertion "run $1 is before the warm-up run, 0"
    [ -n "$2" ] || fail_perf_assertion "record_timing was given no timing name"
    [ -n "$3" ] || fail_perf_assertion "the timing $2 was given no start time"
    [ -n "$4" ] || fail_perf_assertion "the timing $2 was given no end time"
    jq -nc --argjson run "$1" --arg name "$2" --argjson start "$3" --argjson end "$4" '
        if $end < $start then
            error("The timing \($name) ends at \($end), before it starts at \($start).")
        else
            {
                run: $run,
                name: $name,
                ms: (($end - $start) * 10 | round / 10),
            }
        end' >> "$PERF_TIMINGS_FILE" || fail "could not record the timing $2"
}

#
# Appends the scenario's results line to the results file from the timings recorded for the repo
# size, or for no repo when the size is empty: for each timing, the warm-up run as the cold start
# and the median and 95th percentile (nearest rank) of the measured runs, in the order the
# timings were first recorded, so the report lists them in the order a user meets them. Then it
# clears the timings, so the next repo size starts afresh.
# Usage: write_results_line <repo-size or "">
#
write_results_line() {
    [ -s "$PERF_TIMINGS_FILE" ] || fail_perf_assertion "no timings were recorded for $SCENARIO_NAME"
    [ -n "$PERF_RESULTS_FILE" ] || fail_perf_assertion "PERF_RESULTS_FILE is empty"
    jq -sc \
        --arg time "$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
        --arg commit "$PERF_COMMIT" \
        --arg machine "$PERF_MACHINE" \
        --arg scenario "$SCENARIO_NAME" \
        --arg repoSize "$1" \
        --argjson runCount "$PERF_RUN_COUNT" '
        def size_field:
            if $repoSize == "" then
                {}
            else
                {
                    repoSize: $repoSize,
                }
            end;
        def summary:
            (map(select(.run == 0)) | .[0].ms) as $cold
            | (map(select(.run > 0)) | map(.ms) | sort) as $measured
            | if ($measured | length) != $runCount then
                error("A timing has \($measured | length) measured runs instead of \($runCount).")
            else
                {
                    medianMs: $measured[(($runCount - 1) / 2 | floor)],
                    p95Ms: $measured[(($runCount * 0.95 | ceil) - 1)],
                    coldMs: $cold,
                }
            end;
        {
            time: $time,
            commit: $commit,
            machine: $machine,
            where: $machine,
            scenario: $scenario,
        }
        + size_field
        + {
            timings: (. as $all
                | [$all[].name] as $names
                | [range(0; $names | length) as $index | select(($names | index($names[$index])) == $index) | $names[$index]]
                | map(. as $name | {
                    key: $name,
                    value: ($all | map(select(.name == $name)) | summary),
                })
                | from_entries),
        }' "$PERF_TIMINGS_FILE" >> "$PERF_RESULTS_FILE" || fail "could not write the results line of $SCENARIO_NAME"
    : > "$PERF_TIMINGS_FILE"
}
