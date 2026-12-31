# Branches pane

## Overview

The Branches link of the repo details pane (see [repo-details](../repo-details/detail.md)) opens the Branches pane to its right. The pane lists the repo's local branches. Opening a branch shows its commits in the branch pane to the right of the Branches pane and the commit details pane and the file pane open to the right of that (see [columns](../columns/detail.md)). The Branches pane stays open, so the user can move from branch to branch and see what is on each.

## Behaviour

- The pane is a rounded card headed "Branches", as wide as the repo details pane, with the Graft style guide's tokens in the light and dark themes. Its list scrolls inside the card when it is taller than the card.
- It has one row for each local branch, in the order of their names, each with the branch icon and the branch's name in the code font. The checked-out branch has a "HEAD" badge after its name, filled in the colour of the commit list's checked-out branch badge.
- Each row is a MaterialUI `ListItemButton`, as the rows of the other panes are, with the hover and selected colours and a bar on its left edge while its branch pane is open. The pane's `data-id` is `branches-pane`, each row's is `branches-pane-row-<name>`, as in `branches-pane-row-feature/x` and the badge's is `branches-pane-row-<name>-badge`.
- The page reads the branches when it opens, with the branches task, a background task that runs the `branch` wrapper, because the Branches link shows how many there are. The `branch` wrapper runs `git for-each-ref --sort=refname '--format=%(HEAD) %(refname)' refs/heads/`, which writes each branch's full ref name on a line, with `*` before the checked-out one.
- While the branches are read the pane shows "Loading the branches.". When they cannot be read it shows why. A repo with no commits has no branches, so the pane shows "There are no branches.".
- Clicking a branch selects it, opens the branch pane to the right of the Branches pane and makes the branch pane active. Enter on the selected branch does the same.
- Up, Down, Page Up, Page Down, Home and End move through the branches. The branch they select opens its branch pane at once while the Branches pane stays active. The selected row scrolls into view inside the pane.
- The branch pane is the same commit pane, titled "Commits" and the branch's name in the same font, size, weight and colour the commit details pane shows a commit's hash in, with the same header and controls, its options button included (see [columns](../columns/detail.md)). Its options start with only the branch visible, so it lists only the commits reachable from the branch, newest first, read a page at a time with the same rows as the commit pane. Its first page runs `git log -z --no-show-signature --max-count=<page size> refs/heads/<branch> --`. Every later page skips the commits read so far, as the commit pane's do. Opening another branch reads that branch's commits afresh and closes the commit and the file open from the branch before.
- A branch's name comes from git. The branch pane sends the commits task the branch's full ref name, `refs/heads/<branch>`. The task checks it is one of the branch refs `git for-each-ref` lists before it passes it to git. The `log` wrapper refuses a name that starts with "-". The ref name has `--` after it, so a tag or a file with the branch's name is never read in its place.
- The pane's header has a collapse button, a maximise button and a close button. The pane maximises, collapses, resizes and scrolls into view as the other panes do (see [columns](../columns/detail.md)). The close button closes the Branches pane and every pane to its right and makes the repo details pane active.
- Escape closes the rightmost pane, one at a time: the file pane, the commit details pane, the branch pane and then the Branches pane. Closing the branch pane makes the Branches pane active with the branch still selected. Closing the Branches pane makes the repo details pane active with the Branches link still selected and the pane opens with no branch selected the next time.
- The breadcrumb trail has a "Branches" step for the pane, before the open branch's step (see [layout](../../layout/detail.md)).
- The Help pane and the keyboard shortcuts overlay cover the pane while it is active (see [help-pane](../../layout/help-pane/detail.md) and [shortcuts-overlay](../../shortcuts-overlay/detail.md)).

## Acceptance criteria

- [x] The Branches pane opens to the right of the repo details pane, lists the repo's local branches and marks the checked-out one with a "HEAD" badge.
- [x] Opening a branch shows its commits in the branch pane to the right of the Branches pane and commit details and files open to the right of that.
- [x] The branch pane is the same commit pane, titled "Commits" and the branch's name in the same font, size, weight and colour the commit details pane shows a commit's hash in. It lists only the commits reachable from the branch, newest first, read a page at a time.
- [x] Up, Down, Page Up, Page Down, Home and End update the branch pane to the selected branch and leave the Branches pane active.
- [x] A click on a branch, or Enter on the selected one, opens its commits and makes the branch pane active.
- [x] The pane has a close button and it maximises, collapses, resizes and scrolls into view as the other panes do.
- [x] Escape closes the rightmost pane, one at a time.
- [x] The breadcrumb trail has a "Branches" step before the branch's step.
- [x] Loading, a failed read and a repo with no branches show in the pane.
- [x] The Help pane and the keyboard shortcuts overlay cover the pane.
- [x] Each row has a `data-id` naming the branch.

## Open questions

None.
