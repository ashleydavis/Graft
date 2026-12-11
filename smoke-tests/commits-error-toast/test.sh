#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own that is not a Git repo, starts the real app with remote
# control on and opens that directory with the welcome page's Open repo button. It checks an error
# toast shows git's reason the repo's root could not be found and the directory is opened, then
# dismisses that toast and opens the commit pane. It checks an error toast shows why git could not
# read the commits, the commit pane keeps its error row and the toast closes on Dismiss. See
# test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# git looks for a repo in the parent directories too, so it stops at the test's own directory and
# the directory is never read as part of a repo above it.
#
export GIT_CEILING_DIRECTORIES="$ZIGGY_TEST_DIR"

folder="$ZIGGY_TEST_DIR/not-a-repo"
mkdir -p "$folder" || fail "could not make the directory at $folder"

start_app_on_start_page
open_repo_with_button "$folder"
wait_for_text error-toast-text "Git could not find the repo the folder is in:" 30
wait_for_text error-toast-text "not a git repository" 30
wait_for_text repo-details-name "not-a-repo" 30
click error-toast-dismiss
wait_for_missing_element error-toast 2
open_commit_pane
wait_for_text error-toast-text "Running git log failed, so the commits could not be read." 30
wait_for_text commits-error "Running git log failed, so the commits could not be read." 30
click error-toast-dismiss
wait_for_missing_element error-toast 2
wait_for_element commits-error 5
