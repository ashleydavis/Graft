# changes-commit-cancel/test.sh

Smoke test of the commit section's Cancel Commit button. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and changes notes.txt. The app runs git with the test's environment, so the test switches off the user's global and system git config and fixes the commit's author and committer. It starts the real app with remote control on, opens the right sidebar's Git commands panel and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`.

It clicks the repo details pane's Changes link and checks the Cancel Commit button is hidden while no commit runs. It stages notes.txt and types a summary. It adds a pre-commit hook to the test repo that writes `hook-started`, sleeps five seconds and then writes `hook-finished`, and clicks Commit. It waits for the Commit button to become the Cancel Commit button and for `hook-started`, then clicks Cancel Commit. It checks the Cancel Commit button goes, the Commit button is back, notes.txt is still in the Staged list and staged in git, no error toast shows, the Summary box keeps the summary, git's newest commit is still the test repo's own last commit and the Git commands panel lists the cancelled `git commit --message`. It waits past the hook's sleep and checks `hook-finished` never appears, so the hook was ended with git, and that git left no `.git/index.lock` behind. Last, it removes the hook, clicks Commit again and checks the commit goes through.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh changes-commit-cancel
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
