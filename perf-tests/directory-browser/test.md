# directory-browser/test.sh

Performance test of the directory listing, on the large performance test repo. Graft is kept in the large repo, in its state file as the directory browsed to last, so the directory browser pane opens on it. For each run it starts Graft fresh, opens the repo explorer page and opens the repo's wide directory in the tree. It measures:

- `directory-browser:rows-shown`: from the directory browser pane being on the page (the `directory-browser:pane-shown` mark) until the directories inside the directory being looked at show. It covers reading the state file, the list directory task and drawing the tree.
- `directory-browser:directory-rows-shown`: from opening the wide directory in the tree (the `directory-browser:directory-opened` mark) until the directories inside it show. The wide directory holds `WIDE_DIRECTORY_ENTRY_COUNT` (5000) subdirectories, so this is the listing of a directory with thousands of entries.

Every mark is recorded by the directory browser pane in test mode only, so the shell times nothing. It runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with the large repo size. After the last run it reads the run's resources before the app stops.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh directory-browser
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.