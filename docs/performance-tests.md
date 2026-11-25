# Performance tests

Graft's performance tests run on generated test repos at small, medium and large sizes, so they measure Graft on the same repos on every machine and every run.

## Performance test repos

```bash
./scripts/test/generate-perf-test-repos.sh all
```

Generates the small, medium and large performance test repos into the project's `tmp/perf-test-repos/`, with the same commits and hashes on every run. `scripts/test/generate-perf-test-repos.md` gives the size of each repo and the large repo's deep directory, wide directory, binary files and big diffs.

## Results

Each run of the performance tests appends one JSON line to `perf-tests/results.jsonl` for each scenario and repo size:

```json
{"time":"2026-11-25T09:00:00Z","commit":"<commit hash>","host":"<host name>","where":"<host name or workflow name>","scenario":"<scenario>","repoSize":"large","timings":{"<feature>:<step>":{"medianMs":480,"p95Ms":520,"coldMs":950}},"resources":{"peakMemoryKb":181000,"cpuTimeMs":820,"fileWatcherCount":3}}
```

- `time`: when the run finished, in UTC.
- `commit`: the commit the run measured.
- `host`: the machine's host name.
- `where`: the name the run's budgets are kept under: the host name locally and the workflow's name in CI.
- `repoSize`: `small`, `medium` or `large`. A scenario that opens no repo leaves it out.
- `timings`: one entry per timing, named after the mark it ends at, holding the median, the 95th percentile and the cold start in milliseconds.
- `resources`: one number per resource the run records, with its unit at the end of its name.

`perf-tests/budgets.json` holds one object keyed by `where`, then by scenario, then by repo size (`none` for a scenario that opens no repo), then by timing, each a budget in milliseconds:

```json
{"<host name or workflow name>":{"startup":{"none":{"startup:welcome-usable":500}}}}
```

## Seeing the results at a glance

```bash
./scripts/test/show-perf-results.sh "$(hostname)"
```

Prints the latest run of each scenario and repo size for this machine as tables, with each timing beside its budget and its previous run, and the timings over budget or slower than before at the top. Give a workflow's name and the results file downloaded from its run to see a release workflow's results. `scripts/test/show-perf-results.md` gives the arguments and each status.
