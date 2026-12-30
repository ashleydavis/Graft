# search-commit-list/test.sh

Smoke test of the commit list's search. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, starts the real app with remote control on, opens the repo with the welcome page's Open repo button and opens the commit pane with the repo details pane's Commits link.

It presses Right to make the commit pane active and Ctrl+F (Cmd+F on macOS) to show the commit search box. It types "note" and checks the commit list shows "Change the note" and "Add the notes" but not "Add the readme", and the box shows "2 of 3". It presses Escape and checks the box hides and every commit shows again. It then clicks the commit pane's search button, searches for "note" again with the same checks and clicks the box's close button, which hides the box and shows every commit again. Last, it opens the newest commit's notes.txt in the file pane, makes the file pane active, presses Ctrl+F and checks no search box shows, because the file pane has no search.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk search-commit-list
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
