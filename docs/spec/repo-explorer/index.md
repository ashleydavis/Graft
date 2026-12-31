# Repo explorer page

**ID:** repo-explorer
**Spec:** Settled
**Implementation:** Complete

A page that starts with the directory browser pane, which browses the computer's directories and opens the repos among them. It shows the open repo in panes that open to its right, starting with the repo details pane. Its Commits link opens the commit pane, which lists every one of the repo's commits, read a page at a time with `git log` in a background task as the list scrolls. Its Changes link opens the changes pane, which stages and unstages the working tree's files. Its Branches link opens the Branches pane, which shows each branch's commits. It shows that Graft runs `git` and reads its output end to end.

## Sub-features

- [directory-browser](directory-browser/index.md): the directory browser pane, the first pane of the repo explorer, which browses the directories on the computer as a tree, marks each repo with the Git icon and opens a repo in this window or a new one.
- [repo-details](repo-details/index.md): the repo details pane, the first pane of the open repo, to the right of the directory browser pane, with the repo's name and path, the Commits link that opens the commit pane, the Changes link that opens the changes pane, the Branches link that opens the Branches pane and the repo's tags.
- [branches-pane](branches/index.md): the Branches pane, which the Branches link opens, with the repo's local branches, each opening its commits to the right.
- [commit-columns](columns/index.md): the columns that open to the right of the commit list, with a commit's details and a file's diff.
- [changes](changes/index.md): the changes pane, headed "Changes", which the Changes link opens, with the unstaged and staged files, a file's diff and the buttons that stage and unstage a whole file.
- [repo-explorer-keys](keys/index.md): the repo explorer's keys, the arrow keys, Page Up, Page Down, Enter, Escape and M, and Ctrl+1 to return to it from any page.
