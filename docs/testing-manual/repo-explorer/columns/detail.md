# Columns in the repo explorer: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create the test repo at `/tmp/graft/test-repo` to open in Graft:

```bash
./scripts/test/create-test-repo.sh
```

Give the first commit, "Add the readme", a branch and several tags, more badges than its row has room for:

```bash
git -C /tmp/graft/test-repo branch first-branch "$(git -C /tmp/graft/test-repo rev-list --max-parents=0 HEAD)"
```

```bash
for tag in v0.1.0 v0.2.0 v0.3.0 v0.4.0 v0.5.0; do git -C /tmp/graft/test-repo tag "$tag" first-branch; done
```

Create a test repo at `/tmp/graft/merge-repo` with a merge and more commits than one page of the commit list. The side branch's commits are dated between the main line's, so git log lists one from each side in turn:

```bash
./scripts/test/create-test-repo.sh /tmp/graft/merge-repo
```

```bash
git -C /tmp/graft/merge-repo switch --quiet --create side
```

```bash
for number in $(seq 1 30); do GIT_COMMITTER_DATE="@$((1767484800 + number * 120 - 60)) +0000" git -C /tmp/graft/merge-repo -c user.name="Ada Author" -c user.email=ada@example.com commit --quiet --allow-empty --message "Side $number"; done
```

```bash
git -C /tmp/graft/merge-repo switch --quiet main
```

```bash
for number in $(seq 1 30); do GIT_COMMITTER_DATE="@$((1767484800 + number * 120)) +0000" git -C /tmp/graft/merge-repo -c user.name="Ada Author" -c user.email=ada@example.com commit --quiet --allow-empty --message "Main $number"; done
```

```bash
GIT_COMMITTER_DATE="@1767488460 +0000" git -C /tmp/graft/merge-repo -c user.name="Ada Author" -c user.email=ada@example.com merge --quiet --no-ff --no-edit --message "Merge side" side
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

1. Wait for Graft's window to open on the welcome page, then choose File, then "Open repo". Choose `/tmp/graft/test-repo`.
2. Check the repo explorer page shows the repo details pane as its only column. Click its "Commits" link and check the commit list opens as the second column, in a rounded card headed "Commits" with an X close button at its right. Check a header row above the rows names the column "Message" in small muted text with a line under it, in line with the titles, and a blank space over the badges. Check each row shows the commit's title and its badges only, because with no saved choice the author, date and short hash columns are hidden: the header has no "Author", "Date" or "Hash" names. Check "Change the note" has a filled "main" badge with a branch icon and "Add the notes" has a "v1.0" badge with a tag icon, and that the badges sit in a column of their own.
3. Check the row of "Add the readme" shows its title first, in full, then its badge column with the badges that fit and a "…" button. Hover "…" and check its tooltip shows how many more badges there are. Click "…" and check a drop-down opens under it listing first-branch and the tags v0.1.0 to v0.5.0, and that the commit is not selected or opened. Press Escape and check the drop-down closes. Click "…" again, click an empty part of the commit list and check the drop-down closes.
4. Click the commit "Change the note". Check its row is highlighted and its title is bold.
5. Check a third column opens to the right of the commit list, headed "Commit" and the short hash, with an X close button. Check its top row is "Commit details" with a message icon, that the column leaves out the commit's message and facts and that hovering the row colours it. Click the row and check it is highlighted with a bar on its left edge and a fourth column headed "Commit details" with an X close button opens to its right. Check it shows the title "Change the note" in bold, the description "The note now says what the second note is." and the facts "Ref" with a filled "main" badge with a branch icon, "Authored" with "Ada Author <ada@example.com>" and the date and time, "Committed" with "Cy Committer <cy@example.com>" and the date and time, "Hash" with the commit's full hash and "Parent" with the first seven characters of the parent's hash. Check the title, the description and the full hash each have a copy button at their right. Hover each and check its tooltip reads "Copy summary", "Copy description" and "Copy hash". Click each and check it turns into a green tick with the tooltip "Copied" for a moment, then paste into a text editor and check it pasted the title, the whole description or the full hash. Click the X of the "Commit details" column and check it closes and the third column stays.
6. Check the "Files changed (1)" heading and the row for notes.txt with its file icon and the path "notes.txt". Hover the row and check the tooltip shows an orange "M", "Modified", "+1 −1" and the path.
7. Click the "Commit details" row, then notes.txt. Check the row of notes.txt is highlighted and the "Commit details" column closes.
8. Check a fourth column opens to the right of the third, headed "notes.txt" with an X close button, with a diff that removes "The first note." on a red row marked "−" and adds "The second note." on a green row marked "+", each with its line numbers. When the fourth column opens beyond the right edge of the window, check the page scrolls sideways until the whole column is in view.
9. Check the repo details pane and the commit list are still shown in full in the first two columns.
10. Click "Add the readme" in the commit list. Check the fourth column closes and the third column shows README.md. Click the "Commit details" row and check the fourth column shows "Add the readme" and its "Parents" row with "None, this is the first commit". Check its "Refs" row shows an outlined "first-branch" badge with a branch icon and outlined badges for the tags v0.1.0 to v0.5.0 with the tag icon, each named without "tag: ". The column has copy buttons after the title and the hash only, as the commit has no description. Click "Add the notes", which only the tag v1.0 points at, click the "Commit details" row and check the fourth column shows "Ref" with an outlined "v1.0" badge with the tag icon. Click "Add the readme" again. Hover README.md and check the tooltip shows a green "A", "Added" and "+1 −0".
11. Click README.md, then click the X of the fourth column. Check the fourth column closes and the third stays.
12. Click the X of the third column. Check it closes and only the repo details pane and the commit list are left. Click "Change the note", then notes.txt. Hover the X of the commit list and check its tooltip says "Close". Click it and check the commit list, the third column and the fourth column all close, the repo details pane is left alone with its border in the active colour and "Commits" still selected, and the breadcrumb trail in the top bar has no step after "Repo explorer". Click "Commits" to open the commit list again.
13. Click "Change the note", then notes.txt. Check the third and fourth columns each appear at once as they open. Click the X of the fourth column and check it goes at once. Click the X of the third column and check it and the fourth column go at once, and that a click on "Add the notes" in the commit list after they go selects it and opens its details. Click notes.txt, then "Change the note" in the commit list, and check the fourth column closes. Press Up and Down a few times. Check the third column stays open, only its content changes to each commit and the page does not scroll sideways.
14. Press Escape twice quickly. Check the third column, then the commit list, each go at once while the keys still act. Press Enter and check the commit list opens again.
15. Choose Dark from the theme menu in the top bar. Check the header row above the commit list is drawn in dark colours and its names are readable. Repeat steps 3 to 8. Check every column is drawn in dark colours and its text is readable.
16. Choose File, then "Open repo", and choose `/tmp/graft/merge-repo`. Click the "Commits" link and scroll the commit list to its end. Check the header row naming the columns stays in view above the rows as the list scrolls. Check every "Side" and "Main" commit from 30 down to 1 is listed once, the two taking turns. Check the list ends with "Add the readme", with "That is every commit." under it. Open the right sidebar and check the most recent command is `git log --no-show-signature --max-count=50 --skip=50 --branches --remotes HEAD --`. Close the sidebar.
17. Add an empty file to the test repo named after the full hash of "Change the note":

    ```bash
    touch "/tmp/graft/test-repo/$(git -C /tmp/graft/test-repo rev-parse HEAD)"
    ```

    Run Graft again, open the test repo and click its "Commits" link. Click "Change the note" and check the third column shows notes.txt under "Files changed (1)" and its "Commit details" row opens its title, description and facts as in step 5, with no error. Click notes.txt and check the fourth column shows its diff as in step 8. Close the window and delete the file.
18. Add a commit with two files whose names git could read as a pattern:

    ```bash
    printf 'The bracket file.\n' > '/tmp/graft/test-repo/foo[1].txt'
    ```

    ```bash
    printf 'The plain file.\n' > /tmp/graft/test-repo/foo1.txt
    ```

    ```bash
    git -C /tmp/graft/test-repo add --all
    ```

    ```bash
    git -C /tmp/graft/test-repo commit --message "Add the two files"
    ```

    Run Graft again, open `/tmp/graft/test-repo` and the commit list, click "Add the two files" and check "Files changed (2)" lists foo1.txt and foo[1].txt. Click foo[1].txt and check the fourth column shows only the green row "The bracket file.", with no row "The plain file.". Click foo1.txt, then foo[1].txt, then click the third column's empty space and press Up and Down. Check the fourth column stays open, only its diff changes to each file and the page does not scroll sideways.
19. From the repo root, run `smk refused-task-data`, which sends the commits, commit details and file diff tasks an empty repo path, data outside what the window sends. Check it lists `PASSED    refused-task-data` and ends with `Passed 1, failed 0`, so each task failed with "The repo path is empty. Give the path of the repo to read." and Graft kept running.
20. Close the window. Add an empty file to the test repo named after the short hash of "Change the note":

    ```bash
    touch "/tmp/graft/test-repo/$(git -C /tmp/graft/test-repo rev-parse --short HEAD~1)"
    ```

    Run Graft again, open the test repo and click its "Commits" link. Click "Change the note", click the "Commit details" row and check the fourth column shows its title, description and facts as in step 5, with no error. Close the window and delete the file.
21. Run Graft again, choose File, then "Open repo", and choose `/tmp/graft/merge-repo`. Click the "Commits" link and scroll the commit list to its end. Check that the space under the last commit stays blank while each page is read, then more commits show there. Click the "Branches" link and a branch in the Branches pane, then the "Commits" link, several times. Check that each time the list is blank until its commits show. Choose Dark from the theme menu in the top bar, change between the branch and "Commits" again and check the same. Choose Light again.
22. Run Graft again, open the test repo and the commit list and click "Change the note". Hover the notes.txt row and check a small button with a copy icon and a chevron shows beside its path. Click it and check a menu opens under it with "Copy full file path", "Copy relative file path", "Copy file name", a divider, the file manager item and "Open in editor", and that the file pane stays closed. Check the file manager item reads "Open in file manager" on Linux, "Reveal in Finder" on macOS and "Show in Explorer" on Windows. Click "Copy full file path", check the button shows a green tick for a moment and paste into a text editor: check it is the test repo's path joined with `notes.txt`. Check "Copy relative file path" copies `notes.txt` and "Copy file name" copies `notes.txt`.
23. Click the notes.txt row to open its file pane. Open the menu beside the file's name in the pane's title bar, press Escape and check it closes, then open it again and click outside it and check it closes. Choose the file manager item and check the file manager opens on the test repo's directory, with notes.txt selected on macOS and Windows. Choose "Open in editor" and check notes.txt opens in the operating system's default app for text files.
24. Close the window. Add an `editor` setting naming an editor installed on the machine, such as `code`, to Graft's config file (`~/.config/graft/config.toml` on Linux):

    ```bash
    printf 'editor = "code"\n' >> ~/.config/graft/config.toml
    ```

    Run Graft again, open notes.txt's file pane as in step 23 and choose "Open in editor". Check notes.txt opens in that editor. Change the setting to `editor = "not-an-editor"`, choose "Open in editor" again and check the menu shows that Graft could not start `not-an-editor` with the file's full path. Remove the `editor` line from the config file and close the window.
25. Run Graft again, open the test repo, click its "Commits" link, click "Add the readme" and click README.md, so four columns are open (the repo details pane, the commit list, the commit details pane and the file pane). Check every column's header has a button with arrows pointing out, just before the X button in the commit list, the commit details pane and the file pane. Hover the commit details pane's button and check its tooltip shows "Maximise the pane" in bold with "Key: M" under it. Click it. Check the commit details pane fills the page, the other columns are gone and the button now shows arrows pointing in, with the tooltip "Restore the pane". Click it again and check all four columns are back as they were, with "Add the readme" and README.md still selected. Do the same with the button of the repo details pane, the commit list and the file pane, and with the file pane the "Commit details" row opens. Maximise the file pane, click its X button and check it closes and the other three columns come back.
26. Click "Changes" in the repo details pane, make a change to README.md in the test repo from a terminal if the Unstaged list is empty, and click README.md in the changes pane. Maximise the changes pane and then the file pane with their buttons, and check each fills the page and comes back as in step 25. Choose Dark from the theme menu in the top bar and repeat this step and step 25, checking the button and its tooltip are drawn in dark colours and are easy to see. Choose Light again and close the window.
27. Run Graft again, open the test repo, click its "Commits" link, then "Change the note", then notes.txt. Check each of the four columns has a button with a chevron pointing left in its header, before the maximise button and the X where the column has them. Hover the commit list's chevron and check its tooltip reads "Collapse the pane to the left" with "Key: C" under it. Click it. Check the commit list is replaced by a narrow strip in the same place, with a chevron pointing right at its top and "Commits" written down it, and that the strip has the blue border. Hover the strip's chevron and check its tooltip reads "Restore the pane" with "Key: C". Collapse the repo details pane, the third column and the fourth column with their chevrons and check their strips read "Repo test-repo", "Commit" with the short hash and "notes.txt". Click each strip's chevron and check each column comes back as it was. Close the window. Change a file in the test repo:

    ```bash
    printf 'A changed note.\n' > /tmp/graft/test-repo/notes.txt
    ```

    Run Graft again, open the test repo, click "Changes" in the repo details pane, then notes.txt in the Unstaged list, and check the changes column and the column of notes.txt collapse and restore the same way, their strips reading "Changes" and "notes.txt".
28. Choose Dark from the theme menu and repeat step 27 from the Commits link, leaving out the change to the test repo. Check the chevrons and strips are drawn in dark colours and the strip's title is readable. Choose Light again, close the window and undo the change with `git -C /tmp/graft/test-repo checkout -- notes.txt`. Press M on a column to maximise it and check the column has no chevron while it is maximised, then press M again and check the chevron is back.
29. Run Graft again and open `/tmp/graft/test-repo`. Click "Commits", then "Change the note", then notes.txt. Check a resize handle sits in the gap after the repo details pane, the commit list and the commit's details column, and none after the diff column. Hover the handle after the commit list and check its line shows in the accent colour, the pointer is the column resize pointer and the tooltip says "Resize the commit pane" and "Drag, or use Left and Right. Double-click to reset.".
30. Drag the handle after the commit list to the right and check the commit list's right edge follows the pointer. Drag it far to the left and far to the right and check the commit list stops at 320 and 1000 pixels wide.
31. Click the handle after the commit's details column, then press Right three times and Left once. Check the column gets wider by a step at each Right and narrower at the Left, its line shows in the accent colour while it has the focus, and the selection and the active column do not change. Drag it far each way and check the column stops at 300 and 800 pixels wide.
32. Close the window and run Graft again. Open the test repo, "Commits", "Change the note" and notes.txt, and check the commit list and the commit's details column open at the widths you left them. Double-click each handle and check each column goes back to its usual width. Close the window, run Graft again, open the same columns and check they open at their usual widths.
33. Click "Changes" in the repo details pane, then a changed file, and check a handle sits after the changes pane and changes its width as in steps 30 and 31, between 300 and 800 pixels. Choose Dark from the theme menu and check each handle's line shows in the accent colour under the pointer.
34. From the repo root, run `smk pane-resize`. Check it lists `PASSED    pane-resize` and ends with `Passed 1, failed 0`.
35. Run Graft again, open the test repo and click its "Commits" link. Click "Change the note", then notes.txt. Maximise the window and press Ctrl+Minus until the four columns fit with room to spare. Check the fourth column reaches the right edge of the page, less the page's margin, with no gap after it, and that it stays there as it opens. Make the window narrower and check the fourth column narrows with it until it is 840 pixels wide, then stays that wide and the page scrolls sideways. Make the window wide again, click the X of the fourth column and check it goes at once, with no jump. Press M on the fourth column and check it fills the page, then press M again. Choose Dark from the theme menu and repeat this step. Press Ctrl+0 and close the window.
36. Run Graft again, open `/tmp/graft/test-repo` and click its "Commits" link. Hover the title of "Change the note" and check a tooltip opens to its right with "Title" and "Change the note", then "Description" and "The note now says what the second note is.", each with a copy button. Check it has a pin button at the end of its first line. Click the title's copy button and check the clipboard holds "Change the note". Hover the author and check the tooltip shows "Ada Author" and "ada@example.com". Hover the date and check it shows the long date and time and the ISO 8601 date, such as "2026-01-03T19:00:00+10:00". Hover the short hash and check it shows the full hash and the short hash, each with a copy button.
37. Hover the short hash again and press P. Move the pointer away and check the tooltip stays open and its pin button is now an X. Click its copy button for the full hash and check the clipboard holds the full hash. Press P and check the tooltip closes. Hover the short hash, press P, then press Escape and check the tooltip stays open and the commit list is still open and active, with the same commit selected, then press P and check the tooltip closes.
38. Click "Change the note", then its "Commit details" row. Check the Parent fact's short hash in the fourth column shows a tooltip with "Parent hash", the parent's full hash and a copy button. Hover notes.txt under "Files changed (1)" in the third column and check the tooltip shows an orange "M", "Modified", "+1 −1" and a pin button on its first line, what the change means, then "Path" and "notes.txt" with a copy button. Press P, move the pointer away and check the tooltip stays open. Click the X on its first line and check it closes. Hover notes.txt again, press P, then Escape. Check the tooltip stays open while the third column stays open and active, then press P and check the tooltip closes.
39. Click notes.txt and hover the title of the diff column. Check the tooltip shows an orange "M", "Modified", "+1 −1" and a pin button on its first line, "The file's lines changed.", then "Path" and "notes.txt" with a copy button. Press P, move the pointer away and check the tooltip stays open. Click the X on its first line and check it closes. Hover the title again, press P, then Escape, and check the tooltip stays open while the diff column stays open, then press P and check the tooltip closes. Hover the names of the author and the committer in the fourth column's Commit details pane and check each tooltip shows the name and the email in full.
40. Choose Dark from the theme menu in the top bar and repeat steps 36 to 39. Check every tooltip is drawn in dark colours and its text is readable.
41. Close the window. Point a second branch and a remote branch at "Change the note":

    ```bash
    git -C /tmp/graft/test-repo branch second-branch main
    ```

    ```bash
    git -C /tmp/graft/test-repo update-ref refs/remotes/origin/main main
    ```

    Run Graft again, open `/tmp/graft/test-repo` and click its "Commits" link. Click "Change the note", then its "Commit details" row. Check the fourth column's facts start with "Refs" and badges for main (filled, with a branch icon), origin/main (with a cloud icon) and second-branch (with a branch icon), in the order the commit list shows them. Choose Dark from the theme menu and check the Refs row is drawn in dark colours and readable. Close the window and point more branches at "Change the note" than fit on one line:

    ```bash
    for name in feature-one feature-two feature-three feature-four feature-five feature-six feature-seven feature-eight; do git -C /tmp/graft/test-repo branch "$name" main; done
    ```

    Run Graft again, open the test repo, click "Commits", "Change the note" and its "Commit details" row, and check the Refs row wraps its badges onto more lines and every badge shows in full.
42. From the repo root, run `smk commit-info-refs`. Check it lists `PASSED    commit-info-refs` and ends with `Passed 1, failed 0`.

43. Close the window. Add a commit that Ada Author made at the time she wrote it, then one she made a day after she wrote it:

    ```bash
    GIT_AUTHOR_DATE="2026-01-04T09:00:00+00:00" GIT_COMMITTER_DATE="2026-01-04T09:00:00+00:00" git -C /tmp/graft/test-repo -c user.name="Ada Author" -c user.email=ada@example.com commit --quiet --allow-empty --message "Commit at the same time"
    ```

    ```bash
    GIT_AUTHOR_DATE="2026-01-05T09:00:00+00:00" GIT_COMMITTER_DATE="2026-01-06T09:00:00+00:00" git -C /tmp/graft/test-repo -c user.name="Ada Author" -c user.email=ada@example.com commit --quiet --allow-empty --message "Commit a day later"
    ```

    Run Graft again, open the test repo and click its "Commits" link. Click "Commit at the same time", then its "Commit details" row. Check the fourth column shows one row labelled "Author" with "Ada Author <ada@example.com>" and the date and time, and no "Committed" row. Click "Commit a day later", then its "Commit details" row, and check it shows the "Authored" row and the "Committed" row. Click "Change the note", then its "Commit details" row, and check it shows "Authored" with Ada Author and "Committed" with Cy Committer. Choose Dark from the theme menu and repeat this step's checks.

44. Close the window. Add a branch to the test repo with a commit main does not have:

    ```bash
    git -C /tmp/graft/test-repo switch --quiet --create other HEAD~1
    ```

    ```bash
    git -C /tmp/graft/test-repo -c user.name="Ada Author" -c user.email=ada@example.com commit --quiet --allow-empty --message "Other branch commit"
    ```

    ```bash
    git -C /tmp/graft/test-repo switch --quiet main
    ```

    Run Graft again, open `/tmp/graft/test-repo` and click its "Commits" link. Check "Other branch commit" and "Change the note" are listed. Check the commit list's header has a button with a sliders icon before the maximise button, and hover it to check its tooltip reads "Commit list options" over "Which branches and columns show.".
45. Click the sliders button. Check a drop-down opens under it with a "Branches" heading and rows for first-branch, main and other, each with its toggle on. Check it has the buttons "Show only this branch" (disabled) and "Show all branches".
46. Turn off other's toggle. Check "Other branch commit" leaves the list and "Change the note" stays. Turn off every toggle but main's and check main's toggle is disabled, so it cannot be hidden. Turn other's toggle on again and check "Other branch commit" comes back.
47. Press Escape and check the drop-down closes. Open the right sidebar with the button at the far right of the top bar and check its newest Git command is a `git log` naming only the visible branches' full ref names, such as `refs/heads/main refs/heads/other`.
48. Open the drop-down again, click other's row and check it is highlighted and "Show only this branch" is enabled. Click "Show only this branch" and check "Change the note" leaves the list and "Other branch commit" stays. Click "Show all branches" and check every commit shows again. Click outside the drop-down and check it closes.
49. Close the commit list with its X and open it again with "Commits". Open the drop-down and check every toggle is on. Click "Branches" in the repo details pane, then "other" in the Branches pane and check the same commit pane opens headed "Commits" and "other", with "other" in the same small muted font as a commit's short hash, with the same sliders button before its maximise button, listing "Other branch commit" but not "Change the note". Click the sliders button and check other's toggle is on and disabled, other's row is highlighted and every other toggle is off. Click "Show all branches" and check "Change the note" shows again while the pane is still headed "Commits" and "other".
50. Choose Dark from the theme menu and repeat steps 45 and 46. Check the drop-down, its toggles and its buttons are drawn in dark colours and their text is readable. Choose Light again. Close the window and delete the other branch:

    ```bash
    git -C /tmp/graft/test-repo branch -D other
    ```

51. Close the window. Run Graft again, open the test repo and click its "Commits" link. Check the author, date and short hash columns are hidden and the message and the badges show: each row shows the commit's title and its badges, and the header row has the "Message" and "Badges" names, with no "Author", "Date" or "Hash" names.
52. Click the sliders button. Check the drop-down shows a "Columns" heading with rows for Message, Badges, Author, Date and Hash, each with a line saying what the column shows and a switch, and a "Reset columns" button under them. Check the Message and Badges switches are on and the Author, Date and Hash switches are off. Press Escape and check the drop-down closes.
53. Open the drop-down again and turn on the Author, Date and Hash switches. Check the header row gains the "Author", "Date" and "Hash" names and each row shows its author "Ada Author", its date and the first seven characters of its hash, in line with the rows above and with the title always showing in full. Press Escape, close the window and run Graft again. Open the test repo and click its "Commits" link and check the Author, Date and Hash columns still show as you left them, with the same switches on in the drop-down. Turn the Author switch off and check the author leaves every row and the header's "Author" name with it. Turn it on again.
54. Choose Dark from the theme menu and open the drop-down. Check the "Columns" heading, its rows, their switches and the "Reset columns" button are drawn in dark colours and their text is readable. Turn the Date switch off and on and check the date column hides and shows in every row. Choose Light again.
55. Check each column of the commit list has a line after it marking the border between columns, shown all the time in the border colour and running the full height of the table, from the top of the header row to the bottom of the list: hover the line after the badges column and check the line highlights in the accent colour and its tooltip reads "Resize the Badges column" over "Drag, or use Left and Right.". Drag it to the right from the header row, then from beside a commit in the middle of the list, then from the bottom of the list, and check each time the badges column grows with the pointer and the badges in every row grow with it, the commit's title giving up the room. Drag it back.
56. Click the border and press Right. Check the badges column is a step wider, and the names in the header row still sit over their columns in every row. Press Left twice and check it comes back to the width it started at.
57. Drag the badges column wider again, then close the window and run Graft again. Open the test repo and click its "Commits" link and check the badges column opens at the width you left it at. With the Author, Date and Hash columns showing, drag the border after the badges column to its widest and check the header row shows no scrollbar of its own. Scroll the rows sideways and check the names and the borders move with them, each staying on its column. Turn the mouse wheel with the pointer on a border and check the list scrolls. Drag the border back to the width the column opened at.
58. Open the drop-down and click "Reset columns". Check the badges column is back to the width it started at, press Escape and check the width is unchanged. Turn on the Author switch, then open the drop-down again and click "Reset columns": check the Author column is hidden again, as it is with no saved choice. From the repo root, run `smk table-columns`. Check it lists `PASSED    table-columns` and ends with `Passed 1, failed 0`.
59. Choose Dark from the theme menu. Check the header row, its names, its column borders and the drop-down's "Reset columns" button are drawn in dark colours and their text is readable. Choose Light again and close the window.
60. Close the window. Add a commit that changes files in several directories, with a run of directories that each hold only the next one:

    ```bash
    mkdir -p /tmp/graft/test-repo/docs /tmp/graft/test-repo/src/lib
    printf 'The guide.\n' > /tmp/graft/test-repo/docs/guide.md
    printf 'The app.\n' > /tmp/graft/test-repo/src/lib/app.ts
    printf '# A changed readme\n' > /tmp/graft/test-repo/README.md
    git -C /tmp/graft/test-repo add README.md docs/guide.md src/lib/app.ts
    git -C /tmp/graft/test-repo -c user.name="Manual Test" -c user.email=manual-test@example.com commit --quiet --message "Change files in directories"
    ```

    Run Graft again, open the test repo, click its "Commits" link and click "Change files in directories". Check the changed files show as a tree: a docs row and a src/lib row, the run of directories that each hold only the next one shown as one row, every directory open and each file's row showing the file's name alone.
61. Hover the Config button in the commit details pane's header, between the search button and the maximise button, showing a sliders icon. Check its tooltip reads "Config" over "How the pane lists its files. Key: T.". Click it and check the pane's config drop-down opens under it, aligned to its right edge, under a "List files as" heading with the three views as toggle buttons in the order full paths, columns and tree, the tree toggle picked, each with its name in a tooltip. Click the full paths toggle and check the drop-down closes and each file shows its full path, one per row, the directory muted.
62. Press T and check the files show in columns of file name and directory, the name first and the directory after it in the muted text colour. Click a file's row to open its diff, press T once more and check the tree is back with the same file still selected and its diff still open. Press T again for full paths. In a terminal run `printf 'A note.\n' > /tmp/graft/test-repo/notes.md`, click "Changes" in the repo details pane, press Right to make the changes pane active and check the Unstaged list shows notes.md as a full path, the one view every file list shows. Press T there and check the list moves to columns.
63. Close the window. Run Graft again, open the test repo, click its "Changes" link, press Right to make the changes pane active and check the list shows columns, the view the last run left. Choose Dark from the theme menu and check the tree, the columns and the full paths are drawn in dark colours with readable text. Choose Light again, remove the test file with `rm /tmp/graft/test-repo/notes.md` and close the window.
64. From the repo root, run `smk file-list-views`. Check it lists `PASSED    file-list-views` and ends with `Passed 1, failed 0`.

## Expected result

The commit list's options drop-down lists every branch with a toggle, hiding a branch takes out the commits only it reaches, "Show only this branch" and "Show all branches" work and the right sidebar shows the `git log` of the visible branches. The drop-down's Columns group lists every column of the commit list, each with a line saying what the column shows and a switch, with a "Reset columns" button under them: with no saved choice the message and the badges show and the author, date and short hash are hidden, turning a switch shows or hides that column in every row at once, "Reset columns" puts every column back to the choice and the width it starts at, and Graft starts with the columns as they were left, in the light and dark themes. A header row names the commit list's columns that show, in line with them, and stays in view as the list scrolls. After each column a border runs the full height of the table, shows all the time in the border colour, highlights in the accent colour under the pointer and drags from anywhere on it or steps with Left and Right inside the column's limits. The column's cells in every row follow it, and Graft opens the column at the width it was left at. The header row shows no scrollbar of its own: when the columns are wider than the pane, the names and the borders follow the rows as they scroll sideways. Each commit row shows its title and, as its column shows, its refs, author, date and short hash, the title never hidden by badges, and a commit with more badges than fit shows a "…" whose drop-down lists them all. Clicking a commit opens its "Commit details" row and changed files with their line counts to the right of the commit list, the row opens its full message, the branches and tags pointing at it as badges under "Ref" or "Refs", author, committer, dates and parents in a column of their own, with one "Author" row when the author and committer are the same person at the same time, with no Ref row for a commit no branch and no tag points at and with copy buttons for the title, the description and the full hash, clicking a changed file opens its diff to the right of that, the commit list reads each page after the first from the first commit listed so a merge's commits from both sides are each listed once, the page scrolls each new column into view and each new column closes with its X button, the commit list's X closing the columns to its right with it, in the light and dark themes. Each column opens and closes at once: its column and content appear and go in the frame it opens or closes, with the panes to its right taking its place at once. Opening another commit or file keeps its column open, with only its content changing and the page not scrolling. A file whose name has `[` in it shows its own diff alone. The backend refuses an empty repo path with an error and keeps running. A commit's details show even when a file is named after the commit's short hash. A commit's details, changed files and diffs show even when a file is named after the commit's full hash. While a page of commits is read, the commit list shows only the commits already read, and is blank before the first page arrives, in the light and dark themes. Each changed file row and the file pane's title bar have the file path menu, which copies the paths and the name, opens the file manager and opens the editor the `editor` setting names, or the default app without it, and shows why an open failed. Every column's maximise button makes the column fill the page with the others hidden, and puts them all back when clicked again or when the maximised column is closed, in the light and dark themes. Every column's chevron collapses it into a narrow strip with its title down it, in its place, and the strip's chevron restores it, in the light and dark themes, and a maximised column has no chevron. A resize handle after each column that has a column to its right drags, steps with Left and Right and resets on a double-click, inside each column's limits, and Graft opens each column at the width it was left at. A collapsed or maximised column has no handle. The file column fills the width the other columns leave over and is never narrower than 840 pixels, except while it is maximised, when it fills the page. The commit's changed files and the changes pane's lists show in the one view the file lists show, full paths one per row, columns of file name and directory or a tree drawn with the tree view's rows and toggles, the tree first on a first run, T and the header's Config button moving through the views, the view saved in Graft's state file so the next run starts at it, and the selected and open files kept as the view changes.
