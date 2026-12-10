#!/usr/bin/env bash

#
# Starts the real app with remote control on, opens a test repo of its own with the welcome page's
# Open repo button and changes from the repo explorer page to the About page and back through the
# left sidebar's links. It then starts the app again, with no repo open, and opens the repo
# explorer page with Ctrl+1, which shows only the directory browser pane, browsing a directory of
# the test's own kept in Graft's state file. It fails when the repo explorer page's own text holds
# "Repo explorer" or "About", with a repo open and with none, because the breadcrumb trail names the
# page.
# See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# Keeps a directory of the test's own in Graft's state file, so the directory browser pane lists it
# and the page's text holds only names the test made.
#
browse_dir="$ZIGGY_TEST_DIR/browse"
mkdir -p "$browse_dir" || fail "could not make the directory $browse_dir"
mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
jq -n --arg directory "$browse_dir" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"

#
# Fails when the repo explorer page shows a title or an About link of its own, which the
# breadcrumb trail makes redundant.
#
check_no_redundant_page_text() {
    local shown
    shown="$(text_of repo-explorer-page)"
    case "$shown" in
        *"Repo explorer"*|*"About"*)
            fail "the repo explorer page shows a title or an About link: $shown"
            ;;
    esac
}

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
wait_for_text breadcrumb-page "Repo explorer" 30
wait_for_text repo-details-path "$repo" 30
check_no_redundant_page_text
open_sidebar_page about
wait_for_text about-heading "About Graft" 30
wait_for_text breadcrumb-page "About" 30
open_sidebar_page repo-explorer
wait_for_text breadcrumb-page "Repo explorer" 30
wait_for_element repo-details-pane 30

#
# Graft starts with no repo open, so a new start shows the repo explorer page with only the
# directory browser pane.
#
restart_app_on_start_page
press_key CmdOrCtrl+1
wait_for_element repo-explorer-page 30
wait_for_text directory-browser-current "browse" 30
wait_for_missing_element repo-details-pane 5
wait_for_text breadcrumb-page "Repo explorer" 30
check_no_redundant_page_text
