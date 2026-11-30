# commit-author-row/test.sh

Smoke test of the author and committer rows of the "Commit details" pane. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, then adds commits by Ada Author: "Add the third note", which she also committed at the same date and time, and "Add the fourth note", which she committed a day after she wrote it (`GIT_COMMITTER_DATE`). It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, opens the repo explorer page and opens the commit pane through `open_commit_pane`.

It clicks "Add the third note", clicks the commit details pane's "Commit details" row and checks the "Commit details" pane shows one row labelled "Author" with Ada Author's name, email and date, and no "Committed" row. It then clicks "Add the fourth note", clicks the "Commit details" row and checks the pane shows the "Authored" row and the "Committed" row.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-author-row
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
