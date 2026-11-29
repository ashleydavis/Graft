# Changes pane

## Overview

The changes pane is where the user gets the working tree's changes ready for the next commit. The repo details pane's Changes link opens it to the right of the repo details pane, in place of the commit pane. It follows the Commit page of the Graft style guide with its two lists, Unstaged above Staged, and a single file diff to its right. It stages and unstages whole files and commits the staged files with a summary and a description.

## Behaviour

- The repo details pane lists a "Changes" link below the Commits link, with the pen-to-square icon. Clicking it selects it, opens the changes pane to the right of the repo details pane, closing the commit pane and the panes to its right if they were open, and leaves the repo details pane active. Clicking Commits closes the changes pane and its file pane and opens the commit pane.
- The changes pane is a rounded card headed "Changes", with how many files changed and how many are staged beside it in muted text, as in "3 files, 1 staged". A file in both lists counts once. It is laid out as the other panes of the repo explorer are, with the Graft style guide's tokens in the light and dark themes, and animates as it opens and closes as the other panes do (see [columns](../columns/detail.md)).
- When it opens it queues the working changes task, a background task that runs `git status --porcelain=v1 -z --untracked-files=all --no-renames` through the Git interface function. Every untracked file is listed as itself, and a renamed file shows as a deleted file and a new one. While the task runs the pane shows "Loading the changes.". When the task fails the pane shows why.
- The pane shows two lists, each in a bordered box with a raised heading bar: "Unstaged (n)" above "Staged (n)". A file whose changes are not staged, a new untracked file and a file in conflict are in the Unstaged list. A file whose changes are staged is in the Staged list. A file with staged and unstaged changes is in both. Each list scrolls on its own. An empty Unstaged list shows "Everything is staged." and an empty Staged list shows "Nothing staged yet.". A working tree with no changes shows "No changes. The working tree matches the last commit." with a check mark in place of the lists.
- Each row shows the stage button, the file's icon, its path, with the directory muted and the file name in the main text colour, and the file path menu button, which copies the file's path or opens it in the file manager or the editor (see [columns](../columns/detail.md)). A click on the menu button leaves the selection and the open file pane as they were. A path too long for the row is cut short with an ellipsis, and hovering it shows the full path in a tooltip. The row is a MaterialUI `ListItemButton`: it shows the hover and selected colours and a bar on its left edge while its file pane is open.
- A row in the Unstaged list has a square button with a double chevron right in the style guide's stage button colours, with the tooltip "Stage this file". Clicking it stages the whole file with `git add -- <path>`, through the stage file task. A row in the Staged list has a double chevron left on a slight green tinge, with the tooltip "Unstage this file". Clicking it unstages the whole file with `git restore --staged -- <path>`, through the unstage file task. A new file, a modified file and a deleted file are staged and unstaged the same way. A click on the button leaves the selection as it was.
- The stage file, unstage file and working file diff tasks refuse a path that is empty, absolute or has a `..` part, so git reads and changes files inside the repo only.
- After each stage and unstage the pane reads the changes again, so the lists show what git holds. When the file that moved had its file pane open or was selected, the selection and the file pane follow it to its row in the other list. When a row that was selected or open is no longer listed, its selection is dropped and its file pane closes. When git refuses to stage or unstage, the pane shows why above the lists and the lists stay as they were.
- Clicking a row selects it, opens the file pane to the right of the changes pane with the file's diff and makes the changes pane active. The file pane is the one the commit details pane opens (see [columns](../columns/detail.md)), headed by the file's icon and name with a close button. For a row in the Staged list it shows `git diff --cached -- <path>`, for a row in the Unstaged list `git diff -- <path>`, and for an untracked file `git diff --no-index -- /dev/null <path>`, which shows every line as added. The working file diff task reads it. The diff is read again each time the changes are read. Like the commit details pane's file pane, it takes the width the panes to its left leave over and is never narrower than 840 pixels, or the page's visible area less its margins in a narrower window.
- The commit section sits at the bottom of the changes pane, under the lists, as the style guide's Commit pane sits under its Changes pane. It holds a one-line text box labelled "Summary", a multi-line text box labelled "Description" below it and a full width Commit button below them, as the style guide's commit box lays them out. Git writes the summary as the commit message's first line and the description as its body after a blank line. The button reads "Commit 1 file" or "Commit n files", counting the staged files, and "Nothing to commit" while no file is staged.
- The Commit button is disabled while the summary has only white space, while no file is staged and while a commit is being made. Its tooltip names what is missing ("Write a summary." or "Stage a file to commit it.") or, once it is enabled, that it commits the staged changes. A description is optional.
- Clicking Commit queues the commit task with the summary and the description as separate fields. It runs `git commit --message <summary>` through the Git interface function when the description has only white space, and `git commit --message <summary> --message <description>` otherwise, so git writes the description as the body after a blank line. The summary and the description are each one argument of their own, so git takes them as the user wrote them, line breaks and all. The commit task and the `commit` wrapper refuse a summary with only white space before git starts. When the commit is made the Summary and Description boxes empty and the pane reads the changes again, so the Staged list empties. The commit pane shows the new commit the next time it opens, because it reads the commits afresh each time.
- When git refuses the commit, for example when a pre-commit hook fails, the commit section shows "Git did not make the commit:" followed by git's own error text between the Description box and the button, with git's line breaks kept. The summary and the description stay in their boxes so the user can fix the problem and commit again. The error goes away when the next commit is made and when the pane opens again.
- Git runs with Graft's own environment, so a commit uses the user's git config, such as their name and email address, and their hooks, as git in their terminal does.
- The keys move through the changes pane as through the other panes (see [keys](../keys/detail.md)): Down and Up move through the Unstaged rows then the Staged rows, Enter opens the selected row's file pane and makes it active and Escape closes the file pane, then the changes pane.
- Every Git command the changes pane runs goes through the Git interface function, so the right sidebar's Git commands panel counts it in the total time and lists it while it is one of the two most recent of the pane that ran it, the changes pane or its file pane, as for the other panes. A commit with a description shows in the panel with both `--message` arguments.

## Acceptance criteria

- [x] The repo details pane has a Changes link that opens the changes pane to its right.
- [x] The changes pane is headed "Changes", as the link that opens it is named.
- [x] The changes pane shows the unstaged and staged files in two separate lists.
- [x] Selecting a file shows its diff in a single file diff pane to the right.
- [x] The file diff pane's title shows the file's name only.
- [x] The file diff pane fills the width the changes pane leaves over and is never narrower than 840 pixels, or the page's visible area less its margins in a narrower window.
- [x] A file can be staged (moving it from the unstaged list to the staged list) and unstaged (the reverse), whole files only.
- [x] The lists update after each stage and unstage.
- [x] The changes pane follows the Graft style guide, with only the stage, unstage and commit features it shows.
- [x] The git commands it runs show in the git commands panel like the other panes.
- [x] The changes pane has a one-line Summary box above a multi-line Description box and a Commit button.
- [x] Commit commits the staged files with the summary as the message's first line and the description as its body, then the staged list empties and the commits pane shows the new commit when open.
- [x] Commit is disabled while the summary is empty or no file is staged. A description is optional.
- [x] Both boxes empty when the commit is made and keep their text when git refuses it.
- [x] A failed commit (for example a hook that fails) shows git's error text.
- [x] The section follows the Graft style guide.
- [x] Each row of the changes pane and the title bar of its file pane have the file path menu.
- [x] A row's path shows its full text in a tooltip.

## Open questions

None.
