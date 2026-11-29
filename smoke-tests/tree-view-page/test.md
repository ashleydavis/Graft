# tree-view-page/test.sh

Smoke test of the Tree view page and the tree view it shows. It starts the real app with remote control on, waits for the welcome page Graft starts on and opens the Tree view page with the left sidebar's Tree view link. The heading "Tree view", the line under it and the trail's "Tree view" step show. The sample project's tree shows with every directory open and its runs of single directories merged into one row each ("backend/src/lib" and "frontend/src"). It clicks the docs directory's toggle and checks the directory closes and opens again, then clicks Collapse all and Expand all and checks every directory closes and opens. It sends the tree keys to the tree with the frontend's `key-down` test command, as keys pressed while the tree has the keyboard focus, and checks the tree took each one: Down, Down and Up select backend/src/lib, F focuses the tree on it with its path in the bar, U goes to the directory above each time (backend/src, then backend, then the top of the tree), E closes the selected directory and Space opens it, and A collapses every directory and then expands them all. Last, it sends Ctrl+A and checks the tree stays open, because a tree key held with Ctrl leaves the tree as it was.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh tree-view-page
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
