#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, changes notes.txt in it and adds later.txt. Starts
# the real app with remote control on, opens the repo with the welcome page's Open repo button,
# opens the changes pane with the repo details pane's Changes link, stages notes.txt and types a
# summary and a description. It checks a pre-commit hook that fails shows git's error text in an
# error toast, with the summary and the description kept in their boxes and no error in the commit
# section, that the toast closes on Dismiss and that git makes no commit. It replaces the hook with
# one that waits for a file the test creates, and checks the Commit button shows "Committing" with
# a spinner and ignores clicks while the hook waits. Then it checks the commit goes through once the
# file exists: the staged list empties while later.txt stays unstaged, git's log holds the commit
# with the summary, a blank line and the description and the commit pane shows it. Then it stages
# later.txt and commits with a summary alone and checks git's log holds the summary as the whole
# message. See test.md.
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
printf 'A note for later.\n' > "$repo/later.txt" || fail "could not create later.txt"

summary="Commit the note"
description="The note now says it is committed.
It is ready to read."

#
# Waits until the message of the repo's newest commit is the text, and fails with what it was
# when it never is. Usage: wait_for_last_commit_message <text>
#
wait_for_last_commit_message() {
    local waited=0
    local last=""
    while [ "$waited" -lt 300 ]; do
        last="$(git -C "$repo" log -1 --format=%B)" || fail "could not read the test repo's newest commit"
        if [ "$last" = "$1" ]; then
            return 0
        fi
        sleep 0.1
        waited=$((waited + 1))
    done
    fail "the newest commit's message is \"$last\", not \"$1\""
}

start_app_on_start_page
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$repo"

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text "change-unstaged-notes.txt" "notes.txt" 30
wait_for_element commit-section 30
wait_for_text commit-button "Nothing to commit" 30

click "stage-notes.txt"
wait_for_element "change-staged-notes.txt" 30
wait_for_text commit-button "Commit 1 file" 30

# A pre-commit hook that fails: git makes no commit and an error toast shows its output.
mkdir -p "$repo/.git/hooks" || fail "could not create the test repo's hooks directory"
printf '#!/bin/sh\necho "The pre-commit hook refused the commit." >&2\nexit 1\n' > "$repo/.git/hooks/pre-commit" || fail "could not write the pre-commit hook"
chmod +x "$repo/.git/hooks/pre-commit" || fail "could not make the pre-commit hook executable"

type_text commit-summary "$summary"
type_text commit-description "$description"
click commit-button
wait_for_text error-toast-text "Git did not make the commit:" 30
wait_for_text error-toast-text "The pre-commit hook refused the commit." 30
[ "$(value_of commit-summary)" = "$summary" ] || fail "the Summary box lost the summary when the commit failed"
case "$(text_of commit-section)" in
    *"The pre-commit hook refused the commit."*)
        fail "the commit section shows the commit's error, which belongs in the toast alone"
        ;;
esac
click error-toast-dismiss
wait_for_missing_element error-toast 2
wait_for_last_commit_message "Change the note

The note now says what the second note is."
wait_for_text changes-staged-heading "Staged (1)" 30
[ "$(value_of commit-summary)" = "$summary" ] || fail "the Summary box lost the summary when the commit failed"
[ "$(value_of commit-description)" = "$description" ] || fail "the Description box lost the description when the commit failed"

# A pre-commit hook that waits until the test creates the release file, so the test sees the
# Commit button while the commit runs without depending on how long the commit takes. The hook
# gives up after a minute, so a test that fails before creating the file leaves no git running.
release="$ZIGGY_TEST_DIR/release-commit"
printf '#!/bin/sh\nwaited=0\nwhile [ ! -f "%s" ] && [ "$waited" -lt 600 ]; do\n    sleep 0.1\n    waited=$((waited + 1))\ndone\n' "$release" > "$repo/.git/hooks/pre-commit" || fail "could not write the waiting pre-commit hook"
commit_count="$(git -C "$repo" rev-list --count HEAD)" || fail "could not count the test repo's commits"
click commit-button
wait_for_text commit-button "Committing" 30
wait_for_element commit-button-spinner 30

# A click on the disabled button while the commit runs must start no second commit, which would
# fail with git's error text or make a second commit.
click commit-button
touch "$release" || fail "could not create the release file"
wait_for_last_commit_message "$summary

$description"
[ "$(git -C "$repo" rev-list --count HEAD)" = "$((commit_count + 1))" ] || fail "the commit made more than one commit"
wait_for_missing_element commit-button-spinner 30
wait_for_text changes-staged-heading "Staged (0)" 30
wait_for_text changes-summary "1 file, 0 staged" 30
wait_for_text changes-staged-empty "Nothing staged yet." 30
wait_for_element "change-unstaged-later.txt" 30
wait_for_missing_element error-toast 5
wait_for_text commit-button "Nothing to commit" 30
[ "$(value_of commit-summary)" = "" ] || fail "the Summary box still holds the summary after the commit"
[ "$(value_of commit-description)" = "" ] || fail "the Description box still holds the description after the commit"
[ "$(git -C "$repo" status --porcelain)" = "?? later.txt" ] || fail "git lists other changes than later.txt after the commit"
wait_for_text git-command-0-text "git status --porcelain=v1 --untracked-files=all --no-renames" 30
wait_for_text git-command-1-text "git commit --message 'Commit the note' --message 'The note now says it is committed." 30

# The commit pane lists the new commit first.
hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the new commit's hash"
open_commit_pane
wait_for_text "commit-$hash" "Commit the note" 30

# A commit with a summary alone has the summary as its whole message.
click repo-details-changes
wait_for_element "change-unstaged-later.txt" 30
click "stage-later.txt"
wait_for_element "change-staged-later.txt" 30
wait_for_text commit-button "Commit 1 file" 30
type_text commit-summary "Add the later note"
click commit-button
wait_for_last_commit_message "Add the later note"
wait_for_text changes-summary "none" 30
[ "$(value_of commit-summary)" = "" ] || fail "the Summary box still holds the summary after the second commit"
wait_for_text git-command-1-text "git commit --message 'Add the later note'" 30
