# scroll/test.sh

Performance test of scrolling the commit list, on the large performance test repo alone: its commit list is the one with 100,000 commits to scroll through. For each run it starts Graft fresh, opens the repo with the welcome page's Open repo button, opens the commit pane and sends the measure-scroll test command, which scrolls the commit list `SCROLL_DISTANCE_PX` (4000) pixels at `SCROLL_SPEED_PX_PER_SECOND` (2000) pixels per second, recording the gaps between the web view's requestAnimationFrame callbacks the whole time with the scroll smoothness helper. The scroll runs past the first page of 50 rows, so the next pages load as it goes, as they do for a user scrolling. It measures:

- `scroll:measured`: the time the measured scroll took, from the `scroll:started` mark the command records when the scroll begins to the `scroll:measured` mark it records when the measurement ends.
- The frame times and the number of dropped frames of every run, which the command's answer holds and the run prints, so the evidence holds each run's measurement. A dropped frame is a gap longer than 1.5 frames at the display's refresh rate, and `docs/performance-tests.md` explains how the helper estimates the frame period.

It runs once to warm up, then `PERF_RUN_COUNT` times, and appends one results line with the large repo size. After the last run it reads the run's resources and the long task count before the app stops. It only reads the repo, so it opens the generated repo itself.

## How it is invoked

`perf-tests/run.sh` runs it with every other scenario, through `bun run test:perf`. To run it alone:

```bash
./perf-tests/run.sh scroll
```

## Arguments

It takes no arguments. `run.sh` gives it the repos' directory and what `../lib/perf.sh` reads through the environment.
