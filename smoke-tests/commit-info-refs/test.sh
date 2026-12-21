#!/usr/bin/env bash

#
# Creates a test repo of the smoke test's own, points a second branch at its newest commit, tags the
# newest commit with the annotated tag v2.0, starts the real app with remote control on, opens that
# repo with the welcome page's Open repo button and checks the "Commit details" pane's Refs row:
# the newest commit's row shows both branches and the tag beside each other, and an older commit
# only the lightweight tag v1.0 points at shows a Ref row with just that tag. See test.md.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

#
# The test repo's newest commit, "Change the note", which main points at and which gets a second
# branch and the annotated tag v2.0, and its parent, "Add the notes", which only the lightweight
# tag v1.0 points at.
#
head_hash="$(git -C "$repo" rev-parse HEAD)" || fail "could not read the test repo's newest commit"
notes_hash="$(git -C "$repo" rev-parse HEAD~1)" || fail "could not read the parent of the test repo's newest commit"
git -C "$repo" branch second-branch "$head_hash" || fail "could not add a second branch to the newest commit"
git -C "$repo" tag --annotate v2.0 --message "Release two" "$head_hash" || fail "could not add the annotated tag v2.0 to the test repo"

start_app_on_start_page
open_repo_with_button "$repo"
open_sidebar_page repo-explorer
open_commit_pane

# The newest commit's "Commit details" pane starts its facts with a Refs row of both branches and
# the tag.
wait_for_element "commit-$head_hash" 30
click "commit-$head_hash"
wait_for_text commit-details-heading "${head_hash:0:7}" 30
wait_for_element commit-details-row 30
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_text commit-details-title "Change the note" 30
wait_for_text commit-details-refs "main" 30
wait_for_text commit-details-refs "second-branch" 30
wait_for_text commit-details-refs "v2.0" 30
case "$(text_of commit-details-refs-label)" in
    "Refs") ;;
    *) fail "the newest commit's Refs label is not Refs: $(text_of commit-details-refs-label)" ;;
esac

# The older commit, which only the lightweight tag v1.0 points at, has a Ref row with
# that tag alone.
press_key Escape
wait_for_missing_element commit-info-pane 30
click "commit-$notes_hash"
wait_for_commit_heading "${notes_hash:0:7}"
wait_for_element commit-details-row 30
click commit-details-row
wait_for_element commit-info-pane 30
wait_for_text commit-details-title "Add the notes" 30
wait_for_element commit-details-refs 30
wait_for_text commit-details-refs "v1.0" 30
case "$(text_of commit-details-refs)" in
    "v1.0") ;;
    *) fail "the older commit's Refs row shows more than the tag: $(text_of commit-details-refs)" ;;
esac
case "$(text_of commit-details-refs-label)" in
    "Ref") ;;
    *) fail "the older commit's Refs label is not Ref: $(text_of commit-details-refs-label)" ;;
esac
