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
# The file the backend timings of the run being measured are gathered in, and the file the backend
# timings of every run of the scenario are recorded in with their run number, both in the scenario's
# own directory. The backend records its timings only in test mode, which these runs are in, so the
# runs gather the records the backend sends for the messages and tasks they run.
#
PERF_BACKEND_TIMINGS_FILE="$ZIGGY_TEST_DIR/backend-timings.jsonl"
PERF_BACKEND_TIMINGS_RECORD_FILE="$ZIGGY_TEST_DIR/backend-timings-records.jsonl"

#
# The results module the timings are summed and the results line built with, beside this library.
#
PERF_RESULTS_SCRIPT="$(dirname "${BASH_SOURCE[0]}")/check-results.ts"

#
# The seconds the startup scenario waits after the welcome page is usable before it reads the memory
# in use: 5, long enough for the work that follows the start, such as caches, watchers and lazy
# loads, to settle, so the reading is of the idle app rather than of the start-up burst. Given in
# docs/performance-tests.md.
#
PERF_IDLE_SECONDS=5

#
# The resources, the idle memory and the long task count of the last run, recorded by
# record_run_resources, record_idle_memory and record_long_tasks and held for write_results_line
# to put in the results line. Empty until a scenario records them.
#
PERF_RESOURCES_JSON=""
PERF_IDLE_MEMORY_KB=""
PERF_LONG_TASKS=""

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
    : > "$PERF_BACKEND_TIMINGS_FILE"
    [ ! -s "$PERF_BACKEND_TIMINGS_FILE" ] || fail_perf_assertion "the backend timings file $PERF_BACKEND_TIMINGS_FILE was not emptied"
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
    local ok
    local error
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
        ok="$(printf '%s' "$answer" | jq -r '.ok')"
        if [ "$ok" != "true" ]; then
            error="$(printf '%s' "$answer" | jq -r '.error // ""')"
            #
            # UiDidNotAnswer means the UI thread is busy, so the web view has not returned a result
            # yet: a heavy draw, such as the changes pane listing many files, keeps it from
            # returning one. The marks are recorded once the busy period ends and the timing is
            # from the marks' own times, so keep waiting rather than failing. Any other failure
            # ends the scenario.
            #
            if [ "$error" != "UiDidNotAnswer" ]; then
                fail "the perf-marks command failed: $answer"
            fi
            sleep 0.1
            waited=$((waited + 1))
            continue
        fi
        printf '%s' "$answer" | jq -c '.value | fromjson | .marks | .[]' >> "$PERF_MARKS_FILE"
        printf '%s' "$answer" | jq -c '.value | fromjson | .backendTimings[]?' >> "$PERF_BACKEND_TIMINGS_FILE" || fail "could not gather the backend timings"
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
# Scrolls the scrolling element with the data-id to the end of its content and polls for marks,
# until a mark with the name has been recorded at least the count times, then prints the time of
# the recording at that count, in milliseconds since the Unix epoch. Graft reads the commit list a
# page at a time as the list scrolls, so a scenario that loads the whole list scrolls it to its
# end over and over while it waits. Each poll only reads marks Graft has already recorded, so the
# polling does not change the time.
# Usage: wait_for_mark_while_scrolling <data-id> <mark-name> <count>
#
wait_for_mark_while_scrolling() {
    [ -n "$1" ] || fail_perf_assertion "wait_for_mark_while_scrolling was given no data-id"
    [ -n "$2" ] || fail_perf_assertion "wait_for_mark_while_scrolling was given no mark name"
    [[ "$3" =~ ^[0-9]+$ ]] || fail_perf_assertion "wait_for_mark_while_scrolling was given the count $3, which is not a whole number"
    [ "$3" -ge 1 ] || fail_perf_assertion "wait_for_mark_while_scrolling was given the count $3, which is not positive"
    local waited=0
    local answer
    local count
    local time
    local ok
    local error
    while [ "$waited" -lt "$PERF_MARK_WAIT_TENTHS" ]; do
        #
        # A Graft that has ended returns no result, so the scenario fails at once with its log
        # instead of waiting for each command to time out.
        #
        if ! ziggy_platform_process_alive "$ZIGGY_TEST_DIR"; then
            cat "$ZIGGY_TEST_DIR/app.log" >&2
            fail "Graft ended before it recorded the performance mark $2 $3 times"
        fi
        scroll_to_end "$1"
        answer="$(control '{"command":"perf-marks"}')"
        ok="$(printf '%s' "$answer" | jq -r '.ok')"
        if [ "$ok" != "true" ]; then
            error="$(printf '%s' "$answer" | jq -r '.error // ""')"
            #
            # UiDidNotAnswer means the UI thread is busy, so the web view has not returned a result
            # yet: a heavy draw keeps it from returning one. The marks are recorded once the busy
            # period ends and the timing is from the marks' own times, so keep waiting rather than
            # failing. Any other failure ends the scenario.
            #
            if [ "$error" != "UiDidNotAnswer" ]; then
                fail "the perf-marks command failed: $answer"
            fi
            sleep 0.1
            waited=$((waited + 1))
            continue
        fi
        printf '%s' "$answer" | jq -c '.value | fromjson | .marks | .[]' >> "$PERF_MARKS_FILE"
        count="$(jq -r --arg name "$2" 'select(.name == $name) | .epochMs' "$PERF_MARKS_FILE" | wc -l)"
        [[ "$count" =~ ^[0-9]+$ ]] || fail_perf_assertion "the mark count $count is not a number"
        if [ "$count" -ge "$3" ]; then
            time="$(jq -r --arg name "$2" 'select(.name == $name) | .epochMs' "$PERF_MARKS_FILE" | sed -n "${3}p")"
            [[ "$time" =~ ^[0-9]+(\.[0-9]+)?$ ]] || fail_perf_assertion "the mark $2 has the time $time, which is not a number of milliseconds"
            printf '%s\n' "$time"
            return 0
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
    fail "Graft never recorded the performance mark $2 $3 times"
}

#
# Presses a key on the element with the data-id, as the key-down test command does: dispatches a
# keydown event for the key on the element, from where it bubbles up to the page's own key
# handling. Prints what the page did with the key: "prevented" when a listener kept the key from
# doing anything else, as Graft does with a key it handles, and "not prevented" when the key went
# on to its default.
# Usage: send_key_down <data-id> <key>
#
send_key_down() {
    [ -n "$1" ] || fail_perf_assertion "send_key_down was given no data-id"
    [ -n "$2" ] || fail_perf_assertion "send_key_down was given no key"
    local answer
    # The key and the data-id reach jq through the environment, not jq's command line, so any
    # character in them is sent as it is, as press_key's key does.
    answer="$(control "$(KEY_DATA_ID="$1" KEY_KEY="$2" jq -nc '{command: "key-down", dataId: env.KEY_DATA_ID, key: env.KEY_KEY}')")"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "pressing $2 on $1 failed: $answer"
    printf '%s' "$answer" | jq -r '.value'
}

#
# Drops every mark recorded so far in this run, from Graft and from the marks file, so the next
# wait_for_mark waits for a mark recorded after this call. A scenario that performs the same
# action twice in one run, such as opening a repo and then switching to another, uses it between
# the two, because a mark of the same name recorded twice would otherwise read as the first one.
# Usage: drop_marks
#
drop_marks() {
    local answer
    answer="$(control '{"command":"perf-marks"}')"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the perf-marks command failed: $answer"
    : > "$PERF_MARKS_FILE"
}

#
# Reads the number of tasks that blocked the UI thread for longer than 50 ms since the last
# reading, and the method the web view counted them with, with the long-tasks command, and prints
# a line saying both for the run's log. The scenario calls it before the app stops, on the run
# whose count the results line records.
# Usage: record_long_tasks
#
record_long_tasks() {
    local answer
    answer="$(control '{"command":"long-tasks"}')"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the long-tasks command failed: $answer"
    local report
    report="$(printf '%s' "$answer" | jq -r '.value')"
    local count method
    count="$(printf '%s' "$report" | jq -r '.count')"
    method="$(printf '%s' "$report" | jq -r '.method')"
    [[ "$count" =~ ^[0-9]+$ ]] || fail_perf_assertion "the long task count $count is not a whole number"
    PERF_LONG_TASKS="$count"
    echo "The last run's UI thread had $count tasks that blocked it for longer than 50 ms, counted by the $method method."
}

#
# Takes the backend timings Graft has recorded since the last perf-marks call and gathers them into
# the run's backend timings file. The perf-marks command returns the marks and the backend timings
# recorded since the last call and clears both, so this gathers the backend timings the wait_for_mark
# calls have not taken, the ones recorded after the last mark was waited for. Call it while Graft is
# still running, before stop_measured_app.
# Usage: take_backend_timings
#
take_backend_timings() {
    local answer
    answer="$(control '{"command":"perf-marks"}')"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the perf-marks command failed: $answer"
    printf '%s' "$answer" | jq -c '.value | fromjson | .backendTimings[]?' >> "$PERF_BACKEND_TIMINGS_FILE" || fail "could not gather the backend timings"
}

#
# Records the run's backend timings: takes whatever Graft has left to give, writes each backend
# timing gathered for the run into the scenario's backend timings record file with its run number,
# and empties the gathered file, so the next run gathers afresh. The results module sums the records
# of every measured run into the results line's backend timings. Call it once per run, while Graft is
# still running, before stop_measured_app.
# Usage: record_backend_timings <run>
#
record_backend_timings() {
    [ "$#" -eq 1 ] || fail_perf_assertion "record_backend_timings takes the run number and was given $#"
    local run="$1"
    [ "$run" -le "$PERF_RUN_COUNT" ] || fail_perf_assertion "run $run is past the last run, $PERF_RUN_COUNT"
    [ "$run" -ge 0 ] || fail_perf_assertion "run $run is before the warm-up run, 0"
    take_backend_timings
    if [ -s "$PERF_BACKEND_TIMINGS_FILE" ]; then
        jq -c --argjson run "$run" '. + {run: $run}' "$PERF_BACKEND_TIMINGS_FILE" >> "$PERF_BACKEND_TIMINGS_RECORD_FILE" || fail "could not record the backend timings of run $run"
    fi
    : > "$PERF_BACKEND_TIMINGS_FILE"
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
# Prints the process ids of the run's Graft processes: the app itself and the web view's processes,
# whose memory and CPU belong to Graft, and leaves out Xvfb and the run's own shell. The process
# name, in /proc/<pid>/comm, decides: it must start with graft or WebKit.
# Usage: app_process_ids
#
app_process_ids() {
    local pgid
    pgid="$(cat "$ZIGGY_TEST_DIR/app.pgid")"
    [ -n "$pgid" ] || fail_perf_assertion "the app's process group is not recorded"
    local pid
    for pid in $(pgrep -g "$pgid"); do
        local name
        name="$(cat "/proc/$pid/comm")"
        if [[ "$name" == graft* || "$name" == WebKit* ]]; then
            printf '%s\n' "$pid"
        fi
    done
}

#
# Prints the sum of a kilobyte field of every Graft process's /proc/<pid>/status, such as VmHWM for
# the peak memory or VmRSS for the memory in use.
# Usage: total_status_kb <field>
#
total_status_kb() {
    [ -n "$1" ] || fail_perf_assertion "total_status_kb was given no field"
    local total=0
    local pid
    for pid in $(app_process_ids); do
        local value
        value="$(awk -v field="$1" '$1 == field ":" { print $2; exit }' "/proc/$pid/status")"
        [ -n "$value" ] || fail_perf_assertion "process $pid has no $1 in its status"
        total=$((total + value))
    done
    printf '%s\n' "$total"
}

#
# Prints the CPU time of every Graft process in milliseconds: utime plus stime from
# /proc/<pid>/stat, in clock ticks, turned into milliseconds with the clock tick rate.
# Usage: total_cpu_ms
#
total_cpu_ms() {
    local ticks=0
    local pid
    for pid in $(app_process_ids); do
        local stat
        stat="$(cat "/proc/$pid/stat")"
        #
        # The process name, in brackets, may hold spaces, so the fields are read after its closing
        # bracket: utime is the 12th of them and stime the 13th.
        #
        local fields
        fields="$(printf '%s' "${stat##*) }")"
        local utime stime
        utime="$(printf '%s' "$fields" | cut -d ' ' -f 12)"
        stime="$(printf '%s' "$fields" | cut -d ' ' -f 13)"
        [[ "$utime" =~ ^[0-9]+$ ]] || fail_perf_assertion "process $pid has the utime $utime, which is not a number"
        [[ "$stime" =~ ^[0-9]+$ ]] || fail_perf_assertion "process $pid has the stime $stime, which is not a number"
        ticks=$((ticks + utime + stime))
    done
    local ticks_per_second
    ticks_per_second="$(getconf CLK_TCK)"
    [ "$ticks_per_second" -gt 0 ] || fail_perf_assertion "the clock tick rate is $ticks_per_second"
    printf '%s\n' "$((ticks * 1000 / ticks_per_second))"
}

#
# Prints the number of file watchers of every Graft process: the inotify watch entries under
# /proc/<pid>/fdinfo, one per watch the process holds.
# Usage: total_file_watchers
#
total_file_watchers() {
    local count=0
    local pid
    for pid in $(app_process_ids); do
        local entries
        entries="$(find "/proc/$pid/fdinfo" -type f -exec grep -h "^inotify wd:" {} + | wc -l)"
        [[ "$entries" =~ ^[0-9]+$ ]] || fail_perf_assertion "process $pid has $entries watcher entries, which is not a number"
        count=$((count + entries))
    done
    printf '%s\n' "$count"
}

#
# Records the resources the run's Graft processes used, as JSON for the results line: the peak
# memory (VmHWM), the CPU time (utime plus stime in milliseconds) and the file watchers. Only Linux
# has /proc, so other platforms leave the resources out of the results line. Read them before the
# app stops, while the run's processes are still alive.
# Usage: record_run_resources
#
record_run_resources() {
    if [ "$(uname -s)" != "Linux" ]; then
        return 0
    fi
    local peak_memory_kb cpu_ms watchers
    peak_memory_kb="$(total_status_kb VmHWM)"
    cpu_ms="$(total_cpu_ms)"
    watchers="$(total_file_watchers)"
    PERF_RESOURCES_JSON="$(jq -nc --argjson peak "$peak_memory_kb" --argjson cpu "$cpu_ms" --argjson watchers "$watchers" '{
        peakMemoryKb: $peak,
        cpuMs: $cpu,
        fileWatchers: $watchers,
    }')" || fail_perf_assertion "the resources JSON could not be built"
}

#
# Waits the idle period, PERF_IDLE_SECONDS, so the app has settled before its memory is read.
# Usage: wait_until_idle
#
wait_until_idle() {
    sleep "$PERF_IDLE_SECONDS"
}

#
# Records the memory the run's Graft processes hold once idle, in kilobytes (VmRSS), for the
# startup scenario's results line.
# Usage: record_idle_memory
#
record_idle_memory() {
    PERF_IDLE_MEMORY_KB="$(total_status_kb VmRSS)"
    [[ "$PERF_IDLE_MEMORY_KB" =~ ^[0-9]+$ ]] || fail_perf_assertion "the idle memory $PERF_IDLE_MEMORY_KB is not a number of kilobytes"
}

#
# Appends the scenario's results line to the results file, built by the results module from the
# timings recorded for the repo size, or for no repo when the size is empty, from the backend timings
# recorded for the runs when there are any, and from the resources and the idle memory recorded for
# the run. Then it clears the timings, the backend timings and the recorded resources, so the next
# repo size starts afresh.
# Usage: write_results_line <repo-size or "">
#
write_results_line() {
    [ -s "$PERF_TIMINGS_FILE" ] || fail_perf_assertion "no timings were recorded for $SCENARIO_NAME"
    [ -n "$PERF_RESULTS_FILE" ] || fail_perf_assertion "PERF_RESULTS_FILE is empty"
    local args
    args=(line --scenario "$SCENARIO_NAME" --repo-size "$1" --commit "$PERF_COMMIT" --machine "$PERF_MACHINE" --run-count "$PERF_RUN_COUNT" --timings-file "$PERF_TIMINGS_FILE")
    if [ -s "$PERF_BACKEND_TIMINGS_RECORD_FILE" ]; then
        args+=(--backend-timings-file "$PERF_BACKEND_TIMINGS_RECORD_FILE")
    fi
    if [ -n "$PERF_RESOURCES_JSON" ]; then
        args+=(--resources "$PERF_RESOURCES_JSON")
    fi
    if [ -n "$PERF_IDLE_MEMORY_KB" ]; then
        args+=(--idle-memory-kb "$PERF_IDLE_MEMORY_KB")
    fi
    if [ -n "$PERF_LONG_TASKS" ]; then
        args+=(--long-tasks "$PERF_LONG_TASKS")
    fi
    local line
    line="$(bun "$PERF_RESULTS_SCRIPT" "${args[@]}")" || fail "the results module could not build the results line of $SCENARIO_NAME"
    [ -n "$line" ] || fail_perf_assertion "the results module printed no results line for $SCENARIO_NAME"
    printf '%s\n' "$line" >> "$PERF_RESULTS_FILE" || fail "could not append the results line of $SCENARIO_NAME"
    : > "$PERF_TIMINGS_FILE"
    : > "$PERF_BACKEND_TIMINGS_RECORD_FILE"
    PERF_RESOURCES_JSON=""
    PERF_IDLE_MEMORY_KB=""
    PERF_LONG_TASKS=""
}
