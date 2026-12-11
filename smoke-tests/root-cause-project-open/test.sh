#!/usr/bin/env bash
#
# Root cause experiment: opens the repo the developer had open, or a directory inside it
# (ROOT_CAUSE_OPEN, required), clicks the changes pane's todo.md row, prints the diff, then clicks
# its stage button, prints the toast and every git command the instrumented backend logged with
# its arguments, the repo path among them. ROOT_CAUSE_EXPECT is fail or pass, defaulting to fail.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="${ROOT_CAUSE_OPEN:?ROOT_CAUSE_OPEN must name the repo to open}"
expect="${ROOT_CAUSE_EXPECT:-fail}"
echo "EXPERIMENT: opening $repo as the repo"

start_app_on_start_page
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$repo"

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text changes-heading "Changes" 30
echo "CHANGES SUMMARY: $(text_of changes-summary)"
echo "ROW change-unstaged-todo.md exists: $(element_exists change-unstaged-todo.md)"

click "change-unstaged-todo.md"
sleep 3
echo "DIFF PANE exists: $(element_exists file-pane)"
echo "DIFF TEXT: $(text_of file-diff)"

click "stage-todo.md"

waited=0
staged="false"
while [ "$waited" -lt 15 ]; do
    staged="$(element_exists change-staged-todo.md)"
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
    grep -n "EXPERIMENT\|git stderr\|ERROR\|pathspec" "$f" | head -40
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
