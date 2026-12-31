# branches/test.sh

Performance test of the Branches pane, on the small, medium and large performance test repos. The generated repos have one branch each, so the runs work on a local clone of the repo with a branch added at each of its newest commits, up to `ADDED_BRANCH_COUNT`. The run prints how many it added. For each run it starts Graft fresh, opens the clone with the welcome page's Open repo button, waits until the Branches link shows the number of branches, clicks the link and then clicks the branch at the newest commit, `perf/1`. It measures:

- `branches-pane:rows-shown`: from clicking the Branches link (the `repo-details:branches-clicked` mark) until the Branches pane shows its rows.
- `commit-list:rows-shown`: from clicking the branch (the `branches-pane:item-clicked` mark) until the branch pane shows the branch's first commits.

Graft reads the branches as the repo opens, before the link is clicked. How long that read takes is in the results line's `backendTimings`, under `branches`. For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh branches
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
