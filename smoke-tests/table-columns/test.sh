#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a changed file, starts the real app with remote
# control on and checks Graft's tables draw their columns through the common table component: that
# the commit list's header row names each column, that each column's resize handle runs the full
# height of the table and lines up with the rows, that pressing Right on a handle makes the column
# the width the key reached and saves it in Graft's state file, that the next run opens the column
# at that width, that "Reset columns" in the pane's options drop-down puts the column back to the
# width it starts at and clears the saved width, and that it puts a column the test turned on back
# to hidden. It does the same for the changes pane's file lists. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
state_file="$ZIGGY_TEST_DIR/state/state.json"

#
# Waits until Graft's state file holds the value at the key path, written as jq writes it, so null
# matches a key missing from the file. Usage: wait_for_saved_state <key path> <value>
#
wait_for_saved_state() {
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

#
# Waits until the element with the data-id is the width given, in whole pixels.
# Usage: wait_for_width <data-id> <width>
#
wait_for_width() {
    local waited=0
    while [ "$(width_of "$1")" != "$2" ]; do
        if [ "$waited" -ge 300 ]; then
            fail "$1 did not become $2 pixels wide within 30 seconds. It is $(width_of "$1") pixels wide"
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

#
# Prints the height in pixels of the element with the data-id, from the bounds the frontend reports.
# Usage: height_of <data-id>
#
height_of() {
    control "{\"command\":\"bounds\",\"dataId\":\"$1\"}" | jq -r '.value | fromjson | (.bottom - .top)'
}

#
# Prints how far one edge of the element with the data-id is from the window's left or top edge, in
# pixels. Usage: edge_of <data-id> <left|right|top|bottom>
#
edge_of() {
    control "{\"command\":\"bounds\",\"dataId\":\"$1\"}" | jq -r --arg edge "$2" '.value | fromjson | .[$edge]'
}

#
# Checks an edge of one element is where the edge of another is.
# Usage: check_same_edge <data-id> <other data-id> <left|right|top|bottom>
#
check_same_edge() {
    local edge other_edge
    edge="$(edge_of "$1" "$3")"
    other_edge="$(edge_of "$2" "$3")"
    if [ "$edge" != "$other_edge" ]; then
        fail "the $3 edge of $1 is at $edge pixels and the $3 edge of $2 is at $other_edge pixels, which should be the same"
    fi
}

#
# Opens the repo and the commit pane, and waits until the commit list has drawn its header row. The
# badges column shows by default, so the test can measure it straight away. Usage: open_commits
#
open_commits() {
    open_repo_with_button "$repo"
    open_sidebar_page repo-explorer
    open_commit_pane
    wait_for_element commit-list-header-badges 30
}

#
# Opens the changes pane beside the commit pane the test has already opened, and picks the full
# paths view in its config drop-down, because the lists start as a tree, which has no columns. Then
# it waits until the lists have drawn their header rows. The status column starts hidden, so the
# test turns it on after this. Usage: open_changes
#
open_changes() {
    click repo-details-changes
    wait_for_element changes-unstaged-list 30
    click changes-config
    wait_for_element changes-config-view-paths 30
    click changes-config-view-paths
    wait_for_missing_element changes-config-menu 30
    wait_for_element changes-unstaged-header-file 30
}

#
# Opens the commit pane's options drop-down, clicks a column's switch and closes it again, as a user
# does. Usage: toggle_commit_column <column id>
#
toggle_commit_column() {
    click commit-pane-options
    wait_for_element "commit-pane-options-toggle-column-$1" 30
    click "commit-pane-options-toggle-column-$1"
    press_key Escape
    wait_for_missing_element commit-pane-options-menu 30
}

start_app_on_start_page

#
# The commit list's columns. The badges column shows by default at 160 pixels, so the test presses
# Right on its handle, checks the column is 8 pixels wider and Graft's state file holds the width,
# starts Graft again and checks the column opens at that width, then clicks "Reset columns" and
# checks the column is back to the width it starts at and the saved width is gone.
#
open_commits
wait_for_width commit-list-header-badges 160

# The header row's height with the columns at their starting widths and so fitting the pane. The
# check at the end of the test compares it with the height the header row has when its columns are
# wider than the pane. It is measured here because the commit pane is open here: the Changes link
# opened later in the test replaces the commit pane, so the header row is gone from the page by the
# time the test writes the wide widths.
header_height_columns_fit="$(height_of commit-list-header)"

# The border after a column runs from the top of the header row to the bottom of the rows, so it can
# be dragged from anywhere down the table.
check_same_edge commit-list-resize-badges commit-list-header top
check_same_edge commit-list-resize-badges commit-list-scroll bottom

focus_element commit-list-resize-badges
press_key Right
wait_for_width commit-list-header-badges 168
wait_for_saved_state commits.widths.badges 168

restart_app_on_start_page
open_commits
wait_for_width commit-list-header-badges 168

click commit-pane-options
wait_for_element commit-pane-options-reset-columns 30
click commit-pane-options-reset-columns
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
wait_for_width commit-list-header-badges 160
wait_for_saved_state commits.widths.badges null

# A column the test turned on goes back to hidden when the columns are reset, and turning it on
# again shows it at the width it starts at, because the reset cleared the width it was dragged to.
toggle_commit_column author
wait_for_element commit-list-header-author 30
wait_for_width commit-list-header-author 80
wait_for_saved_state commits.columns.author true

click commit-pane-options
wait_for_element commit-pane-options-reset-columns 30
click commit-pane-options-reset-columns
press_key Escape
wait_for_missing_element commit-pane-options-menu 30
wait_for_missing_element commit-list-header-author 30
wait_for_saved_state commits.columns.author false

toggle_commit_column author
wait_for_width commit-list-header-author 80

#
# The changes pane's file lists draw their columns through the same component. The test turns the
# status column on, checks both lists name it at the width it starts at, presses Right on the handle
# in the unstaged list and checks both lists' columns are the same width and Graft's state file
# holds it, then clicks "Reset columns" and checks the column is hidden again and its width is gone,
# and that turning it on again shows it at the width it starts at.
#
open_changes
click changes-config
wait_for_element changes-pane-options-toggle-column-status 30
click changes-pane-options-toggle-column-status
press_key Escape
wait_for_missing_element changes-config-menu 30
wait_for_element changes-unstaged-header-status 30
wait_for_width changes-unstaged-header-status 64
wait_for_width changes-staged-header-status 64

# The status letter sits under its name, though the row's stage button comes before it, and the
# border after the column runs the full height of the list.
check_same_edge change-unstaged-notes.txt-status changes-unstaged-header-status left
check_same_edge change-unstaged-notes.txt-status changes-unstaged-header-status right
check_same_edge changes-unstaged-resize-status changes-unstaged-header top
check_same_edge changes-unstaged-resize-status changes-unstaged-scroll bottom

focus_element changes-unstaged-resize-status
press_key Right
wait_for_width changes-unstaged-header-status 72
wait_for_width changes-staged-header-status 72
wait_for_saved_state changes.widths.status 72

click changes-config
wait_for_element changes-pane-options-reset-columns 30
click changes-pane-options-reset-columns
press_key Escape
wait_for_missing_element changes-config-menu 30
wait_for_missing_element changes-unstaged-header-status 30
wait_for_saved_state changes.widths.status null
wait_for_saved_state changes.columns.status false

click changes-config
wait_for_element changes-pane-options-toggle-column-status 30
click changes-pane-options-toggle-column-status
press_key Escape
wait_for_missing_element changes-config-menu 30
wait_for_width changes-unstaged-header-status 64

#
# The header row follows the rows as they scroll sideways, and shows no scrollbar of its own. The
# test measured the commit list's header row's height at the start of the run, when its columns fit
# the pane, because a scrollbar of its own would grow the row by its height. It writes column widths
# wider than the pane into Graft's state file, starts Graft again on them, checks the Badges column
# opens at the width it was written at, and checks the header row's height has not grown since the
# start of the run.
#
cat > "$state_file" <<'WIDE'
{
  "commits": {
    "columns": { "message": true, "badges": true, "author": true, "date": true, "hash": true },
    "widths": { "badges": 400, "author": 400, "date": 400, "hash": 400 }
  }
}
WIDE

restart_app_on_start_page
open_commits
wait_for_width commit-list-header-badges 400
header_height_columns_wide="$(height_of commit-list-header)"
if [ "$header_height_columns_fit" != "$header_height_columns_wide" ]; then
    fail "the commit list's header row grew by a scrollbar when its columns are wider than the pane: $header_height_columns_fit pixels with the columns fitting the pane, $header_height_columns_wide pixels with them wider"
fi

#
# With the columns wider than the pane, giving the focus to the last column's resize handle scrolls
# the table sideways to it. The header row and the rows scroll with it, so the name stays over its
# column.
#
newest_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the newest commit of $repo"
hash_left_before="$(edge_of commit-list-header-hash left)"
focus_element commit-list-resize-hash
waited=0
while [ "$(edge_of commit-list-header-hash left)" = "$hash_left_before" ]; do
    if [ "$waited" -ge 300 ]; then
        fail "the header row did not scroll sideways to the Hash column within 30 seconds"
    fi
    sleep 0.1
    waited=$((waited + 1))
done
wait_for_left_edge_to_settle commit-list-header-hash > /dev/null
check_same_edge "commit-hash-$newest_hash" commit-list-header-hash left
