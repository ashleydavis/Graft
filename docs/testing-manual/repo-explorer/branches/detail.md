# Branches pane: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create the test repo at `/tmp/graft/test-repo` to open in Graft:

```bash
./scripts/test/create-test-repo.sh
```

Give the test repo a branch, docs, one commit behind main:

```bash
git -C /tmp/graft/test-repo branch docs HEAD~1
```

Give it a branch, feature/x, with a commit of its own that main does not have, leaving main checked out:

```bash
git -C /tmp/graft/test-repo switch --quiet --create feature/x
git -C /tmp/graft/test-repo commit --quiet --allow-empty --message "The feature's own commit"
git -C /tmp/graft/test-repo switch --quiet main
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

1. Wait for Graft's window to open on the welcome page, then click "Open repo" and choose `/tmp/graft/test-repo`. Check the repo details pane shows a "Branches" row with the branch icon and "3" at its end.
2. Click "Branches". Check the row is selected with a bar on its left edge and a pane headed "Branches" opens to the right of the repo details pane with the blue border. Check it lists "docs", "feature/x" and "main", each with the branch icon and its name in the code font, with a "HEAD" badge on "main" only. Check the trail ends with "Branches".
3. Press Down. Check "docs" is selected and a pane headed "Commits" and "docs", in the same small muted font as a commit's short hash, opens to the right listing "Add the notes" first, while the Branches pane keeps the blue border. Check the trail reads "test-repo", "Repo explorer", "Repo details", "Branches", "docs".
4. Press Down. Check the pane to the right is headed "Commits" and "feature/x" and lists "The feature's own commit" above "Change the note". Press End, Home, Page Down and Page Up in turn and check the pane to the right shows the commits of "main", "docs", "main" and "docs", with the Branches pane keeping the blue border.
5. Press Enter. Check the blue border moves to the pane headed "Commits". Press Left and check it moves back to the Branches pane.
6. Click "feature/x". Check its commits show and their pane has the blue border. Click "Change the note", then notes.txt. Check the commit details pane and the file pane open to the right.
7. Press Escape four times. Check the file pane, the commit details pane, the pane headed "Commits" and the Branches pane close one at a time, "feature/x" is still selected when its pane closes and "Branches" is still selected in the repo details pane at the end.
8. Click "Branches", then "main". Click the Branches pane's maximise button and check the pane fills the page, then click it again and check the panes come back. Click its collapse button and check it folds into a strip with "Branches" written down it, then click the strip's restore button.
9. Drag the handle after the Branches pane each way. Check the pane gets wider and narrower and stops at 300 and 800 pixels wide. Double-click the handle and check the pane goes back to its usual width.
10. Make the window narrow, so the Branches pane is off its left edge and press Left until the Branches pane has the blue border. Check the page scrolls to show the whole pane.
11. Click the button at the far right of the top bar to open the right sidebar. Check the Help pane shows "Branches pane", with its keys and clicks. Check the Git commands panel shows "This pane has run no Git commands.". Press Ctrl+/ and check the first group is headed "Branches pane". Press Escape.
12. Click the Branches pane's close button. Check it closes with the pane to its right and the repo details pane has the blue border.
13. Choose Dark from the theme menu in the top bar and repeat steps 2 to 4. Check the pane is drawn in dark colours and its text is readable.
14. In a terminal, make a repo with no commits:

    ```bash
    git init /tmp/graft/empty-repo
    ```

    Open it with File, then "Open repo". Check the "Branches" row shows "0". Click it and check the Branches pane shows "There are no branches.".
15. In a terminal, make a directory outside any repo:

    ```bash
    mkdir -p /tmp/graft/not-a-repo
    ```

    Open it with File, then "Open repo". Click "Branches" and check the Branches pane shows why the branches could not be read, in a red box and the "Branches" row shows no number.
16. Close the window.

## Expected result

The Branches link opens the Branches pane, which lists the repo's local branches with the checked-out one marked HEAD. Moving through the branches with the keys shows each one's commits to the right while the Branches pane stays active and a click or Enter opens a branch's commits and makes their pane active. The pane closes, maximises, collapses, resizes and scrolls into view as the other panes do, Escape closes the panes one at a time and the trail, the Help pane and the shortcuts overlay cover the pane, in the light and dark themes. A repo with no branches and a failed read each show their text in the pane.
