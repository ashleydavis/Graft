#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on, opens
# that repo with the welcome page's Open repo button and opens panes until the file pane is in view
# and the commit pane is off the left edge of the window. It checks that Left, then Escape, then a
# click on the visible part of the commit details pane each scroll the pane they make active back
# into view, and that Left from the commit pane scrolls the repo details pane into view. It then
# checks that a click on a row of the hidden commit pane or on the hidden repo details pane's
# Commits link, which close the panes to their right, scroll the pane clicked into view. See
# test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Waits until the element with the data-id has part of it outside the window, so the check that it
# scrolls back into view starts with it out of view, and fails when it never leaves.
# Usage: wait_for_out_of_view <data-id> <seconds>
#
wait_for_out_of_view() {
    local waited=0
    local response=""
    while [ "$waited" -lt "$2" ]; do
        response="$(control "{\"command\":\"in-view\",\"dataId\":\"$1\"}")"
        if [ "$(printf '%s' "$response" | jq -r '.ok')" = "false" ]; then
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done
    fail "$1 stayed in view. The last response was: $response"
}

#
# Clicks the newest commit and its changed file, as a user does, so the file pane opens and
# scrolls into view, then checks the commit pane is off the left edge of the window.
# Usage: open_file_pane
#
open_file_pane() {
    click "commit-$head_hash"
    wait_for_commit_heading "${head_hash:0:7}"
    wait_for_text changed-file-notes.txt "notes.txt" 30
    click changed-file-notes.txt
    wait_for_element file-pane 30
    wait_for_in_view file-pane 30
    wait_for_out_of_view commit-pane 30
}

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", which changed notes.txt.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane
wait_for_text "commit-$head_hash" "Change the note" 30

#
# Opening the file pane leaves the commit details pane active. Left makes the commit pane active,
# which scrolls back into view. Left again makes the repo details pane active, which scrolls into
# view in turn.
#
open_file_pane
press_key Left
wait_for_in_view commit-pane 30
press_key Left
wait_for_in_view repo-details-pane 30
press_key Right

#
# Right twice more makes the file pane active, which scrolls into view again. Escape twice closes
# the file pane, then the commit details pane, which makes the commit pane active and in view.
#
press_key Right
press_key Right
wait_for_in_view file-pane 30
wait_for_out_of_view commit-pane 30
press_key Escape
wait_for_missing_element file-pane 30
press_key Escape
wait_for_missing_element commit-details-pane 30
wait_for_in_view commit-pane 30

#
# Opening the file pane leaves the commit details pane active, so a click in the file pane makes
# the file pane active first. A click on the visible part of the commit details pane, beside the
# file pane, then makes it active, which scrolls the whole of it into view.
#
open_file_pane
wait_for_out_of_view commit-details-pane 30
click file-pane-path
wait_for_in_view file-pane 30
wait_for_out_of_view commit-details-pane 30
click commit-details-pane
wait_for_in_view commit-details-pane 30

#
# A click on the newest commit's row in the commit pane, which is off the left edge of the window,
# closes the file pane and makes the commit pane active, which scrolls the whole of it into view.
#
wait_for_out_of_view commit-pane 30
click "commit-$head_hash"
wait_for_missing_element file-pane 30
wait_for_in_view commit-pane 30

#
# With the file pane open again, a click on the repo details pane's Commits link, off the left edge
# of the window, closes the panes right of the commit pane and makes the repo details pane active,
# which scrolls the whole of it into view.
#
click changed-file-notes.txt
wait_for_element file-pane 30
wait_for_in_view file-pane 30
wait_for_out_of_view repo-details-pane 30
click repo-details-commits
wait_for_missing_element commit-details-pane 30
wait_for_in_view repo-details-pane 30
