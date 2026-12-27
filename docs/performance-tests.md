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

## CI and release workflows

The CI workflow and the Linux release workflow each run the performance tests on every push. In the CI workflow the tests run alongside the other jobs. In the Linux release workflow they run after its smoke tests and its release job waits on them, so a median over its budget publishes no release. The tests run on Linux only, so these are the workflows that run them; the macOS and Windows release workflows have none.

Each job caches the generated test repos with `actions/cache`, keyed on the runner's OS and architecture and the hash of `scripts/test/generate-perf-test-repos.sh`, so the large repo is made again only when the generator changes: on a cache miss the run generates them and the cache saves them, and on a hit the run finds the generator's hash beside the restored repos and skips making them.

A CI run writes its results to its own results file under the project's `tmp/` rather than to the committed `perf-tests/results.jsonl`, and uploads that file as an artifact of the run, even when a test fails: `graft-perf-test-results-ci` from the CI workflow and `graft-perf-test-results-linux` from the Linux release workflow. The artifact is on the run's page, under Artifacts. The run's lines record the workflow's name in `where` (`CI` and `Release Linux`), so their budgets are read under the workflow's name (see "Budgets" below). The 10% slowdown warning is checked locally only, because a CI run has no earlier result of its own to compare with.

Each workflow writes the results of its run into the run's step summary, in a collapsible block, with `scripts/test/show-perf-results.sh`: for the latest run of each scenario and repo size, each timing's median and its note (over budget, slower than the last run, no budget or ok). The block starts open when the tests did not pass, so a failure shows without a click.

To set a workflow's budgets from its first runs: download the run's results artifact, read the medians in its lines or print them with `./scripts/test/show-perf-results.sh "<workflow name>" <results file>`, take the budget each check prints (125% of the timing's median), have the developer approve them, then add them to `perf-tests/budgets.json` under the workflow's name and commit. A scenario with no budget for the workflow passes and records its result, so the first run never fails for lack of a budget.

## Benchmarks of the slow backend operations

```bash
bun run bench
```

Runs the benchmarks that time Graft's slow backend operations on their own, away from the app: parsing `git log` output on one page of the large repo's log and on its whole log, parsing `git status` output for a copy of the large repo with `CHANGED_FILE_COUNT` files changed (set in `perf-tests/benchmarks/run.sh`) and reading the directories inside the large repo's wide directory, which holds `WIDE_DIRECTORY_ENTRY_COUNT` subdirectories. `perf-tests/benchmarks/run.sh` generates the large repo first when it is missing, captures the git output each benchmark parses into the project's `tmp/bench-captures/` before the timing starts, so the benchmarks time Graft's code and not git, passes the wide directory to the program as the directory it lists, builds the benchmark program in release mode with its own build step (`zig build bench`, so the unit test run does not pick the benchmarks up) and runs it. Each benchmark runs once to warm up, then `measured_run_count` times (set in `backend/src/benchmarks/bench-stats.zig`), and reports the median and the 95th percentile (nearest rank) as the performance tests do. It appends one results line per benchmark to `perf-tests/results.jsonl` in the same form as the performance tests' lines and prints the medians. The benchmarks are not part of the pre-commit hook or `bun run test:zig`.

To add a benchmark, add its timing function to `backend/src/benchmarks/bench-stats.zig` with a unit test for it, run it from `backend/src/bench.zig` on captured output, and capture that output in `perf-tests/benchmarks/run.sh`.

## How Graft is timed

Only in test mode, which `--remote-control` turns on, does Graft record performance marks named `<feature>:<step>` with the web view's `performance.mark`, through `frontend/src/lib/perf-marks.ts`. The `perf-marks` remote control command returns the marks recorded since the last call, each with its time in milliseconds since the Unix epoch, and clears them. A timing runs from one mark to another, or from Graft's process starting to a mark, and is named after the mark it ends at. The shell never times anything itself, because the smoke tests' `wait_for_*` helpers poll and would mostly measure the polling.

Also in test mode the backend records, for each message it handles and each task it runs, how long its handler ran and the total time its `git` commands ran, in whole milliseconds, under the message's name or the task's type. The backend sends each record to the frontend as an event of the app's own, `frontend/src/lib/backend-timings.ts` keeps them, and the `perf-marks` command returns them with the marks. A scenario gathers them with `record_backend_timings`, and the results module sums the records of the measured runs into the results line's `backendTimings` field: the median and the 95th percentile of the run time and of the `git` time for each name.

To add a scenario, record the marks it needs with `recordPerfMark`, then add a directory to `perf-tests/` with a `test.sh` that sources `../lib/perf.sh` and a `test.md`. `perf-tests/lib/perf.md` gives the functions a scenario uses.

## The whole commit list has loaded

Graft reads commits a page at a time as the commit list scrolls, so "the whole list has loaded" means the commit pane has read and drawn every page of the commit list, ending at the page that reaches the first commit of every branch's history, so the list shows its end of list row. A scenario measures the real whole-list load on the small repo, whose 10 commits fit one page, by scrolling the commit list to its end with `wait_for_mark_while_scrolling` until the `commit-list:all-loaded` mark arrives. The medium repo's 10,000 commits take 200 pages to read at `COMMIT_PAGE_SIZE` and the large repo's 100,000 take 2,000, and reading every page takes far longer than a user would ever wait, over two minutes for the medium repo (measured 2026-12-24), and longer than a run should take, so those two scenarios measure the loading of a fixed number of pages instead: `SCROLL_TO_LOAD_PAGE_COUNT` pages, timed from the mark that starts the opening to the `commit-list:page-loaded` mark of that many pages. The developer approves this definition and the page count, as they approve the budgets.

## Long tasks

Every scenario reports the number of tasks that blocked the UI thread for longer than 50 ms during its last run, in the results line's `longTasks`. Graft counts them in test mode, through the `long-tasks` remote control command, which returns the count and the method and clears the count. The count comes from a PerformanceObserver of the `longtask` entry type where the web view supports one, and from a timer that measures its own lateness where it does not: a gap between two of the timer's ticks longer than its interval plus 50 ms means a task blocked the UI thread for about that long, and counts as one. MDN reports the `longtask` entry type as having limited availability, not Baseline ([PerformanceLongTaskTiming](https://developer.mozilla.org/en-US/docs/Web/API/PerformanceLongTaskTiming)), so the system web views do not all support it: the counter checks the web view at run time and picks the method, and every run prints the method it used, so the record shows what each platform did. The performance tests run on WebKitGTK, whose method their logs record.

## Results

A run on a machine appends one JSON line to `perf-tests/results.jsonl` for each scenario and repo size; a CI run appends its lines to its own results file under `tmp/` and uploads them as its artifact (see "CI and release workflows" above):

```json
{"time":"2026-11-25T09:00:00.000Z","commit":"<commit hash>","machine":"<machine id>","where":"<machine id or workflow name>","scenario":"<scenario>","repoSize":"large","timings":{"<feature>:<step>":{"medianMs":480,"p95Ms":520,"coldMs":950}},"backendTimings":{"commits":{"runMs":{"medianMs":12,"p95Ms":20},"gitMs":{"medianMs":8,"p95Ms":15}}},"resources":{"peakMemoryKb":500000,"cpuMs":1200,"fileWatchers":12},"idleMemoryKb":250000,"longTasks":12}
```

- `time`: when the run finished, in UTC.
- `commit`: the commit checked out when the run was made.
- `machine`: the id of the machine the run was made on, printed by `scripts/test/perf-machine-id.sh`. It is a hash of the machine's systemd machine id rather than its host name, because this file is committed and a host name can hold a person's name.
- `where`: the name the run's budgets are kept under: the machine id locally and the workflow's name in CI.
- `repoSize`: `small`, `medium` or `large`. A scenario that opens no repo leaves it out.
- `timings`: one entry per timing, named after the mark it ends at, holding the median, the 95th percentile (nearest rank: the value at rank ceil(n * 0.95) of the sorted measured runs) and the cold start in milliseconds.
- `backendTimings`: one entry per message name and task type the runs recorded, holding the median and the 95th percentile (nearest rank) of the handler's run time and of the `git` commands' time over the measured runs, in milliseconds. A scenario whose runs recorded no backend timing leaves it out.
- `resources`: the resources the last run's Graft processes used, on Linux only (see "Resources" below).
- `idleMemoryKb`: the memory in use once Graft was idle after the last run, which only the startup scenario records (see "Startup" below).
- `longTasks`: how many tasks blocked the UI thread for longer than 50 ms during the last run (see "Long tasks" below). A line recorded before the field was kept has none.

## How the results file stays bounded

Every run appends one line per scenario and repo size to a file that is committed, so `perf-tests/run.sh` and `perf-tests/benchmarks/run.sh` each trim the file once the run has appended its lines, with `bun perf-tests/lib/check-results.ts trim --results-file perf-tests/results.jsonl`. The trim keeps the newest lines each where, scenario and repo size holds, up to the cap `RESULT_LINES_PER_GROUP` in `perf-tests/lib/results.ts` sets. It drops the older ones. It writes back the text of the lines it keeps exactly as it read them, so trimming a file changes only the lines the cap drops.

Keeping the newest lines of each group is what the file's readers need. `scripts/test/show-perf-results.sh` shows the latest line of each scenario and repo size for one where and the line before it as the last run. The budget check compares the latest median with the previous line recorded under the same where. Each where is capped on its own, so a machine that runs often cannot push another machine's or a workflow's history out of the file.

## Resources

On Linux, each scenario records the resources its last run's Graft and web view processes used, summed over the processes: the peak memory (`VmHWM` in `/proc/<pid>/status`), the CPU time (`utime` plus `stime` in `/proc/<pid>/stat`, turned into milliseconds with the clock tick rate) and the file watchers (the inotify watch entries under `/proc/<pid>/fdinfo`). Other platforms leave them out of the results line, because only Linux has `/proc`.

## Startup

The startup scenario measures the time from Graft's process starting until the splash shows (`splash:shown`), until the welcome page is on the page (`welcome:shown`) and until the welcome page is usable, its Open repo button drawn and the splash gone (`welcome:usable`). After the last run it waits the idle period, 5 seconds (`PERF_IDLE_SECONDS` in `perf-tests/lib/perf.sh`), long enough for the work that follows the start to settle, then reads the memory the run's Graft processes hold once idle (`VmRSS` in `/proc/<pid>/status`) for the results line's `idleMemoryKb`.

## Scroll smoothness

Scroll smoothness is measured from the gaps between `requestAnimationFrame` callbacks: `frontend/src/lib/scroll-frames.ts` records the gaps over a period and returns them with the number of dropped frames, a dropped frame being a gap longer than 1.5 frames at the display's refresh rate. The web view has no API for the display's refresh rate, so the helper estimates the frame period as the middle gap of the measured ones: with frames mostly on time the middle gap is the refresh period.

The scroll smoothness scenario drives the scroll with the `measure-scroll` remote control command: it scrolls a named element a named distance over a named duration, recording the frames the whole time, and returns the frame times, the number of dropped frames and how far the element scrolled. The scenario names the distance and the speed the scroll runs at as its constants. The command records the `scroll:started` and `scroll:measured` marks, so the run also times the scroll from its first frame to its last.

## Budgets

`perf-tests/budgets.json` holds one object keyed by `where`, then by scenario, then by repo size (`none` for a scenario that opens no repo), then by timing, each a budget in milliseconds:

```json
{"<machine id or workflow name>":{"startup":{"none":{"welcome:shown":500}}}}
```

A median over its budget fails the run with a non-zero exit, naming the scenario, the repo size, the timing, the median and the budget. A timing with no budget for where it runs records its result, passes and prints the budget it would get: 125% of its median, for the developer to approve. A new budget is set at that 125% of the first measured median and changes only with the developer's approval. Run locally, a median more than 10% slower than the last line in `results.jsonl` from the same machine prints a warning and does not fail; in CI the check is skipped, because CI has no earlier result of its own to compare with.

## Seeing the results at a glance

```bash
./scripts/test/show-perf-results.sh "$(./scripts/test/perf-machine-id.sh)"
```

`bun run test:perf` prints this at the end of every run. For the latest run of each scenario and repo size on this machine, it prints each timing's median and one note: over budget, slower than the last run, no budget or ok. A line at the top counts the timings over budget or slower. Give a workflow's name and a results file downloaded from its run to see a CI workflow's results. The CI and Linux release workflows write this report into their runs' step summaries (see "CI and release workflows" above). `scripts/test/show-perf-results.md` gives the arguments and each note.
