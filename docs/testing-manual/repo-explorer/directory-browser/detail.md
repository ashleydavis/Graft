# Directory browser pane: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, make a directory to browse with a test repo, a directory that is not a repo and a directory you cannot read:

```bash
mkdir -p /tmp/graft/browse/plain-dir /tmp/graft/browse/locked-dir
./scripts/test/create-test-repo.sh /tmp/graft/browse/test-repo
chmod 000 /tmp/graft/browse/locked-dir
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

On Windows, leave out the `chmod` line and step 6.

## Steps

1. Wait for Graft's window to open on the welcome page. Check the left sidebar has a "Repo explorer" link, then click it.
2. Check the repo explorer page shows one rounded card headed "Directories" with its border in the theme's blue primary colour, a Home directory button, an Up one directory button and the breadcrumbs of your home directory, the first time Graft runs, or of the directory browsed to last. Check the trail reads "Repo explorer" alone.
3. Click the breadcrumbs' first step, the root of the file system. Check "Reading…" shows briefly in place of the breadcrumbs, then the root's directories show as a tree. Go to `/tmp/graft/browse`: select `tmp` and press Enter, then do the same for `graft` and `browse`.
4. Check the tree lists `locked-dir`, `plain-dir` and `test-repo`. Check `test-repo` shows the Git icon and a menu button at the row's end and the other two show the folder icon and no menu button.
5. Click `plain-dir`. Check it is selected and no repo opens.
6. Click the toggle beside `locked-dir`. Check the pane shows "Graft could not read the directory /tmp/graft/browse/locked-dir because Graft has no permission to read it. Give your user permission to read it, or choose another directory."
7. Click `test-repo`. Check the repo details pane opens to the right of the directory browser pane with "Commits" selected and the commit pane opens to its right listing "Change the note", "Add the notes" and "Add the readme", with the blue border. Check the trail reads "test-repo", "Repo explorer", "Repo details", "Commits".
8. Click "Change the note" and check the commit details pane opens further right.
9. Click the menu button on the `test-repo` row and choose "Open in new window". Check a second Graft window opens on the repo explorer with `test-repo` open and its commits showing and this window still shows the commit details pane.
10. Close the second window. Click the menu button on the `test-repo` row and choose "Open in this window". Check the repo opens afresh with its commits showing and no commit open.
11. Press Left twice so the directory browser pane has the blue border. Press Up and Down and check the selection moves through the rows. Check that when `test-repo` is selected its repo details pane opens alone to the right at once, while the directory browser pane keeps the blue border, and that selecting `plain-dir` or `locked-dir` leaves it open. Select `plain-dir` and press Enter, check the browser goes into it and shows "This directory has no directories inside it." Press Backspace and check it goes back to `browse`.
12. Select `test-repo` and press E. Check it opens in the tree and its directories show under it. Press Space and check it closes. Press A and check every directory opens, then A again and check they all close. Press F and check the tree shows only `test-repo`'s directories with a back button above them. Press U and check the tree shows `browse` again.
13. Press Right and check the repo details pane has the blue border. Press Escape and check the commit pane closes and the repo details pane keeps the blue border. Press Escape again and check the repo closes and the directory browser pane has the blue border.
14. Click Up one directory and check the browser shows `/tmp/graft`. Close Graft, start it again, open the repo explorer page and check the browser starts in `/tmp/graft`.
15. Click Home directory and check the browser shows your home directory.
16. Choose Dark from the theme menu in the top bar and repeat steps 2, 4 and 7. Check the pane, its buttons, the tree and the Git icon are drawn in dark colours and are readable.
17. Close Graft and give the locked directory its permissions back:

    ```bash
    chmod 755 /tmp/graft/browse/locked-dir
    ```

## Expected result

The repo explorer page starts with the directory browser pane, which lists the directories inside one directory as a tree, marks each repo with the Git icon, shows "Reading…" while it reads and shows why a directory cannot be read. A click or Enter on a repo opens it with its commits to the right of the pane, Up or Down onto a repo opens its repo details pane with the directory browser pane still active, Up or Down onto another directory leaves the open repo as it is, a click on another directory only selects it and the repo menu opens the repo in this window or a new one. The keys move within the pane and between it and the panes to its right and the browser starts in the directory browsed to last, in the light and dark themes.
