# breadcrumb-trail/test.sh

Smoke test of the breadcrumb trail on each page. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`. It starts the real app with remote control on and no repo open, and checks the welcome page's trail is "Welcome" with no repo step. It then opens the test repo with the welcome page's Open repo button, through `open_repo_with_button`. On the About page, then on the repo explorer and Help pages, each reached with the left sidebar's links, it checks the trail starts with the repo's folder name (`repo`) inside the window and ends with the page's name, which on the repo explorer page stands for its directory browser pane and is followed by a "Repo details" step for the repo details pane. On the repo explorer page it opens the commit pane, the newest commit and its file `notes.txt`, and checks the trail gains a "Commits" step, the commit's short hash and "notes.txt", each in the window, after "Repo details". It closes the file pane and checks the file's step goes. It makes a branch `feature/x` at the newest commit, opens its branch pane from the repo details pane, then the newest commit and `notes.txt` from it, and checks the trail swaps the commit pane's steps for a "feature/x" step, then gains the commit's short hash and "notes.txt" after it, each in the window and in that order. It presses Escape three times and checks the file's, the commit's and the branch's steps go one at a time. It also makes a branch `feature/a-branch-with-a-long-name`, longer than the trail lets any other step show, opens its branch pane and checks the branch's step shows its whole name in the window, then presses Escape and checks the step goes. It opens the tag pane of `v1.0` and checks the trail gains a "v1.0" step after "Repo explorer", then closes it with its close button and checks the step goes. It then changes `notes.txt`, opens the changes pane with the Changes link and checks the trail swaps the commit pane's steps for a "Changes" step, then gains "notes.txt" when the changed file is clicked. On the Help page it checks the repo explorer's pane steps are gone. Last it opens the welcome page with the left sidebar's Welcome link and checks its trail is "Welcome" with no repo step, because the welcome page is Graft's start page, the same whichever repo is open.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh breadcrumb-trail
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.
