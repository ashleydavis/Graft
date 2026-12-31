# page-links/test.sh

Smoke test of the links between the About page and the repo explorer page, which shows the router works. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on, on the welcome page. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, so the repo explorer page has a repo to read, then follows the left sidebar's "Repo explorer" link to the repo explorer page, its "About" link to the About page and its "Repo explorer" link back again. It checks that each page shows and that the breadcrumb trail's page step is the page's: "Local" on the repo explorer page and "About" on the About page. It then starts the app again, which opens with no repo, and presses Ctrl+1 (Cmd+1 on macOS) to open the repo explorer page, which shows only the directory browser pane. Before the first start it writes a directory of its own, `browse`, into Graft's state file as the directory browsed to last, so the directory browser pane lists only names the test made. With a repo open and with none, it fails when the repo explorer page's own text holds "Repo explorer" or "About", because the breadcrumb trail names its panes.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk page-links
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
