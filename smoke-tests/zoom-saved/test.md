# zoom-saved/test.sh

Smoke test of Graft remembering its zoom. It starts the real app with remote control on, presses Ctrl+Plus twice and waits until Graft's state file holds `zoom.level` as `1.2`. It starts Graft again on the same state file and checks the area the frontend is drawn in has the size it had two steps in. It then presses Ctrl+0, waits until the state file holds `1`, starts Graft again and checks it starts at the actual size.

## How it is invoked

`smk` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
smk zoom-saved
```

## Arguments

It takes no arguments. `../lib/common.sh` gives it the platform and its own directory, from the environment `smk` sets, and starts its remote control server.
