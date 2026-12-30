# toolbar-errors/test.sh

Smoke test of the errors the toolbar shows. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, which has no remote. The app runs git with the test's environment, so the test switches off the user's global and system git config. It starts the real app with remote control on and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`.

It clicks Pull and checks an error toast shows "Git did not pull:" with git's own text, that the branch has no tracking information, and that the Pull button's spinner has gone. It dismisses the toast, clicks Push and checks an error toast shows "Git did not push:" with git's own text, that there is no push destination, and that the Push button's spinner has gone.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk toolbar-errors
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
