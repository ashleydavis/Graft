#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a bare repo in the test's temporary directory as
# its remote. Starts the real app with remote control on and presses Pull's and Push's keys while
# no repo is open, checking they leave Graft as it was. Opens the repo with the welcome page's Open
# repo button and checks the Pull and Push buttons' tooltips name each with its keys and the
# keyboard shortcuts overlay lists both. Then it adds a commit to the remote from a second clone,
# presses CmdOrCtrl+Shift+L and checks the commit pane lists the commit pulled, commits in the test
# repo, presses CmdOrCtrl+Shift+K and checks the remote has the commit. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# The app runs git with this test's environment. The user's own git config and hooks would change
# the pull, the push and the commits, so git runs with an empty global config and the system config
# switched off, and the commits' author and committer are fixed, as create-test-repo.sh fixes them.
#
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_CONFIG_NOSYSTEM=1
export GIT_AUTHOR_NAME="Ada Author"
export GIT_AUTHOR_EMAIL="ada@example.com"
export GIT_COMMITTER_NAME="Cy Committer"
export GIT_COMMITTER_EMAIL="cy@example.com"

#
# Pull's and Push's keys as Ziggy shows them on the platform: Shift, Command and the letter on
# macOS, Ctrl+Shift and the letter elsewhere.
#
pull_keys="Ctrl+Shift+L"
push_keys="Ctrl+Shift+K"
if [ "$ZIGGY_SMOKE_PLATFORM" = "macos" ]; then
    pull_keys="⇧⌘L"
    push_keys="⇧⌘K"
fi

repo="$ZIGGY_TEST_DIR/repo"
remote="$ZIGGY_TEST_DIR/remote.git"
second="$ZIGGY_TEST_DIR/second"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
git init --quiet --bare --initial-branch=main "$remote" || fail "could not create the bare remote at $remote"
git -C "$repo" remote add origin "$remote" || fail "could not add the remote to the test repo"
git -C "$repo" push --quiet --set-upstream origin main || fail "could not push the test repo to its remote"
git clone --quiet "$remote" "$second" || fail "could not clone the remote to $second"

#
# Waits until the remote's main branch points at the commit, and fails with where it points when it
# never does. Usage: wait_for_remote_main <hash>
#
wait_for_remote_main() {
    local waited=0
    local head=""
    while [ "$waited" -lt 300 ]; do
        head="$(git -C "$remote" rev-parse main)" || fail "could not read the remote's main branch"
        if [ "$head" = "$1" ]; then
            return 0
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
    fail "the remote's main branch points at $head, not $1"
}

start_app_on_start_page

# With no repo open the keys leave Graft as it was: the welcome page, no toolbar and no toast.
press_key CmdOrCtrl+Shift+L
press_key CmdOrCtrl+Shift+K
sleep 1
wait_for_element welcome-page 30
[ "$(element_exists toolbar)" = "false" ] || fail "the toolbar shows while no repo is open"
[ "$(element_exists error-toast)" = "false" ] || fail "a key showed an error toast while no repo is open"

open_repo_with_button "$repo"
wait_for_element toolbar 30

hover toolbar-pull
wait_for_text toolbar-pull-tooltip "Pull" 30
wait_for_text toolbar-pull-tooltip "$pull_keys" 30
unhover toolbar-pull
hover toolbar-push
wait_for_text toolbar-push-tooltip "Push" 30
wait_for_text toolbar-push-tooltip "$push_keys" 30
unhover toolbar-push

click shortcuts-button
wait_for_element shortcuts-overlay 30
wait_for_text shortcut-pull-label "Pull" 30
wait_for_text shortcut-pull-keys "$pull_keys" 30
wait_for_text shortcut-push-label "Push" 30
wait_for_text shortcut-push-keys "$push_keys" 30
click shortcuts-overlay-close
wait_for_missing_element shortcuts-overlay-search 30

git -C "$second" commit --quiet --allow-empty --message "Add a commit to pull" || fail "could not commit in the second clone"
git -C "$second" push --quiet origin main || fail "could not push the second clone's commit to the remote"
pulled_hash="$(git -C "$second" rev-parse HEAD)" || fail "could not read the commit to pull"

open_commit_pane
wait_for_text commit-list "Change the note" 30

# Pull's key does what the Pull button does.
press_key CmdOrCtrl+Shift+L
wait_for_text "commit-$pulled_hash" "Add a commit to pull" 30
[ "$(git -C "$repo" rev-parse HEAD)" = "$pulled_hash" ] || fail "the test repo's HEAD is not the commit pulled"

# Push's key does what the Push button does.
git -C "$repo" commit --quiet --allow-empty --message "Add a commit to push" || fail "could not commit in the test repo"
pushed_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the commit to push"
press_key CmdOrCtrl+Shift+K
wait_for_remote_main "$pushed_hash"
[ "$(element_exists error-toast)" = "false" ] || fail "an error toast showed after the pull and the push"
