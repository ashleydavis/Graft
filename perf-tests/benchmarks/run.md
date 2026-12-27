# run.sh

Runs the benchmarks of the slow backend operations: `bun run bench` runs it.

It generates the large performance test repo into the project's `tmp/perf-test-repos/` with `scripts/test/generate-perf-test-repos.sh` when it is missing, then captures the git output the benchmarks parse into the project's `tmp/bench-captures/`: one page of the large repo's log, its whole log and the `git status` of a local clone of the large repo with `CHANGED_FILE_COUNT` files changed, each with the arguments Graft's wrappers run git with. Capturing the output before the timing starts is what makes the benchmarks time Graft's code and not git.

The directory listing benchmark reads no capture: it is given the large repo's wide directory, which holds `WIDE_DIRECTORY_ENTRY_COUNT` subdirectories, and times Graft's directory reader on it. A wide directory holding no subdirectories fails the run, because a repo made by an older version of the generator would be timed on the wrong thing.

It then builds the benchmark program with `zig build bench -Doptimize=ReleaseSafe`, the release mode the app ships in, and runs it. The program runs each benchmark once to warm up, then `measured_run_count` times (set in `backend/src/benchmarks/bench-stats.zig`), prints each benchmark's median and 95th percentile and appends one results line per benchmark to `perf-tests/results.jsonl`, in the same form as the performance tests' lines, with the run's time, the commit checked out and the machine's id. See [performance-tests.md](../../docs/performance-tests.md) for the results file and how to add a benchmark.

When the program has run, it trims the results file with `bun perf-tests/lib/check-results.ts trim`, which keeps the newest lines each where, scenario and repo size holds and drops the older ones. [performance-tests.md](../../docs/performance-tests.md) describes how the results file is kept bounded.

## How it is invoked

```bash
bun run bench
./perf-tests/benchmarks/run.sh
```

## Arguments

It takes no arguments; an argument prints the usage and exits with 2. It exits with 0 when the benchmarks ran, and with 1 when the repo could not be generated, the captures could not be made, the build failed, the program failed or the results file could not be trimmed.