#!/usr/bin/env bash
#
# Root cause experiment: opens a directory inside a repo (not the repo's top level) as the repo,
# then stages a file the changes pane lists. Prints what the app shows and what git said, and
# copies the app's log to $ROOT_CAUSE_OUT when it is set. ROOT_CAUSE_EXPECT names the outcome the
# run must have: fail (the stage fails) or pass (the stage works). It defaults to fail.
# ROOT_CAUSE_OPEN names the directory opened as the repo: top for the test repo itself, or a path,
# defaulting to the test repo's docs directory, which is inside the repo but not its top level.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

expect="${ROOT_CAUSE_EXPECT:-fail}"

repo="$ZIGGY_TEST_DIR/repo"
"$ZIGGY_SMOKE_APP_DIR/scripts/test/create-test-repo.sh" "$repo" || fail "could not create the test repo at $repo"

printf 'The changed note.\n' > "$repo/notes.txt" || fail "could not change notes.txt"
mkdir -p "$repo/docs" || fail "could not create the docs directory"
printf 'A note in the subdirectory.\n' > "$repo/docs/keep.txt" || fail "could not write docs/keep.txt"

if [ "${ROOT_CAUSE_OPEN:-inside}" = "top" ]; then
    open_target="$repo"
else
    open_target="${ROOT_CAUSE_OPEN:-$repo/docs}"
fi
echo "EXPERIMENT: opening $open_target as the repo"

start_app_on_start_page
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$open_target"

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text changes-heading "Changes" 30
echo "CHANGES SUMMARY: $(text_of changes-summary)"
echo "UNSTAGED HEADING: $(text_of changes-unstaged-heading)"
echo "ROW change-unstaged-notes.txt exists: $(element_exists change-unstaged-notes.txt)"

click "change-unstaged-notes.txt"
sleep 2
echo "DIFF PANE exists: $(element_exists file-pane)"
echo "DIFF TEXT: $(text_of file-diff)"

click "stage-notes.txt"

waited=0
staged="false"
while [ "$waited" -lt 15 ]; do
    staged="$(element_exists change-staged-notes.txt)"
    if [ "$staged" = "true" ] || [ "$(element_exists error-toast)" = "true" ]; then
        break
    fi
    sleep 1
    waited=$((waited + 1))
done

echo "AFTER STAGE: staged row = $staged, error toast = $(element_exists error-toast)"
if [ "$(element_exists error-toast)" = "true" ]; then
    echo "TOAST TEXT: $(text_of error-toast-text)"
fi
echo "CHANGES SUMMARY AFTER: $(text_of changes-summary)"

data_dir="$(ziggy_platform_data_dir "$ZIGGY_TEST_DIR")"
echo "APP LOG DIR: $data_dir/logs"
for f in "$data_dir"/logs/*.log; do
    [ -f "$f" ] || continue
    echo "LOG $(basename "$f"):"
    sed -n '/Log Start/,$p' "$f" | head -12
done
if [ -n "${ROOT_CAUSE_OUT:-}" ]; then
    mkdir -p "$ROOT_CAUSE_OUT" || fail "could not make $ROOT_CAUSE_OUT"
    cp "$data_dir"/logs/*.log "$ROOT_CAUSE_OUT"/ || fail "could not copy the app logs"
fi

if [ "$expect" = "fail" ]; then
    [ "$staged" = "false" ] || fail "the file was staged, but this run should have failed"
    echo "RESULT: failed to stage, as expected"
else
    [ "$staged" = "true" ] || fail "the file was not staged, but this run should have worked"
    echo "RESULT: staged the file, as expected"
fi
