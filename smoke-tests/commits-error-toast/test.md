# commits-error-toast/test.sh

Smoke test of the error toast a failed Git operation shows. It makes a directory in its temporary directory that is not a Git repo and stops git looking above the test's own directory with `GIT_CEILING_DIRECTORIES`. It starts the real app with remote control on, opens the directory with the welcome page's Open repo button, through `open_repo_with_button`, and later opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`.

Before it opens the commit pane, it checks an error toast shows git's reason, "not a git repository", that the root of the repo the directory is in could not be found, and the repo details pane shows the directory, which Graft opens as it is. It clicks that toast's Dismiss button and checks it has gone. Then it checks an error toast shows why git could not read the commits and the commit pane's error row shows it too. It clicks the toast's Dismiss button and checks the toast has gone while the error row stays.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commits-error-toast
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
