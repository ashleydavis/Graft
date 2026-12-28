#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own whose newest commit changes files in several
# directories, with a run of single-child directories, and changes the working tree with a new file
# in a new directory. Starts the real app with remote control on, opens that repo with the welcome
# page's Open repo button and checks the commit's files show as a tree first, then that T moves the
# list through full paths, columns of file name and directory and back to the tree, saving each
# view in Graft's state file. It checks the changes pane shows the one view, picks the tree in the
# pane's config drop-down, moves on with T again and checks the last view is kept when Graft
# starts again. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# Commits files in several directories, with a run of directories that each hold only the next one
# (src, then lib), so the tree draws the run as one row, and a file at the top of the repo.
#
mkdir -p "$repo/docs" "$repo/src/lib" || fail "could not make the directories in $repo"
printf 'The guide.\n' > "$repo/docs/guide.md" || fail "could not write docs/guide.md"
printf 'The app.\n' > "$repo/src/lib/app.ts" || fail "could not write src/lib/app.ts"
printf '# A changed readme\n' > "$repo/README.md" || fail "could not change README.md"
git -C "$repo" add README.md docs/guide.md src/lib/app.ts || fail "could not add the three files"
git -C "$repo" -c user.name="Smoke Test" -c user.email=smoke-test@example.com -c commit.gpgsign=false commit --quiet --message "Change files in directories" || fail "could not commit the three files"

#
# Changes the working tree: a modified file at the top of the repo and a new file in a new
# directory, so the changes pane's tree draws a directory row.
#
printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
printf 'A new file.\n' > "$repo/docs/extra.md" || fail "could not write docs/extra.md"

#
# Waits until Graft's state file holds the value at the key path.
# Usage: wait_for_saved_state <key path> <value>
#
wait_for_saved_state() {
    local state_file="$ZIGGY_TEST_DIR/state/state.json"
    local waited=0
    while [ "$(jq -c --arg path "$1" 'getpath($path | split("."))' "$state_file" 2>/dev/null)" != "$2" ]; do
        if [ "$waited" -ge 300 ]; then
            cat "$state_file" >&2 2>/dev/null
            fail "the state file $state_file did not hold $2 at $1 within 30 seconds"
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

start_app_on_start_page
open_repo_with_button "$repo"

# Down and Enter open the commit pane from the Commits link, and Down and Enter open the newest
# commit, which changes README.md, docs/guide.md and src/lib/app.ts, with the commit details pane
# active. The file list starts as the tree: the run of src and lib shows as one row and each file's
# row shows its name alone.
press_key Down
press_key Enter
wait_for_text commit-list "Change files in directories" 30
press_key Down
press_key Enter
wait_for_element commit-details-files-row-src/lib 30
wait_for_element commit-details-files-row-docs 30
wait_for_text changed-file-docs/guide.md-path "guide.md" 30

# T moves the commit's files to full paths, one per row: the directory rows go and each row shows
# its full path. The view is saved in Graft's state file.
press_key T
wait_for_saved_state fileList.view '"paths"'
wait_for_missing_element commit-details-files-row-src/lib 30
wait_for_missing_element commit-details-files-row-docs 30
wait_for_text changed-file-docs/guide.md-path "docs/guide.md" 30

# T again moves them to columns of file name and directory: the row's text is the name first and
# the directory after it, with no slash between, so "guide.md" then "docs".
press_key T
wait_for_saved_state fileList.view '"columns"'
wait_for_text changed-file-docs/guide.md-path "guide.mddocs" 30

# The changes pane shows the one view: its Unstaged list shows docs/extra.md in columns, with the
# name first and the directory after it.
click repo-details-changes
wait_for_element changes-pane 30
wait_for_in_view changes-pane 30
press_key Right
wait_for_text change-unstaged-docs/extra.md-path "extra.mddocs" 30

# The pane's Config button opens the pane's config drop-down, whose "List files as" option picks
# any of the three: it picks the tree, which draws the docs row again. The drop-down leaves the
# page before the next key is pressed, so the key reaches the page and not the drop-down's button,
# which still holds the focus while the drop-down fades out.
click changes-config
wait_for_element changes-config-menu 30
click changes-config-view-tree
wait_for_missing_element changes-config-menu 30
wait_for_saved_state fileList.view '"tree"'
wait_for_element changes-unstaged-files-row-docs 30
wait_for_text change-unstaged-docs/extra.md-path "extra.md" 30

# T in the changes pane moves the lists on to full paths.
press_key T
wait_for_saved_state fileList.view '"paths"'
wait_for_missing_element changes-unstaged-files-row-docs 30
wait_for_text change-unstaged-docs/extra.md-path "docs/extra.md" 30

# The next run of Graft starts with the view the state file holds.
restart_app_on_start_page
open_repo_with_button "$repo"
click repo-details-changes
wait_for_element changes-pane 30
wait_for_in_view changes-pane 30
press_key Right
wait_for_text change-unstaged-docs/extra.md-path "docs/extra.md" 30
wait_for_missing_element changes-unstaged-files-row-docs 5
