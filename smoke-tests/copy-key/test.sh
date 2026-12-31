#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a changed file and a staged new file, starts the
# real app with remote control on, opens the repo with the welcome page's Open repo button and
# presses Ctrl+C (Cmd+C on macOS) through the native app as a user does: on a selected commit, a
# selected file in the commit details pane, a pane with no item selected and both lists of the
# changes pane, then in the commit section's Summary box. After each press it pastes the clipboard
# into the keyboard shortcuts overlay's search box, or back into the Summary box, and checks what
# was copied. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

printf 'The changed readme.\n' > "$repo/README.md" || fail "could not change README.md"
mkdir -p "$repo/docs" || fail "could not create the docs directory"
printf 'A new file.\n' > "$repo/docs/new.txt" || fail "could not create docs/new.txt"
git -C "$repo" add docs/new.txt || fail "could not stage docs/new.txt"
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

#
# Waits until the text box with the data-id holds the text, and fails with what it did hold when it
# never does. Usage: wait_for_value <data-id> <text>
#
wait_for_value() {
    local waited=0
    local shown=""
    while [ "$waited" -lt 30 ]; do
        shown="$(value_of "$1")"
        if [ "$shown" = "$2" ]; then
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done
    echo "    page log: $(text_of experiment-log | tr ';' '\n')"
    if [ "$ZIGGY_SMOKE_PLATFORM" = "macos" ]; then
        echo "    the clipboard holds: $(pbpaste)"
    fi
    fail "$1 held \"$shown\", not \"$2\""
}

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
# Pastes the clipboard into the search box of the keyboard shortcuts overlay, which Ctrl+/ on the
# repo explorer page shows with the focus in that box, as a user does, and checks the box holds the text, so the test reads what
# the copy key put on the clipboard. Escape then closes the overlay, which gives the focus back to
# the repo explorer page. Usage: expect_clipboard <text>
#
expect_clipboard() {
    press_ctrl_slash repo-explorer-page
    wait_for_element shortcuts-overlay-search 30
    press_key CmdOrCtrl+V
    wait_for_value shortcuts-overlay-search "$1"
    press_key Escape
    wait_for_missing_element shortcuts-overlay 30
}

#
# Root cause experiment: presses the copy key. With EXPERIMENT_WAIT_FOR_COPY=1 it then waits until the page has recorded what the
# key does, so the next command cannot overtake it. Without it, it only presses the key, as the test always did.
# Usage: press_copy <what the page records when the key has done its work>
#
count_in_log() {
    text_of experiment-log | tr ';' '\n' | grep -cF "ms $1" || true
}
press_copy() {
    if [ "${EXPERIMENT_WAIT_FOR_COPY:-0}" != "1" ]; then
        press_key CmdOrCtrl+C
        return 0
    fi
    local before
    before="$(count_in_log "$1")"
    press_key CmdOrCtrl+C
    local waited=0
    while [ "$waited" -lt 200 ]; do
        if [ "$(count_in_log "$1")" -gt "$before" ]; then
            return 0
        fi
        sleep 0.05
        waited=$((waited + 1))
    done
    fail "the page never recorded \"$1\" after the copy key"
}

start_app_on_start_page
open_repo_with_button "$repo"

# Down and Enter open the commit pane, and Down selects the newest commit, whose full hash Ctrl+C
# copies.
press_key Down
press_key Enter
wait_for_text commit-list "Change the note" 30
press_key Down
press_copy "writeText done"
expect_clipboard "$head_hash"

# Enter opens the commit's details with the commit details pane active and its one changed file,
# notes.txt, selected. Ctrl+C copies the file's path.
press_key Enter
wait_for_element changed-file-notes.txt 30
wait_for_text changed-file-notes.txt "notes.txt" 30
press_copy "writeText done"
expect_clipboard "notes.txt"

# Escape twice closes the commit details pane and the commit pane, then Down and Enter open the
# changes pane with no row selected. Ctrl+C there copies nothing, so the clipboard still holds
# notes.txt.
press_key Escape
wait_for_missing_element commit-details-pane 30
press_key Escape
wait_for_missing_element commit-pane 30
press_key Down
press_key Enter
wait_for_element "change-unstaged-README.md" 30
wait_for_text "change-unstaged-README.md" "README.md" 30
wait_for_text "change-staged-docs/new.txt" "new.txt" 30
press_copy "key c"
expect_clipboard "notes.txt"

# Down selects the unstaged README.md and Ctrl+C copies its path, then Down selects the staged
# docs/new.txt and Ctrl+C copies its path from the root of the repo.
press_key Down
press_copy "writeText done"
expect_clipboard "README.md"
press_key Down
press_copy "writeText done"
expect_clipboard "docs/new.txt"

# In the Summary box, with docs/new.txt still selected in the changes pane, Ctrl+A and
# Ctrl+C copy the text selected in the box. The test clears the box and Ctrl+V pastes the text back.
type_text experiment-copy-delay "${EXPERIMENT_COPY_DELAY_MS:-0}"
type_text commit-summary "Fix the copy key"
focus_element commit-summary
press_key CmdOrCtrl+A
press_copy "copy in=commit-summary"
type_text commit-summary ""
press_key CmdOrCtrl+V
wait_for_value commit-summary "Fix the copy key"
echo "    page log: $(text_of experiment-log | tr ';' '\n')"
