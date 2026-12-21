#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on and opens
# that repo with the welcome page's Open repo button. It opens the commit pane and checks the author,
# date and short hash columns are hidden and the badges show, turns the Author column on in the
# options drop-down and checks the author shows in the header and the rows, waits until Graft's state
# file holds the choice, starts Graft again and checks Author still shows and the other columns are
# still hidden. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note".
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

#
# Waits until Graft's state file holds the value at the key path. Usage: wait_for_saved_state <key path> <value>
#
wait_for_saved_state() {
    local state_file="$ZIGGY_TEST_DIR/state/state.json"
    local waited=0
    while [ "$(jq -c --arg path "$1" 'getpath($path | split("."))' "$state_file" 2>/dev/null)" != "$2" ]; do
        if [ "$waited" -ge 300 ]; then
            cat "$state_file" >&2 2>/dev/null
            fail "the state file $state_file did not hold $2 at $1 within 30 seconds"
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

start_app_on_start_page
open_repo_with_button "$repo"
open_commit_pane
wait_for_element "commit-$head_hash" 30

# With no saved choice the author, date and short hash columns are hidden and the badges show.
wait_for_missing_element commit-list-header-author 5
wait_for_missing_element commit-list-header-date 5
wait_for_missing_element commit-list-header-hash 5
wait_for_element "commit-refs-$head_hash" 30
wait_for_text "commit-refs-$head_hash" "main" 30
wait_for_text "commit-$head_hash" "Change the note" 30

# Turning the Author column on shows the author in the header and the rows.
click commit-pane-options
wait_for_element commit-pane-options-toggle-column-author 30
click commit-pane-options-toggle-column-author
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
wait_for_text commit-list-header-author "Author" 30
wait_for_text "commit-$head_hash" "Ada Author" 30
wait_for_saved_state commits.columns.author true

# Graft starts again with the author column as it was left, and the other columns still hidden.
restart_app_on_start_page
open_repo_with_button "$repo"
open_commit_pane
wait_for_element "commit-$head_hash" 30
wait_for_text commit-list-header-author "Author" 30
wait_for_text "commit-$head_hash" "Ada Author" 30
wait_for_missing_element commit-list-header-date 5
wait_for_missing_element commit-list-header-hash 5