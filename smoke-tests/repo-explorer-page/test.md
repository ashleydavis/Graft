# repo-explorer-page/test.sh

Smoke test of the repo explorer page. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, adds a commit that only this run's repo has and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and checks the repo explorer page shows the repo details pane alone, headed "Repo", with the repo's name, its path and the Commits link. It clicks the Commits link, through `open_commit_pane`, and checks the commit pane opens to its right and lists the repo's commits, the run's own commit first.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk repo-explorer-page
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
