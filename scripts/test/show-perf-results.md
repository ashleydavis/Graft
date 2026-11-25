# test/show-perf-results.sh

Prints the latest performance test results for one host name or workflow as tables, so the developer sees Graft's performance at a glance: which timings are over budget, which are slower than the run before and which have no budget.

It reads the results lines the performance tests append to `perf-tests/results.jsonl` and the budgets in `perf-tests/budgets.json`, laid out as `docs/performance-tests.md` describes. For each scenario and repo size it takes the latest results line recorded under the host name or workflow given, and the line before it as the previous run.

## What it prints

- A heading with the commit and time of the latest run.
- A count of the timings in each status.
- A timings table, problems first: each timing's median, 95th percentile, cold start, budget, median as a percentage of the budget, change in median from the previous run and status.
- A resources table: each resource's value and its change from the previous run.

A timing's status is one of:

- `OVER BUDGET`: the median is over its budget.
- `SLOWER`: the median is more than `SLOWER_RATIO`, a constant in the script, above the previous run's, the margin at which the performance tests print their warning.
- `no budget`: the timing has no budget for this host name or workflow.
- `ok`: the median is within its budget and within the margin of the previous run.

## How it is invoked

```bash
./scripts/test/show-perf-results.sh <host-or-workflow>
./scripts/test/show-perf-results.sh <host-or-workflow> <results-file>
./scripts/test/show-perf-results.sh <host-or-workflow> <results-file> <budgets-file>
```

To see the results of this machine:

```bash
./scripts/test/show-perf-results.sh "$(hostname)"
```

With no argument it prints its usage and exits with 2.

## Arguments

- `host-or-workflow`: the host name the results were recorded under locally, or the workflow name they were recorded under in CI.
- `results-file` (optional): the results file to read, such as one downloaded from a release workflow's artifacts. Defaults to `perf-tests/results.jsonl`.
- `budgets-file` (optional): the budgets file to read. Defaults to `perf-tests/budgets.json`.

It exits with 0 when it prints the report, whatever the statuses. It exits with 1 when a file is missing, when the budgets file holds no JSON object, when a results line lacks a field the report reads or when the results hold no line for the host name or workflow given. It exits with 2 when given no arguments, more than three or an empty host or workflow name. A failed assertion, which is a bug in the script, prints a message that starts with `Assertion failed in show-perf-results.sh` and exits with 3, or with 1 when the assertion is in the jq program.
