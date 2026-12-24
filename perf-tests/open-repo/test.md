# open-repo/test.sh

Performance test of opening a repo, on the small, medium and large performance test repos. For each run it starts Graft fresh, opens the repo with the welcome page's Open repo button, as a user does, and then opens the commit pane with the repo details pane's Commits link. It measures, all from the mark the welcome page's button records when it is clicked:

- `repo-details:shown`: until the repo details pane is on the page.
- `commit-list:rows-shown`: until the commit list shows its first rows.
- `commit-list:all-loaded`: until the commit list has loaded its whole list, on the small repo, whose 10 commits fit one page, scrolled to its end until the last page has been read and drawn.
- `commit-list:page-loaded`: on the medium and large repos, until 20 pages of commits (`SCROLL_TO_LOAD_PAGE_COUNT`) have loaded and drawn, because their whole lists take 200 and 2,000 pages to read, far too long for a run. `docs/performance-tests.md` gives the definition of "the whole list has loaded" this bounds.

For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops. It only reads the repos, so it opens the generated repos themselves.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh open-repo
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
