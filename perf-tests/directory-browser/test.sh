#!/usr/bin/env bash

#
# Measures the directory listing on the large performance test repo: the time from the directory
# browser pane being on the page until the directories inside it show, and the time from opening
# the repo's wide directory, which holds thousands of subdirectories, until its directories show.
# Graft is started in the large repo and is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

repo="$PERF_REPOS_DIR/large"
[ -d "$repo/.git" ] || fail "there is no large performance test repo at $repo"

for run in $(seq 0 "$PERF_RUN_COUNT"); do
    echo "The large repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
    #
    # The large repo is kept in Graft's state file as the directory browsed to last, written before
    # every run, so each run's pane opens on it however the run before it left the file.
    #
    mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
    jq -n --arg directory "$repo" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"
    start_measured_app
    wait_for_element welcome-page 30
    open_sidebar_page repo-explorer
    record_timing "$run" "directory-browser:rows-shown" "$(wait_for_mark directory-browser:pane-shown)" "$(wait_for_mark directory-browser:rows-shown)"
    click directory-tree-toggle-wide
    record_timing "$run" "directory-browser:directory-rows-shown" "$(wait_for_mark directory-browser:directory-opened)" "$(wait_for_mark directory-browser:directory-rows-shown)"
    if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
        #
        # The last run's processes are the ones the results line describes: read the resources
        # before the app stops.
        #
        record_run_resources
    fi
    stop_measured_app
done

write_results_line large