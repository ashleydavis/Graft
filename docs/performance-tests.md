# Performance tests

Graft's performance tests run on generated test repos at small, medium and large sizes, so they measure Graft on the same repos on every machine and every run.

## Performance test repos

```bash
./scripts/test/generate-perf-test-repos.sh all
```

Generates the small, medium and large performance test repos into the project's `tmp/perf-test-repos/`, with the same commits and hashes on every run. `scripts/test/generate-perf-test-repos.md` gives the size of each repo and the large repo's deep directory, wide directory, binary files and big diffs.

## Running the performance tests

```bash
bun run test:perf
./perf-tests/run.sh startup
```

`bun run test:perf` runs every scenario in `perf-tests/` and prints the results at a glance. `./perf-tests/run.sh <scenario>` runs one. They run on Linux only, because Graft's start time is read from `/proc`. They generate the performance test repos first when they are missing, build Graft and start it afresh for every run. Each scenario runs once to warm up, then `PERF_RUN_COUNT` times (set in `perf-tests/lib/perf.sh`), and reports the median and the 95th percentile (nearest rank) of each timing, with the warm-up run as the cold start. They take several minutes, so they run on their own, outside the pre-commit hook. `perf-tests/run.md` gives the details.

## How Graft is timed

Only in test mode, which `--remote-control` turns on, does Graft record performance marks named `<feature>:<step>` with the web view's `performance.mark`, through `frontend/src/lib/perf-marks.ts`. The `perf-marks` remote control command returns the marks recorded since the last call, each with its time in milliseconds since the Unix epoch, and clears them. A timing runs from one mark to another, or from Graft's process starting to a mark, and is named after the mark it ends at. The shell never times anything itself, because the smoke tests' `wait_for_*` helpers poll and would mostly measure the polling.

To add a scenario, record the marks it needs with `recordPerfMark`, then add a directory to `perf-tests/` with a `test.sh` that sources `../lib/perf.sh` and a `test.md`. `perf-tests/lib/perf.md` gives the functions a scenario uses.

## Results

Each run of the performance tests appends one JSON line to `perf-tests/results.jsonl` for each scenario and repo size:

```json
{"time":"2026-11-25T09:00:00Z","commit":"<commit hash>","machine":"<machine id>","where":"<machine id or workflow name>","scenario":"<scenario>","repoSize":"large","timings":{"<feature>:<step>":{"medianMs":480,"p95Ms":520,"coldMs":950}}}
```

- `time`: when the run finished, in UTC.
- `commit`: the commit checked out when the run was made.
- `machine`: the id of the machine the run was made on, printed by `scripts/test/perf-machine-id.sh`. It is a hash of the machine's systemd machine id rather than its host name, because this file is committed and a host name can hold a person's name.
- `where`: the name the run's budgets are kept under: the machine id locally and the workflow's name in CI.
- `repoSize`: `small`, `medium` or `large`. A scenario that opens no repo leaves it out.
- `timings`: one entry per timing, named after the mark it ends at, holding the median, the 95th percentile and the cold start in milliseconds.

`perf-tests/budgets.json` holds one object keyed by `where`, then by scenario, then by repo size (`none` for a scenario that opens no repo), then by timing, each a budget in milliseconds:

```json
{"<machine id or workflow name>":{"startup":{"none":{"welcome:shown":500}}}}
```

## Seeing the results at a glance

```bash
./scripts/test/show-perf-results.sh "$(./scripts/test/perf-machine-id.sh)"
```

`bun run test:perf` prints this at the end of every run. For the latest run of each scenario and repo size on this machine, it prints each timing's median and one note: over budget, slower than the last run, no budget or ok. A line at the top counts the timings over budget or slower. Give a workflow's name and a results file downloaded from its run to see a release workflow's results. `scripts/test/show-perf-results.md` gives the arguments and each note.
