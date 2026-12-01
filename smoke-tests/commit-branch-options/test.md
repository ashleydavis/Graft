# commit-branch-options/test.sh

Smoke test of the commit pane's options drop-down, which shows or hides each branch. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, with main checked out, and adds a branch other, started from "Add the notes", holding the commit "Other branch commit" that main does not reach.

It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It checks both "Other branch commit" and main's newest commit, "Change the note", are listed.

It clicks the commit pane's options button and checks the drop-down lists main and other. It turns off other's toggle and checks "Other branch commit" leaves the list while "Change the note" stays. It closes the drop-down with Escape, opens the right sidebar and checks it shows `git log --no-show-signature --max-count=50 refs/heads/main --` as the most recent command.

It opens the drop-down again, clicks other's row and "Show only this branch", and checks "Change the note" leaves the list while "Other branch commit" shows. Then it clicks "Show all branches" and checks both commits show.

Last it closes the drop-down with Escape and clicks the other branch in the repo details pane, which opens the branch pane. It checks the pane is headed "other" and lists "Other branch commit" but not "Change the note". It clicks the same options button in the branch pane, checks the drop-down lists main and other, clicks "Show all branches" and checks both commits show.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-branch-options
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
