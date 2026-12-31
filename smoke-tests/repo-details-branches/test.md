# repo-details-branches/test.sh

Smoke test of the repo details pane's Branches link, the Branches pane and the branch pane. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, with main checked out. It makes the branch docs at main's second newest commit and the branch feature/x with a commit of its own that main does not have. It starts the real app with remote control on and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`. It presses keys through the native app as a user does and checks:

- The repo details pane shows the Branches link with a count of 3, with no Branches pane open.
- A click on the link opens the Branches pane alone, which lists docs, feature/x and main, main alone with the HEAD badge.
- Down, End, Home, Page Down, Page Up and Up each show the commits of the branch they select in the branch pane, titled "Commits" and the branch. Each next key still moves through the branches, so the Branches pane stays active. feature/x lists its own commit and docs and main leave out the commits they do not have.
- The Help pane is headed "Branches pane" and the shortcuts overlay lists the Branches pane's keys.
- Enter makes the branch pane active, where Down opens a commit, whose file opens in the file pane.
- Escape closes the file pane, the commit details pane, the branch pane and the Branches pane, one at a time.
- A click on feature/x opens its commits and makes their pane active, so Down opens its newest commit.
- Left makes the Branches pane active and scrolls the whole pane into view and Right on the handle after it makes it wider.
- The Branches pane's maximise button hides the branch pane and puts it back, its collapse button folds it into a strip that its restore button opens again and its close button closes it with the panes to its right.
- In a repo with no commits the link's count is 0 and the Branches pane shows "There are no branches."

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk repo-details-branches
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
