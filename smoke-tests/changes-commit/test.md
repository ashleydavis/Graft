# changes-commit/test.sh

Smoke test of the commit section of the changes pane. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, changes notes.txt and adds later.txt, which stays unstaged. The app runs git with the test's environment, so the test switches off the user's global and system git config and fixes the commit's author and committer. It starts the real app with remote control on, opens the right sidebar's Git commands panel and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`.

It clicks the repo details pane's Changes link and checks the Commit button shows "Nothing to commit". It stages notes.txt and checks the button shows "Commit 1 file". It adds a pre-commit hook to the test repo that writes an error and fails, types a summary in the Summary box and a description of two lines in the Description box and clicks Commit. It checks an error toast shows git's error text with the hook's output, the Summary box keeps the summary, the commit section shows no error and the toast closes on Dismiss. It checks git's newest commit is still the test repo's own last commit, notes.txt is still staged and both boxes keep their text. It replaces the hook with one that waits until a file the test creates exists, so the check does not depend on how long the commit takes, and clicks Commit again. It checks the button shows "Committing" with its spinner while the hook waits and clicks it again, which must start no second commit. It creates the file and checks with `git log -1 --format=%B` that the newest commit's message is the summary, a blank line and the description, that exactly one commit was made and that the spinner has gone, the Staged list shows "Nothing staged yet." while later.txt stays in the Unstaged list, no error toast shows, the button shows "Nothing to commit", both boxes are empty, git lists only later.txt and the Git commands panel shows `git commit` with a `--message` for the summary and a `--message` for the description, then `git status`. It opens the commit pane with the Commits link and checks it lists the new commit. Last, it opens the changes pane again, stages later.txt, commits with a summary alone and checks the newest commit's message is the summary, the Summary box is empty and the Git commands panel shows `git commit` with the one `--message`.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh changes-commit
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
