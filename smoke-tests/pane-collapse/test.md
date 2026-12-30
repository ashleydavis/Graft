# pane-collapse/test.sh

Smoke test of collapsing a pane on the repo explorer page. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It clicks the commit pane's collapse button and checks the pane is replaced by its strip with "Commits" down it, then clicks the strip's restore button and checks the commit list is back. It then presses C, which collapses the active pane, the commit pane, checks the strip shows again, presses C once more and checks the commit list is back.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk pane-collapse
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
