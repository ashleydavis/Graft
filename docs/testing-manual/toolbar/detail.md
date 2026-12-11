# Toolbar: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create a bare repo to be the remote, clone it as the repo to open, add a commit to the remote from a second clone and make a repo with no remote:

```bash
mkdir -p /tmp/graft/toolbar
git init --bare --initial-branch=main /tmp/graft/toolbar/remote.git
git clone /tmp/graft/toolbar/remote.git /tmp/graft/toolbar/second
git -C /tmp/graft/toolbar/second commit --allow-empty --message "Add the first commit"
git -C /tmp/graft/toolbar/second push origin main
git clone /tmp/graft/toolbar/remote.git /tmp/graft/toolbar/repo
git -C /tmp/graft/toolbar/second commit --allow-empty --message "Add a commit to pull"
git -C /tmp/graft/toolbar/second push origin main
git init --initial-branch=main /tmp/graft/toolbar/no-remote
git -C /tmp/graft/toolbar/no-remote commit --allow-empty --message "Add a commit with no remote"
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

1. Wait for Graft's window to open on the welcome page. Check the middle of the top bar is empty, with no Pull or Push button.
2. Press Ctrl+Shift+L, then Ctrl+Shift+K (Cmd+Shift+L and Cmd+Shift+K on macOS). Check Graft stays as it was, with no toast.
3. Click "Open repo" and choose `/tmp/graft/toolbar/repo`. Check a down arrow button and then an up arrow button show in the top bar, with the breadcrumb trail to their left and the keyboard shortcuts, theme and right sidebar buttons to their right. Check the sidebars and the page sit straight under the top bar. Narrow the window until the trail is longer than half the top bar and check the buttons move right so the trail still shows "repo", "Repo explorer" and "Repo details" in full. Widen the window again and click "About" in the left sidebar: check the buttons are centred in the window. Click "Repo explorer" in the left sidebar.
4. Hover the down arrow and check its tooltip shows "Pull" and then Ctrl+Shift+L in the code font and fainter. Hover the up arrow and check its tooltip shows "Push" and then Ctrl+Shift+K.
5. Click "Commits" and check the commit pane lists "Add the first commit" alone. Open the right sidebar.
6. Click the Pull button. Check the button shows a spinner in place of its arrow while git runs, then its arrow again. Check the commit pane lists "Add a commit to pull" above "Add the first commit" and the Git commands panel lists `git pull --rebase`.
7. Make a commit in the repo with `git -C /tmp/graft/toolbar/repo commit --allow-empty --message "Add a commit to push"`, then press Ctrl+Shift+K. Check the Push button shows the spinner, then its arrow, and the Git commands panel lists `git push`. Check `git -C /tmp/graft/toolbar/remote.git log --oneline` lists "Add a commit to push".
8. Make another commit in `/tmp/graft/toolbar/second` and push it from there, then press Ctrl+Shift+L in Graft. Check the commit pane lists that commit at the top.
9. Press Ctrl+/ and check the keyboard shortcuts overlay lists Pull with Ctrl+Shift+L and Push with Ctrl+Shift+K. Press Escape.
10. Choose File, then "Open repo", and choose `/tmp/graft/toolbar/no-remote`. Click the Pull button. Check an error toast shows "Git did not pull:" with git's text, such as "There is no tracking information for the current branch.", on the lines under it. Click the Push button and check an error toast shows "Git did not push:" with git's text.
11. Choose Dark from the theme menu in the top bar and repeat steps 3 and 4. Check the arrows and the tooltips are drawn in dark colours and readable.
12. Close the window.

## Expected result

The Pull and Push buttons show in the middle of the top bar only while a repo is open. Pull runs `git pull --rebase` and Push runs `git push` in the open repo, from a click or from Ctrl+Shift+L and Ctrl+Shift+K, each with a spinner in its button while git runs. The commit pane shows the commits pulled and the Git commands panel lists each command. A failed pull or push shows git's error text in an error toast. The keyboard shortcuts overlay lists Pull and Push with their keys, in the light and dark themes.
