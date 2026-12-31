#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a bare repo in the test's temporary directory as
# its remote, and adds a commit to the remote from a second clone. Starts the real app with remote
# control on and checks the toolbar is hidden while no repo is open. Opens the repo with the welcome
# page's Open repo button and opens a commit's file, so the repo explorer page's trail is long. It
# checks the toolbar sits between the breadcrumb trail and the keyboard shortcuts button, moved
# right so the whole trail shows. On the About page, whose trail is short, it checks the toolbar is
# centred in the top bar. Opens the commit pane and clicks Pull: it checks the commit pane lists the
# commit pulled and the Git commands panel lists `git pull --rebase`. Then it commits in the test
# repo, adds a pre-push hook that waits for a file the test creates and clicks Push: it checks the
# Push button shows its spinner while the hook waits, then that the remote has the commit, the
# spinner has gone and the Git commands panel lists `git push`. See test.md.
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

repo="$ZIGGY_TEST_DIR/repo"
remote="$ZIGGY_TEST_DIR/remote.git"
second="$ZIGGY_TEST_DIR/second"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
local_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
git init --quiet --bare --initial-branch=main "$remote" || fail "could not create the bare remote at $remote"
git -C "$repo" remote add origin "$remote" || fail "could not add the remote to the test repo"
git -C "$repo" push --quiet --set-upstream origin main || fail "could not push the test repo to its remote"
git clone --quiet "$remote" "$second" || fail "could not clone the remote to $second"
git -C "$second" commit --quiet --allow-empty --message "Add a commit to pull" || fail "could not commit in the second clone"
git -C "$second" push --quiet origin main || fail "could not push the second clone's commit to the remote"
pulled_hash="$(git -C "$second" rev-parse HEAD)" || fail "could not read the commit to pull"

#
# Checks the toolbar sits in the middle part of the top bar, with the breadcrumb trail to its left
# and the keyboard shortcuts button to its right, none of them overlapping.
#
check_toolbar_between_trail_and_buttons() {
    wait_for_in_view_of toolbar top-bar-middle 30
    local toolbar_left toolbar_right trail_left trail_right shortcuts_left shortcuts_right
    read -r toolbar_left toolbar_right <<< "$(bounds_of toolbar)"
    read -r trail_left trail_right <<< "$(bounds_of breadcrumb-trail)"
    read -r shortcuts_left shortcuts_right <<< "$(bounds_of shortcuts-button)"
    [ "$trail_right" -le "$toolbar_left" ] || fail "the breadcrumb trail ($trail_left to $trail_right) is not to the left of the toolbar ($toolbar_left to $toolbar_right)"
    [ "$toolbar_right" -le "$shortcuts_left" ] || fail "the keyboard shortcuts button ($shortcuts_left to $shortcuts_right) is not to the right of the toolbar ($toolbar_left to $toolbar_right)"
}

#
# Checks the toolbar sits between the trail and the keyboard shortcuts button with its middle
# within 2 pixels of the top bar's middle, so the Pull and Push buttons are centred in the window.
#
check_toolbar_centred_in_top_bar() {
    check_toolbar_between_trail_and_buttons
    local toolbar_left toolbar_right bar_left bar_right
    read -r toolbar_left toolbar_right <<< "$(bounds_of toolbar)"
    read -r bar_left bar_right <<< "$(bounds_of top-bar)"
    local offset=$(( (toolbar_left + toolbar_right) - (bar_left + bar_right) ))
    [ "${offset#-}" -le 4 ] || fail "the toolbar ($toolbar_left to $toolbar_right) is not centred in the top bar ($bar_left to $bar_right)"
}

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
[ "$(element_exists toolbar)" = "false" ] || fail "the toolbar shows while no repo is open"
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$repo"
wait_for_element toolbar 30
wait_for_element toolbar-pull 30
wait_for_element toolbar-push 30

# With a commit's file open the repo explorer page's trail is longer than half the window has room
# for, so the toolbar moves right to give it room and the trail shows every step. The About page's
# trail is short, so the toolbar is centred.
open_commit_pane
wait_for_element "commit-$local_hash" 30
click "commit-$local_hash"
wait_for_element changed-file-notes.txt 30
click changed-file-notes.txt
wait_for_text breadcrumb-pane-file "notes.txt" 30
check_toolbar_between_trail_and_buttons
wait_for_text breadcrumb-page "Local" 30
wait_for_missing_element breadcrumb-collapsed 5
open_sidebar_page about
wait_for_text breadcrumb-page "About" 30
check_toolbar_centred_in_top_bar
open_sidebar_page repo-explorer
wait_for_element repo-details-pane 30

open_commit_pane
wait_for_text commit-list "Change the note" 30
[ "$(element_exists "commit-$pulled_hash")" = "false" ] || fail "the commit pane lists the commit to pull before the pull"

# Pull brings the remote's commit into the test repo and the commit pane reads the commits again.
click toolbar-pull
wait_for_text "commit-$pulled_hash" "Add a commit to pull" 30
[ "$(git -C "$repo" rev-parse HEAD)" = "$pulled_hash" ] || fail "the test repo's HEAD is not the commit pulled"
wait_for_missing_element toolbar-pull-spinner 30
wait_for_text git-commands-panel "git pull --rebase" 30

# A pre-push hook that waits until the test creates the release file, so the test sees the Push
# button while the push runs without depending on how long the push takes. The hook gives up after
# a minute, so a test that fails before creating the file leaves no git running.
release="$ZIGGY_TEST_DIR/release-push"
mkdir -p "$repo/.git/hooks" || fail "could not create the test repo's hooks directory"
printf '#!/bin/sh\nwaited=0\nwhile [ ! -f "%s" ] && [ "$waited" -lt 600 ]; do\n    sleep 0.1\n    waited=$((waited + 1))\ndone\n' "$release" > "$repo/.git/hooks/pre-push" || fail "could not write the waiting pre-push hook"
chmod +x "$repo/.git/hooks/pre-push" || fail "could not make the pre-push hook executable"
git -C "$repo" commit --quiet --allow-empty --message "Add a commit to push" || fail "could not commit in the test repo"
pushed_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the commit to push"

click toolbar-push
wait_for_element toolbar-push-spinner 30
[ "$(git -C "$remote" rev-parse main)" = "$pulled_hash" ] || fail "the remote moved before the pre-push hook let the push go"
touch "$release" || fail "could not create the release file"
wait_for_remote_main "$pushed_hash"
wait_for_missing_element toolbar-push-spinner 30
wait_for_text git-commands-panel "git push" 30
wait_for_text "commit-$pushed_hash" "Add a commit to push" 30
