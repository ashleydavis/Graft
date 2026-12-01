#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own and changes notes.txt in it. Starts the real app with
# remote control on, opens the repo, opens the changes pane, stages notes.txt and types a commit
# message. It installs a pre-commit hook that sleeps and then writes a marker file, clicks Commit
# and, while the hook runs, clicks the Cancel Commit button the Commit button has become. It checks
# the Commit button is back, git made no commit, notes.txt is still staged, the message is still in
# the box, no error shows, the Git commands panel lists the cancelled `git commit` and the marker
# file never appears. Then it removes the hook and checks the commit goes through. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# The app runs git with this test's environment. The user's own git config and hooks would change
# the commit, so git runs with an empty global config and the system config switched off, and the
# commit's author and committer are fixed, as create-test-repo.sh fixes them.
#
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME="Ada Author"
export GIT_AUTHOR_EMAIL="ada@example.com"
export GIT_COMMITTER_NAME="Cy Committer"
export GIT_COMMITTER_EMAIL="cy@example.com"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
printf 'The committed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
last_commit="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

message="Commit the note"

#
# Waits until the file exists, and fails when it does not within 30 seconds.
# Usage: wait_for_file <path>
#
wait_for_file() {
    local waited=0
    while [ ! -e "$1" ]; do
        if [ "$waited" -ge 300 ]; then
            fail "$1 did not appear within 30 seconds"
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
}

start_app_on_start_page
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$repo"

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text "change-unstaged-notes.txt" "notes.txt" 30
wait_for_missing_element commit-cancel 30

click "stage-notes.txt"
wait_for_element "change-staged-notes.txt" 30
wait_for_text commit-button "Commit 1 file" 30
type_text commit-summary "$message"

# A pre-commit hook that runs for five seconds and then writes hook-finished, as a slow test run
# would.
mkdir -p "$repo/.git/hooks" || fail "could not create the test repo's hooks directory"
printf '#!/bin/sh\ntouch hook-started\nsleep 5\ntouch hook-finished\n' > "$repo/.git/hooks/pre-commit" || fail "could not write the pre-commit hook"
chmod +x "$repo/.git/hooks/pre-commit" || fail "could not make the pre-commit hook executable"

click commit-button
wait_for_text commit-cancel "Cancel Commit" 30
wait_for_missing_element commit-button 30
wait_for_file "$repo/hook-started"
click commit-cancel
wait_for_missing_element commit-cancel 30
wait_for_text commit-button "Commit 1 file" 30
wait_for_text changes-staged-heading "Staged (1)" 30
wait_for_element "change-staged-notes.txt" 30
wait_for_missing_element error-toast 30
[ "$(value_of commit-summary)" = "$message" ] || fail "the Summary box lost the summary when the commit was cancelled"
[ "$(git -C "$repo" rev-parse HEAD)" = "$last_commit" ] || fail "git made a commit although it was cancelled"
[ "$(git -C "$repo" diff --cached --name-only)" = "notes.txt" ] || fail "the cancel unstaged notes.txt"
wait_for_text git-command-1-text "git commit --message 'Commit the note'" 30

# The hook would write hook-finished five seconds after it started, so waiting past that shows it
# was ended.
sleep 6
[ ! -e "$repo/hook-finished" ] || fail "the pre-commit hook kept running after the commit was cancelled"
[ ! -e "$repo/.git/index.lock" ] || fail "git left its index lock behind after the commit was cancelled"

# With the hook gone the same commit goes through.
rm "$repo/.git/hooks/pre-commit" || fail "could not remove the pre-commit hook"
click commit-button
wait_for_text changes-staged-heading "Staged (0)" 30
[ "$(git -C "$repo" log -1 --format=%s)" = "$message" ] || fail "the commit after the cancel was not made"
