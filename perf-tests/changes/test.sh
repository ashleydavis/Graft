#!/usr/bin/env bash

#
# Measures the changes pane on each performance test repo, small, medium and large: on a clone of
# the repo with many of its files changed, the time from clicking the Changes link until both
# lists show, and the time from clicking a file's stage button until both lists show the staged
# file. The runs work on a clone of the generated repo, which the run resets before every run so
# each run stages from the same state. Graft is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

#
# How many of the repo's files the run changes: the first this many files under src/, or every
# file under src when the repo has fewer, which the small repo does with its 10 files. The run
# prints how many files it changed for each repo size.
#
CHANGED_FILE_COUNT=5000

for size in ${PERF_CHANGES_SIZES:-small medium large}; do
    repo="$PERF_REPOS_DIR/$size"
    [ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"
    #
    # The clone the run works on: a local clone of the generated repo, which hardlinks its
    # objects, with the changed files changed in its working tree. The generated repo is left
    # alone.
    #
    work="$ZIGGY_TEST_DIR/changes-repo-$size"
    rm -rf "$work"
    git clone --local --quiet "$repo" "$work" || fail "could not clone the $size repo into $work"
    changed=0
    while IFS= read -r file; do
        printf 'Performance test change.\n' >> "$work/$file" || fail "could not change $file"
        changed=$((changed + 1))
    done < <(git -C "$work" ls-files -- 'src/' | head -n "$CHANGED_FILE_COUNT")
    [ "$changed" -gt 0 ] || fail "the $size repo has no files under src/ to change"
    first_file="$(git -C "$work" ls-files -- 'src/' | head -n 1)" || fail "could not read the $size clone's files"
    echo "The $size repo: $changed files changed, up to the $CHANGED_FILE_COUNT the scenario names."
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "Run $run of $PERF_RUN_COUNT (run 0 warms up)."
        #
        # The index is reset before every run, so the file the run stages is unstaged again and
        # every run measures the same stage.
        #
        git -C "$work" reset --quiet || fail "could not reset the $size clone's index"
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$work"
        click welcome-open-repo-button
        wait_for_element repo-details-pane 30
        click repo-details-changes
        changes_clicked="$(wait_for_mark repo-details:changes-clicked)"
        record_timing "$run" "changes-pane:lists-shown" "$changes_clicked" "$(wait_for_mark changes-pane:lists-shown)"
        click "stage-$first_file"
        stage_clicked="$(wait_for_mark changes-pane:stage-clicked)"
        record_timing "$run" "changes-pane:lists-updated" "$stage_clicked" "$(wait_for_mark changes-pane:lists-updated)"
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            record_run_resources
            record_long_tasks
        fi
        # EXPERIMENT: keep every mark of the run, with its time from the stage click, and print the ones after the click.
        echo "MARKS run $run: $(jq -sr --argjson click "$stage_clicked" 'sort_by(.epochMs)[] | "\((.epochMs - $click) | round)ms \(.name)"' "$PERF_MARKS_FILE" | tr '\n' ';')"
        stop_measured_app
    done
    write_results_line "$size"
done
