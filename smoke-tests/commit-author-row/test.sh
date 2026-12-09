#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own and adds commits by Ada Author: one she also
# made at the same time, whose "Commit details" pane shows one "Author" row, and one she made
# later, whose pane shows "Authored" and "Committed". Starts the real app with remote control on,
# opens the repo with the welcome page's Open repo button and checks each pane. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# Writes the text to notes.txt and commits it as Ada Author, authored at the first date and
# committed by her at the second. Usage: commit_as_ada <text> <message> <author date> <committer date>
#
commit_as_ada() {
    printf '%s\n' "$1" > "$repo/notes.txt"
    git -C "$repo" add notes.txt || fail "could not stage notes.txt"
    GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 \
        GIT_AUTHOR_NAME="Ada Author" GIT_AUTHOR_EMAIL="ada@example.com" GIT_AUTHOR_DATE="$3" \
        GIT_COMMITTER_NAME="Ada Author" GIT_COMMITTER_EMAIL="ada@example.com" GIT_COMMITTER_DATE="$4" \
        git -C "$repo" commit --quiet --message "$2" || fail "could not commit \"$2\""
}

commit_as_ada "The third note." "Add the third note" "2026-01-04T09:00:00+00:00" "2026-01-04T09:00:00+00:00"
same_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the commit made at the same time"
commit_as_ada "The fourth note." "Add the fourth note" "2026-01-05T09:00:00+00:00" "2026-01-06T09:00:00+00:00"
later_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the commit made later"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane

# The commit Ada made when she wrote it shows one "Author" row and no "Committed" row.
wait_for_element "commit-$same_hash" 30
click "commit-$same_hash"
wait_for_text commit-details-heading "${same_hash:0:7}" 30
wait_for_element commit-details-row 30
click commit-details-row
wait_for_text commit-details-title "Add the third note" 30
wait_for_text commit-details-author-label "Author" 30
wait_for_text commit-details-author "Ada Author <ada@example.com>" 30
wait_for_text commit-details-author "2026" 30
wait_for_missing_element commit-details-committer 30
label="$(text_of commit-details-author-label)"
[ "$label" = "Author" ] || fail "the author's row is labelled \"$label\", not \"Author\""

# The commit Ada made a day after she wrote it shows the "Authored" and "Committed" rows.
click "commit-$later_hash"
wait_for_text commit-details-heading "${later_hash:0:7}" 30
wait_for_element commit-details-row 30
click commit-details-row
wait_for_text commit-details-title "Add the fourth note" 30
wait_for_text commit-details-author-label "Authored" 30
wait_for_text commit-details-committer-label "Committed" 30
wait_for_text commit-details-committer "Ada Author <ada@example.com>" 30
