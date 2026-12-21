# commit-columns/test.sh

Smoke test of the columns on the repo explorer page opening. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, opens the repo explorer page and opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`. It turns the Author, Date and Short sha columns on in the commit pane's options drop-down, because they start hidden, and checks the header row above the commit list names the columns Message, Author, Date and Hash, and that the newest commit's row shows its title, its HEAD ref, its author, a date and its short hash, and that the row of the commit before it shows its tag, v1.0. It clicks the newest commit, "Change the note", and checks the commit details pane is scrolled into view inside the window, names the commit's short hash in its heading and shows the "Commit details" row without the commit's title. It clicks the row and checks the "Commit details" pane opens, is scrolled into view and shows the commit's title, description, hash, parent, author and committer with their emails and dates, and that the commit details pane lists the changed file, notes.txt. It then clicks notes.txt and checks the "Commit details" pane closes and the file pane, which opens beyond the right edge of the window, is scrolled into view inside the window and shows the file's path and its diff, with the commit pane still there. Last it opens a second test repo of its own with more commits than the commit list shows at once, through the Open repo menu item, opens the commit pane, scrolls the commit list to its end until the newest commit's row is no longer drawn and checks the header row is still in view inside the commit pane and still names the columns.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh commit-columns
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
