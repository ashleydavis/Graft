# file-list-views/test.sh

Smoke test of the file list views. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, commits files in several directories with a run of single-child directories (`src`, then `lib`) and a file at the top of the repo, and changes the working tree with a modified file and a new file in a new directory. It starts the real app with remote control on, on the state file of its own, and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`.

In the commit details pane it checks the commit's files show as the tree first, with the run of `src` and `lib` as one row and each file's row showing its name alone. It presses T and checks the files move to full paths, one per row, with the view saved in Graft's state file, presses T again and checks they move to columns of file name and directory, the name first and the directory after it.

It opens the changes pane and checks it shows the one view, clicks the pane's Config button and picks the tree in its config drop-down, checks the directory rows draw again, then presses T and checks the lists move on to full paths. It restarts the app with `restart_app_on_start_page` and checks the changes pane starts at the last saved view.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh file-list-views
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
