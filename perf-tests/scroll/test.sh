#!/usr/bin/env bash

#
# Measures scrolling the commit list of the large repo: the frame times and the number of dropped
# frames while the list scrolls a fixed distance at a fixed speed, recorded by the measure-scroll
# test command with the scroll smoothness helper, and the time the measured scroll took from its
# first to its last frame. Graft is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

#
# The scroll the measurement drives: the list scrolls the distance at the speed, so the scroll
# lasts the distance divided by the speed. The commit list of the large repo's first page holds
# 50 rows, so the scroll runs past the first page and the next pages load as it goes, as they do
# for a user scrolling.
#
SCROLL_DISTANCE_PX=4000
SCROLL_SPEED_PX_PER_SECOND=2000
SCROLL_DURATION_MS=$((SCROLL_DISTANCE_PX * 1000 / SCROLL_SPEED_PX_PER_SECOND))

#
# The large repo only: its commit list is the one with 100,000 commits to scroll through.
#
size=large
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
    # The measurement: the command scrolls the commit list and records the frames the whole time,
    # and its answer holds the frame times, the dropped frames and how far the list scrolled. The
    # run prints the answer, so the evidence holds the measurement of every run.
    #
    answer="$(control "$(jq -nc --argjson distance "$SCROLL_DISTANCE_PX" --argjson duration "$SCROLL_DURATION_MS" '{command: "measure-scroll", dataId: "commit-list-scroll", distancePx: $distance, durationMs: $duration}')")"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the measure-scroll command failed: $answer"
    printf 'The measurement: %s\n' "$(printf '%s' "$answer" | jq -r '.value')"
    record_timing "$run" "scroll:measured" "$(wait_for_mark scroll:started)" "$(wait_for_mark scroll:measured)"
    if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
        record_run_resources
        record_long_tasks
    fi
    stop_measured_app
done
write_results_line "$size"
