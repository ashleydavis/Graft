# help-page/test.sh

Smoke test of the Help page. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It waits for the welcome page Graft starts on, opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, and opens the Help page with the left sidebar's Help link. The heading "Help" and the line saying what the page holds show. So do the "Pages" heading with the Welcome, Repo explorer, Help and About entries and the "Moving between pages" heading with the Left sidebar, Breadcrumb trail, File menu and Keyboard entries, each with its text. The Keyboard entry shows the Ctrl+/ key caps, names Ctrl+/ as the key that works in a text box too and names no `?`.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk help-page
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
