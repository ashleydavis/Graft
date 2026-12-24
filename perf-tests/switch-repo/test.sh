#!/usr/bin/env bash

#
# Measures switching repos on each performance test repo size, small, medium and large: with one
# repo open, the Open repo action opens another repo of the same size in its place, and the run
# measures the time from the action being triggered until the new repo's commit list shows its
# first rows and until that list has loaded. The small repo's 10 commits fit one page, so it
# measures the real whole-list load; the medium and large repos measure a fixed number of pages,
# because their whole lists take far too many pages to load in a run. Graft is started afresh for
# every run. See test.md.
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
    #
    # The repo switched to: a clone of the generated repo, so it is the same size as the repo
    # open before it and the run leaves the generated repo alone.
    #
    clone="$ZIGGY_TEST_DIR/switch-repo-$size"
    rm -rf "$clone"
    git clone --local --quiet "$repo" "$clone" || fail "could not clone the $size repo into $clone"
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "The $size repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$repo"
        click welcome-open-repo-button
        wait_for_element repo-details-pane 30
        #
        # The marks the first repo's opening recorded are dropped, so the marks the switch
        # records are the only ones of their name in this run.
        #
        drop_marks
        #
        # The switch: the folder picker answers with the clone and the Open repo shortcut is
        # pressed, as a user does.
        #
        answer_picker "$clone"
        press_key CmdOrCtrl+O
        action_clicked="$(wait_for_mark open-repo:action-clicked)"
        #
        # The new repo's repo details pane shows once its own mark arrives, so the Commits link
        # clicked is the new repo's and not the repo open before it.
        #
        wait_for_mark repo-details:shown > /dev/null
        click repo-details-commits
        record_timing "$run" "commit-list:rows-shown" "$action_clicked" "$(wait_for_mark commit-list:rows-shown)"
        if [ "$size" = small ]; then
            #
            # The small repo's 10 commits fit one page, so its whole list is loaded: the commit
            # list is scrolled to its end until the last page has been read and drawn.
            #
            loaded="$(wait_for_mark_while_scrolling commit-list-scroll commit-list:all-loaded 1)"
            record_timing "$run" "commit-list:all-loaded" "$action_clicked" "$loaded"
        else
            #
            # The medium and large repos load a fixed number of pages: their whole lists take 200
            # and 2,000 pages to read, far too long for a run. docs/performance-tests.md gives the
            # definition this bounds.
            #
            loaded="$(wait_for_mark_while_scrolling commit-list-scroll commit-list:page-loaded "$SCROLL_TO_LOAD_PAGE_COUNT")"
            record_timing "$run" "commit-list:page-loaded" "$action_clicked" "$loaded"
        fi
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            record_run_resources
            record_long_tasks
        fi
        stop_measured_app
    done
    write_results_line "$size"
done
