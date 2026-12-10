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
14. Hover the magnifier button in the bar above the tree and check its tooltip names the search and "Key: Ctrl+F (Cmd+F on macOS)". Click a row, press Ctrl+F and check a search box shows under the bar with the cursor in it. On the Tree view page type "zig". Check the tree shows git.zig and actions.zig under "backend/src/lib", hides the other rows and the box shows "2 of" the tree's rows. Press Down and Up and check the letters stay in the box. Click git.zig, press Down and check actions.zig is selected. Press Escape and check every row shows again. Click the magnifier button, type "zzz" and press Enter. Check the tree shows "No rows match the search." and the box shows "No matches". Click the box's X button. Repeat the search in the dark theme and check the box is drawn in dark colours.
15. Open the repo explorer page with no repo open, click the directory browser's tree and press Ctrl+F. Type part of the name of a directory in the browsed directory and check only the matching directories show. Press Escape and check every directory shows again.

## Expected result

The left sidebar's Tree view link opens the Tree view page with the sample project's tree. The tree shows its items in order with guide lines, opens and closes directories with the toggles, Expand all, Collapse all and the keys, focuses on a directory with F and goes back up with U. It shows in both themes. The magnifier button and Ctrl+F search the tree, keeping each matching row with the directories above it, and Escape or the X button shows every row again.
