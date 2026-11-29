#!/usr/bin/env bash

#
# Starts the real app with remote control on, opens the Tree view page from the left sidebar and
# checks its heading, its line and the sample project's tree with every directory open and its
# runs of single directories merged. It closes and opens directories with a toggle, Collapse all,
# Expand all and the E, Space and A keys, moves the selection with Down and Up, focuses the tree on
# a directory with F and goes back up with U, and checks a tree key held with Ctrl leaves the tree
# as it was. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Sends a keydown of the key to the tree, with the key-down test command, as a key pressed while the
# tree has the keyboard focus, and fails unless the tree took the key. Usage: press_tree_key <key>
#
press_tree_key() {
    local line
    # The key reaches jq through the environment, as press_key's does, so a space stays a space.
    line="$(TREE_KEY="$1" jq -nc '{command: "key-down", dataId: "sample-tree", key: env.TREE_KEY}')"
    local answer
    answer="$(control "$line")"
    if [ "$(printf '%s' "$answer" | jq -r '.value')" != "prevented" ]; then
        fail "the tree did not take the key \"$1\": $answer"
    fi
}

start_app_on_start_page
open_sidebar_page tree-view
wait_for_text tree-view-heading "Tree view" 30
wait_for_text tree-view-description "Every tree in Graft looks and works like this one." 30
wait_for_text breadcrumb-page "Tree view" 30

# Every directory starts open, and each run of single directories is one row.
wait_for_text sample-tree-row-backend/src/lib "backend/src/lib" 30
wait_for_text sample-tree-row-frontend/src "frontend/src" 30
wait_for_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_element sample-tree-row-docs/spec/tree-view/detail.md 30

# The toggle closes the docs directory and opens it again.
click sample-tree-toggle-docs
wait_for_missing_element sample-tree-row-docs/setup.md 30
click sample-tree-toggle-docs
wait_for_element sample-tree-row-docs/setup.md 30

# Collapse all closes every directory and Expand all opens them again.
click sample-tree-collapse-all
wait_for_missing_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_missing_element sample-tree-row-docs/setup.md 30
wait_for_element sample-tree-row-docs 30
click sample-tree-expand-all
wait_for_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_element sample-tree-row-docs/setup.md 30

# Down selects the first row, backend/src/lib, Down moves to docs and Up back to backend/src/lib,
# so F focuses the tree on it.
press_tree_key ArrowDown
press_tree_key ArrowDown
press_tree_key ArrowUp
press_tree_key f
wait_for_text sample-tree-focused-path "backend/src/lib" 30
wait_for_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_missing_element sample-tree-row-docs 30

# U goes to the directory above each time, backend/src, then backend, then the top of the tree
# with backend/src/lib selected, so E closes it and Space opens it again.
press_tree_key u
wait_for_text sample-tree-focused-path "backend/src" 30
wait_for_element sample-tree-row-backend/src/lib 30
press_tree_key u
wait_for_text sample-tree-focused-path "backend" 30
press_tree_key u
wait_for_missing_element sample-tree-focused-path 30
wait_for_element sample-tree-row-docs 30
press_tree_key e
wait_for_missing_element sample-tree-row-backend/src/lib/git.zig 30
press_tree_key " "
wait_for_element sample-tree-row-backend/src/lib/git.zig 30

# A collapses every directory while some are open and expands them all while all are collapsed.
press_tree_key a
wait_for_missing_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_missing_element sample-tree-row-docs/setup.md 30
press_tree_key a
wait_for_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_element sample-tree-row-docs/setup.md 30

# A tree key held with Ctrl leaves the tree as it was, so Ctrl+A leaves it open. A listener outside
# the tree prevents Ctrl+A's default, so the test checks the tree's rows rather than the key's
# result.
answer="$(control '{"command":"key-down","dataId":"sample-tree","key":"a","ctrl":true}')"
[ "$(printf '%s' "$answer" | jq -r '.ok')" = "true" ] || fail "sending Ctrl+A to the tree failed: $answer"
sleep 1
wait_for_element sample-tree-row-backend/src/lib/git.zig 30
wait_for_element sample-tree-row-docs/setup.md 30
