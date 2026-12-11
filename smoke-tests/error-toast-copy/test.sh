#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a pre-commit hook that writes two lines and
# fails, starts the real app with remote control on, opens the repo, stages notes.txt and commits.
# It checks the error toast is still on screen 6 seconds after it opens and its Copy button is below
# its Dismiss button with a gap between them, clicks Copy, pastes the clipboard into the
# Description box and checks the box holds the toast's full text with its line breaks, then clicks
# Dismiss and checks the toast has gone. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Prints where the element with the data-id is in the window from top to bottom, as <top> <bottom>,
# in whole pixels, so the test can check the gap between the toast's buttons. It fails with the
# remote control server's answer when the bounds cannot be read. Usage: vertical_bounds_of <data-id>
#
vertical_bounds_of() {
    local answer
    answer="$(control "{\"command\":\"bounds\",\"dataId\":\"$1\"}")"
    if [ "$(printf '%s' "$answer" | jq -r '.ok')" != "true" ]; then
        fail "reading where $1 is failed: $answer"
    fi
    printf '%s' "$answer" | jq -r '.value | fromjson | "\(.top) \(.bottom)"'
}

#
# The app runs git with this test's environment. The user's own git config and hooks would change
# the commit, so git runs with an empty global config and the system config switched off, and the
# commit's author and committer are fixed, as create-test-repo.sh fixes them.
#
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME="Ada Author"
export GIT_AUTHOR_EMAIL="ada@example.com"
export GIT_COMMITTER_NAME="Cy Committer"
export GIT_COMMITTER_EMAIL="cy@example.com"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
printf 'The committed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
mkdir -p "$repo/.git/hooks" || fail "could not create the test repo's hooks directory"
printf '#!/bin/sh\necho "The pre-commit hook refused the commit." >&2\necho "Fix the problem and commit again." >&2\nexit 1\n' > "$repo/.git/hooks/pre-commit" || fail "could not write the pre-commit hook"
chmod +x "$repo/.git/hooks/pre-commit" || fail "could not make the pre-commit hook executable"

start_app_on_start_page
open_repo_with_button "$repo"
click repo-details-changes
wait_for_element changes-pane 30
wait_for_text "change-unstaged-notes.txt" "notes.txt" 30
click "stage-notes.txt"
wait_for_element "change-staged-notes.txt" 30
type_text commit-summary "Commit the note"
click commit-button
wait_for_text error-toast-text "Fix the problem and commit again." 30
toast_text="$(text_of error-toast-text)"
case "$toast_text" in
    *"Git did not make the commit:"*"The pre-commit hook refused the commit."*"Fix the problem and commit again."*)
        ;;
    *)
        fail "the error toast shows \"$toast_text\", not git's error text"
        ;;
esac
case "$toast_text" in
    *$'\n'*)
        ;;
    *)
        fail "the error toast's text \"$toast_text\" has no line breaks"
        ;;
esac

# A toast stays until it is dismissed, so it is still there 6 seconds after it opens.
sleep 6
wait_for_element error-toast 1

# The Copy button is below the Dismiss button, with at least 15 pixels between them once each edge
# is rounded to a whole pixel, so a click meant for Copy lands on Copy.
dismiss_bounds="$(vertical_bounds_of error-toast-dismiss)"
copy_bounds="$(vertical_bounds_of error-toast-copy)"
read -r _dismiss_top dismiss_bottom <<< "$dismiss_bounds"
read -r copy_top _copy_bottom <<< "$copy_bounds"
if [ "$((copy_top - dismiss_bottom))" -lt 15 ]; then
    fail "the Copy button ($copy_bounds) is not at least 15 pixels below the Dismiss button ($dismiss_bounds)"
fi

click error-toast-copy
wait_for_element error-toast-copy-copied 5
type_text commit-description ""
focus_element commit-description
press_key CmdOrCtrl+V
wait_for_value commit-description "$toast_text" 30 || fail "the Description box holds \"$(value_of commit-description)\" after the paste, not the toast's text \"$toast_text\""
wait_for_element error-toast 1

click error-toast-dismiss
wait_for_missing_element error-toast 2

