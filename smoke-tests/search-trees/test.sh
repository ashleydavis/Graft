#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own holding a test repo and two plain directories, keeps
# it in Graft's state file as the directory browsed to last, starts the real app with remote
# control on and opens the repo explorer page with no repo open. It searches the directory
# browser's tree with Ctrl+F and checks only the matching directories show and Escape shows them
# all again, then does the same with the tree's search button and the search box's close button.
# See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

browse_dir="$ZIGGY_TEST_DIR/browse"
mkdir -p "$browse_dir/plain-dir" "$browse_dir/other-dir" || fail "could not make the directories in $browse_dir"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$browse_dir/test-repo" || fail "could not create the test repo in $browse_dir"

#
# Keeps the directory in Graft's state file as the directory browsed to last, so the browser starts
# there.
#
mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
jq -n --arg directory "$browse_dir" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"

#
# Waits until the directory browser's tree shows every directory in the browsed directory.
#
wait_for_every_directory() {
    wait_for_element directory-tree-row-plain-dir 30
    wait_for_element directory-tree-row-other-dir 30
    wait_for_element directory-tree-row-test-repo 30
}

#
# Types "plain" in the directory browser's search box and checks only plain-dir shows, with the
# box counting it out of the tree's rows.
#
search_for_plain() {
    wait_for_element directory-tree-search-box-input 30
    type_text directory-tree-search-box-input "plain"
    wait_for_missing_element directory-tree-row-test-repo 30
    wait_for_missing_element directory-tree-row-other-dir 5
    wait_for_element directory-tree-row-plain-dir 5
    wait_for_text directory-tree-search-box-result "1 of 3" 30
}

start_app_on_start_page
open_sidebar_page repo-explorer
wait_for_element directory-browser-pane 30
wait_for_text directory-browser-current "browse" 30
wait_for_every_directory

# With no repo open the directory browser pane is active and its tree has the keys, so Ctrl+F
# (Cmd+F on macOS) shows the tree's search box, which takes the keys.
press_key CmdOrCtrl+F
wait_for_element directory-tree-search-box 30
search_for_plain

# Escape, pressed in the search box, hides it and shows every directory again.
press_key Escape
wait_for_missing_element directory-tree-search-box 30
wait_for_every_directory

# The tree's search button does what Ctrl+F does, and the box's close button does what Escape does.
click directory-tree-search
wait_for_element directory-tree-search-box 30
search_for_plain
click directory-tree-search-box-close
wait_for_missing_element directory-tree-search-box 30
wait_for_every_directory
