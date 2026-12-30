# welcome-page/test.sh

Smoke test of the welcome page. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`. It starts the real app with remote control on, so Graft starts with no repo open, and checks the app opens on the welcome page with Graft's mark, the heading "Graft", the line describing Graft and its Open repo button, with a Welcome link and a Repo explorer link in the left sidebar and a breadcrumb trail of "Welcome" alone, with no repo step. It then clicks Open repo twice, each time giving the folder picker its paths first with remote control's `pick-answer` command, through `answer_picker`, so no dialog shows. The first is no folder, a cancelled picker, which leaves Graft on the welcome page with no repo open. The second is the test repo, opened through `open_repo_with_button`, which opens the repo explorer page. It opens the commit pane with the repo details pane's Commits link, through `open_commit_pane`, and checks it lists the repo's commits, with the repo's folder name and "Repo explorer" in the trail and the Repo explorer link in the sidebar. Last it opens the Help page from the left sidebar, clicks the sidebar's Welcome link and checks the welcome page shows with a trail of "Welcome" alone, with no repo step while the repo is open. It then opens the About page, checks its trail has the repo step again, goes back with the Welcome link and checks the same.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk welcome-page
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
