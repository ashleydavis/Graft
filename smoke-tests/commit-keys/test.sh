#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on, opens
# that repo with the welcome page's Open repo button, opens the About page from the left sidebar and
# presses keys as a user does: Left in the breadcrumb trail drop-down's search box moves its cursor,
# Ctrl+1 opens the repo explorer, the arrow keys and Enter open the commit pane from the repo
# details pane's Commits link, then a commit, Up and Down in the commit pane show another commit's
# details at once, Up and Down in the commit details pane after Enter, a click in it or Right open
# no other commit, Enter opens one of its files, Escape closes the panes one at a time and then the
# repo, which is opened again, Ctrl+1 returns to the repo explorer from the Help page and Escape
# then Enter at once closes the commit pane and opens it again while it animates. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Waits two seconds after the keys and checks the commit details pane's heading still names "Change
# the note" by its short hash, so the keys opened no other commit.
# Usage: check_commit_stays <what the keys were>
#
check_commit_stays() {
    sleep 2
    local shown
    shown="$(text_of commit-details-heading)"
    case "$shown" in
        *"${head_hash:0:7}"*)
            ;;
        *)
            fail "$1 in the commit details pane opened another commit: $shown"
            ;;
    esac
}

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", and its parent, "Add the notes", which the
# commit details pane's heading names by their short hashes.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
notes_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page about

# In the drop-down's search box, which has the focus when the drop-down opens, Left moves the
# cursor before the "a" typed, so "b" goes in front of it: the box holds "ba", which no page matches.
click breadcrumb-page
wait_for_element breadcrumb-page-menu 30
press_key a
press_key Left
press_key b
wait_for_text breadcrumb-page-no-match "No page matches \"ba\"." 30
press_key Escape
wait_for_missing_element breadcrumb-page-menu 30

# Ctrl+1 (Cmd+1 on macOS) opens the repo explorer.
press_key CmdOrCtrl+1
wait_for_element repo-explorer-page 30
wait_for_element repo-details-pane 30
wait_for_missing_element commit-pane 5

# Down selects the repo details pane's Commits link and Enter opens the commit pane.
press_key Down
press_key Enter
wait_for_text commit-list "Add the readme" 30

# Down twice selects the second commit, "Add the notes", and Enter opens its details.
press_key Down
press_key Down
press_key Enter
wait_for_element commit-details 30
wait_for_commit_heading "${notes_hash:0:7}"

# Left returns to the commit pane. Up selects the newest commit and the commit details pane shows
# it at once, then Down and Up move the details back and forth.
press_key Left
press_key Up
wait_for_commit_heading "${head_hash:0:7}"
press_key Down
wait_for_commit_heading "${notes_hash:0:7}"
press_key Up
wait_for_commit_heading "${head_hash:0:7}"

# Enter makes the commit details pane active. Down and Up there move only through the commit's one
# changed file, so they open no other commit.
press_key Enter
wait_for_commit_heading "${head_hash:0:7}"
wait_for_text changed-file-notes.txt "notes.txt" 30
press_key Down
press_key Up
check_commit_stays "Down and Up after Enter"

# A click in the commit details pane makes it active, and Down there opens no other commit.
press_key Left
click commit-details-heading
press_key Down
check_commit_stays "Down after a click"

# Right from the commit pane makes the commit details pane active, and Up there opens no other
# commit.
press_key Left
press_key Right
press_key Up
check_commit_stays "Up after Right"

# Up left the "Commit details" row above the files selected, so Down selects the one changed file
# and Enter opens it, as the commit details pane is still active.
press_key Down
press_key Enter
wait_for_element file-pane 30
wait_for_text file-pane-path "notes.txt" 30
wait_for_text file-diff "+The second note." 30

# Escape closes the file pane, then the commit details pane, then the commit pane, then the repo,
# which leaves the directory browser pane alone. The repo is then opened again.
press_key Escape
wait_for_missing_element file-pane 30
wait_for_element commit-details-pane 5
press_key Escape
wait_for_missing_element commit-details-pane 30
wait_for_element commit-pane 5
press_key Escape
wait_for_missing_element commit-pane 30
press_key Escape
wait_for_missing_element repo-details-pane 30
wait_for_element directory-browser-pane 5
open_sidebar_page welcome
open_repo_with_button "$repo"

# Ctrl+1 returns to the repo explorer from the Help page.
open_sidebar_page help
press_key CmdOrCtrl+1
wait_for_element repo-explorer-page 30
press_key Down
press_key Enter
wait_for_text commit-list "Change the note" 30

# Escape closes the commit pane and Enter, pressed at once while the pane animates as it closes,
# opens it again. The pane stays open once the animation is over.
press_key Escape
press_key Enter
wait_for_text commit-list "Change the note" 30
sleep 1
wait_for_element commit-pane 5
