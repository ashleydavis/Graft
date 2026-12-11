# Tree view

## Overview

Every tree in Graft, such as the directory browser and the lists of files, is drawn by one tree view component, so every tree looks and behaves the same, as the style guide's trees do. A page gives the tree view its items and the tree view draws them. A page that reads a directory's items only as the user opens it, such as the directory browser, is sent each directory the user opens.

## Behaviour

### Rows

- The tree view lives in `frontend/src/components/tree-view.tsx`, because more than one page uses it.
- It takes the tree's items. Each item has a path and a name. A directory has the items inside it.
- It draws one row per item shown. A directory's subdirectories come before its files, both in name order.
- Each row is a MaterialUI `ListItemButton`, with the style guide's hover and selected colours. A click on a row selects it.
- A directory's row shows a folder icon, open while the directory is open, and draws in the muted text colour. A file's row shows a file icon.
- A page chooses whether every directory starts open, as in a list of changed files, or every directory starts collapsed, as in the directory browser.

### Guide lines

- Each row draws tree guide lines as the style guide's `TreeGuides` does, in `--color-border-control`.
- A row has one indent column per directory it sits inside.
- A column draws a line down where an outer directory's rows carry on below.
- The column beside the row draws a junction when more items of its directory follow it and a corner beside the last item of its directory.

### Toggles

- A directory's row has a +/- toggle on its tree line, as the style guide's `DirectoryToggle`: a minus while the directory is open and a plus while it is collapsed.
- The toggle's tooltip is "Collapse the directory" or "Expand the directory", with its keys, Space or E.
- A click on the toggle opens or closes the directory and leaves the selection as it was.

### Merged directories

- A run of directories that each hold only the next directory shows as one row. Its name is the run's names joined with "/", as in "frontend/src/components".
- Opening or closing that row opens or closes the run as one.

### Expand all and Collapse all

- The bar above the tree, as the style guide's `TreeBar`, has an Expand all button and a Collapse all button.
- Expand all opens every directory of the tree. Collapse all closes every directory of the tree.
- Their tooltips name the A key, which expands every directory when all are collapsed and collapses them all otherwise.

### Focusing on a directory

- F focuses the tree on the selected directory: the tree shows only the items inside it, drawn from it down. Focusing on a directory opens it.
- While the tree is focused on a directory, the bar shows the directory's path with a back button. The back button's tooltip is "Back to the directory above", with its key, U.
- U and the back button focus the tree on the directory above, and on the top of the tree from a directory at the top. The row that holds the directory the tree was focused on is selected.

### Keys

- The tree keys act only while the tree has the keyboard focus.
- Up and Down move the selection to the row above or below. With no row selected, either key selects the first row. The tree passes each row Up or Down selects to the page that shows it, so the page can show what the row holds, as the directory browser opens a repo.
- E or Space opens the selected directory when it is collapsed and closes it when it is open.
- F focuses the tree on the selected directory and U goes to the directory above, as above.
- A expands every directory when all are collapsed and collapses them all otherwise.
- A key held with Ctrl, Alt, Cmd or Shift leaves the tree as it was, as the style guide's `directoryKeyAction` does.

### Tree view page

- The Tree view page shows the tree view on a sample project, so the user can try out Graft's trees in the running app.
- The left sidebar's "Tree view" link, at its bottom under "About", opens the page, whether or not a repo is open. Its icon is a folder tree.
- The page shows the heading "Tree view" and under it: "Every tree in Graft looks and works like this one. Try it out on this sample project: click a row and use the toggles, Expand all and Collapse all, Up and Down, E or Space, F, U and A. Search it with the search button or Ctrl+F."
- Under that it shows the tree view on the sample project with every directory open. The sample project has directories nested a few deep, files beside directories at the top and runs of directories that each hold only the next one ("backend/src/lib" and "frontend/src").
- Tree view is one of the pages about the app with Help and About, so its trail is the open repo, then a drop-down of Help, About and Tree view.
- The page is laid out as the Help and About pages are, with the style guide's page title size.

### Look

- The tree view uses the style guide's tokens, so it shows in Graft's light and dark themes.
- Every element a test touches has a `data-id`, which starts with the tree's own `data-id`, so a page with several trees can tell them apart.
### Search

- The bar above the tree has a search button, the style guide's magnifier icon button, before Expand all. Its tooltip names it, "Search" and the tree's name in lower case, as in "Search directories", and its key, Ctrl+F (Cmd+F on macOS).
- A click on it, or Ctrl+F while the tree has the keyboard focus, starts search mode: the search box shows under the bar, as in the style guide, and takes the keyboard focus. The box searches once typing pauses for 250 milliseconds and at once on Enter, as the repo explorer's search boxes do (see [columns](../repo-explorer/columns/detail.md)).
- A search looks through every row the tree holds, from the directory it is focused on down, whether or not the row's directory is open. It keeps each row whose name, as the row shows it, holds what is typed, ignoring case, with every directory above it, so a matching file keeps its place in the tree. The box counts the matching rows out of every row the tree holds, and the tree shows "No rows match the search." when none match. The directory browser's tree holds the directories it has read so far.
- While a search is applied, Up and Down move through the matching rows only and Enter opens only a matching row. A selected row that the search hides is unselected.
- Every key typed in the search box stays in it, so the tree keys leave typing alone. Escape in the box, or its close button, ends search mode: the box hides, the tree shows its rows as they were and the keyboard focus goes back to the tree.

## Acceptance criteria

- [x] One row per item shown, each subdirectory before the files of its directory, both in name order.
- [x] Guide lines with a line, a junction or a corner in each indent column, in `--color-border-control`.
- [x] A +/- toggle on each directory's tree line, with its tooltip and keys, that opens or closes the directory and leaves the selection as it was.
- [x] A run of single directories shows as one row named with "/" and opens and closes as one.
- [x] Expand all and Collapse all open and close every directory.
- [x] The rows are `ListItemButton`s with the style guide's hover and selected colours, and a click selects a row.
- [x] Up, Down, E, Space, F, U and A do what the Keys section above sets out, only while the tree has the keyboard focus and with no Ctrl, Alt, Cmd or Shift held.
- [x] The tree shows in the light and dark themes.
- [x] The left sidebar's Tree view link opens the Tree view page, which shows the tree view on the sample project with every directory open.
- [x] The bar has a search button with a tooltip that names it and its key, Ctrl+F, and a click on it or Ctrl+F in the tree shows the search box with the keyboard focus in it.
- [x] A search keeps each matching row with the directories above it, Up, Down and Enter move through and open the matching rows only and Escape or the close button shows every row again.

## Open questions

None.
