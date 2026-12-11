# Toolbar

## Overview

The toolbar is the group of Git actions in the middle of Graft's top bar. It holds the Pull button and the Push button, so the user can bring the open repo's branch up to date with its remote and send their commits to it without leaving Graft.

## Behaviour

- While a repo is open, the toolbar sits in the middle of the top bar, centred in the window while the trail fits its half of the bar, with the breadcrumb trail to its left and the keyboard shortcuts, theme and right sidebar buttons to its right (see [layout](../layout/detail.md)). When the trail needs more room, the toolbar moves right to give it room, up to the buttons on the right. While no repo is open the toolbar is hidden.
- The toolbar is a group with the toolbar role and the name "Repository actions". It holds the Pull button and then the Push button.
- Each button is the style guide's small square icon button: Pull shows a down arrow and Push an up arrow. Each button's name is its aria-label.
- Each button's tooltip is the style guide's tooltip with a shortcut: "Pull" followed by its keys, Ctrl+Shift+L, and "Push" followed by its keys, Ctrl+Shift+K, in the code font and fainter. The keys are read from Ziggy's action list, so they show as the platform shows them (`⇧⌘L` and `⇧⌘K` on macOS). When the action list cannot be read, the tooltips show the names alone and the reason is logged.
- Pull runs `git pull --rebase` in the open repo, so the branch's own commits go on top of the commits pulled. Push runs `git push` in the open repo. Each goes through its own wrapper on Graft's Git interface (`pull` and `push`) and runs in a Ziggy task on a worker thread.
- Each button is the progress button that the Commit button uses (see [changes](../repo-explorer/changes/detail.md)), as a square icon button: while its task runs it is disabled and shows the 14 pixel spinner in place of its arrow, and its aria-label and the spinner's name the work, "Pulling" or "Pushing". It goes back to its arrow when the task ends, whether git succeeded or not. Pull and Push run on their own, so Push can be clicked while a pull runs.
- Pull and Push are Graft actions, declared in `backend/src/features/toolbar.zig`, with the shortcuts Ctrl+Shift+L and Ctrl+Shift+K (Cmd+Shift+L and Cmd+Shift+K on macOS). Pressing a key does the same as clicking its button. While no repo is open, or while the action's task already runs, the key leaves Graft as it was. The keys work while a text box has the focus. Both are clear of the web view's own keys, as `backend/src/test/actions.test.zig` checks. Ctrl+Shift+P is the command palette's key, so Push takes Ctrl+Shift+K.
- The keyboard shortcuts overlay lists Pull and Push with their keys in its General group, read from Ziggy's action list (see [shortcuts-overlay](../shortcuts-overlay/detail.md)).
- When a pull or a push ends, the repo explorer reads the open repo's commits again, so an open commit pane shows the commits pulled and the refs moved, such as the remote branch's badge moving to the commit pushed.
- When git fails, such as for a branch with no upstream, an error toast shows "Git did not pull:" or "Git did not push:" with git's own error text on the lines under it, as every Git operation's error shows (see [toasts](../toasts/detail.md)).
- Each pull and push is queued under the active pane, or under the page shown while it has no active pane, so the Git commands panel shown at the time lists `git pull --rebase` or `git push` (see [git-commands](../layout/git-commands/detail.md)).

## Acceptance criteria

- [x] While a repo is open, the toolbar sits in the middle of the top bar, centred while the trail fits its half, with the breadcrumb trail on its left and the other buttons on its right, with a Pull button (down arrow) and a Push button (up arrow). While no repo is open the toolbar is hidden.
- [x] Each button's tooltip names the action and its key, as the style guide's tooltip with a shortcut shows it: "Pull" with Ctrl+Shift+L and "Push" with Ctrl+Shift+K.
- [x] Pull runs `git pull --rebase` in the open repo. Push runs `git push` in the open repo.
- [x] Each runs in a Ziggy task through its own wrapper on the Git interface, never on the backend's main thread or the UI thread.
- [x] Each button is the progress button: while its task runs, it is disabled and shows the spinner inside it, with an aria-label naming the work ("Pulling" or "Pushing").
- [x] Pull and Push are Ziggy actions with the shortcuts Ctrl+Shift+L and Ctrl+Shift+K (Cmd on macOS). Pressing a key does the same as clicking its button. While no repo is open the keys leave Graft as it was.
- [x] The keyboard shortcuts overlay lists Pull and Push with their keys. Neither key clashes with the web view's own keys.
- [x] After a pull or a push, an open commit pane reads the commits again.
- [x] A failed pull or push shows git's error text in an error toast.
- [x] The Git commands panel lists each `git pull --rebase` and `git push` run.

## Open questions

None.
