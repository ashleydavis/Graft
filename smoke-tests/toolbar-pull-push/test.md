# toolbar-pull-push/test.sh

Smoke test of the toolbar's Pull and Push buttons. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, creates a bare repo beside it as its remote, pushes the test repo to it and adds a commit to the remote from a second clone, all in the test's temporary directory, so it runs in parallel with every other test. The app runs git with the test's environment, so the test switches off the user's global and system git config and fixes the commits' author and committer. It starts the real app with remote control on and checks the toolbar is hidden while no repo is open. It opens the right sidebar's Git commands panel and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and checks the toolbar shows the Pull and Push buttons in the middle part of the top bar, to the right of the breadcrumb trail and to the left of the keyboard shortcuts button. On the repo explorer page the trail is longer than half the window has room for, so it checks the trail shows every step, with the toolbar moved right to give it room. It opens the About page, whose trail is short, and checks the toolbar's middle is within 2 pixels of the top bar's middle, then goes back to the repo explorer page.

It opens the commit pane and checks it does not list the remote's commit. It clicks Pull and checks the commit pane lists the commit pulled, the test repo's HEAD is that commit, the Pull button's spinner has gone and the Git commands panel lists `git pull --rebase`. It commits in the test repo and adds a pre-push hook that waits until a file the test creates exists, so the check holds however long the push takes. It clicks Push and checks the Push button shows its spinner and the remote has not moved while the hook waits. It creates the file and checks with `git -C <bare repo> rev-parse main` that the remote has the commit, the spinner has gone, the Git commands panel lists `git push` and the commit pane lists the commit pushed.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh toolbar-pull-push
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
