#!/usr/bin/env bash

#
# Measures responsiveness on each performance test repo, small, medium and large: the time from
# pressing Down in the commit list until the screen shows the new selection, from the mark the
# page records when it takes the key to the mark the commit list records when the selected row is
# drawn. Graft is started afresh for every run. See test.md.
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
        wait_for_element repo-details-pane 30
        click repo-details-commits
        wait_for_mark commit-list:rows-shown > /dev/null
        #
        # Clicking the Commits link opens the commit pane but leaves the repo details pane the
        # active pane, so Right is pressed first to make the commit pane active. The command's
        # answer is "prevented" when the page took the key.
        #
        right_pressed="$(send_key_down repo-explorer-page ArrowRight)"
        [ "$right_pressed" = "prevented" ] || fail "the page did not take the ArrowRight key: $right_pressed"
        #
        # The key press: Down on the repo explorer page, which the page takes and moves the
        # commit list's selection with.
        #
        pressed="$(send_key_down repo-explorer-page ArrowDown)"
        [ "$pressed" = "prevented" ] || fail "the page did not take the ArrowDown key: $pressed"
        record_timing "$run" "commit-list:selection-shown" "$(wait_for_mark repo-explorer:key-pressed)" "$(wait_for_mark commit-list:selection-shown)"
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            record_run_resources
            record_long_tasks
        fi
        stop_measured_app
    done
    write_results_line "$size"
done
