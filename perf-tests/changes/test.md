# changes/test.sh

Performance test of the changes pane, on the small, medium and large performance test repos. The runs work on a clone of the generated repo, made with `git clone --local`, which hardlinks the repo's objects, with `CHANGED_FILE_COUNT` (5000) of its files changed in the working tree, or every file under `src/` when the repo has fewer, which the small repo does with its 10 files; the run prints how many files it changed for each repo size. The clone is reset with `git reset` before every run, so the file the run stages is unstaged again and every run measures the same stage. The generated repo is left alone. For each run it starts Graft fresh, opens the clone with the welcome page's Open repo button and clicks the repo details pane's Changes link. It measures:

- `changes-pane:lists-shown`: from clicking the Changes link (the `repo-details:changes-clicked` mark) until both lists show the changes they read.
- `changes-pane:lists-updated`: from clicking the first file's stage button (the `changes-pane:stage-clicked` mark) until both lists show the staged file, after the pane reads the changes again.

For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh changes
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
