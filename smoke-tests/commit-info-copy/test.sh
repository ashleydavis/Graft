#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on, opens
# that repo with the welcome page's Open repo button and opens the "Commit details" pane of the
# newest commit, which has a description. It clicks the title's, the description's and the hash's
# copy buttons, checks each shows its tick and pastes the clipboard into the keyboard shortcuts
# overlay's search box to check what was copied. Last, it opens the "Commit details" pane of a
# commit with no description and checks it has no description copy button. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", whose message has a description, and its
# parent, "Add the notes", whose message is only a title.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
notes_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"

#
# Presses Ctrl+/ on the element with the data-id, with the key-down test command, because the
# native app's press-key takes only Ziggy's shortcut syntax, which refuses `/` as a key. It sends a
# keydown of Control first, as a user presses Control before `/`, because Graft opens or closes the
# overlay once per press of Control. Usage: press_ctrl_slash <data-id>
#
press_ctrl_slash() {
    local answer
    answer="$(control "{\"command\":\"key-down\",\"dataId\":\"$1\",\"key\":\"Control\",\"ctrl\":true}")"
    if [ "$(printf '%s' "$answer" | jq -r '.ok')" != "true" ]; then
        fail "pressing Control on $1 failed: $answer"
    fi
    answer="$(control "{\"command\":\"key-down\",\"dataId\":\"$1\",\"key\":\"/\",\"ctrl\":true}")"
    if [ "$(printf '%s' "$answer" | jq -r '.ok')" != "true" ]; then
        fail "pressing Ctrl+/ on $1 failed: $answer"
    fi
}

#
# Clicks the copy button with the data-id and checks it shows its tick, then pastes the clipboard
# into the search box of the keyboard shortcuts overlay, which Ctrl+/ on the repo explorer page
# shows with the focus in that box, as a user does, and checks the box holds the text. Escape then closes the overlay.
# Usage: copy_and_check <data-id> <text>
#
copy_and_check() {
    click "$1"
    wait_for_element "$1-copied" 5
    press_ctrl_slash repo-explorer-page
    wait_for_element shortcuts-overlay-search 30
    press_key CmdOrCtrl+V
    wait_for_value shortcuts-overlay-search "$2" 30 || fail "$1 did not copy \"$2\""
    press_key Escape
    wait_for_missing_element shortcuts-overlay 30
}

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane
wait_for_element "commit-$head_hash" 30
click "commit-$head_hash"
wait_for_text changed-file-notes.txt "notes.txt" 30
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_text commit-details-title "Change the note" 30

copy_and_check commit-details-copy-summary "Change the note"
copy_and_check commit-details-copy-description "The note now says what the second note is."
copy_and_check commit-details-copy-hash "$head_hash"

#
# The parent's message is only a title, so its "Commit details" pane has the title's and the
# hash's copy buttons but none for a description.
#
click "commit-$notes_hash"
wait_for_commit_heading "${notes_hash:0:7}"
wait_for_element commit-details-row 30
click commit-details-row
wait_for_text commit-details-title "Add the notes" 30
wait_for_element commit-details-copy-summary 30
wait_for_element commit-details-copy-hash 30
wait_for_missing_element commit-details-copy-description 30
