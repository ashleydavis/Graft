#!/usr/bin/env bash

#
# Makes a directory of the smoke test's own holding a test repo, a directory that is not a repo
# and, except on Windows, a directory with no read permission, keeps it in Graft's state file as
# the directory browsed to last, starts the real app with remote control on and opens the repo
# explorer page with no repo open. It checks the directory browser pane starts in that directory,
# shows the Git icon and the repo menu on the repo only, opens nothing on a click on the directory
# that is not a repo, shows why the locked directory cannot be read, opens the repo's commits on a
# click on the repo and the commit details pane further right on a click on a commit. It opens the
# repo in a new window and checks window 2 shows the repo explorer with the repo and its commits
# while window 1 stays as it was, opens it again in this window, goes up a directory, checks a
# restarted Graft starts the browser there, goes into a directory with Enter, to the root with the
# first step of the breadcrumbs and to the home directory. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

#
# Sends the command to the window and prints the reply line. The window goes into the command as a
# JSON number, which the remote control server reads to pick the window. Called inside $( ), where a
# fail exits only that subshell, so every caller ends the scenario with `|| exit 1`.
# Usage: window_control <window> <json>
#
window_control() {
    local command
    command="$(printf '%s' "$2" | jq -c --argjson window "$1" '. + {window: $window}')" || fail "could not add window $1 to the command: $2"
    control "$command" || exit 1
}

#
# Waits until the element with the data-id in the window holds the text.
# Usage: wait_for_window_text <window> <data-id> <text>
#
wait_for_window_text() {
    local waited=0
    local answer=""
    local line
    line="$(jq -nc --arg dataId "$2" '{command: "get-text", dataId: $dataId}')"
    while [ "$waited" -lt "$WAIT_TIMEOUT_SECONDS" ]; do
        answer="$(window_control "$1" "$line")" || exit 1
        if [ "$(printf '%s' "$answer" | jq -r '.value')" = "$3" ]; then
            return 0
        fi
        sleep 1
        waited=$((waited + 1))
    done
    fail "window $1 never showed \"$3\" in $2. The last reply was: $answer"
}

browse_dir="$ZIGGY_TEST_DIR/browse"
repo="$browse_dir/test-repo"
mkdir -p "$browse_dir/plain-dir" || fail "could not make the directory $browse_dir/plain-dir"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

#
# A directory the user has no permission to read. The check of why it cannot be read runs on Linux
# and macOS, whose mode bits take away read permission.
#
locked_dir="$browse_dir/locked-dir"
if [ "$ZIGGY_SMOKE_PLATFORM" != "windows" ]; then
    mkdir -p "$locked_dir" || fail "could not make the directory $locked_dir"
    chmod 000 "$locked_dir" || fail "could not take the permissions off $locked_dir"
fi

#
# Keeps the directory in Graft's state file as the directory browsed to last, so the browser starts
# there.
#
mkdir -p "$ZIGGY_TEST_DIR/state" || fail "could not make the state directory"
jq -n --arg directory "$browse_dir" '{directoryBrowser: {directory: $directory}}' > "$ZIGGY_TEST_DIR/state/state.json" || fail "could not write the state file"

start_app_on_start_page
open_sidebar_page repo-explorer
wait_for_element directory-browser-pane 30
wait_for_text directory-browser-current "browse" 30
wait_for_text breadcrumb-page "Repo explorer" 30
wait_for_missing_element breadcrumb-pane-repo-details 5

# The repo shows the Git icon and its menu. The directory that is not a repo shows the folder and
# no menu.
wait_for_element directory-tree-icon-git-alt-test-repo 30
wait_for_element directory-tree-menu-test-repo 30
wait_for_element directory-tree-icon-folder-plain-dir 30
wait_for_missing_element directory-tree-menu-plain-dir 5

# A click on the directory that is not a repo only selects it.
click directory-tree-row-plain-dir
sleep 2
wait_for_missing_element repo-details-pane 5

# Opening the locked directory in the tree shows why it cannot be read.
if [ "$ZIGGY_SMOKE_PLATFORM" != "windows" ]; then
    click directory-tree-toggle-locked-dir
    wait_for_text directory-browser-tree-error "Graft could not read the directory $locked_dir because Graft has no permission to read it. Give your user permission to read it, or choose another directory." 30
fi

# A click on the repo opens it with its commits to the right of the directory browser pane and a
# click on a commit opens the commit details pane further right.
click directory-tree-row-test-repo
wait_for_element repo-details-pane 30
wait_for_text repo-details-name "test-repo" 30
wait_for_element commit-pane 30
wait_for_text commit-list "Add the readme" 30
wait_for_text breadcrumb-pane-repo-details "Repo details" 30
wait_for_text breadcrumb-pane-commits "Commits" 30
click "commit-$head_hash"
wait_for_commit_heading "${head_hash:0:7}"
wait_for_text breadcrumb-pane-commit "${head_hash:0:7}" 30

# Open in new window starts window 2 on the repo explorer with the repo and its commits and window
# 1 stays as it was.
click directory-tree-menu-test-repo
wait_for_element repo-row-menu 30
click repo-row-menu-open-new-window
wait_for_missing_element repo-row-menu 30
wait_for_window_text 2 repo-details-name "test-repo"
wait_for_window_text 2 breadcrumb-pane-commits "Commits"
wait_for_window_text 2 breadcrumb-page "Repo explorer"
wait_for_element commit-details 5
wait_for_commit_heading "${head_hash:0:7}"

# Open in this window opens the repo afresh, with its commits and no commit open.
click directory-tree-menu-test-repo
wait_for_element repo-row-menu 30
click repo-row-menu-open-here
wait_for_missing_element commit-details 30
wait_for_element commit-pane 30
wait_for_text commit-list "Add the readme" 30

# Up one directory goes to the directory holding the browsed one, which Graft keeps for its next
# start.
click directory-browser-up
wait_for_text directory-browser-current "$(basename "$ZIGGY_TEST_DIR")" 30
wait_for_element directory-tree-row-browse 30
restart_app_on_start_page
open_sidebar_page repo-explorer
wait_for_text directory-browser-current "$(basename "$ZIGGY_TEST_DIR")" 30

# Enter on a directory goes into it, the first step of the breadcrumbs goes to the root of the file
# system, the drive on Windows and Home directory goes to the home directory.
click directory-tree-row-browse
press_key Enter
wait_for_text directory-browser-current "browse" 30
root_name="/"
if [ "$ZIGGY_SMOKE_PLATFORM" = "windows" ]; then
    root_name="${ZIGGY_TEST_DIR:0:2}"
fi
click directory-browser-crumb-0
wait_for_text directory-browser-current "$root_name" 30
click directory-browser-home
expected_home="$HOME"
if [ -n "${EXPERIMENT_EXPECT_APP_HOME:-}" ]; then
    expected_home="$ZIGGY_TEST_DIR/home"
fi
echo "The test's HOME is $HOME. The app was started with HOME=$ZIGGY_TEST_DIR/home on macOS. The test expects $(basename "$expected_home")."
wait_for_text directory-browser-current "$(basename "$expected_home")" 30

if [ "$ZIGGY_SMOKE_PLATFORM" != "windows" ]; then
    chmod 755 "$locked_dir" || fail "could not give the permissions back to $locked_dir"
fi
