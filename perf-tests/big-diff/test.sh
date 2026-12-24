#!/usr/bin/env bash

#
# Measures opening the large repo's biggest diff: the file big-diff/generated.txt, which five
# commits through the history rewrite every one of its 20,000 lines. The run works on a clone of
# the large repo checked out at the newest of those rewrite commits, so the commit is the newest
# one and its row is the first in the commit list. It measures the time from clicking the file's
# row until the file pane shows the diff. Graft is started afresh for every run. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"

#
# The large repo only: it is the only repo with big diffs, so this scenario runs on the large
# repo alone.
#
size=large
repo="$PERF_REPOS_DIR/$size"
[ -d "$repo/.git" ] || fail "there is no $size performance test repo at $repo"

#
# The clone the run works on: a local clone of the large repo, which hardlinks its objects,
# checked out at the newest commit that rewrote the big diff file. The clone's branches and remote
# refs still point at the repo's tip, and the commit list reads every branch, remote and HEAD, so
# they are deleted once the checkout detaches HEAD: the checked-out commit is then the only ref,
# and the commit list's first row is it. The generated repo is left alone.
#
work="$ZIGGY_TEST_DIR/big-diff-repo"
rm -rf "$work"
git clone --local --quiet "$repo" "$work" || fail "could not clone the $size repo into $work"
rewrite_commit="$(git -C "$work" log --format=%H --grep="Rewrite big-diff/generated.txt" -n 1)" || fail "could not find the commit that rewrote big-diff/generated.txt"
[ -n "$rewrite_commit" ] || fail "no commit rewrote big-diff/generated.txt"
git -C "$work" checkout --quiet "$rewrite_commit" || fail "could not check out $rewrite_commit in $work"
while IFS= read -r ref; do
    git -C "$work" update-ref -d "$ref" || fail "could not delete the ref $ref in $work"
done < <(git -C "$work" for-each-ref --format='%(refname)' refs/heads refs/remotes)

for run in $(seq 0 "$PERF_RUN_COUNT"); do
    echo "The $size repo: run $run of $PERF_RUN_COUNT (run 0 warms up)."
    start_measured_app
    wait_for_element welcome-page 30
    answer_picker "$work"
    click welcome-open-repo-button
    wait_for_element repo-details-pane 30
    click repo-details-commits
    wait_for_element "commit-$rewrite_commit" 30
    click "commit-$rewrite_commit"
    wait_for_mark commit-details:files-shown > /dev/null
    click "changed-file-big-diff/generated.txt"
    file_clicked="$(wait_for_mark commit-details:file-clicked)"
    record_timing "$run" "file-pane:diff-shown" "$file_clicked" "$(wait_for_mark file-pane:diff-shown)"
    if [ "$run" -eq "$PERF_RUN_COUNT" ]; then
        record_run_resources
        record_long_tasks
    fi
    stop_measured_app
done
write_results_line "$size"
