#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with PATH set to a directory of
# its own that holds no git, and opens the repo with the welcome page's Open repo button, which
# shows an error toast with the text that Graft could not find git on PATH and opens the folder.
# Then it opens the commit pane and the changes pane and checks each one shows that error toast
# too. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# The text the error toast shows when Graft cannot find git on PATH. It is the same text as
# `git_not_on_path_text` in backend/src/lib/git-interface.zig, because the backend sets it.
#
GIT_NOT_ON_PATH_TEXT="Graft could not find git on PATH. Install git, or add the directory that holds git to PATH, then start Graft again."

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
ZIGGY_APP_PATH="$ZIGGY_TEST_DIR/empty-path"
mkdir -p "$ZIGGY_APP_PATH" || fail "could not create the directory $ZIGGY_APP_PATH"

#
# The app draws its window icon and splash through the system image library before it shows a page.
# On a system whose image library decodes out of process, the app needs the program that starts that
# process on its PATH: Ubuntu 26.04's gdk-pixbuf decodes PNG through glycin, which starts bwrap. With
# it absent the app exits at its first image before any pane opens, which the app-smoke-tests job's
# git-not-on-path scenario logged as "could not finish reading the PNG". bwrap is linked in here so
# the app can draw its images, while git stays absent from this PATH.
#
if bwrap_path="$(command -v bwrap)"; then
    ln -s "$bwrap_path" "$ZIGGY_APP_PATH/bwrap" || fail "could not link bwrap into $ZIGGY_APP_PATH"
fi

start_app_on_start_page

# Opening the repo runs git rev-parse to find the repo's root, so an error toast shows that Graft
# could not find git on PATH and the folder opens as it was chosen. The toast is dismissed before
# the panes are opened, so each toast after it is the pane's own.
open_repo_with_button "$repo"
wait_for_text error-toast-text "$GIT_NOT_ON_PATH_TEXT" 30
wait_for_text repo-details-name "repo" 30
click error-toast-dismiss
wait_for_missing_element error-toast 2

open_commit_pane
wait_for_text error-toast-text "$GIT_NOT_ON_PATH_TEXT" 30
wait_for_text commits-error "$GIT_NOT_ON_PATH_TEXT" 5

# The first toast is closed, so the toast the changes pane shows is its own.
click error-toast-dismiss
wait_for_missing_element error-toast 2

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text error-toast-text "$GIT_NOT_ON_PATH_TEXT" 30
