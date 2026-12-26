#!/usr/bin/env bash

#
# Measures opening each performance test repo, small, medium and large, as a user does: the time
# from clicking the welcome page's Open repo button until the repo details pane is shown, until the
# commit list shows its first rows, and until the commit list has loaded. The small repo's 10
# commits fit one page, so it measures the real whole-list load; the medium and large repos measure
# a fixed number of pages, because their whole lists take far too many pages to load in a run.
# Graft is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

#
# How many pages of commits the medium and large repos' runs load before the timing ends: 20 pages
# of COMMIT_PAGE_SIZE commits, 1,000 commits in all. Loading every page of the medium repo's 10,000
# commits and the large repo's 100,000 takes far longer than a user would ever wait and longer than
# a run may take, so those timings measure this fixed set of pages instead.
# docs/performance-tests.md gives the definition of "the whole list has loaded" this constant
# bounds.
#
SCROLL_TO_LOAD_PAGE_COUNT=20

for size in small medium large; do
    repo="$PERF_REPOS_DIR/$size"
    [ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "The $size repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$repo"
        click welcome-open-repo-button
        open_clicked="$(wait_for_mark open-repo:clicked)"
        record_timing "$run" "repo-details:shown" "$open_clicked" "$(wait_for_mark repo-details:shown)"
        click repo-details-commits
        record_timing "$run" "commit-list:rows-shown" "$open_clicked" "$(wait_for_mark commit-list:rows-shown)"
        if [ "$size" = small ]; then
            #
            # The small repo's 10 commits fit one page, so its whole list is loaded: the commit
            # list is scrolled to its end until the last page has been read and drawn.
            #
            loaded="$(wait_for_mark_while_scrolling commit-list-scroll commit-list:all-loaded 1)"
            record_timing "$run" "commit-list:all-loaded" "$open_clicked" "$loaded"
        else
            #
            # The medium and large repos load a fixed number of pages: their whole lists take 200
            # and 2,000 pages to read, far too long for a run. docs/performance-tests.md gives the
            # definition this bounds.
            #
            loaded="$(wait_for_mark_while_scrolling commit-list-scroll commit-list:page-loaded "$SCROLL_TO_LOAD_PAGE_COUNT")"
            record_timing "$run" "commit-list:page-loaded" "$open_clicked" "$loaded"
        fi
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            #
            # The last run's processes are the ones the results line describes: read the resources
            # and the long task count before the app stops.
            #
            record_run_resources
            record_long_tasks
        fi
        record_backend_timings "$run"
        stop_measured_app
    done
    write_results_line "$size"
done
