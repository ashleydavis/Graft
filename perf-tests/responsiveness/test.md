# responsiveness/test.sh

Performance test of responsiveness, on the small, medium and large performance test repos. For each run it starts Graft fresh, opens the repo with the welcome page's Open repo button and opens the commit pane with the repo details pane's Commits link. Clicking the link opens the commit pane but leaves the repo details pane the active pane, so the run presses Right to make the commit pane active, then Down on the repo explorer page, as a user does: the page takes the key and selects the first commit in the commit list. It measures:

- `commit-list:selection-shown`: from the `repo-explorer:key-pressed` mark the page records when it takes Down until the `commit-list:selection-shown` mark the commit list records when the selected row is drawn. The Right press also records a `repo-explorer:key-pressed` mark, and the run waits for the last of the two, which is Down's.

The run checks the page took each key, from the key-down command's answer. For each repo size it runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with that repo size. After the last run of each size it reads the run's resources and the long task count before the app stops. It only reads the repos, so it opens the generated repos themselves.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh responsiveness
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
