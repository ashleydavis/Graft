#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with remote control on, opens
# that repo with the welcome page's Open repo button and checks what each of the repo explorer
# page's columns shows: the commit pane's rows, the commit details pane a click on a commit opens
# and the file pane a click on a changed file opens, and that each pane that opens is scrolled into
# view. It turns the Author, Date and Short sha columns on in the commit pane's options drop-down
# first, because they start hidden. Then it opens a second test repo with more commits than the
# commit list shows at once, scrolls the list to its end and checks the header row naming the
# columns is still in view. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", which changed notes.txt.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
parent_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane
wait_for_element "commit-$head_hash" 30
# The author, date and short hash columns start hidden, so the test turns them on in the options
# drop-down before it checks the header row and the rows.
click commit-pane-options
wait_for_element commit-pane-options-toggle-column-author 30
click commit-pane-options-toggle-column-author
click commit-pane-options-toggle-column-date
click commit-pane-options-toggle-column-hash
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
wait_for_text commit-list-header-message "Message" 30
wait_for_text commit-list-header-author "Author" 30
wait_for_text commit-list-header-date "Date" 30
wait_for_text commit-list-header-hash "Hash" 30
wait_for_text "commit-$head_hash" "Change the note" 30
wait_for_text "commit-$head_hash" "main" 30
wait_for_text "commit-$head_hash" "Ada Author" 30
wait_for_text "commit-$head_hash" "${head_hash:0:7}" 30
wait_for_text "commit-$parent_hash" "Add the notes" 30
wait_for_text "commit-$parent_hash" "v1.0" 30
click "commit-$head_hash"
wait_for_element commit-details-pane 30
wait_for_in_view commit-details-pane 30
wait_for_element commit-details 30
wait_for_text commit-details-heading "${head_hash:0:7}" 30
wait_for_text commit-details-row "Commit details" 30
wait_for_missing_element commit-details-title 5
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_in_view commit-info-pane 30
wait_for_text commit-info-heading "Commit details" 30
wait_for_text commit-details-title "Change the note" 30
wait_for_text commit-details-description "The note now says what the second note is." 30
wait_for_text commit-details-hash "$head_hash" 30
wait_for_text commit-details-parents "${parent_hash:0:7}" 30
wait_for_text commit-details-author "Ada Author <ada@example.com>" 30
wait_for_text commit-details-author "2026" 30
wait_for_text commit-details-committer "Cy Committer <cy@example.com>" 30
wait_for_text commit-details-committer "2026" 30
wait_for_text changed-files-heading "Files changed (1)" 30
wait_for_text changed-file-notes.txt "notes.txt" 30
click changed-file-notes.txt
wait_for_element file-pane 30
wait_for_missing_element commit-info-pane 30
wait_for_in_view file-pane 30
wait_for_text file-pane-path "notes.txt" 30
wait_for_element file-diff 30
wait_for_text file-diff "The first note." 30
wait_for_text file-diff "The second note." 30
wait_for_element commit-pane 5

# A repo with more commits than the commit list shows at once, so the list scrolls. Scrolled to its
# end, the list no longer draws the newest commit's row, and the header row naming the columns is
# still in view above it.
long_repo="$ZIGGY_TEST_DIR/long-repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$long_repo" || fail "could not create the test repo at $long_repo"
for number in $(seq 1 60); do
    git -C "$long_repo" -c user.name="Smoke Test" -c user.email=smoke-test@example.com -c commit.gpgsign=false commit --quiet --allow-empty --message "Commit $number" || fail "could not add commit $number to the test repo at $long_repo"
done
long_head_hash="$(git -C "$long_repo" rev-parse HEAD)" || fail "could not read the newest commit of $long_repo"
answer_picker "$long_repo"
choose_menu_item open-repo
wait_for_text repo-details-name "long-repo" 30
open_commit_pane
wait_for_element "commit-$long_head_hash" 30
scroll_to_end commit-list-scroll
wait_for_missing_element "commit-$long_head_hash" 30
wait_for_in_view_of commit-list-header commit-pane 30
wait_for_text commit-list-header-message "Message" 30
wait_for_text commit-list-header-hash "Hash" 30
