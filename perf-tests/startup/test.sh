#!/usr/bin/env bash

#
# Measures Graft's startup: the time from its process starting until the splash shows, until the
# welcome page is usable and until the welcome page is on the page, each from a mark, and the memory
# in use once Graft has stayed idle after the last run. It opens no repo, so its results line has
# no repo size. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

for run in $(seq 0 "$PERF_RUN_COUNT"); do
    echo "Run $run of $PERF_RUN_COUNT (run 0 warms up)."
    start_measured_app
    record_timing "$run" "splash:shown" "$PERF_APP_START_MS" "$(wait_for_mark splash:shown)"
    record_timing "$run" "welcome:shown" "$PERF_APP_START_MS" "$(wait_for_mark welcome:shown)"
    record_timing "$run" "welcome:usable" "$PERF_APP_START_MS" "$(wait_for_mark welcome:usable)"
    if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
        #
        # The last run's processes are the ones the results line describes: read the memory once
        # Graft has stayed idle, the resources and the long task count, before the app stops.
        #
        wait_until_idle
        record_idle_memory
        record_run_resources
        record_long_tasks
    fi
    record_backend_timings "$run"
    stop_measured_app
done
write_results_line ""
