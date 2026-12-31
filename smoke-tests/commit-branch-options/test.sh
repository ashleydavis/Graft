#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with main checked out and a second branch holding a
# commit main does not have. It starts the real app with remote control on, opens that repo with
# the welcome page's Open repo button, opens the commit pane and uses its options drop-down: it
# hides the second branch and checks its commit leaves the list and the right sidebar shows the git
# log naming only main, uses "Show only this branch" on the second branch and checks main's newest
# commit leaves the list, then uses "Show all branches" and checks both show. Last it opens the
# second branch's branch pane, checks it lists only that branch's commit and has the same options
# button, and uses "Show all branches" there. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

# The other branch starts at "Add the notes" and holds a commit only it reaches.
git -C "$repo" switch --quiet --create other HEAD~1 || fail "could not create the other branch in the test repo"
GIT_AUTHOR_DATE="2026-01-04T09:00:00+00:00" GIT_COMMITTER_DATE="2026-01-04T09:00:00+00:00" \
    git -C "$repo" -c user.name="Smoke Test" -c user.email=smoke-test@example.com -c commit.gpgsign=false \
    commit --quiet --allow-empty --message "Other branch commit" || fail "could not commit on the other branch"
other_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the other branch's commit"
git -C "$repo" switch --quiet main || fail "could not switch the test repo back to main"
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit on main"

start_app_on_start_page
open_repo_with_button "$repo"
open_commit_pane
wait_for_text "commit-title-$other_hash" "Other branch commit" 30
wait_for_text "commit-title-$head_hash" "Change the note" 30

# The drop-down lists both branches, each with its toggle.
click commit-pane-options
wait_for_text "commit-pane-options-branch-refs/heads/main" "main" 30
wait_for_text "commit-pane-options-branch-refs/heads/other" "other" 30

# Hiding other takes its commit out of the list and leaves main's.
click "commit-pane-options-toggle-refs/heads/other"
wait_for_missing_element "commit-$other_hash" 30
wait_for_text "commit-title-$head_hash" "Change the note" 30

# The right sidebar shows the git log that read the list, naming only main. The click on the
# options button made the commit pane active, so the sidebar lists its commands.
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
click right-sidebar-toggle
wait_for_text git-command-0-text "git log --no-show-signature --max-count=50 refs/heads/main --" 30
click right-sidebar-toggle

# Show only this branch on other takes main's newest commit out of the list.
click commit-pane-options
wait_for_element "commit-pane-options-branch-refs/heads/other" 30
click "commit-pane-options-branch-refs/heads/other"
click commit-pane-options-show-only
wait_for_missing_element "commit-$head_hash" 30
wait_for_text "commit-title-$other_hash" "Other branch commit" 30

# Show all branches lists both again.
click commit-pane-options-show-all
wait_for_text "commit-title-$head_hash" "Change the note" 30
wait_for_text "commit-title-$other_hash" "Other branch commit" 30

# The branch pane opened from the other branch is the same pane, with the same options button: it
# lists only the other branch's commits, and "Show all branches" in its drop-down lists both.
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
click repo-details-branches
wait_for_element branches-pane-row-other 30
click branches-pane-row-other
wait_for_text commit-pane-heading "Commits other" 30
wait_for_missing_element "commit-$head_hash" 30
wait_for_text "commit-title-$other_hash" "Other branch commit" 30
click commit-pane-options
wait_for_text "commit-pane-options-branch-refs/heads/main" "main" 30
wait_for_text "commit-pane-options-branch-refs/heads/other" "other" 30
click commit-pane-options-show-all
wait_for_text "commit-title-$head_hash" "Change the note" 30
wait_for_text "commit-title-$other_hash" "Other branch commit" 30
