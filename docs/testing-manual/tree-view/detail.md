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

Open the repo explorer page and open a repo, then open a commit whose files sit in nested directories, such as the one the [columns](../repo-explorer/columns/detail.md) steps make. The commit details pane's changed files show as a tree, with every directory open, and the directory browser pane's tree is drawn with the tree view too. Do these steps on each of Graft's trees:

1. Check each directory's subdirectories show before its files, both in name order.
2. Check the guide lines join each row to its directory: a junction beside an item with more items after it, a corner beside the last item and a line down where an outer directory carries on.
3. Find a directory that holds only one directory. Check the two show as one row with their names joined with "/".
4. Click a file's row. Check it shows selected.
5. Point at a directory's toggle. Check the tooltip reads "Collapse the directory" or "Expand the directory" with "Key: Space or E". Click it. Check the directory closes or opens and the file stays selected.
6. On a tree with a bar, click Collapse all. Check every directory closes. Click Expand all. Check every directory opens.
7. On a tree with a bar, click a row so the tree has the keyboard focus. Press Down and Up. Check the selection moves a row each time.
8. Select a directory and press E, then Space. Check it closes, then opens.
9. Press F with a directory selected. Check the tree shows only the items inside it and the bar shows its path with a back button whose tooltip is "Back to the directory above" with "Key: U".
10. Press U. Check the tree goes back to the directory above and selects the directory it came from.
11. Press A. Check every directory collapses. Press A again. Check every directory expands.
12. Hold Ctrl, Alt, Cmd or Shift and press E, F, U or A. Check the tree stays as it was.
13. Switch between the light and dark themes from the theme menu. Check the tree shows in each.
14. Open the repo explorer page with no repo open, click the directory browser's tree and press Ctrl+F. Check a search box shows under the bar with the cursor in it. Type part of the name of a directory in the browsed directory and check only the matching directories show, each keeping the directories above it, and the box counts the matching rows. Press Down and Up and check the letters stay in the box. Press Escape and check every directory shows again. Click the magnifier button, type a text no directory holds and press Enter. Check the tree shows "No rows match the search." and the box shows "No matches". Click the box's X button. Repeat the search in the dark theme and check the box is drawn in dark colours.

## Expected result

The trees Graft draws, the directory browser's and the file lists', show their items in order with guide lines, open and close directories with the toggles and the keys where the tree has them, focus on a directory with F and go back up with U. They show in both themes. The magnifier button and Ctrl+F search a tree, keeping each matching row with the directories above it, and Escape or the X button shows every row again.
