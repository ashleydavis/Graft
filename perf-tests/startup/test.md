# startup/test.sh

Performance test of Graft's startup. For each run it starts Graft fresh and measures the time from Graft's process starting until the welcome page, the page Graft starts on, is on the page (the `welcome:shown` mark). It runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with no repo size, because it opens no repo.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh startup
```

## Arguments

It takes no arguments. `run.sh` gives it what `../lib/perf.sh` reads through the environment.
