# search-changes/test.sh

Smoke test of the changes pane's search of its Unstaged and Staged files. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, changes `notes.txt`, deletes and stages `README.md` with git's own config switched off and adds `docs/new.txt`. It starts the real app with remote control on, opens the repo with the welcome page's Open repo button and opens the changes pane with the repo details pane's Changes link.

It presses Right to make the changes pane active and Ctrl+F (Cmd+F on macOS) to show the search box. It types ".txt" and checks the Unstaged list shows `notes.txt` and `docs/new.txt`, the Staged list hides `README.md` and shows that no staged file matches the search, and the box shows "2 of 3". It presses Escape and checks the box hides and every file shows again. It then clicks the changes pane's search button, searches for ".txt" again with the same checks and clicks the box's close button, which hides the box and shows every file again.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh search-changes
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
