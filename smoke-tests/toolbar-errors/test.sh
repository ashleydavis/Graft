#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with no remote. Starts the real app with remote
# control on, opens the repo with the welcome page's Open repo button and clicks Pull: it checks an
# error toast shows that git did not pull with git's own text and that the Pull button shows its
# arrow again. It dismisses the toast, clicks Push and checks an error toast shows that git did not
# push with git's own text. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# The app runs git with this test's environment. The user's own git config would change what git
# does with no remote, so git runs with an empty global config and the system config switched off.
#
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

start_app_on_start_page
open_repo_with_button "$repo"
wait_for_element toolbar 30

click toolbar-pull
wait_for_text error-toast-text "Git did not pull:" 30
wait_for_text error-toast-text "There is no tracking information for the current branch." 30
wait_for_missing_element toolbar-pull-spinner 30
wait_for_element toolbar-pull 30
click error-toast-dismiss
wait_for_missing_element error-toast 5

click toolbar-push
wait_for_text error-toast-text "Git did not push:" 30
wait_for_text error-toast-text "No configured push destination." 30
wait_for_missing_element toolbar-push-spinner 30
