# lib/perf.sh

What every performance test scenario uses. Each scenario's `test.sh` sources it. It sources the smoke tests' `smoke-tests/lib/common.sh`, so a scenario drives Graft with the same helpers as a smoke test (such as `click`, `answer_picker` and `wait_for_element`), and it defines functions only.

Graft times everything itself: in test mode it records performance marks named `<feature>:<step>`, and the `perf-marks` remote control command returns the marks recorded since the last call with their times in milliseconds since the Unix epoch. The shell never times anything, because the `wait_for_*` helpers poll and would mostly measure the polling. The one time the shell reads is when Graft's process started, from `/proc`.

A scenario runs once to warm up (run 0), then `PERF_RUN_COUNT` times. For each run it starts Graft fresh with `start_measured_app`, which sets `PERF_APP_START_MS` to when Graft's process started, so the time the virtual display takes to start is left out. It waits for each mark with `wait_for_mark`, which fails after `PERF_MARK_WAIT_TENTHS` tenths of a second, records each timing with `record_timing` and stops Graft with `stop_measured_app`. Then `write_results_line` appends the scenario's results line to `perf-tests/results.jsonl`, once per repo size, with each timing's warm-up run as its cold start and the median and the 95th percentile (nearest rank) of the measured runs. The comment above each function in `perf.sh` gives its arguments.

## How it is invoked

A scenario sources it:

```bash
source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"
```

## Arguments

It takes no arguments. `perf-tests/run.sh` gives it the repos' directory (`PERF_REPOS_DIR`), the results file (`PERF_RESULTS_FILE`), the commit (`PERF_COMMIT`), the machine's id (`PERF_MACHINE`) and what `common.sh` needs through the environment.
