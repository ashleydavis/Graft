#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own holding two test repos with a directory that is not a
# repo between them, keeps it in Graft's state file as the directory browsed to last, starts the
# real app with remote control on and opens the repo explorer page with no repo open. It moves with
# Down and Up through the directory browser pane, the repo details pane, the commit pane, the
# commit details pane, the changes pane and the Branches pane, and checks each move opens the
# selected item's pane to the right at once while the next Up or Down still moves through the same
# pane. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Waits until the repo details pane names the repo, so the move opened that repo.
# Usage: wait_for_repo <repo name>
#
wait_for_repo() {
    wait_for_text repo-details-name "$1" 30
}

browse_dir="$ZIGGY_TEST_DIR/browse"
mkdir -p "$browse_dir/b-dir" || fail "could not make the directory $browse_dir/b-dir"
first_repo="$browse_dir/a-repo"
second_repo="$browse_dir/c-repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$first_repo" || fail "could not create the test repo at $first_repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$second_repo" || fail "could not create the test repo at $second_repo"
printf 'A changed readme.\n' > "$first_repo/README.md" || fail "could not change README.md in $first_repo"
printf 'A changed note.\n' > "$first_repo/notes.txt" || fail "could not change notes.txt in $first_repo"
mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
jq -n --arg directory "$browse_dir" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"

#
# The first repo's newest commit, "Change the note", and its parent, "Add the notes", which the
# commit details pane's heading names by their short hashes.
#
head_hash="$(git -C "$first_repo" rev-parse HEAD)" || fail "could not read the first repo's newest commit"
notes_hash="$(git -C "$first_repo" rev-parse HEAD~1)" || fail "could not read the parent of the first repo's newest commit"

start_app_on_start_page
open_sidebar_page repo-explorer
wait_for_element directory-tree-row-a-repo 30
wait_for_element directory-tree-row-c-repo 30

# Down onto a-repo opens its repo details pane alone, with the directory browser pane still active.
press_key Down
wait_for_repo "a-repo"
wait_for_missing_element commit-pane 5

# Down onto b-dir, which is not a repo, leaves a-repo open. Down again opens c-repo in its place and
# Up twice opens a-repo again, so the browser kept the keys all along.
press_key Down
sleep 1
wait_for_repo "a-repo"
press_key Down
wait_for_repo "c-repo"
press_key Up
press_key Up
wait_for_repo "a-repo"

# Right makes the repo details pane active. Down opens the commit pane from the Commits link, Down
# again opens the changes pane in its place and Up opens the commit pane again, so the repo details
# pane kept the keys.
press_key Right
press_key Down
wait_for_text commit-list "Add the readme" 30
press_key Down
wait_for_element changes-pane 30
wait_for_missing_element commit-pane 30
press_key Up
wait_for_text commit-list "Add the readme" 30
wait_for_missing_element changes-pane 30

# Right makes the commit pane active. Down opens the newest commit's details and Down again the
# next commit's, so the commit pane kept the keys.
press_key Right
press_key Down
wait_for_commit_heading "${head_hash:0:7}"
press_key Down
wait_for_commit_heading "${notes_hash:0:7}"

# Right makes the commit details pane active, with notes.txt, the commit's one file, selected. Down
# stays on it and opens its diff, Up opens the "Commit details" pane in its place and Down opens
# the diff again, so the commit details pane kept the keys.
press_key Right
wait_for_element changed-file-notes.txt 30
press_key Down
wait_for_text file-pane-path "notes.txt" 30
press_key Up
wait_for_element commit-info-pane 30
press_key Down
wait_for_text file-pane-path "notes.txt" 30

# Left twice makes the repo details pane active, where Down opens the changes pane and closes the
# commit pane and the panes to its right.
press_key Left
press_key Left
press_key Down
wait_for_element changes-pane 30
wait_for_missing_element commit-details 30
wait_for_missing_element file-pane 30

# Right makes the changes pane active. Down opens the first unstaged file's diff and Down again the
# next one's, in the tree's order, so the changes pane kept the keys.
press_key Right
wait_for_element change-unstaged-README.md 30
press_key Down
wait_for_text file-pane-path "notes.txt" 30
press_key Down
wait_for_text file-pane-path "README.md" 30

# Left makes the repo details pane active, with Changes selected. Down opens the
# Branches pane alone in place of the changes pane, Down again the tag pane for v1.0 and Up the
# Branches pane again, so the repo details pane kept the keys.
press_key Left
press_key Down
wait_for_element branches-pane-row-main 30
wait_for_missing_element commit-pane 5
wait_for_missing_element changes-pane 30
press_key Down
wait_for_element tag-pane 30
wait_for_text tag-heading "v1.0" 30
wait_for_missing_element branches-pane 30
press_key Up
wait_for_element branches-pane-row-main 30
wait_for_missing_element tag-pane 30

# Right makes the Branches pane active, where Down opens main's branch pane. Right makes the branch
# pane active. Down opens the newest commit's details.
press_key Right
press_key Down
wait_for_text commit-pane-heading "Commits main" 30
press_key Right
press_key Down
wait_for_commit_heading "${head_hash:0:7}"
