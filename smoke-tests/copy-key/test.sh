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

start_app_on_start_page
open_repo_with_button "$repo"

# Down and Enter open the commit pane, and Down selects the newest commit, whose full hash Ctrl+C
# copies.
press_key Down
press_key Enter
wait_for_text commit-list "Change the note" 30
press_key Down
press_key CmdOrCtrl+C
expect_clipboard "$head_hash"

# Enter opens the commit's details with the commit details pane active and its one changed file,
# notes.txt, selected. Ctrl+C copies the file's path.
press_key Enter
wait_for_element changed-file-notes.txt 30
wait_for_text changed-file-notes.txt "notes.txt" 30
press_key CmdOrCtrl+C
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
press_key CmdOrCtrl+C
expect_clipboard "notes.txt"

# Down selects the unstaged README.md and Ctrl+C copies its path, then Down selects the staged
# docs/new.txt and Ctrl+C copies its path from the root of the repo.
press_key Down
press_key CmdOrCtrl+C
expect_clipboard "README.md"
press_key Down
press_key CmdOrCtrl+C
expect_clipboard "docs/new.txt"

# In the Summary box, with docs/new.txt still selected in the changes pane, Ctrl+A and
# Ctrl+C copy the text selected in the box. The test clears the box and Ctrl+V pastes the text back.
#
# Root cause experiment: the step above, repeated EXPERIMENT_ITERATIONS times in one app. EXPERIMENT_COPY_DELAY_MS holds back the
# Copy action. EXPERIMENT_WAIT_FOR_COPY=1 waits until the page has seen the copy before the box is cleared. After each try the
# page's own record of what happened, in order, is printed.
#
wait_for_log() {
    local waited=0
    while [ "$waited" -lt 200 ]; do
        case "$(text_of experiment-log)" in
            *"$1"*)
                return 0
                ;;
        esac
        sleep 0.05
        waited=$((waited + 1))
    done
    fail "the page never recorded \"$1\": $(text_of experiment-log)"
}
iterations="${EXPERIMENT_ITERATIONS:-1}"
failures=0
type_text experiment-copy-delay "${EXPERIMENT_COPY_DELAY_MS:-0}"
for iteration in $(seq 1 "$iterations"); do
    if [ "$ZIGGY_SMOKE_PLATFORM" = "macos" ]; then
        printf 'docs/new.txt' | pbcopy
        type_text experiment-clipboard ""
    else
        type_text experiment-clipboard "docs/new.txt"
    fi
    wait_for_log "clipboard-set"
    type_text commit-summary "Fix the copy key"
    focus_element commit-summary
    press_key CmdOrCtrl+A
    press_key CmdOrCtrl+C
    if [ "${EXPERIMENT_WAIT_FOR_COPY:-0}" = "1" ]; then
        wait_for_log "ms copy in=commit-summary"
    fi
    type_text commit-summary ""
    press_key CmdOrCtrl+V
    waited=0
    held="$(value_of commit-summary)"
    while [ "$held" = "" ] && [ "$waited" -lt 100 ]; do
        sleep 0.05
        waited=$((waited + 1))
        held="$(value_of commit-summary)"
    done
    if [ "$held" = "Fix the copy key" ]; then
        echo "try $iteration ok"
    else
        failures=$((failures + 1))
        echo "try $iteration FAILED: commit-summary held \"$held\", not \"Fix the copy key\""
    fi
    if [ "$held" != "Fix the copy key" ] || [ "$iteration" -le 2 ]; then
        sleep 0.5
        echo "    page log: $(text_of experiment-log)"
    fi
done
echo "TRIES: $failures of $iterations failed"
[ "$failures" -eq 0 ] || fail "$failures of $iterations tries held the wrong text"
