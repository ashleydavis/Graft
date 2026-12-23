#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a newest commit that changes two files, starts
# the real app with remote control on, opens that repo with the welcome page's Open repo button and
# presses keys as a user does: with the commit details pane open and in view, Down and Up in the
# commit pane open other commits without the page scrolling sideways, and with the file pane open
# and in view, Down and Up in the commit's file list open other files without it scrolling either.
# See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
printf '# The test repo\n' > "$repo/README.md" || fail "could not change README.md"
printf 'The third note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
git -C "$repo" add README.md notes.txt || fail "could not add the two files"
git -C "$repo" -c user.name="Smoke Test" -c user.email=smoke-test@example.com -c commit.gpgsign=false commit --quiet --message "Change two files" || fail "could not commit the two files"
newest="$(git -C "$repo" rev-parse --short=7 HEAD)" || fail "could not read the newest commit's hash"
note="$(git -C "$repo" rev-parse --short=7 HEAD~1)" || fail "could not read the hash of \"Change the note\""
notes="$(git -C "$repo" rev-parse --short=7 HEAD~2)" || fail "could not read the hash of \"Add the notes\""
readme="$(git -C "$repo" rev-parse --short=7 HEAD~3)" || fail "could not read the hash of \"Add the readme\""

#
# Checks the repo details pane's left edge is where it was before the key, straight away and a
# second later, so the page has not scrolled sideways and is not scrolling smoothly either.
# Usage: check_not_scrolled <left edge before> <what the key did>
#
check_not_scrolled() {
    local edge
    edge="$(left_edge_of repo-details-pane)"
    [ "$edge" = "$1" ] || fail "the page scrolled sideways when $2: the repo details pane's left edge moved from $1 to $edge"
    sleep 1
    edge="$(left_edge_of repo-details-pane)"
    [ "$edge" = "$1" ] || fail "the page scrolled sideways after $2: the repo details pane's left edge moved from $1 to $edge"
}

start_app_on_start_page
open_repo_with_button "$repo"

# Down and Enter open the commit pane from the Commits link, Down and Enter open the newest commit's
# details, and Left makes the commit pane active again.
press_key Down
press_key Enter
wait_for_text commit-list "Change two files" 30
press_key Down
press_key Enter
wait_for_commit_heading "$newest"
wait_for_in_view commit-details-pane 30
press_key Left
edge="$(wait_for_left_edge_to_settle repo-details-pane)"

# Down opens each older commit and Up the newer one, and the page stays where it is.
press_key Down
wait_for_commit_heading "$note"
check_not_scrolled "$edge" "Down opened \"Change the note\""
press_key Down
wait_for_commit_heading "$notes"
check_not_scrolled "$edge" "Down opened \"Add the notes\""
press_key Down
wait_for_commit_heading "$readme"
check_not_scrolled "$edge" "Down opened \"Add the readme\""
press_key Up
wait_for_commit_heading "$notes"
check_not_scrolled "$edge" "Up opened \"Add the notes\""

# Back to the newest commit. Right makes the commit details pane active, with notes.txt selected as
# the file list opens, in the tree's order, and Enter opens its diff. Left makes the file list
# active again.
press_key Up
press_key Up
wait_for_commit_heading "$newest"
press_key Right
wait_for_text changed-file-README.md "README.md" 30
press_key Enter
wait_for_text file-pane-path "notes.txt" 30
wait_for_in_view file-pane 30
press_key Left
edge="$(wait_for_left_edge_to_settle repo-details-pane)"

# Down opens README.md's diff and Up notes.txt's again, and the page stays where it is.
press_key Down
wait_for_text file-pane-path "README.md" 30
check_not_scrolled "$edge" "Down opened README.md"
press_key Up
wait_for_text file-pane-path "notes.txt" 30
check_not_scrolled "$edge" "Up opened notes.txt"
press_key Down
wait_for_text file-pane-path "README.md" 30
check_not_scrolled "$edge" "Down opened README.md again"
