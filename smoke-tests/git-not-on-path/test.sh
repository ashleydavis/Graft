#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, starts the real app with PATH set to an empty
# directory of its own, so no directory on Graft's PATH holds git, and opens the repo with the
# welcome page's Open repo button. Then it opens the commit pane and the changes pane and checks
# each one's error row shows that Graft could not find git on PATH. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# The text a pane's error row shows when Graft cannot find git on PATH. It is the same text as
# `git_not_on_path_text` in backend/src/lib/git-interface.zig, because the backend sets it.
#
GIT_NOT_ON_PATH_TEXT="Graft could not find git on PATH. Install git, or add the directory that holds git to PATH, then start Graft again."

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
ZIGGY_APP_PATH="$ZIGGY_TEST_DIR/empty-path"
mkdir -p "$ZIGGY_APP_PATH" || fail "could not create the directory $ZIGGY_APP_PATH"

start_app_on_start_page

# Opening the repo runs no git, so it opens as it does with git on PATH.
open_repo_with_button "$repo"

open_commit_pane
wait_for_text commits-error "$GIT_NOT_ON_PATH_TEXT" 30

click repo-details-commit
wait_for_element changes-pane 30
wait_for_text changes-error "$GIT_NOT_ON_PATH_TEXT" 30
