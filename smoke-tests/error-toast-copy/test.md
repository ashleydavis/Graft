# error-toast-copy/test.sh

Smoke test of an error toast staying on screen until it is dismissed and of its Copy button. It creates a test repo of its own, changes notes.txt and adds a pre-commit hook that writes two lines of error and fails. It starts the real app with remote control on, opens the repo with the welcome page's Open repo button, opens the changes pane with the repo details pane's Changes link, stages notes.txt, types a summary and clicks Commit.

It checks an error toast shows "Git did not make the commit:" and both lines of the hook's output, on lines of their own. It waits 6 seconds and checks the toast is still on screen. It reads where the toast's Dismiss and Copy buttons are and checks the Copy button's top edge is at least 15 pixels below the Dismiss button's bottom edge (16 pixels apart, less a pixel for rounding each edge to a whole pixel). It clicks the toast's Copy button and checks the button shows its tick. It empties the Description box, gives it the focus, pastes with Ctrl+V (Cmd+V on macOS) and checks the box holds the toast's full text, line breaks included, so the clipboard held it. It checks the toast is still there, clicks its Dismiss button and checks it has gone.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh error-toast-copy
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
