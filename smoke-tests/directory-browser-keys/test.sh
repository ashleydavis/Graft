#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own holding a directory with two directories inside it and
# a test repo, keeps it in Graft's state file as the directory browsed to last, starts the real app
# with remote control on and opens the repo explorer page with no repo open. It presses the
# directory browser pane's keys as a user does: Down, E, Space, A, F, U, Backspace, Enter on a
# directory and on the repo, then Left and Right between the directory browser pane and the
# repo's panes, Up and Enter in the browser with the repo open and Escape back to the directory
# browser pane. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

browse_dir="$ZIGGY_TEST_DIR/browse"
mkdir -p "$browse_dir/a-dir/inner-one" "$browse_dir/a-dir/inner-two" || fail "could not make the directories in $browse_dir"
repo="$browse_dir/b-repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
jq -n --arg directory "$browse_dir" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"

start_app_on_start_page
open_sidebar_page repo-explorer
wait_for_text directory-browser-current "browse" 30
wait_for_element directory-tree-row-a-dir 30
wait_for_element directory-tree-row-b-repo 30

# Down selects a-dir, E opens it, reading the directories inside it and Space closes it.
press_key Down
press_key E
wait_for_element directory-tree-row-a-dir/inner-one 30
wait_for_element directory-tree-row-a-dir/inner-two 30
press_key Space
wait_for_missing_element directory-tree-row-a-dir/inner-one 30

# A expands every directory and A again collapses them all.
press_key A
wait_for_element directory-tree-row-a-dir/inner-one 30
press_key A
wait_for_missing_element directory-tree-row-a-dir/inner-one 30

# F focuses the tree on a-dir and U goes back to the directory above.
press_key F
wait_for_text directory-tree-focused-path "a-dir" 30
wait_for_missing_element directory-tree-row-b-repo 30
press_key U
wait_for_missing_element directory-tree-focused-path 30
wait_for_element directory-tree-row-b-repo 30

# Backspace goes up a directory and Enter on browse, the first directory there, goes back into it.
press_key Backspace
wait_for_text directory-browser-current "$(basename "$ZIGGY_TEST_DIR")" 30
wait_for_element directory-tree-row-browse 30
press_key Down
press_key Enter
wait_for_text directory-browser-current "browse" 30

# Down twice selects the repo and Enter opens it with its commits and the commit pane is active.
wait_for_element directory-tree-row-b-repo 30
press_key Down
press_key Down
press_key Enter
wait_for_element repo-details-pane 30
wait_for_text commit-list "Add the readme" 30

# Left twice makes the directory browser pane active, where Up selects a-dir and Enter goes into it
# while the repo stays open.
press_key Left
press_key Left
press_key Up
press_key Enter
wait_for_text directory-browser-current "a-dir" 30
wait_for_element repo-details-pane 5

# Right makes the repo details pane active and Right again the commit pane, where Down selects the
# newest commit and Enter opens its details.
press_key Right
press_key Right
press_key Down
press_key Enter
wait_for_element commit-details 30

# Escape closes the commit details pane, then the commit pane, then the repo, which makes the
# directory browser pane active, where Backspace goes up a directory.
press_key Escape
wait_for_missing_element commit-details 30
press_key Escape
wait_for_missing_element commit-pane 30
press_key Escape
wait_for_missing_element repo-details-pane 30
press_key Backspace
wait_for_text directory-browser-current "browse" 30
