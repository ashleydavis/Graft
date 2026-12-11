# Open repo

## Overview

A user opens a local repo by choosing its folder. Graft starts with no repo open, so opening a repo is how the user reaches the repo explorer.

## Behaviour

- Graft starts with no repo open, on the welcome page.
- The File menu has an "Open repo" item, above "Close Window". It runs the `open-repo` action, declared in `backend/src/features/open-repo.zig`, so a shortcut or a button can run the same action. The welcome page's "Open repo" button runs it.
- The `open-repo` action has the shortcut `CmdOrCtrl+O`: Command+O on macOS and Ctrl+O on Linux and Windows. Ziggy shows it beside the "Open repo" menu item in each platform's own form, and pressing it opens a repo the same way the menu item does. Like every shortcut of Graft's, it is kept clear of the web view's own keys (see [keyboard shortcuts overlay](../shortcuts-overlay/detail.md)).
- The action shows the system folder picker, titled "Open repo", through Ziggy's folder dialog native call. The picker runs in the backend's `pick-repo-folder` task, because it waits for the user.
- The `pick-repo-folder` task takes null as its data, because the backend sets every option of the folder picker. It refuses any other data with an error, before showing the picker. The task fails with the text "The folder picker task was given data. Send null, because Graft sets every option of the folder picker." and the backend keeps running and handles the next message.
- Choosing a folder opens the repo it is in, at the repo's root, in the repo explorer: the repo explorer page shows the root in its repo details pane, whose Commits link lists the repo's commits. The repo is opened in place of any repo open before.
- Graft finds the root with `git rev-parse --show-toplevel`, run in the folder chosen through the `read_repo_root` wrapper in `backend/src/lib/git-rev-parse.zig`. The frontend runs it in the backend's `repo-root` task, under the repo details pane's name, so the Git commands panel lists the run with that pane's branch and tag reads while the repo details pane is active. Opening the root itself opens it as it is. A folder inside a submodule or a linked worktree opens that submodule's or worktree's own root, as git prints it.
- Every Git command Graft runs for the open repo runs in its root, so the paths `git status` prints, which start at the root, name the files `git diff` and `git add` read. A folder inside the repo shows each changed file's diff, and Stage and Unstage work on it.
- git prints the root with `/` between the parts of the path on every platform. On Windows Graft writes `\` in their place, the separator the folder picker's paths use there.
- When git cannot find the root, such as for a folder outside any Git repo, an error toast shows git's own error text and Graft opens the folder itself. Its commit pane then shows why git could not read it.
- A window started with `--open-repo <path>` opens the root of the repo the path is in the same way.
- Cancelling the picker leaves the page and the open repo as they were.
- The open repo's path is kept in `RepoContext` in `frontend/src/components/repo-context.tsx`, with its provider `RepoProvider` and hook `useRepo`, provided at the root of the app above the router's pages. The layout and the pages read it, so the repo stays loaded while the user moves between pages. The path lasts as long as the window, so each run of Graft starts with no repo open.
- While no repo is open, the left sidebar's "Repo explorer" link is hidden and the breadcrumb trail starts with the page. On the welcome page the trail is "Welcome" alone.
- A smoke test that needs an open repo opens its own test repo the way a user does: it gives the folder picker the repo's path with remote control's `pick-answer` command and clicks the welcome page's "Open repo" button, through `open_repo_with_button` in `smoke-tests/lib/common.sh`.

## Acceptance criteria

- [x] The File menu has an "Open repo" item that shows the system folder picker, through Ziggy's folder dialog native call.
- [x] Choosing a folder opens the repo it is in, at the repo's root, in the repo explorer in place of the repo shown before.
- [x] "Open repo" is a Ziggy action named `open-repo`, declared in `backend/src/features/open-repo.zig`.
- [x] The `open-repo` action has the shortcut `CmdOrCtrl+O`, shown beside the "Open repo" menu item in each platform's own form, and Ctrl+O opens a repo.
- [x] The open repo's path is kept in `RepoContext` in `frontend/src/components/repo-context.tsx`, with its provider `RepoProvider` and hook `useRepo`, provided at the root of the app above the router's pages.
- [x] The repo stays loaded while the user moves between pages. The path is not saved between runs.
- [x] Graft starts with no repo open, on the welcome page.
- [x] While no repo is open, the left sidebar's "Repo explorer" link is hidden.
- [x] Smoke tests open their own test repo with the welcome page's "Open repo" button, through a shared helper in `smoke-tests/lib/common.sh`.
- [x] The `pick-repo-folder` task refuses data that is not null with an error naming what was wrong and what to do, and the backend keeps running.
- [x] Opening a folder inside a Git repo, with the Open repo action, the welcome page's Open repo button, Ctrl+O or a new window's `--open-repo <path>`, opens the repo's root, found with `git rev-parse --show-toplevel` in a Ziggy task.
- [x] The repo details pane and every other place that shows the open repo's path show the root, and every Git command Graft runs for the repo runs in the root, so a changed file's diff shows its changes and Stage and Unstage work.
- [x] Opening the repo's root itself opens it as it is.
- [x] A folder outside any Git repo is opened as it is, with an error toast showing git's error text, and the commit pane shows why git could not read it.
- [x] The Git commands panel lists the `git rev-parse --show-toplevel` run among the repo details pane's commands.

## Open questions

None.
