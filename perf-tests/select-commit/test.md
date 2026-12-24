# select-commit/test.sh

Performance test of selecting a commit, on the small, medium and large performance test repos. For each run it starts Graft fresh, opens the repo with the welcome page's Open repo button, opens the commit pane with the repo details pane's Commits link and clicks the newest commit's row, which git reads as the repo's HEAD. It measures:

- `commit-details:files-shown`: from clicking the commit's row (the `commit-list:commit-clicked` mark) until the commit details pane lists the commit's files.
- `file-pane:diff-shown`: from clicking the first file the commit changed (the `commit-details:file-clicked` mark) until the file pane shows its diff.

The run reads the newest commit's hash and the first file it changed with git before the runs start, so it knows the data-ids of the row and the file to click; Graft lists the files in the order git diff-tree writes them. For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops. It only reads the repos, so it opens the generated repos themselves.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh select-commit
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
