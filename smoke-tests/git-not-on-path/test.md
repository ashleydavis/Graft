# git-not-on-path/test.sh

Smoke test of what Graft shows when git is not on its PATH. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`. It sets `ZIGGY_APP_PATH` to an empty directory in its temporary directory, so the platform library starts the real app with that directory as its only PATH and no directory on Graft's PATH holds git. It starts the app with remote control on and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, which runs no git.

It opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`, and checks an error toast shows "Graft could not find git on PATH. Install git, or add the directory that holds git to PATH, then start Graft again." and the commit pane keeps the same text in its error row. It closes the toast with its Dismiss button and checks it has gone, so the next toast is the changes pane's own. Then it clicks the repo details pane's Changes link and checks an error toast shows the same text.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh git-not-on-path
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
