#!/usr/bin/env bash

#
# Measures selecting a commit on each performance test repo, small, medium and large: clicking the
# newest commit's row in the commit list until the commit details pane lists its files, and clicking
# one of its files until the file pane shows its diff. Graft is started afresh for every run. See
# test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

for size in small medium large; do
    repo="$PERF_REPOS_DIR/$size"
    [ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"
    #
    # The newest commit and the first file it changed, read with git so the run knows the data-ids
    # of the row to click and the file row to click. Graft lists the files in the order git
    # diff-tree writes them, so the first file here is the first row the pane draws.
    #
    head_commit="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the $size repo's newest commit"
    first_file="$(git -C "$repo" diff-tree -r --root --no-commit-id --name-only "$head_commit" -- | head -n 1)" || fail "could not read the files the $size repo's newest commit changed"
    [ -n "$first_file" ] || fail "the $size repo's newest commit changed no files"
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "The $size repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$repo"
        click welcome-open-repo-button
        wait_for_element repo-details-pane 30
        click repo-details-commits
        wait_for_element "commit-$head_commit" 30
        click "commit-$head_commit"
        commit_clicked="$(wait_for_mark commit-list:commit-clicked)"
        record_timing "$run" "commit-details:files-shown" "$commit_clicked" "$(wait_for_mark commit-details:files-shown)"
        click "changed-file-$first_file"
        file_clicked="$(wait_for_mark commit-details:file-clicked)"
        record_timing "$run" "file-pane:diff-shown" "$file_clicked" "$(wait_for_mark file-pane:diff-shown)"
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            record_run_resources
            record_long_tasks
        fi
        stop_measured_app
    done
    write_results_line "$size"
done
