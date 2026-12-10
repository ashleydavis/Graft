# toolbar-keys/test.sh

Smoke test of the toolbar's keys, CmdOrCtrl+Shift+L for Pull and CmdOrCtrl+Shift+K for Push. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, creates a bare repo beside it as its remote, pushes the test repo to it and clones the remote a second time, all in the test's temporary directory, so it runs in parallel with every other test. The app runs git with the test's environment, so the test switches off the user's global and system git config and fixes the commits' author and committer. It starts the real app with remote control on and presses both keys, as a user does through the native app, while no repo is open, and checks the welcome page still shows with no toolbar and no error toast.

It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`. It hovers the Pull and Push buttons and checks their tooltips name each with its keys as Ziggy shows them on the platform (`Ctrl+Shift+L` and `Ctrl+Shift+K`, or `⇧⌘L` and `⇧⌘K` on macOS). It opens the keyboard shortcuts overlay and checks it lists Pull and Push with the same keys. It adds a commit to the remote from the second clone, opens the commit pane, presses CmdOrCtrl+Shift+L and checks the commit pane lists the commit pulled and the test repo's HEAD is that commit. It commits in the test repo, presses CmdOrCtrl+Shift+K and checks the remote's main branch is the commit pushed, with no error toast.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh toolbar-keys
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
