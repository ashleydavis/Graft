# active-pane-in-view/test.sh

Smoke test of a repo explorer pane scrolling back into view when it becomes active. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on, in the smoke tests' window, which is too narrow for every open pane. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and drives the app through the remote control server as a user does.

It opens the repo explorer from the left sidebar and opens the commit pane with the repo details pane's Commits link. It clicks the newest commit, "Change the note", then its changed file, notes.txt. The file pane opens and scrolls into view, and the test waits until the commit pane is off the left edge of the window, so each check starts with the pane out of view.

- Left: opening the file pane leaves the commit details pane active. It presses Left, which makes the commit pane active, and checks the commit pane scrolls back into view with `wait_for_in_view`. It presses Left again and checks the repo details pane scrolls into view, then presses Right to make the commit pane active again.
- Escape: it presses Right twice and checks the file pane is in view and the commit pane is out of view again. It then presses Escape twice, which closes the file pane and the commit details pane and makes the commit pane active. It checks the commit pane is in view.
- Click: it opens the commit and its file again, waits until the commit details pane is partly off the left edge of the window and clicks the file pane's title bar, which makes the file pane active, because opening it left the commit details pane active. It checks the commit details pane is still partly off the window, then clicks the commit details pane, which makes it active. It checks the whole of it scrolls into view. The commit pane is wholly off screen by then, so the click is on the commit details pane, the pane whose edge still shows.
- Click on a row that closes panes: it waits until the commit pane is off the left edge of the window, then clicks the newest commit's row there. That closes the file pane and makes the commit pane active, and the test checks the whole commit pane scrolls into view. It then clicks notes.txt to open the file pane again and waits until the repo details pane is off the left edge of the window. It clicks the repo details pane's Commits link, which closes the commit details and file panes and makes the repo details pane active. It checks the whole repo details pane scrolls into view.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh active-pane-in-view
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
