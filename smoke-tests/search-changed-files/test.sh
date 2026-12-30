#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own with a commit that changes several files, starts the
# real app with remote control on, opens the repo with the welcome page's Open repo button and opens
# that commit's details. It searches the commit's changed files with Ctrl+F and checks only the
# matching files show and Escape shows every file again, then does the same with the search button
# and the search box's close button. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# A commit on top of the test repo's that adds two docs and a script, so a search for "docs" keeps
# the docs and hides the script. git runs with the same empty config as create-test-repo.sh, so the
# user's own config and hooks leave the commit alone.
#
mkdir -p "$repo/docs" "$repo/scripts" || fail "could not make the directories of the new files"
printf 'The guide.\n' > "$repo/docs/guide.md" || fail "could not write docs/guide.md"
printf 'The setup.\n' > "$repo/docs/setup.md" || fail "could not write docs/setup.md"
printf 'echo build\n' > "$repo/scripts/build.sh" || fail "could not write scripts/build.sh"
GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 git -C "$repo" add docs scripts || fail "could not stage the new files"
GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_NOSYSTEM=1 GIT_AUTHOR_NAME="Ada Author" GIT_AUTHOR_EMAIL="ada@example.com" GIT_COMMITTER_NAME="Cy Committer" GIT_COMMITTER_EMAIL="cy@example.com" git -C "$repo" commit --quiet --message "Add the docs and the build script" || fail "could not commit the new files"
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

#
# Waits until the commit details pane lists every changed file of the newest commit.
#
wait_for_every_file() {
    wait_for_element changed-file-docs/guide.md 30
    wait_for_element changed-file-docs/setup.md 30
    wait_for_element changed-file-scripts/build.sh 30
}

#
# Types "docs" in the changed files' search box and checks only the two docs show, with the box
# counting them out of the commit's changed files.
#
search_for_docs() {
    wait_for_element changed-files-search-input 30
    type_text changed-files-search-input "docs"
    wait_for_missing_element changed-file-scripts/build.sh 30
    wait_for_element changed-file-docs/guide.md 5
    wait_for_element changed-file-docs/setup.md 5
    wait_for_text changed-files-search-result "2 of 3" 30
}

start_app_on_start_page
open_repo_with_button "$repo"
open_commit_pane
# EXPERIMENT: with EXPERIMENT_WAIT_FOR_COMMIT=1 the test waits for the commit's row before it clicks it. Without it the
# test clicks at once, as the real test does, and a failed click prints how much later the row showed.
milliseconds_now() {
    perl -MTime::HiRes=time -e 'printf "%d", time * 1000'
}
pane_shown_ms="$(milliseconds_now)"
if [ "${EXPERIMENT_WAIT_FOR_COMMIT:-}" = "1" ]; then
    wait_for_element "commit-$head_hash" 30
fi
click_answer="$(control "{\"command\":\"click\",\"dataId\":\"commit-$head_hash\"}")"
clicked_ms="$(milliseconds_now)"
echo "CLICK: $((clicked_ms - pane_shown_ms)) ms after the commit pane showed: $click_answer"
if [ "$(printf '%s' "$click_answer" | jq -r '.ok')" != "true" ]; then
    for attempt in $(seq 1 1000); do
        row="$(control "{\"command\":\"get-text\",\"dataId\":\"commit-$head_hash\"}")"
        if [ "$(printf '%s' "$row" | jq -r '.ok')" = "true" ]; then
            echo "ROW: the commit's row showed $(( $(milliseconds_now) - clicked_ms )) ms after the failed click"
            break
        fi
    done
    fail "click commit-$head_hash failed: $click_answer"
fi
wait_for_commit_heading "${head_hash:0:7}"
wait_for_every_file

# The commit's click leaves the commit pane active, so Right makes the commit details pane active,
# then Ctrl+F (Cmd+F on macOS) shows its search box, which takes the keys.
press_key Right
press_key CmdOrCtrl+F
wait_for_element changed-files-search 30
search_for_docs

# Escape, pressed in the search box, hides it and shows every file again.
press_key Escape
wait_for_missing_element changed-files-search 30
wait_for_every_file

# The search button does what Ctrl+F does, and the box's close button does what Escape does.
click commit-details-search
wait_for_element changed-files-search 30
search_for_docs
click changed-files-search-close
wait_for_missing_element changed-files-search 30
wait_for_every_file
