# Tree view: manual test steps

## Run the unit tests

From the repo root, after the setup in `docs/setup.md`, run the frontend's unit tests, which render the tree view with a sample tree and drive it with clicks and keys:

```bash
bun run test
```

Check every test passes.

## Start Graft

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

Click "Tree view" at the bottom of the left sidebar. Check the Tree view page shows the heading "Tree view", the line under it and the sample project's tree with every directory open, and the breadcrumb trail ends with "Tree view". Then, on the Tree view page and on each other page with a tree:

1. Check each directory's subdirectories show before its files, both in name order.
2. Check the guide lines join each row to its directory: a junction beside an item with more items after it, a corner beside the last item and a line down where an outer directory carries on.
3. Find a directory that holds only one directory. Check the two show as one row with their names joined with "/".
4. Click a file's row. Check it shows selected.
5. Point at a directory's toggle. Check the tooltip reads "Collapse the directory" or "Expand the directory" with "Key: Space or E". Click it. Check the directory closes or opens and the file stays selected.
6. Click Collapse all. Check every directory closes. Click Expand all. Check every directory opens.
7. Click a row so the tree has the keyboard focus. Press Down and Up. Check the selection moves a row each time.
8. Select a directory and press E, then Space. Check it closes, then opens.
9. Press F with a directory selected. Check the tree shows only the items inside it and the bar shows its path with a back button whose tooltip is "Back to the directory above" with "Key: U".
10. Press U. Check the tree goes back to the directory above and selects the directory it came from.
11. Press A. Check every directory collapses. Press A again. Check every directory expands.
12. Hold Ctrl, Alt, Cmd or Shift and press E, F, U or A. Check the tree stays as it was.
13. Switch between the light and dark themes from the theme menu. Check the tree shows in each.

## Expected result

The left sidebar's Tree view link opens the Tree view page with the sample project's tree. The tree shows its items in order with guide lines, opens and closes directories with the toggles, Expand all, Collapse all and the keys, focuses on a directory with F and goes back up with U. It shows in both themes.
