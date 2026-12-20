# open-repo/test.sh

Performance test of opening a repo, on the small, medium and large performance test repos. For each run it starts Graft fresh, opens the repo with the welcome page's Open repo button, as a user does, and then opens the commit pane with the repo details pane's Commits link. It measures:

- `repo-details:shown`: from clicking Open repo (the `open-repo:clicked` mark) until the repo details pane is on the page.
- `commit-list:rows-shown`: from clicking Commits (the `repo-details:commits-clicked` mark) until the commit list shows its first rows.

For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources before the app stops. It only reads the repos, so it opens the generated repos themselves.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh open-repo
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
