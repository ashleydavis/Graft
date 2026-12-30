# directory-browser-keys/test.sh

Smoke test of the directory browser pane's keys. It makes a directory of its own, `browse`, holding `a-dir`, with `inner-one` and `inner-two` inside it and a test repo, `b-repo`. It writes `browse` into Graft's state file as the directory browsed to last, starts the real app with remote control on and no repo open and opens the repo explorer page from the left sidebar, which gives the directory browser pane's tree the keyboard.

It presses the keys as a user does, through the native app and checks:

- Down selects `a-dir`, E opens it, reading the directories inside it and Space closes it.
- A expands every directory and A again collapses them all.
- F focuses the tree on `a-dir` and U goes back to the directory above.
- Backspace goes up a directory and Down then Enter on `browse` goes back into it.
- Down twice then Enter opens `b-repo` with its commits.
- Left twice makes the directory browser pane active, where Up and Enter go into `a-dir` while the repo stays open.
- Right twice makes the commit pane active, where Down and Enter open a commit's details.
- Escape closes the commit details pane, then the commit pane, then the repo and Backspace then acts in the directory browser pane again.

It browses only its own temporary directory, so it runs in parallel with every other test.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk directory-browser-keys
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
