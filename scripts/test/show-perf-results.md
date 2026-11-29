# test/show-perf-results.sh

Prints the latest performance test results for one machine or workflow in a few short lines, so the developer sees Graft's performance at a glance. `bun run test:perf` runs it at the end of every run.

It reads the results lines the performance tests append to `perf-tests/results.jsonl` and the budgets in `perf-tests/budgets.json`, laid out as `docs/performance-tests.md` describes. For each scenario and repo size it takes the latest results line recorded under the machine id or workflow given, and the line before it as the last run.

## What it prints

```
Graft performance on 3f9c2a7d51e0
Latest run: commit d2ff0f1 at 2026-11-29T08:55:33Z

Nothing is over budget or slower than the last run.
7 of 7 timings have no budget.

open-repo, small repo
  repo details shown          28 ms   no budget
  commit list rows shown      43 ms   no budget

open-repo, medium repo
  repo details shown          25 ms   no budget
  commit list rows shown      49 ms   no budget

open-repo, large repo
  repo details shown          26 ms   no budget
  commit list rows shown      48 ms   no budget

startup
  welcome shown              638 ms   no budget

Each time is the median of the measured runs.
```

- A heading with the machine id or workflow and the commit and time of the latest run.
- A line counting the timings over budget and slower than the last run, and a line counting the timings with no budget when any have none.
- For each scenario and repo size, each timing's median and a note.

A timing's note is the first of these that holds:

- `OVER BUDGET (budget <n> ms)`: the median is over its budget.
- `SLOWER: <n>% slower than the last run`: the median is more than `SLOWER_RATIO`, a constant in the script, above the last run's.
- `no budget`: the timing has no budget for this machine or workflow.
- `ok`: the median is within its budget and within the margin of the last run.

## How it is invoked

```bash
./scripts/test/show-perf-results.sh <machine-or-workflow>
./scripts/test/show-perf-results.sh <machine-or-workflow> <results-file>
./scripts/test/show-perf-results.sh <machine-or-workflow> <results-file> <budgets-file>
```

To see the results of this machine:

```bash
./scripts/test/show-perf-results.sh "$(./scripts/test/perf-machine-id.sh)"
```

With no argument it prints its usage and exits with 2.

## Arguments

- `machine-or-workflow`: the machine id the results were recorded under locally, which `scripts/test/perf-machine-id.sh` prints, or the workflow name they were recorded under in CI.
- `results-file` (optional): the results file to read, such as one downloaded from a release workflow's artifacts. Defaults to `perf-tests/results.jsonl`.
- `budgets-file` (optional): the budgets file to read. Defaults to `perf-tests/budgets.json`.

It exits with 0 when it prints the report, whatever the notes say. It exits with 1 when a file is missing, when the budgets file holds no JSON object, when a results line lacks a field the report reads (`time`, `commit`, `where`, `scenario` or `timings`) or when the results hold no line for the machine id or workflow given. It exits with 2 when given no arguments, more than three or an empty machine id or workflow name. A failed assertion, which is a bug in the script, prints a message that starts with `Assertion failed in show-perf-results.sh` and exits with 3, or with 1 when the assertion is in the jq program.
