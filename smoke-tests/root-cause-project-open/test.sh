#!/usr/bin/env bash
#
# Root cause experiment: opens the repo the developer had open (ROOT_CAUSE_OPEN, required) and
# clicks the changes pane's todo.md row, printing the diff the app shows and every git command the
# instrumented backend logged with its arguments, the repo path among them.
#

source "$(dirname "${BASH_SOURCE[0]}")/../lib/common.sh"

repo="${ROOT_CAUSE_OPEN:?ROOT_CAUSE_OPEN must name the repo to open}"
echo "EXPERIMENT: opening $repo as the repo"

start_app_on_start_page
click right-sidebar-toggle
wait_for_element git-commands-panel 30
open_repo_with_button "$repo"

click repo-details-changes
wait_for_element changes-pane 30
wait_for_text changes-heading "Changes" 30
echo "CHANGES SUMMARY: $(text_of changes-summary)"
echo "UNSTAGED HEADING: $(text_of changes-unstaged-heading)"
echo "ROW change-unstaged-todo.md exists: $(element_exists change-unstaged-todo.md)"

click "change-unstaged-todo.md"
sleep 3
echo "DIFF PANE exists: $(element_exists file-pane)"
echo "DIFF TEXT: $(text_of file-diff)"

data_dir="$(ziggy_platform_data_dir "$ZIGGY_TEST_DIR")"
echo "APP LOG DIR: $data_dir/logs"
for f in "$data_dir"/logs/*.log; do
    [ -f "$f" ] || continue
    echo "LOG $(basename "$f"):"
    grep -n "EXPERIMENT\|git stderr\|ERROR" "$f" | head -30
done
if [ -n "${ROOT_CAUSE_OUT:-}" ]; then
    mkdir -p "$ROOT_CAUSE_OUT" || fail "could not make $ROOT_CAUSE_OUT"
    cp "$data_dir"/logs/*.log "$ROOT_CAUSE_OUT"/ || fail "could not copy the app logs"
fi
