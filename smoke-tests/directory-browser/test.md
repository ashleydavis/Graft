# directory-browser/test.sh

Smoke test of the repo explorer's directory browser pane. It makes a directory of its own, `browse`, holding a test repo (`test-repo`), a directory that is not a repo (`plain-dir`) and, on Linux and macOS, a directory with no read permission (`locked-dir`). It writes `browse` into Graft's state file as the directory browsed to last, starts the real app with remote control on and no repo open and opens the repo explorer page from the left sidebar.

It checks:

- The directory browser pane starts in `browse` and the trail ends with "Repo explorer" while no repo is open.
- The repo shows the Git icon and its menu and `plain-dir` shows the folder and no menu.
- A click on `plain-dir` opens no repo.
- Opening `locked-dir` in the tree shows why it cannot be read (on Linux and macOS, whose mode bits take away read permission).
- A click on `test-repo` opens the repo details pane, the commit pane with the repo's commits and their steps in the trail and a click on a commit opens the commit details pane further right.
- The repo menu's "Open in new window" starts window 2, which shows the repo explorer with the repo and its commits, reached by adding `"window": 2` to its commands, while window 1 still shows the commit's details.
- The repo menu's "Open in this window" opens the repo afresh, with its commits and no commit open.
- Up one directory goes to the test's own directory and a restarted Graft starts the browser there.
- Enter on `browse` goes into it, the first step of the breadcrumbs goes to the root of the file system (the drive on Windows) and Home directory goes to the home directory the app was started with, which on macOS is the test's own.

It browses only its own temporary directory until the last step, so it runs in parallel with every other test.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh directory-browser
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
