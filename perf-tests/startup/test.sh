#!/usr/bin/env bash

#
# Measures Graft's startup: the time from its process starting until the welcome page, the page
# it starts on, is shown. It opens no repo, so its results line has no repo size. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

for run in $(seq 0 "$PERF_RUN_COUNT"); do
    echo "Run $run of $PERF_RUN_COUNT (run 0 warms up)."
    start_measured_app
    record_timing "$run" "welcome:shown" "$PERF_APP_START_MS" "$(wait_for_mark welcome:shown)"
    stop_measured_app
done
write_results_line ""
