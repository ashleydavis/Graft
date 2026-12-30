# table-columns/test.sh

Smoke test of the columns of Graft's tables. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, changes `notes.txt` so the changes pane has a file to list, and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the repo explorer page.

For the commit list it opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`, and checks the header row names the Badges column, which shows by default, at the width the column starts at. It checks the column's resize handle runs from the top of the header row to the bottom of the rows. It gives the keyboard focus to the handle after the column and presses Right, then checks the column is 8 pixels wider and Graft's state file holds the width at `commits.widths.badges`. It starts Graft again and checks the column opens at that width. It then clicks "Reset columns" in the options drop-down and checks the column is back to the width it starts at and the saved width is gone from the state file. It turns the Author column on and checks the header row names it at the width the column starts at and the state file holds the choice, clicks "Reset columns" and checks the column is hidden again as it is with no saved choice and the state file holds the default, and turns it on again and checks the column shows at the width it starts at, because the reset cleared the width.

For the changes pane it opens the pane with the repo details pane's Changes link, picks the full paths view in the pane's config drop-down because the lists start as a tree, which has no columns, turns the Status column on in the same drop-down because it starts hidden, and checks both the unstaged and the staged lists name it at the width the column starts at. It checks the status in the row lies under its name and the column's resize handle runs the full height of the list. It presses Right on the handle in the unstaged list and checks both lists' columns are the same width and Graft's state file holds it at `changes.widths.status`. It then clicks "Reset columns" and checks the column is hidden again and the saved width is gone. It turns the column on again and checks both lists name it at the width it starts at.

For the header row's own scrollbar it measures the commit list's header row's height at the start of the test, while the commit pane is open and its columns fit the pane, because the header row shows no scrollbar and a scrollbar of its own would grow the row by its height. It then writes column widths wider than the pane into Graft's state file, starts Graft again on them, checks the Badges column opens at the width it was written at, and checks the header row's height has not grown since the start of the test. It then gives the focus to the last column's resize handle, which is out of view, and checks the header row and the rows scroll sideways to it together, the name staying over its column.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh table-columns
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.