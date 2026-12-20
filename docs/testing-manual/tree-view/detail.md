# Tree view: manual test steps

## Run the unit tests

From the repo root, after the setup in `docs/setup.md`, run the frontend's unit tests, which render the tree view with a sample tree and drive it with clicks and keys:

```bash
bun run test
```

Check every test passes.

## Start Graft

Make a directory to browse with directories nested a few deep, one of them holding only the next one:

```bash
mkdir -p /tmp/graft/browse/plain-dir/nested /tmp/graft/browse/other-dir
```

Then build and run Graft with the command for your platform:

```bash
bun run linux
```

```bash
bun run windows
```

```bash
bun run macos
```

## Steps

1. Wait for Graft's window to open on the welcome page. Click "Repo explorer" in the left sidebar and go to `/tmp/graft/browse`, as the directory browser pane's own steps describe.
2. Check the directory browser pane's tree shows the directories in name order and the guide lines join each row to its directory: a junction beside an item with more items after it, a corner beside the last item and a line down where an outer directory carries on.
3. Find a directory that holds only one directory. Check the two show as one row with their names joined with "/".
4. Click a directory's row. Check it shows selected.
5. Point at a directory's toggle. Check the tooltip reads "Collapse the directory" or "Expand the directory" with "Key: Space or E". Click it. Check the directory closes or opens and the selection stays as it was.
6. Click Collapse all. Check every directory closes. Click Expand all. Check every directory opens.
7. Click a row so the tree has the keyboard focus. Press Down and Up. Check the selection moves a row each time.
8. Select a directory and press E, then Space. Check it closes, then opens.
9. Press F with a directory selected. Check the tree shows only the items inside it and the bar shows its path with a back button whose tooltip is "Back to the directory above" with "Key: U".
10. Press U. Check the tree goes back to the directory above and selects the directory it came from.
11. Press A. Check every directory collapses. Press A again. Check every directory expands.
12. Hold Ctrl, Alt, Cmd or Shift and press E, F, U or A. Check the tree stays as it was.
13. Switch between the light and dark themes from the theme menu. Check the tree shows in each.
14. Hover the magnifier button in the bar above the tree and check its tooltip names the search and "Key: Ctrl+F (Cmd+F on macOS)". Click a row, press Ctrl+F and check a search box shows under the bar with the cursor in it. Type "plain". Check the tree shows `plain-dir` and hides the other rows, with the box counting the matching rows out of the tree's rows. Press Down and Up and check the letters stay in the box. Press Escape and check every row shows again. Click the magnifier button, type "zzz" and press Enter. Check the tree shows "No rows match the search." and the box shows "No matches". Click the box's X button. Repeat the search in the dark theme and check the box is drawn in dark colours.

## Expected result

The tree shows its items in order with guide lines, opens and closes directories with the toggles, Expand all, Collapse all and the keys, focuses on a directory with F and goes back up with U. It shows in both themes. The magnifier button and Ctrl+F search the tree, keeping each matching row with the directories above it, and Escape or the X button shows every row again.
