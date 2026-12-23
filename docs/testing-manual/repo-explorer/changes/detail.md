# Changes pane: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create the test repo at `/tmp/graft/test-repo`, then change a file, delete a file and add a new file in it:

```bash
./scripts/test/create-test-repo.sh
printf 'The changed note.\n' > /tmp/graft/test-repo/notes.txt
rm /tmp/graft/test-repo/README.md
mkdir -p /tmp/graft/test-repo/docs
printf 'A new file.\n' > /tmp/graft/test-repo/docs/new.txt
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

1. Wait for Graft's window to open on the welcome page, then click "Open repo" and choose `/tmp/graft/test-repo`.
2. Check the repo details pane shows a "Changes" row with the pen-to-square icon below "Commits".
3. Click the right sidebar's toggle in the top bar to show the Git commands panel.
4. Click "Changes". Check a card headed "Changes" with "3 files, 0 staged" opens to the right of the repo details pane, with "Unstaged (3)" listing README.md, docs/new.txt and notes.txt, and "Staged (0)" showing "Nothing staged yet.". Press Right to make the changes pane active and check the Git commands panel shows `git status --porcelain=v1 --untracked-files=all --no-renames`.
5. Click the notes.txt row. Check the file pane opens to the right with the diff of notes.txt, "The second note." deleted and "The changed note." added. Press Right to make the file pane active and check the Git commands panel shows `git diff -- notes.txt`.
6. Click docs/new.txt. Check the file pane is headed exactly "new.txt" and hovering the heading shows a tooltip with an orange "?", "Untracked", "Git does not track the file yet.", "The diff shows the unstaged change." and "Path" with "docs/new.txt" and a copy button. Press P, move the pointer away and check the tooltip stays open, then press Escape and check it stays open, then press P and check it closes. Hover the path "docs/new.txt" in its row and check its tooltip shows "docs/new.txt" too. Check it shows "A new file." as an added line. Click README.md and check it shows "# Test repo" as a deleted line.
7. Hover the double chevron button on the notes.txt row and check the tooltip shows "Stage this file". Click it. Check notes.txt moves to the Staged list with a double chevron left on a green tinge, the header shows "3 files, 1 staged" and the Git commands panel, with the changes pane active, lists `git status --porcelain=v1 --untracked-files=all --no-renames` above `git add -- notes.txt`.
8. In a terminal run `git -C /tmp/graft/test-repo status --short` and check notes.txt is staged.
9. Stage README.md and docs/new.txt. Check the Unstaged list shows "Everything is staged." and the terminal shows all three files staged.
10. Click the double chevron left on notes.txt. Check it moves back to the Unstaged list and the terminal shows notes.txt modified and not staged. Check the Git commands panel lists `git status --porcelain=v1 --untracked-files=all --no-renames` above `git restore --staged -- notes.txt`. Run `touch /tmp/graft/test-repo/.git/index.lock` in the terminal, click the double chevron on notes.txt and check an error toast at the bottom left of the window shows "Running git add failed, so the file was not staged.", notes.txt stays in the Unstaged list and the changes pane shows no error of its own. Run `rm /tmp/graft/test-repo/.git/index.lock`.
11. Check the bottom of the pane shows a one-line "Summary" box above a multi-line "Description" box and a "Commit 2 files" button, disabled while the Summary box is empty. Hover the button and check the tooltip shows "Write a summary.". Type "Notes" in the Description box only and check the button stays disabled, then clear the Description box.
12. In a terminal add a pre-commit hook that fails:

    ```bash
    mkdir -p /tmp/graft/test-repo/.git/hooks
    printf '#!/bin/sh\necho "The pre-commit hook refused the commit." >&2\nexit 1\n' > /tmp/graft/test-repo/.git/hooks/pre-commit
    chmod +x /tmp/graft/test-repo/.git/hooks/pre-commit
    ```

13. Type "Remove the readme" in the Summary box. Type "Add the new file too." in the Description box, press Enter and type "Both are in one commit.". Check the button is enabled, then click it. Check an error toast at the bottom left of the window shows "Git did not make the commit:" with "The pre-commit hook refused the commit." on the line under it, the commit section shows no error, both boxes keep their text and the Staged list still holds both files. Wait at least 10 seconds and check the toast is still on screen. Click the toast's Dismiss button and check it closes at once.
14. Replace the hook with one that waits until a file exists:

    ```bash
    printf '#!/bin/sh\nwhile [ ! -f /tmp/graft/release-commit ]; do sleep 0.1; done\n' > /tmp/graft/test-repo/.git/hooks/pre-commit
    ```

    Click the Commit button again. Check the Commit button becomes the Cancel Commit button with a spinner before its text. Run `touch /tmp/graft/release-commit`, then `rm /tmp/graft/test-repo/.git/hooks/pre-commit /tmp/graft/release-commit`. Check the spinner goes, no error toast shows, both boxes empty, the Staged list shows "Nothing staged yet.", the button shows "Nothing to commit" and the Git commands panel lists `git status --porcelain=v1 --untracked-files=all --no-renames` above `git commit --message 'Remove the readme' --message` and the description.
15. Run `git -C /tmp/graft/test-repo log -1 --format=%B` in the terminal and check the newest commit's message is "Remove the readme", a blank line and the two lines of the description. Click "Commits" in the repo details pane and check the commit pane lists "Remove the readme" first.
16. Click "Changes" again. In a terminal add a pre-commit hook that sleeps, then writes a marker file:

    ```bash
    printf '#!/bin/sh\nsleep 30\ntouch hook-finished\n' > /tmp/graft/test-repo/.git/hooks/pre-commit
    chmod +x /tmp/graft/test-repo/.git/hooks/pre-commit
    printf 'A cancelled note.\n' > /tmp/graft/test-repo/notes.txt
    ```

    Click "Commits" and "Changes" again, stage notes.txt, type "Cancel me" in the Summary box and click the Commit button. Check the Commit button becomes a red Cancel Commit button of the same size, with a spinner before its text, and hovering it shows "Cancel the commit". Click Cancel Commit. Check the Commit button is back, no error shows, the Summary box still holds "Cancel me", notes.txt is still in the Staged list and the Git commands panel lists `git commit --message 'Cancel me'`. Run `git -C /tmp/graft/test-repo log -1 --format=%s` and check it still prints "Remove the readme". Wait 30 seconds and check `/tmp/graft/test-repo/hook-finished` does not exist. Remove the hook with `rm /tmp/graft/test-repo/.git/hooks/pre-commit` and unstage notes.txt.
17. Click "Changes" again, then press Escape twice. Check the first closes the file pane if it is open and the next closes the changes pane, leaving "Changes" selected. Click "Changes" again and click the notes.txt row to open its file pane. Check the changes pane's header shows an X close button at its right, after the maximise button. Hover it and check its tooltip shows "Close". Click it and check the changes pane and the file pane both close, the repo details pane is left alone with its border in the active colour and "Changes" still selected. Check the breadcrumb trail in the top bar has no step after "Repo explorer".
18. Run `printf 'A file to open.\n' > /tmp/graft/test-repo/open.txt`, then click "Commits" and "Changes" again so the changes pane reads open.txt. Click the open.txt row to open its file pane. Hover notes.txt's row, click the copy and chevron button beside its path and check the menu lists "Copy full file path", "Copy relative file path", "Copy file name", the file manager item and "Open in editor", and the file pane still shows open.txt. Choose "Open in editor" and check notes.txt opens. Run `rm /tmp/graft/test-repo/open.txt`, choose "Open in editor" from the open.txt row's menu and check the menu shows that open.txt is not in the working tree.
19. Choose Dark from the theme menu in the top bar and repeat steps 4 to 6, 11 and 20. Check the pane and its commit section are drawn in dark colours and their text is readable.
20. Click notes.txt in the Unstaged list. Maximise the window and press Ctrl+Minus until the repo details pane, the changes pane and an 840 pixel file pane fit with room to spare. Check the file pane reaches the right edge of the page, less the page's margin, with no gap after it. Make the window narrower and check the file pane narrows with it until it is 840 pixels wide, then stays that wide and the page scrolls sideways. Press Ctrl+0.
21. Press Ctrl+1 and click the changes pane's title so it has the blue border. Hover the magnifier button in its header and check its tooltip reads "Search the changed files" with "Key: Ctrl+F (Cmd+F on macOS)". Press Ctrl+F, type "notes" and check only notes.txt shows, the other list shows that no file matches the search and the box shows how many rows match. Press Escape and check every file shows again. Click the magnifier button, type "zzz" and press Enter, check both lists show that no file matches and the box shows "No matches", then click the box's X button. Choose Dark from the theme menu, repeat the search and check the box is drawn in dark colours and its text is readable. Choose Light again.
22. Hover the view control button in the changes pane's header, between the search button and the maximise button, and check its tooltip reads "List files as" over "Full paths, file name and directory, or a tree of directories. Key: T.". Click it, pick File name and directory in the drop-down and check each row shows the file's name and its directory in columns. Press T and check the tree is back, with docs/new.txt under a docs row with a toggle and notes.txt and README.md as rows of their own. Press T and check both lists move to full paths, one per row. Click the notes.txt row to open its diff, press T twice and check the tree is back with notes.txt still selected and its diff still open. Choose Dark from the theme menu and check the tree, the columns and the full paths are drawn in dark colours with readable text. Choose Light again and close the window.
23. Close the window.

## Expected result

The Changes link opens the changes pane with the unstaged and staged files in two lists. Clicking a file shows its diff in the file pane to the right, which fills the width the changes pane leaves over and is never narrower than 840 pixels. Each row's file path menu copies and opens its file without changing the selection, and shows why a file gone from the working tree could not be opened. Its close button closes it and its file pane, leaving the repo details pane active with "Changes" selected. Each file's button stages or unstages the whole file, the lists show what git holds after each, the Commit button commits the staged files with the summary as the message's first line and the description as its body, showing the Cancel Commit button with a spinner in its place while the commit runs, or shows git's error text in an error toast when git refuses, the Commit button becomes the Cancel Commit button while a commit runs, which stops the commit and its hook with no commit made and no error and the Git commands panel lists the two git commands the active pane ran most recently, in the light and dark themes. Ctrl+F or the magnifier button searches the Unstaged and Staged files by path, each list showing a message when no file matches, and Escape or the X button shows every file again. The lists show in the view the file lists show, with the view control in the pane's header and T moving them to the next view, the selected and open files kept as the view changes, in the light and dark themes.
