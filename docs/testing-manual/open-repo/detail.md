# Open repo: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create two test repos to open:

```bash
./scripts/test/create-test-repo.sh /tmp/graft/test-repo
```

```bash
./scripts/test/create-test-repo.sh /tmp/graft/other-repo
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

1. Wait for Graft's window to open on the welcome page.
2. Check the left sidebar shows only the "Welcome", "Help" and "About" links and the breadcrumb trail reads "Welcome" alone.
3. Open the File menu. Check it has "Open repo", above "Close Window", with its shortcut beside it: Ctrl+O on Linux and Windows, Command+O on macOS.
4. Choose "Open repo". Check the system folder picker opens, titled "Open repo".
5. Cancel the picker. Check Graft still shows the welcome page with no repo open.
6. Choose File, then "Open repo" again, and choose `/tmp/graft/test-repo`.
7. Check the repo explorer page shows the repo details pane with the name "test-repo" and the path `/tmp/graft/test-repo`. Click its "Commits" link and check the commit pane shows the test repo's commits: "Change the note", "Add the notes" and "Add the readme". Check the trail reads "test-repo", "Repo explorer", "Repo details", then "Commits" and the left sidebar has a "Repo explorer" link.
8. Click "About" in the left sidebar, then "Repo explorer", then the repo details pane's "Commits" link. Check the same commits show without choosing the repo again.
9. Choose File, then "Open repo", and choose `/tmp/graft/other-repo`. Check the trail reads "other-repo", "Repo explorer", then "Repo details", the repo details pane shows "other-repo" and, after a click on its "Commits" link, the commit pane lists that repo's commits.
10. Choose File, then "Open repo", and choose a folder outside a Git repo, such as `/tmp`. Click the repo details pane's "Commits" link and check the commit pane shows why git could not read it.
11. Press Ctrl+O (Command+O on macOS). Check the folder picker opens, choose `/tmp/graft/test-repo` and check the repo explorer page shows the test repo in its repo details pane.
12. Close the window and start Graft again. Check it starts on the welcome page with no repo open.
13. From the repo root, run `bash smoke-tests/run-desktop.sh refused-task-data`, which sends the `pick-repo-folder` task data that is not null, data outside what the window sends. Check it ends with `PASSED: refused-task-data`, so the task failed with "The folder picker task was given data. Send null, because Graft sets every option of the folder picker." and Graft kept running.

## Expected result

Graft starts with no repo open. File, Open repo and Ctrl+O (Command+O on macOS) open the folder chosen in the repo explorer, in place of the repo open before, and the repo stays open while moving between pages until it is closed or Graft closes. The `pick-repo-folder` task refuses data that is not null with an error and Graft keeps running.
