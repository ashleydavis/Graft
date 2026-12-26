#!/usr/bin/env bash

#
# Checks the backend records a timing for each task it runs in test mode and the perf-marks remote
# control command returns it. It creates a test repo of its own, starts the real app with remote
# control on, opens the repo and its commit pane, which queues the commits task that reads the repo's
# commits with `git log`, and checks the perf-marks command returns a backend timing for the commits
# task with a run time and a git time above zero, because the task ran git. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

start_app_on_start_page
open_repo_with_button "$repo"
wait_for_text repo-details-branches-heading "Branches" 30
click repo-details-commits
wait_for_element commit-pane 30
wait_for_element "commit-$head_hash" 30

#
# The commits task has run `git log`, so the backend has recorded its timing and sent it to the
# frontend, which keeps it. The perf-marks command returns the backend timings recorded since the
# last call and clears them, so take them until the commits task's timing is among them: a task's
# timing is kept until a call takes it, so the call after the task ended holds it.
#
commits_timing=""
waited=0
while [ "$waited" -lt 100 ]; do
    answer="$(control '{"command":"perf-marks"}')"
    [ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "the perf-marks command failed: $answer"
    commits_timing="$(printf '%s' "$answer" | jq -c '.value | fromjson | .backendTimings[] | select(.name == "commits" and .kind == "task")' | head -n 1)"
    if [ -n "$commits_timing" ]; then
        break
    fi
    sleep 0.1
    waited=$((waited + 1))
done
[ -n "$commits_timing" ] || fail "the backend never returned a timing for the commits task"

run_ms="$(printf '%s' "$commits_timing" | jq -r '.runMs')"
git_ms="$(printf '%s' "$commits_timing" | jq -r '.gitMs')"
[[ "$run_ms" =~ ^[0-9]+$ ]] || fail "the commits task's run time is $run_ms, which is not a whole number of milliseconds"
[[ "$git_ms" =~ ^[0-9]+$ ]] || fail "the commits task's git time is $git_ms, which is not a whole number of milliseconds"
[ "$git_ms" -gt 0 ] || fail "the commits task's git time is $git_ms, which is not above zero, though the task ran git log"