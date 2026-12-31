#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with the branches docs, feature/x and main, feature/x
# holding a commit main does not have, starts the real app with remote control on and opens that
# repo with the welcome page's Open repo button. It opens the Branches pane from the repo details
# pane's Branches link, moves through the branches with the keys and checks each one's commits show
# with the Branches pane still active, opens a commit and a file from a branch and closes each pane
# with Escape. It checks a click on a branch, the Help pane, the shortcuts overlay, the pane's
# header buttons and a repo with no branches. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The newest commit on main, which feature/x also has and its parent, where docs points.
#
main_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
docs_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"
git -C "$repo" branch docs "$docs_hash" || fail "could not make the branch docs in the test repo"

#
# A commit made on feature/x alone, with main left checked out, so only the branch pane of
# feature/x lists it.
#
git -C "$repo" branch feature/x || fail "could not make the branch feature/x in the test repo"
feature_tree="$(git -C "$repo" rev-parse "HEAD^{tree}")" || fail "could not read the test repo's newest tree"
feature_hash="$(git -C "$repo" -c user.name="Smoke Test" -c user.email=smoke-test@example.com commit-tree "$feature_tree" -p "$main_hash" -m "The feature's own commit")" || fail "could not make the commit on feature/x"
git -C "$repo" update-ref refs/heads/feature/x "$feature_hash" || fail "could not move feature/x to its own commit"

#
# Presses Ctrl+/ on the element with the data-id, as a DOM key press, because press-key cannot press
# the / key. Usage: press_ctrl_slash <data-id>
#
press_ctrl_slash() {
    local answer
    answer="$(control "{\"command\":\"key-down\",\"dataId\":\"$1\",\"key\":\"/\",\"ctrl\":true}")"
    if [ "$(printf '%s' "$answer" | jq -r '.ok')" != "true" ]; then
        fail "pressing Ctrl+/ on $1 failed: $answer"
    fi
}

start_app_on_start_page
open_repo_with_button "$repo"


# The repo details pane has one Branches row with the number of branches.
wait_for_text repo-details-branches "Branches" 30
wait_for_text repo-details-branches-count "3" 30
wait_for_missing_element branches-pane 5

# A click on the row opens the Branches pane alone and makes it active.
click repo-details-branches
wait_for_text branches-pane-heading "Branches" 30
wait_for_text branches-pane-row-docs "docs" 30
wait_for_text branches-pane-row-feature/x "feature/x" 30
wait_for_text branches-pane-row-main "main" 30
wait_for_text branches-pane-row-main-badge "HEAD" 30
wait_for_missing_element branches-pane-row-docs-badge 5
wait_for_missing_element commit-pane 5

# Each key shows the commits of the branch it selects. The next key still moves through the
# branches, so the Branches pane stayed active.
press_key Down
wait_for_text commit-pane-heading "Commits docs" 30
wait_for_element "commit-$docs_hash" 30
wait_for_missing_element "commit-$main_hash" 5
press_key Down
wait_for_text commit-pane-heading "Commits feature/x" 30
wait_for_element "commit-$feature_hash" 30
wait_for_text "commit-$feature_hash" "The feature's own commit" 30
wait_for_element "commit-$main_hash" 30
press_key End
wait_for_text commit-pane-heading "Commits main" 30
wait_for_element "commit-$main_hash" 30
wait_for_missing_element "commit-$feature_hash" 5
press_key Home
wait_for_text commit-pane-heading "Commits docs" 30
press_key PageDown
wait_for_text commit-pane-heading "Commits main" 30
press_key PageUp
wait_for_text commit-pane-heading "Commits docs" 30
press_key End
wait_for_text commit-pane-heading "Commits main" 30
press_key Up
wait_for_text commit-pane-heading "Commits feature/x" 30

# The Help pane and the shortcuts overlay describe the Branches pane while it is active.
click right-sidebar-toggle
wait_for_text help-pane-name "Branches pane" 30
click right-sidebar-toggle
wait_for_missing_element help-pane 30
press_ctrl_slash repo-explorer-page
wait_for_element shortcut-group-branches-pane 30
wait_for_text shortcut-branches-pane-arrowdown-keys "Down" 30
press_key Escape
wait_for_missing_element shortcuts-overlay 30

# Enter makes the branch pane active, where Down opens the branch's own commit and then main's
# newest, whose file opens from the commit details pane.
press_key Enter
press_key Down
wait_for_commit_heading "${feature_hash:0:7}"
press_key Down
wait_for_commit_heading "${main_hash:0:7}"
wait_for_element changed-file-notes.txt 30
click changed-file-notes.txt
wait_for_text file-pane-path "notes.txt" 30

# Escape closes the panes one at a time, right to left, ending with the Branches pane.
press_key Escape
wait_for_missing_element file-pane 30
wait_for_element commit-details-pane 5
press_key Escape
wait_for_missing_element commit-details-pane 30
wait_for_element commit-pane 5
press_key Escape
wait_for_missing_element commit-pane 30
wait_for_in_view branches-pane 30
press_key Escape
wait_for_missing_element branches-pane 30
wait_for_element repo-details-pane 5

# A click on a branch opens its commits and makes their pane active, so Down opens a commit.
click repo-details-branches
wait_for_element branches-pane-row-feature/x 30
click branches-pane-row-feature/x
wait_for_element "commit-$feature_hash" 30
press_key Down
wait_for_commit_heading "${feature_hash:0:7}"

# Left makes the Branches pane active, which scrolls the whole pane into view.
press_key Left
wait_for_in_view branches-pane 30

# Right on the handle after the Branches pane widens the pane. width_of runs in a subshell, where
# its fail ends only the subshell, so each result is checked here.
start_width="$(width_of branches-pane)" || fail "could not read the Branches pane's width"
focus_element branches-pane-resize-handle
press_key Right
seconds_waited=0
shown_width="$start_width"
while [ "$shown_width" -le "$start_width" ]; do
    [ "$seconds_waited" -lt 30 ] || fail "Right on its handle left the Branches pane $start_width pixels wide"
    sleep 1
    seconds_waited=$((seconds_waited + 1))
    shown_width="$(width_of branches-pane)" || fail "could not read the Branches pane's width"
done

#
# Checks the branch pane is drawn with a width or, while another pane is maximised, with none.
# Usage: expect_branch_pane_width <shown|hidden>
#
expect_branch_pane_width() {
    local bounds left right
    bounds="$(bounds_of commit-pane)" || fail "could not read where the branch pane is"
    read -r left right <<< "$bounds"
    if [ "$1" = "shown" ]; then
        [ "$right" -gt "$left" ] || fail "the branch pane is hidden, from $left to $right"
    else
        [ "$right" -eq "$left" ] || fail "the branch pane shows, from $left to $right, while the Branches pane is maximised"
    fi
}

# The Branches pane maximises, hiding the branch pane, collapses into its strip and closes with its
# close button, which closes the panes to its right.
click branches-pane-maximise
wait_for_in_view branches-pane 30
expect_branch_pane_width hidden
click branches-pane-maximise
wait_for_element branches-pane-resize-handle 30
expect_branch_pane_width shown
click branches-pane-collapse
wait_for_text branches-pane-strip-title "Branches" 30
wait_for_missing_element branches-pane 5
click branches-pane-restore
wait_for_element branches-pane-row-main 30
click branches-pane-close
wait_for_missing_element branches-pane 30
wait_for_missing_element commit-pane 5

# A repo with no commits has no branches, which its Branches pane shows.
empty_repo="$ZIGGY_TEST_DIR/empty-repo"
git init --quiet --initial-branch=main "$empty_repo" || fail "could not create the empty repo at $empty_repo"
restart_app_on_start_page
open_repo_with_button "$empty_repo"
wait_for_text repo-details-branches-count "0" 30
click repo-details-branches
wait_for_text branches-pane-empty "There are no branches." 30
