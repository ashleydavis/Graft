#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on, opens
# the repo with the welcome page's Open repo button and opens the commit pane. It searches the
# commit list with Ctrl+F and checks only the matching commits show and Escape shows every commit
# again, then does the same with the search button and the search box's close button, and checks
# Ctrl+F in the file pane shows no search box. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's commits, newest first: "Change the note", "Add the notes" and "Add the readme".
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
notes_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the test repo's second commit"
readme_hash="$(git -C "$repo" rev-parse HEAD~2)" || fail "could not read the test repo's first commit"

#
# Waits until the commit list shows every commit of the test repo.
#
wait_for_every_commit() {
    wait_for_element "commit-$head_hash" 30
    wait_for_element "commit-$notes_hash" 30
    wait_for_element "commit-$readme_hash" 30
}

#
# Types "note" in the commit search box and checks only the two commits whose titles hold it show,
# with the box counting them out of the commits read.
#
search_for_note() {
    wait_for_element commit-search-input 30
    type_text commit-search-input "note"
    wait_for_missing_element "commit-$readme_hash" 30
    wait_for_element "commit-$head_hash" 5
    wait_for_element "commit-$notes_hash" 5
    wait_for_text commit-search-result "2 of 3" 30
}

start_app_on_start_page
open_repo_with_button "$repo"
open_commit_pane
wait_for_every_commit

# The Commits link's click leaves the repo details pane active, so Right makes the commit pane
# active, then Ctrl+F (Cmd+F on macOS) shows its search box, which takes the keys.
press_key Right
press_key CmdOrCtrl+F
wait_for_element commit-search 30
search_for_note

# Escape, pressed in the search box, hides it and shows every commit again.
press_key Escape
wait_for_missing_element commit-search 30
wait_for_every_commit

# The search button does what Ctrl+F does, and the box's close button does what Escape does.
click commit-pane-search
wait_for_element commit-search 30
search_for_note
click commit-search-close
wait_for_missing_element commit-search 30
wait_for_every_commit

# Ctrl+F in the file pane, which has no search, shows no search box.
click "commit-$head_hash"
wait_for_text changed-file-notes.txt "notes.txt" 30
click changed-file-notes.txt
wait_for_element file-pane 30
press_key Right
press_key CmdOrCtrl+F
sleep 1
wait_for_missing_element commit-search 5
wait_for_missing_element changed-files-search 5
