# pane-follows-keys/test.sh

Smoke test of Up and Down opening the selected item's pane to the right without making it active. It makes a directory of its own, `browse`, holding two test repos, `a-repo` and `c-repo`, with `b-dir`, a directory that is not a repo, between them. It changes two files in `a-repo` so its changes pane lists them. It writes `browse` into Graft's state file as the directory browsed to last, starts the real app with remote control on and no repo open and opens the repo explorer page from the left sidebar, which gives the directory browser pane's tree the keyboard.

It presses the keys as a user does, through the native app, and checks:

- Down onto `a-repo` opens its repo details pane alone, with no commit pane.
- Down onto `b-dir` leaves `a-repo` open, Down onto `c-repo` opens it in its place and Up twice opens `a-repo` again, so the directory browser pane kept the keys.
- With the repo details pane active, Down opens the commit pane, Down again the changes pane in its place and Up the commit pane again.
- With the commit pane active, Down opens the newest commit's details and Down again the next commit's.
- With the commit details pane active, Down opens the selected file's diff, Up the "Commit details" pane and Down the diff again.
- Back in the repo details pane, Down opens the changes pane and closes the commit pane and the panes to its right.
- With the changes pane active, Down opens the first unstaged file's diff and Down again the next one's.
- Back in the repo details pane, Down opens the Branches pane alone in place of the changes pane, Down again the tag pane for `v1.0` and Up the Branches pane again.
- With the Branches pane active, Down opens the `main` branch's branch pane.
- With the branch pane active, Down opens the newest commit's details.

Each check after a move is made by the next move: had the pane that opened become active, the next Up or Down would have moved through it instead.

It browses only its own temporary directory, so it runs in parallel with every other test.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk pane-follows-keys
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
