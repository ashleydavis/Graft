# left-sidebar/test.sh

Smoke test of the left sidebar. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh` and starts the real app with remote control on. It opens the repo with the welcome page's Open repo button, through `open_repo_with_button`, so the repo explorer page has a repo to read, and checks the left sidebar starts expanded, 260 pixels wide, with the names of its Welcome, Repo explorer, Help and About links showing, and with no Tree view link. It follows each link, then minimises the sidebar with the top bar's menu button and checks the names are gone while the links stay, the sidebar is 47 pixels wide and each link is a 30 pixel square with 8 pixels on each side. It follows each link again while the sidebar is minimised, then expands it with the same button and checks the names show again and the sidebar is back at 260 pixels.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk left-sidebar
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
