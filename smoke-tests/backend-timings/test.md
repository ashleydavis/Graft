# backend-timings/test.sh

Smoke test of the backend's performance timings. It creates a test repo of its own in its temporary directory with `scripts/test/create-test-repo.sh`, starts the real app with remote control on and opens the repo with the welcome page's Open repo button, through `open_repo_with_button`. It clicks the repo details pane's Commits link, which opens the commit pane and queues the commits task that reads the repo's commits with `git log`. It checks the `perf-marks` remote control command returns a backend timing for the commits task, with a whole-number run time and a whole-number git time above zero, because the task ran git.

## How it is invoked

`smoke-tests/run.sh` runs it with every other smoke test, through `bun run test:smoke`. To run it alone:

```bash
bash smoke-tests/run-desktop.sh backend-timings
```

## Arguments

It takes no arguments. `run.sh` gives it the platform, the remote control server and its own temporary directory through the environment, which `../lib/common.sh` reads.