# run.sh

Runs Graft's performance tests on Linux and prints the results at a glance. `bun run test:perf` runs it for every scenario.

It generates the performance test repos into the project's `tmp/perf-test-repos/` with `scripts/test/generate-perf-test-repos.sh` when they are missing or were made by another version of the generator (it keeps the generator's sha256 beside them in `generator.sha256`). It builds Graft for Linux once, then runs each directory here that holds a `test.sh`, one after another, each with a temporary directory of its own and a timeout of `PERF_SCENARIO_TIMEOUT_SECONDS`. Each scenario appends its results lines to the results file: `perf-tests/results.jsonl` on a machine, or `tmp/perf-test-results/results.jsonl` on GitHub Actions, whose job uploads that file as its artifact, so a CI run's results never join the committed file. When every scenario passed, it checks the results against the budgets with `lib/check-results.ts`: a median over its budget fails the run, a timing with no budget prints the budget 125% of its median would set, and a median more than 10% slower than the last run's prints a warning (left out in CI, which has no earlier result of its own). Then it trims the results file with `lib/check-results.ts trim`, which keeps the newest lines each where, scenario and repo size holds and drops the older ones, so the committed file stops growing. [performance-tests.md](../docs/performance-tests.md) describes how the results file is kept bounded. The results module keeps the run's results and budgets under the workflow's name in CI and under this machine's id elsewhere. At the end it prints the results for this machine, or for the workflow on CI, with `scripts/test/show-perf-results.sh`, and checks no process it started is still running.

Graft's start time is read from `/proc`, so it runs on Linux only and exits with 2 elsewhere. It runs its commands, including the results module, with `bun`, which mise puts on the PATH (see `docs/setup.md`).

## How it is invoked

```bash
bun run test:perf
./perf-tests/run.sh all
./perf-tests/run.sh startup
```

With no argument it prints its usage and exits with 2.

## Arguments

- `all` or a scenario name: `all` runs every scenario. A scenario name, the name of its directory here, runs that scenario alone. An unknown name prints the usage and exits with 2.

It exits with 0 when every scenario passed, and with 1 when one failed, the repos or Graft could not be built, the results file could not be trimmed, a process it started was left running or could not be stopped, or the results at a glance could not be printed. A failed assertion, which is a bug in the script, prints a message that starts with `Assertion failed in run.sh` and exits with 3.
