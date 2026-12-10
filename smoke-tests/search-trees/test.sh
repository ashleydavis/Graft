#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own holding a test repo and two plain directories, keeps
# it in Graft's state file as the directory browsed to last, starts the real app with remote
# control on and opens the repo explorer page with no repo open. It searches the directory
# browser's tree with Ctrl+F and checks only the matching directories show and Escape shows them
# all again, then does the same with the tree's search button and the search box's close button.
# It then opens the Tree view page and searches the sample project's tree the same two ways,
# checking each matching file keeps the directories above it. See test.md.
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

#
# Waits until the sample tree shows its rows with every directory open.
#
wait_for_every_sample_row() {
    wait_for_element sample-tree-row-docs/setup.md 30
    wait_for_element sample-tree-row-frontend/src/main.tsx 30
    wait_for_element sample-tree-row-backend/src/lib/git.zig 30
}

#
# Types "zig" in the sample tree's search box and checks only the two Zig files show, with the run
# of directories above them, and the box counting them out of the tree's rows.
#
search_for_zig() {
    wait_for_element sample-tree-search-box-input 30
    type_text sample-tree-search-box-input "zig"
    wait_for_missing_element sample-tree-row-docs 30
    wait_for_missing_element sample-tree-row-frontend/src 5
    wait_for_element sample-tree-row-backend/src/lib 5
    wait_for_element sample-tree-row-backend/src/lib/git.zig 5
    wait_for_element sample-tree-row-backend/src/lib/actions.zig 5
    wait_for_text sample-tree-search-box-result "2 of" 30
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

# The Tree view page's sample tree: once the tree has the keyboard focus, Ctrl+F shows its search
# box.
open_sidebar_page tree-view
wait_for_every_sample_row
focus_element sample-tree
press_key CmdOrCtrl+F
wait_for_element sample-tree-search-box 30
search_for_zig
press_key Escape
wait_for_missing_element sample-tree-search-box 30
wait_for_every_sample_row

click sample-tree-search
wait_for_element sample-tree-search-box 30
search_for_zig
click sample-tree-search-box-close
wait_for_missing_element sample-tree-search-box 30
wait_for_every_sample_row
