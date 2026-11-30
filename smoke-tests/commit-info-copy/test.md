# commit-info-copy/test.sh

Smoke test of the copy buttons in the "Commit details" pane. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, opens the repo explorer page and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It clicks the newest commit, "Change the note", whose message has a description, and clicks the commit details pane's "Commit details" row to open the "Commit details" pane.

It clicks the "Copy summary", "Copy description" and "Copy hash" buttons in turn. After each click it checks the button shows its tick, then presses Ctrl+/ on the repo explorer page with the frontend's `key-down` test command to open the keyboard shortcuts overlay, pastes the clipboard into its search box and checks the box holds the commit's title, its description or its full hash. Escape then closes the overlay.

Last, it clicks the commit below, "Add the notes", whose message is only a title, opens its "Commit details" pane and checks it has the "Copy summary" and "Copy hash" buttons and no "Copy description" button.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-info-copy
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
