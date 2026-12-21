# commit-column-visibility/test.sh

Smoke test of the commit list's column switches. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It checks the author, date and short hash columns are hidden and the badges show, with no saved choice. It opens the commit pane's options drop-down, turns the Author column on, checks the author shows in the header row and the rows, and waits until Graft's state file holds the choice at `commits.columns.author`. It starts Graft again with the same state directory, opens the repo and the commit pane again and checks Author still shows and the date and short hash columns are still hidden.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-column-visibility
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.