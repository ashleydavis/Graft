# The list-home-end file pane close failure

## The failure

Release Linux run [48042734506](https://github.com/ashleydavis/graft/actions/runs/48042734506), attempt 1, job `app-smoke-tests`, step `Run the smoke tests`, on image `ubuntu-26.04` version `20261129.15.1` with WebKitGTK `2.52.6-0ubuntu0.26.04.2`.

The suite ended with `Passed 60, failed 1`:

```
2026-12-08T10:52:12.7660873Z FAILED: the page still showed file-pane. The last answer was: {"ok":true}
2026-12-08T10:52:12.8882699Z FAILED: list-home-end (exit 1). Its files are in /tmp/ziggy-tests/graft-list-home-end-PjdQID
2026-12-08T10:54:46.4500058Z Passed 60, failed 1.
2026-12-08T10:54:46.4500514Z Failed: list-home-end
```

The scenario started at 10:51:32.556 and the wait failed at 10:52:12.766, 40.2 seconds later. Its app started 0.4 seconds into the scenario, so about 10 seconds of steps ran and the rest was a 30 second wait. The same commit, `90242af`, passed `CI`, `Release Windows`, `Release macOS x64` and `Release macOS arm64`; `Release Linux` attempt 2 was cancelled, so there is no second result for this job.

The wait that failed is the third `wait_for_missing_element file-pane 30` in the scenario, at lines 162 and 163 of `smoke-tests/list-home-end/test.sh` at `90242af`:

```bash
press_key Escape
wait_for_missing_element file-pane 30
```

It runs after the test has opened the commit pane, then a commit, then a file, then scrolled the commit details list to its last file and back, and reopened the first file. The first two waits for `file-pane` to close passed. The local reproduction fails at the same wait with the same message after the same 30 seconds, which is how that wait was identified: the CI log alone does not print which wait gave up, and the time markers of experiment 2 show it locally.

## Root cause

An open pinnable tooltip takes Escape on the window in the capture phase, closes itself and stops the event, so the repo explorer's own key listener on the document never sees the key. The file pane it would have closed stays open and the smoke test's wait times out.

The tooltip is open because the mouse pointer rests inside the window on a moving list, not because the test opened it. The test drives the panes with keys while the X pointer stays at one position, `(450, 373)` in these runs, and the lists scroll rows, commit titles and commit hashes under it. MaterialUI opens the pinnable tooltip on that row 400 to 500 ms later, and it stays open while the pointer has no reason to leave.

In the failing runs the key log shows the tooltip open at the Escape itself:

```
run 8:  Escape atMs 6848  openTipsAtKey ["commit-hash-d310d12798b1576b9c06f6aa7675978c629588b6-tip"]
        lastKey still Enter atMs 6733, accepted on MAIN
        filePane present, columnClassName "relative flex flex-[1_0_auto] ", columnInert false

run 19: Escape atMs 6572  openTipsAtKey ["changed-file-file-06.txt-tip"]
        lastKey still Enter atMs 6486, accepted on MAIN
        filePane present, columnClassName "relative flex flex-[1_0_auto] ", columnInert false
```

The Escape is in the window-level `allKeys` in both runs, so it reached the page. It is not in `lastKey`, which is written by the repo explorer's document listener, so something stopped it on the way. The only window-capture keydown listener that stops Escape is `PinnableTooltip`'s, and it is registered only while a tooltip is shown.

The file pane has no `graft-pane-out` class and is not inert, so its closing never started. The failure is not an animation that did not finish: the close was never asked for.

## Experiments

Every run is on this machine, under `xvfb-run -a -s "-screen 0 1280x1024x24"` as the Linux runner does, with `WEBKIT_DISABLE_DMABUF_RENDERER=1` because the runner has no render device, on WebKitGTK 2.52.6, the same version the failing run installed.

1. The debug command: reports the last key the page saw and its target, whether the explorer accepted it, the file pane's column class and inert flag, running animations, the pointer's last event and position, and the `-tip` elements open at each keydown. Logs: the failing runs below.
2. Time markers: the failing wait is the third of the three waits for the file pane to close, not the first or second.
3. Window-level key and pointer records: the Escape reaches the window but not the explorer's document listener in every reproduction.
4. Debug after a passing close: it shows the state the test expects, with `filePane` null, `lastKey` Escape accepted and no tooltip open.
5. Pointer position: the pointer rests at `(450, 373)` and the lists scroll rows under it, so the last mouseover changes as the lists scroll.
6. Tooltip observer: pinnable tooltips open during a normal run with no test hover, for example `commit-title-...-tip`, `commit-hash-...-tip` and `changed-file-file-06.txt-tip`.
7. Open tooltips at each key: the failing Escape has a `-tip` in `openTipsAtKey` and is missing from `lastKey`.
8. Cause present, deterministic: with the smoke test resting the pointer on the file pane's own path first, 3 of 3 runs fail, every one with `file-pane-path-tip` in `openTipsAtKey` and `lastKey` still `Enter`. Logs: `logs/present-hover/`.
9. Cause removed: the only change is that an unpinned tooltip leaves Escape to the page (a pinned tooltip still closes with Escape). The same deterministic test passes 3 of 3 runs. Logs: `logs/removed-hover/`.
10. The real test against the cause removed: 32 runs, four at a time, every one passing. Logs: `logs/removed-real/`.

Two samples of the real test with the cause present, 64 runs in all, four at a time, produced four failures at that wait, and every one has an open tooltip at the Escape. The bar for the removed side was stated before its runs: 32 runs, and any failure at that wait is a failure. One run of the cause-present side, run 23, is not this failure: the app was killed before it answered the ready command, and it is kept in `logs/present-real/run-23.log` so the count is not hidden.

## Fix options

1. In `PinnableTooltip`, let Escape through when the tooltip is open only because the pointer rests on its element, so only a pinned tooltip takes Escape. This is the experiment 9 change, five lines in one listener.
2. In the smoke test, press Escape a second time when the file pane is still there, which removes the flake from CI without changing what a user sees.
3. Close a hovered tooltip when its element scrolls away, or on any key that is not P, so it cannot hold Escape while the user works in the panes.
4. Register the repo explorer's listener on the window in the capture phase before the tooltips register theirs, so pane keys win over a hovered tooltip.
5. Have the smoke tests start with the X pointer outside the window, so no list row can open a tooltip by passing under it.

## What was not checked

The CI runner's own pointer and tooltip state was not recorded, because the app that ran there had no debug command. The match to the CI failure rests on the same scenario, the same wait, the same message and the same 30 second timeout, on the same WebKitGTK version, and on the local proof that this is the only condition that produces that failure in this scenario. The harness changes, the debug command and the experiment 9 tooltip condition stay on this branch only.

## Files

- `logs/ci-48042734506-attempt1-app-smoke-tests.log`: the failing job's whole log.
- `logs/present-real/`: four real-test failures with the cause present, `run-8.log`, `run-19.log`, `run-18.log` and `run-25.log`, their batch status files, and `run-23.log`, the unrelated startup death.
- `logs/present-hover/run-1.log` to `run-3.log`: the deterministic cause-present runs, all failing.
- `logs/removed-hover/run-1.log` to `run-3.log`: the same deterministic runs with the cause removed, all passing.
- `logs/removed-real/run-1.log` to `run-32.log` and `status.txt`: the 32 real-test runs with the cause removed, all passing.
