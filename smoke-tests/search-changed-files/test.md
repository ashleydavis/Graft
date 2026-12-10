# search-changed-files/test.sh

Smoke test of the search of a commit's changed files in the commit details pane. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and commits `docs/guide.md`, `docs/setup.md` and `scripts/build.sh` on top of it with git's own config switched off. It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, opens the commit pane and clicks the new commit, which opens its details.

It presses Right to make the commit details pane active and Ctrl+F (Cmd+F on macOS) to show the file search box. It types "docs" and checks the pane lists the two docs but not the script, and the box shows "2 of 3". It presses Escape and checks the box hides and every file shows again. It then clicks the commit details pane's search button, searches for "docs" again with the same checks and clicks the box's close button, which hides the box and shows every file again.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh search-changed-files
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
