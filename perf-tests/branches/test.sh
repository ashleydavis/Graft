#!/usr/bin/env bash

#
# Measures the Branches pane on each performance test repo, small, medium and large: on a clone of
# the repo with many branches, the time from clicking the repo details pane's Branches link until
# the Branches pane shows its rows and the time from clicking a branch until the branch pane shows
# the branch's first commits. Graft is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

#
# How many branches the run adds to the repo's own: one at each of the newest this many commits, or
# at every commit when the repo has fewer, which the small repo does with its 10 commits. 200 is far
# more branches than fit the pane, so drawing a long list is part of what is measured. The run
# prints how many branches it added for each repo size.
#
ADDED_BRANCH_COUNT=200

for size in small medium large; do
    repo="$PERF_REPOS_DIR/$size"
    [ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"
    #
    # The clone the run works on: a local clone of the generated repo, which hardlinks its objects,
    # with the branches added. The generated repo is left alone.
    #
    work="$ZIGGY_TEST_DIR/branches-repo-$size"
    rm -rf "$work"
    git clone --local --quiet "$repo" "$work" || fail "could not clone the $size repo into $work"
    branch_commits="$(git -C "$work" rev-list --max-count="$ADDED_BRANCH_COUNT" HEAD)" || fail "could not read the $size clone's newest commits"
    added=0
    while IFS= read -r commit; do
        added=$((added + 1))
        git -C "$work" update-ref "refs/heads/perf/$added" "$commit" || fail "could not make the branch perf/$added in the $size clone"
    done <<< "$branch_commits"
    [ "$added" -gt 1 ] || fail "the $size clone has $added commits, too few to give it branches"
    branch_total="$(git -C "$work" for-each-ref --format='%(refname)' refs/heads/ | wc -l)" || fail "could not count the $size clone's branches"
    echo "The $size repo: $added branches added, up to the $ADDED_BRANCH_COUNT the scenario names."
    for run in $(seq 0 "$PERF_RUN_COUNT"); do
        echo "Run $run of $PERF_RUN_COUNT (run 0 warms up)."
        start_measured_app
        wait_for_element welcome-page 30
        answer_picker "$work"
        click welcome-open-repo-button
        #
        # The page reads the branches as the repo opens. The click waits for their number, so the
        # timing is of opening the pane. The branches task's own time is in the backend timings.
        #
        wait_for_text repo-details-branches-count "$branch_total" 30
        click repo-details-branches
        link_clicked="$(wait_for_mark repo-details:branches-clicked)"
        record_timing "$run" "branches-pane:rows-shown" "$link_clicked" "$(wait_for_mark branches-pane:rows-shown)"
        click branches-pane-row-perf/1
        branch_clicked="$(wait_for_mark branches-pane:item-clicked)"
        record_timing "$run" "commit-list:rows-shown" "$branch_clicked" "$(wait_for_mark commit-list:rows-shown)"
        if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
            record_run_resources
            record_long_tasks
        fi
        record_backend_timings "$run"
        stop_measured_app
    done
    write_results_line "$size"
done
