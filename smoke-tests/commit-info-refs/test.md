# commit-info-refs/test.sh

Smoke test of the "Commit details" pane's Refs row, which shows the branches and tags pointing at a commit. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, which leaves the lightweight tag `v1.0` on the older commit, points a second branch, `second-branch`, at the newest commit beside `main` and adds the annotated tag `v2.0` to the newest commit, then starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, opens the repo explorer page and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`.

It clicks the newest commit, "Change the note", clicks the commit details pane's "Commit details" row and checks the "Commit details" pane shows a row labelled "Refs" with a badge for `main`, one for `second-branch` and one for `v2.0`. It then presses Escape to close the pane, clicks the commit below, "Add the notes", which only the tag v1.0 points at, opens its "Commit details" pane and checks it shows a row labelled "Ref" whose badges are `v1.0` alone.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-info-refs
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
