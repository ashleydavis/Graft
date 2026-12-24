# big-diff/test.sh

Performance test of opening the large repo's biggest diff, on the large performance test repo alone: it is the only repo with big diffs. The big diff file is `big-diff/generated.txt`, which five commits through the history rewrite every one of its 20,000 lines. For each run it starts Graft fresh and opens a clone of the large repo checked out at the newest of those rewrite commits. The clone's branches and remote refs still point at the repo's tip, and the commit list reads every branch, remote and HEAD, so they are deleted once the checkout detaches HEAD: the checked-out commit is then the only ref, and its row is the first in the commit list. The clone is made with `git clone --local`, which hardlinks the repo's objects, and the generated repo is left alone. It measures:

- `file-pane:diff-shown`: from clicking the file's row in the commit details pane (the `commit-details:file-clicked` mark) until the file pane shows the diff, which removes every line and adds 20,000 new ones.

It runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with the large repo size. After the last run it reads the run's resources and the long task count before the app stops.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh big-diff
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
