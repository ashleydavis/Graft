# lib/perf.sh

What every performance test scenario uses. Each scenario's `test.sh` sources it. It sources the smoke tests' `smoke-tests/lib/common.sh`, so a scenario drives Graft with the same helpers as a smoke test (such as `click`, `answer_picker` and `wait_for_element`), and it defines functions only.

Graft times everything itself: in test mode it records performance marks named `<feature>:<step>`, and the backend records, for each message and each task, how long its handler ran and how long its `git` commands ran. The `perf-marks` remote control command returns the marks recorded since the last call with their times in milliseconds since the Unix epoch, and the backend timings recorded since the last call, and clears both. The shell never times anything, because the `wait_for_*` helpers poll and would mostly measure the polling. The one time the shell reads is when Graft's process started, from `/proc`.

A scenario runs once to warm up (run 0), then `PERF_RUN_COUNT` times. For each run it starts Graft fresh with `start_measured_app`, which sets `PERF_APP_START_MS` to when Graft's process started, so the time the virtual display takes to start is left out. It waits for each mark with `wait_for_mark`, which fails after `PERF_MARK_WAIT_TENTHS` tenths of a second, records each timing with `record_timing`, records the run's backend timings with `record_backend_timings` (which takes whatever the backend recorded and has not been asked for yet, and writes each one with its run number) and stops Graft with `stop_measured_app`. A scenario that loads the commit list a page at a time as the list scrolls waits with `wait_for_mark_while_scrolling`, which scrolls the list to its end over and over until a mark has been recorded a given number of times and prints the time of that recording. A scenario that performs the same action twice in one run drops the marks between the two with `drop_marks`, so a mark of the same name recorded twice reads as the second one. A scenario presses a key on an element with `send_key_down`, which dispatches the keydown event and prints what the page did with it.

Before the last run's app stops, a scenario reads the run's resources with `record_run_resources` (the peak memory, the CPU time and the file watchers, summed over the run's Graft and web view processes, read from `/proc`, which only Linux has) and the number of tasks that blocked the UI thread for longer than 50 ms with `record_long_tasks` (the long-tasks test command's count and the method the web view counted them with, printed for the run's log), and the startup scenario also waits the idle period with `wait_until_idle` and reads the idle memory with `record_idle_memory`. Then `write_results_line` appends the scenario's results line to the results file run.sh gives it (`PERF_RESULTS_FILE`: `perf-tests/results.jsonl` on a machine, and a file under the project's `tmp/` on GitHub Actions, whose job uploads it as its artifact), once per repo size, built by the results module (`check-results.ts`, whose logic is in `results.ts`) with each timing's warm-up run as its cold start, the median and the 95th percentile (nearest rank) of the measured runs, the backend timings' median and 95th percentile of the handler's run time and of the `git` commands' time for each message name and task type over the measured runs, and the resources, idle memory and long task count of the last run. The comment above each function in `perf.sh` gives its arguments.

## How it is invoked

A scenario sources it:

```bash
source "$(dirname "${BASH_SOURCE[0]}")/../lib/perf.sh"
```

## Arguments

It takes no arguments. `perf-tests/run.sh` gives it the repos' directory (`PERF_REPOS_DIR`), the results file (`PERF_RESULTS_FILE`), the commit (`PERF_COMMIT`), the machine's id (`PERF_MACHINE`) and what `common.sh` needs through the environment.
