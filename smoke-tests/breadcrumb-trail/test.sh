#!/usr/bin/env bash

#
# Starts the real app with remote control on and no repo open, checks the welcome page's breadcrumb
# trail is "Welcome" with no repo step, opens a test repo of its own with the welcome page's Open
# repo button, then goes to the About and Help pages and checks the trail in the top bar on each
# starts with the repo's name and ends with the page's. On the repo explorer page it checks the
# trail is "Local" alone before the repo is open, then "Local" and the repo's name. It opens the
# commit pane, a commit and its file, then the Branches pane, the branch pane of feature/x, a commit
# and its file, then the branch pane of a branch with a long name, whose whole name the step shows,
# then the tag pane of v1.0, then the changes pane and a changed file. It checks the trail gains and
# loses a step for each pane as it opens and closes. Last it goes to the welcome page and checks its
# trail is "Welcome" alone with the repo open. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", which changed notes.txt.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"

#
# A branch at the newest commit, so the Branches pane lists a branch whose pane the test opens.
#
git -C "$repo" branch feature/x || fail "could not make the branch feature/x in the test repo"

#
# A branch whose name is longer than the trail lets any other step show, so the test can check
# the branch's step shows its whole name.
#
long_branch="feature/a-branch-with-a-long-name"
git -C "$repo" branch "$long_branch" || fail "could not make the branch $long_branch in the test repo"

#
# Checks the step with the first data-id ends left of where the step with the second starts, so
# the trail shows them in that order. bounds_of runs in a subshell, where its fail ends only the
# subshell, so each result is checked here. Usage: check_step_order <first data-id> <second data-id>
#
check_step_order() {
    local first_bounds second_bounds first_left first_right second_left second_right
    first_bounds="$(bounds_of "$1")" || fail "could not read where the step $1 is"
    second_bounds="$(bounds_of "$2")" || fail "could not read where the step $2 is"
    read -r first_left first_right <<< "$first_bounds"
    read -r second_left second_right <<< "$second_bounds"
    if [ "$first_right" -gt "$second_left" ]; then
        fail "the step $1 ($first_left to $first_right) is not before the step $2 ($second_left to $second_right)"
    fi
}

start_app_on_start_page
wait_for_element top-bar-trail 30
wait_for_missing_element breadcrumb-repo 30
wait_for_text breadcrumb-page "Welcome" 30

open_sidebar_page repo-explorer
wait_for_text breadcrumb-page "Local" 30
wait_for_in_view breadcrumb-page 30
wait_for_missing_element breadcrumb-repo 30
open_sidebar_page welcome

open_repo_with_button "$repo"
open_sidebar_page about
wait_for_text breadcrumb-repo "repo" 30
wait_for_in_view breadcrumb-repo 30
wait_for_text breadcrumb-page "About" 30

open_sidebar_page repo-explorer
wait_for_text breadcrumb-repo "repo" 30
wait_for_in_view breadcrumb-repo 30
wait_for_text breadcrumb-page "Local" 30
wait_for_in_view breadcrumb-page 30
check_step_order breadcrumb-page breadcrumb-repo
wait_for_missing_element breadcrumb-pane-commits 30

open_commit_pane
wait_for_text breadcrumb-pane-commits "Commits" 30
wait_for_in_view breadcrumb-pane-commits 30
check_step_order breadcrumb-repo breadcrumb-pane-commits
# The commit pane shows before its commit list has read and drawn the commits, and click fails at
# once when the element is missing. The Release macOS arm64 workflow failed here with "No element
# has the data-id commit-<hash>", so the test waits for the row first.
wait_for_element "commit-$head_hash" 30
click "commit-$head_hash"
wait_for_text breadcrumb-pane-commit "${head_hash:0:7}" 30
wait_for_in_view breadcrumb-pane-commit 30
wait_for_element changed-file-notes.txt 30
click changed-file-notes.txt
wait_for_text breadcrumb-pane-file "notes.txt" 30
wait_for_in_view breadcrumb-pane-file 30
wait_for_text breadcrumb-page "Local" 5
wait_for_text breadcrumb-repo "repo" 5
click file-pane-close
wait_for_missing_element breadcrumb-pane-file 30
wait_for_element breadcrumb-pane-commit 5

click repo-details-branches
wait_for_text breadcrumb-pane-branches "Branches" 30
wait_for_in_view breadcrumb-pane-branches 30
wait_for_missing_element breadcrumb-pane-branch 5
wait_for_element branches-pane-row-feature/x 30
click branches-pane-row-feature/x
wait_for_text breadcrumb-pane-branch "feature/x" 30
wait_for_in_view breadcrumb-pane-branch 30
wait_for_missing_element breadcrumb-pane-commits 30
wait_for_missing_element breadcrumb-pane-commit 30

# The order of the first steps is checked here, because the trail collapses them once a commit and
# its file add their steps.
check_step_order breadcrumb-page breadcrumb-repo
check_step_order breadcrumb-repo breadcrumb-pane-branches
check_step_order breadcrumb-pane-branches breadcrumb-pane-branch
wait_for_element "commit-$head_hash" 30
click "commit-$head_hash"
wait_for_text breadcrumb-pane-commit "${head_hash:0:7}" 30
wait_for_in_view breadcrumb-pane-commit 30
wait_for_element changed-file-notes.txt 30
click changed-file-notes.txt
wait_for_text breadcrumb-pane-file "notes.txt" 30
wait_for_in_view breadcrumb-pane-file 30
wait_for_text breadcrumb-pane-branch "feature/x" 5

check_step_order breadcrumb-pane-branch breadcrumb-pane-commit
check_step_order breadcrumb-pane-commit breadcrumb-pane-file
press_key Escape
wait_for_missing_element breadcrumb-pane-file 30
wait_for_element breadcrumb-pane-commit 5
press_key Escape
wait_for_missing_element breadcrumb-pane-commit 30
wait_for_element breadcrumb-pane-branch 5
press_key Escape
wait_for_missing_element breadcrumb-pane-branch 30
wait_for_element breadcrumb-pane-branches 5

click "branches-pane-row-$long_branch"
wait_for_text breadcrumb-pane-branch "$long_branch" 30
wait_for_in_view breadcrumb-pane-branch 30
press_key Escape
wait_for_missing_element breadcrumb-pane-branch 30
press_key Escape
wait_for_missing_element breadcrumb-pane-branches 30

click repo-details-tag-v1.0
wait_for_text breadcrumb-pane-tag "v1.0" 30
wait_for_in_view breadcrumb-pane-tag 30
check_step_order breadcrumb-repo breadcrumb-pane-tag
click tag-close
wait_for_missing_element breadcrumb-pane-tag 30

printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
click repo-details-changes
wait_for_text breadcrumb-pane-changes "Changes" 30
wait_for_missing_element breadcrumb-pane-commits 30
wait_for_missing_element breadcrumb-pane-commit 30
wait_for_element "change-unstaged-notes.txt" 30
click "change-unstaged-notes.txt"
wait_for_text breadcrumb-pane-file "notes.txt" 30
wait_for_in_view breadcrumb-pane-file 30

open_sidebar_page help
wait_for_text help-heading "Help" 30
wait_for_missing_element breadcrumb-pane-changes 30
wait_for_missing_element breadcrumb-pane-file 30
wait_for_text breadcrumb-repo "repo" 30
wait_for_in_view breadcrumb-repo 30
wait_for_text breadcrumb-page "Help" 30

open_sidebar_page welcome
wait_for_text breadcrumb-page "Welcome" 30
wait_for_missing_element breadcrumb-repo 30
