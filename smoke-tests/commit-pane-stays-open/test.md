# commit-pane-stays-open/test.sh

Smoke test that the commit details pane and the file pane stay open, and the page does not scroll sideways, as another commit or file opens in them. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, then commits a change to README.md and notes.txt as "Change two files" with real `git`, so the newest commit lists two files. It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and presses keys through the native app as a user does.

It presses Down and Enter on the repo details pane's Commits link, then Down and Enter on "Change two files", waits for the commit details pane to be in view and presses Left to make the commit pane active. Once the page has stopped scrolling it reads the left edge of the repo details pane. It presses Down three times and Up once, and after each key waits for the commit details pane's heading to show that commit's short hash, then checks the left edge is where it was, straight away and a second later.

It then goes back to "Change two files", presses Right and Enter to open notes.txt's diff, the file the tree selects first, waits for the file pane to be in view and presses Left to make the file list active. Once the page has stopped scrolling it reads the left edge again. It presses Down, Up and Down, and after each key waits for the file pane to show that file, then checks the left edge is where it was, straight away and a second later.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-pane-stays-open
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
