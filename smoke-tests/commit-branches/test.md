# commit-branches/test.sh

Smoke test that the commit pane lists the commits of every branch and HEAD. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, with main checked out. It adds a branch other, started from "Add the notes", holding the commit "Other branch commit" that only it reaches, and a remote-tracking branch origin/remote-only holding the commit "Remote branch commit" that only it reaches. It adds a branch empty that points at the first commit, "Add the readme", and a stash, whose commit only refs/stash reaches.

It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It checks "Remote branch commit" is listed with the origin/remote-only badge, "Other branch commit" with the other badge, main's newest commit with the main badge and the first commit with the empty badge, and that the stash's commit is not listed.

It opens the right sidebar, presses Right to make the commit pane active and checks it shows `git log --no-show-signature --max-count=50 --branches --remotes HEAD --` as the most recent command. It runs that command after the `cd` the sidebar shows, in a shell of its own, with `--format=%H` added before the `--`, and checks it lists the same commits in the same order: the remote-tracking branch's commit, the other branch's commit and main's three commits.

Last it clicks the repo details pane's Branches link and checks the Branches pane lists main with the HEAD badge, that the link's count is 3 and that the remote-tracking branch is left out. It clicks other and checks its branch pane lists "Other branch commit" without main's newest commit, then clicks empty and checks its branch pane lists the first commit alone.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk commit-branches
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
