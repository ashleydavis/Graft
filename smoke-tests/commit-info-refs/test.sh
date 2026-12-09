#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, points a second branch at its newest commit, starts
# the real app with remote control on, opens that repo with the welcome page's Open repo button and
# checks the "Commit details" pane's Refs row: the newest commit's row shows both branches, and an
# older commit only a tag points at has no Refs row. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", which main points at and which gets a second
# branch, and its parent, "Add the notes", which only the tag v1.0 points at.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
notes_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"
git -C "$repo" branch second-branch "$head_hash" || fail "could not add a second branch to the newest commit"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane

# The newest commit's "Commit details" pane starts its facts with a Refs row of both branches.
wait_for_element "commit-$head_hash" 30
click "commit-$head_hash"
wait_for_text commit-details-heading "${head_hash:0:7}" 30
wait_for_element commit-details-row 30
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_text commit-details-title "Change the note" 30
wait_for_text commit-details-refs "main" 30
wait_for_text commit-details-refs "second-branch" 30
case "$(text_of commit-info-pane)" in
    *Refs*) ;;
    *) fail "the Commit details pane has no Refs label: $(text_of commit-info-pane)" ;;
esac

# The older commit, which no branch points at, has no Refs row.
press_key Escape
wait_for_missing_element commit-info-pane 30
click "commit-$notes_hash"
wait_for_commit_heading "${notes_hash:0:7}"
wait_for_element commit-details-row 30
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_text commit-details-title "Add the notes" 30
wait_for_missing_element commit-details-refs 5
