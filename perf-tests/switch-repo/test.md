# switch-repo/test.sh

Performance test of switching repos, on the small, medium and large performance test repos. For each run it starts Graft fresh, opens the generated repo with the welcome page's Open repo button, drops the marks that opening recorded, then switches: the folder picker answers with a clone of the same repo and the Open repo shortcut (Ctrl+O) is pressed, as a user does. The clone is the repo switched to, so it is the same size as the repo open before it and the generated repo is left alone. It measures, from the mark the Open repo action records when it is triggered:

- `commit-list:rows-shown`: until the new repo's commit list shows its first rows, after the run clicks the new repo's Commits link.
- `commit-list:all-loaded`: until the new repo's commit list has loaded its whole list, on the small repo, whose 10 commits fit one page, scrolled to its end until the last page has been read and drawn.
- `commit-list:page-loaded`: on the medium and large repos, until 20 pages of commits (`SCROLL_TO_LOAD_PAGE_COUNT`) have loaded and drawn, because their whole lists take 200 and 2,000 pages to read, far too long for a run. `docs/performance-tests.md` gives the definition of "the whole list has loaded" this bounds.

For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh switch-repo
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
