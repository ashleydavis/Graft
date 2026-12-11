#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own whose path holds a space, with a folder inside it,
# and changes a file at the repo's root. Starts the real app with remote control on, opens the
# folder inside the repo with the welcome page's Open repo button and checks Graft opened the
# repo's root: the repo details pane and the breadcrumb trail show the root, the Git commands
# panel lists the git rev-parse --show-toplevel that found it, the changed file's diff shows its
# change, staging it moves it to the Staged list and unstaging it moves it back, with no error
# toast. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/my repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

folder="$repo/sub folder"
mkdir -p "$folder" || fail "could not make the folder at $folder"
printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"

#
# The repo's root as Graft shows it: as git prints it, with every symbolic link in the path
# followed, and with `\` between the parts of the path on Windows, as Graft writes it there.
#
root="$(git -C "$repo" rev-parse --show-toplevel)" || fail "could not read the root of $repo"
if [ "$ZIGGY_SMOKE_PLATFORM" = "windows" ]; then
    root="${root//\//\\}"
fi

start_app_on_start_page
open_repo_with_button "$folder"

wait_for_text repo-details-path "$root" 30
[ "$(text_of repo-details-path)" = "$root" ] || fail "the repo details pane showed the path \"$(text_of repo-details-path)\", not the repo's root \"$root\""
wait_for_text breadcrumb-repo "my repo" 30

# The repo details pane, active as the repo opens, lists the rev-parse that found the root under its
# branch and tag reads.
click right-sidebar-toggle
wait_for_element git-commands-panel 30
wait_for_text git-command-2-text "git rev-parse --show-toplevel" 30
wait_for_missing_element git-command-3 30

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text changes-unstaged-heading "Unstaged (1)" 30
wait_for_text "change-unstaged-notes.txt" "notes.txt" 30

click "change-unstaged-notes.txt"
wait_for_element file-pane 30
wait_for_text file-pane-path "notes.txt" 30
wait_for_text file-diff "The changed note." 30

click "stage-notes.txt"
wait_for_element "change-staged-notes.txt" 30
wait_for_missing_element "change-unstaged-notes.txt" 30
wait_for_text changes-staged-heading "Staged (1)" 30
staged="$(git -C "$repo" diff --cached --name-status)" || fail "could not read the test repo's staged files"
[ "$staged" = "M	notes.txt" ] || fail "git listed the staged files as \"$staged\", not notes.txt"
[ "$(element_exists error-toast)" = "false" ] || fail "an error toast showed: $(text_of error-toast-text)"

click "unstage-notes.txt"
wait_for_element "change-unstaged-notes.txt" 30
wait_for_missing_element "change-staged-notes.txt" 30
wait_for_text changes-staged-heading "Staged (0)" 30
staged="$(git -C "$repo" diff --cached --name-status)" || fail "could not read the test repo's staged files"
[ -z "$staged" ] || fail "git listed the staged files as \"$staged\" after notes.txt was unstaged"
[ "$(element_exists error-toast)" = "false" ] || fail "an error toast showed: $(text_of error-toast-text)"
