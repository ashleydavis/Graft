# startup/test.sh

Performance test of Graft's startup. For each run it starts Graft fresh and measures, from Graft's process starting, the time until:

- `splash:shown`: the splash overlay is in the page.
- `welcome:shown`: the welcome page, the page Graft starts on, is on the page.
- `welcome:usable`: the welcome page's Open repo button is drawn and the splash is gone.

After the last run it waits the idle period (`PERF_IDLE_SECONDS` in `../lib/perf.sh`), reads the memory the run's Graft processes hold once idle, reads the run's resources and the number of tasks that blocked the UI thread for longer than 50 ms, before the app stops. It runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with no repo size, because it opens no repo.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh startup
```

## Arguments

It takes no arguments. `run.sh` gives it what `../lib/perf.sh` reads through the environment.
