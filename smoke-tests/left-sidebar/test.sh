#!/usr/bin/env bash

#
# Starts the real app with remote control on and opens a test repo of its own with the welcome
# page's Open repo button. It checks the left sidebar starts expanded, minimises it and expands it
# again with the top bar's menu button, checking its width in each state and that the names of its
# links show only while it is expanded, and follows its links to the welcome page, the repo explorer
# page, the Help page and the About page in each state. Minimised, it checks each link is the size of
# an icon button with the same space on each side. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Waits until the left sidebar is the width given, in whole pixels, because it slides to its new
# width, and fails with the width it has when it never gets there.
# Usage: wait_for_sidebar_width <width>
#
wait_for_sidebar_width() {
    local waited=0
    while [ "$(width_of left-sidebar)" != "$1" ]; do
        if [ "$waited" -ge 300 ]; then
            fail "the left sidebar did not become $1 pixels wide within 30 seconds. It is $(width_of left-sidebar) pixels wide"
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

#
# Checks the page's link in the minimised sidebar is a square as large as the style guide's icon
# button, 30 pixels, 8 pixels from the sidebar's left edge. The sidebar is 47 pixels wide, so that
# leaves 8 pixels on the right too, before its 1 pixel border.
# Usage: check_minimised_link <page>
#
check_minimised_link() {
    local answer
    answer="$(control "{\"command\":\"bounds\",\"dataId\":\"left-sidebar-$1-link\"}")"
    local bounds
    bounds="$(printf '%s' "$answer" | jq -r '.value | fromjson | "\(.left) \(.right) \(.bottom - .top)"')"
    if [ "$bounds" != "8 38 30" ]; then
        fail "the minimised $1 link's left edge, right edge and height are $bounds, not 8 38 30: $answer"
    fi
}

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

start_app_on_start_page
open_repo_with_button "$repo"
wait_for_element left-sidebar 30
wait_for_text left-sidebar-welcome-link-label "Welcome" 30
wait_for_text left-sidebar-repo-explorer-link-label "Repo explorer" 30
wait_for_text left-sidebar-help-link-label "Help" 30
wait_for_text left-sidebar-about-link-label "About" 30
wait_for_missing_element left-sidebar-tree-view-link 5
wait_for_sidebar_width 260

open_sidebar_page welcome
open_sidebar_page repo-explorer
open_sidebar_page help
open_sidebar_page about

click left-sidebar-toggle
wait_for_missing_element left-sidebar-welcome-link-label 30
wait_for_missing_element left-sidebar-repo-explorer-link-label 30
wait_for_missing_element left-sidebar-help-link-label 30
wait_for_missing_element left-sidebar-about-link-label 30
wait_for_missing_element left-sidebar-tree-view-link 5
wait_for_element left-sidebar-welcome-link 30
wait_for_element left-sidebar-repo-explorer-link 30
wait_for_element left-sidebar-help-link 30
wait_for_element left-sidebar-about-link 30
wait_for_sidebar_width 47
check_minimised_link welcome
check_minimised_link repo-explorer
check_minimised_link help
check_minimised_link about

open_sidebar_page welcome
open_sidebar_page repo-explorer
open_sidebar_page help
open_sidebar_page about

click left-sidebar-toggle
wait_for_text left-sidebar-welcome-link-label "Welcome" 30
wait_for_text left-sidebar-repo-explorer-link-label "Repo explorer" 30
wait_for_text left-sidebar-help-link-label "Help" 30
wait_for_text left-sidebar-about-link-label "About" 30
wait_for_sidebar_width 260
