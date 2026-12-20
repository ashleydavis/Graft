#!/usr/bin/env bash

#
# Measures opening each performance test repo, small, medium and large, as a user does: the time
# from clicking the welcome page's Open repo button until the repo details pane is shown, and the
# time from clicking its Commits link until the commit list shows its first rows. Graft is started
# afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

for size in small medium large; do
    repo="$PERF_REPOS_DIR/$size"
    [ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "The $size repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$repo"
        click welcome-open-repo-button
        record_timing "$run" "repo-details:shown" "$(wait_for_mark open-repo:clicked)" "$(wait_for_mark repo-details:shown)"
        click repo-details-commits
        record_timing "$run" "commit-list:rows-shown" "$(wait_for_mark repo-details:commits-clicked)" "$(wait_for_mark commit-list:rows-shown)"
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            #
            # The last run's processes are the ones the results line describes: read the resources
            # before the app stops.
            #
            record_run_resources
        fi
        stop_measured_app
    done
    write_results_line "$size"
done
