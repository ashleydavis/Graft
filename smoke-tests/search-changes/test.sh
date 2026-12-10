#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own and changes it: a modified file, a deleted file,
# which is staged, and a new file in a new directory. Starts the real app with remote control on,
# opens the repo with the welcome page's Open repo button and opens the changes pane. It searches
# the Unstaged and Staged files with Ctrl+F and checks only the matching files show and Escape
# shows every file again, then does the same with the search button and the search box's close
# button. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 git -C "$repo" rm --quiet README.md || fail "could not delete and stage README.md"
mkdir -p "$repo/docs" || fail "could not create the docs directory"
printf 'A new file.\n' > "$repo/docs/new.txt" || fail "could not create docs/new.txt"

#
# Waits until the changes pane lists every changed file.
#
wait_for_every_file() {
    wait_for_element change-unstaged-notes.txt 30
    wait_for_element change-unstaged-docs/new.txt 30
    wait_for_element change-staged-README.md 30
}

#
# Types ".txt" in the changes pane's search box and checks only the two text files show, with
# the Staged list showing that no staged file matches and the box counting them out of every row.
#
search_for_text_files() {
    wait_for_element changes-search-box-input 30
    type_text changes-search-box-input ".txt"
    wait_for_missing_element change-staged-README.md 30
    wait_for_element change-unstaged-notes.txt 5
    wait_for_element change-unstaged-docs/new.txt 5
    wait_for_text changes-staged-empty "No staged file matches the search." 30
    wait_for_text changes-search-box-result "2 of 3" 30
}

start_app_on_start_page
open_repo_with_button "$repo"
click repo-details-changes
wait_for_element changes-pane 30
wait_for_every_file

# The Changes link's click leaves the repo details pane active, so Right makes the changes pane
# active, then Ctrl+F (Cmd+F on macOS) shows its search box, which takes the keys.
press_key Right
press_key CmdOrCtrl+F
wait_for_element changes-search-box 30
search_for_text_files

# Escape, pressed in the search box, hides it and shows every file again.
press_key Escape
wait_for_missing_element changes-search-box 30
wait_for_every_file
wait_for_missing_element changes-staged-empty 5

# The search button does what Ctrl+F does, and the box's close button does what Escape does.
click changes-search
wait_for_element changes-search-box 30
search_for_text_files
click changes-search-box-close
wait_for_missing_element changes-search-box 30
wait_for_every_file
