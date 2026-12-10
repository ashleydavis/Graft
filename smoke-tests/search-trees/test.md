# search-trees/test.sh

Smoke test of the search of the trees drawn with the tree view: the directory browser pane's tree and the Tree view page's sample project. It makes a directory of its own in its temporary directory holding `plain-dir`, `other-dir` and a test repo made with `scripts/test/create-test-repo.sh`, and keeps it in Graft's state file as the directory browsed to last, so the directory browser starts there. It starts the real app with remote control on and opens the repo explorer page from the left sidebar with no repo open, so the directory browser pane is active.

It presses Ctrl+F (Cmd+F on macOS) to show the tree's search box, types "plain" and checks the tree shows `plain-dir` but not `other-dir` or the repo, and the box shows "1 of 3". It presses Escape and checks the box hides and every directory shows again. It then clicks the tree's search button, searches for "plain" again with the same checks and clicks the box's close button, which hides the box and shows every directory again.

It then opens the Tree view page from the left sidebar, gives the sample tree the keyboard focus, presses Ctrl+F, types "zig" and checks the tree shows `git.zig` and `actions.zig` under their `backend/src/lib` row and hides `docs` and `frontend/src`, with the box counting the two matches. It presses Escape and checks every row shows again, then does the same with the search button and the box's close button.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh search-trees
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
