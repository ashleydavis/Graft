# open-repo-inside/test.sh

Smoke test of opening a folder inside a Git repo. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, at a path holding a space (`my repo`), makes the folder `sub folder` inside it and changes notes.txt at the repo's root. It starts the real app with remote control on and opens `sub folder` with the welcome page's Open repo button, through `open_repo_with_button`.

It checks the repo details pane shows the repo's root, as git prints it with `\` between the parts of the path on Windows, and the breadcrumb trail names the repo "my repo". It opens the right sidebar and checks its Git commands panel lists `git rev-parse --show-toplevel` as the repo details pane's third command, under its branch and tag reads. It clicks the repo details pane's Changes link and checks the changes pane lists notes.txt, clicks notes.txt and checks its diff shows the change, then clicks its Stage button and checks it moves to the Staged list, git lists it as staged and no error toast shows. Last, it clicks its Unstage button and checks it moves back to the Unstaged list, git lists no staged file and no error toast shows.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh open-repo-inside
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
