# Root causes of the breadcrumb-trail and copy-key failures in Release macOS arm64

Failed run: https://github.com/ashleydavis/Graft/actions/runs/52865322548, job `app-smoke-tests`, step "Run the smoke tests", commit `2460c7f`, 2026-12-31. `Passed 74, failed 2.`

```
FAILED: click changed-file-notes.txt failed: {"ok":false,"error":"No element has the data-id changed-file-notes.txt."}
FAILED: commit-summary held "docs/new.txt", not "Fix the copy key"
```

Both are faults in the smoke tests: each sends its next command before the app has finished what the last one started. They failed in this run because the outcome depends on which finishes first.

## breadcrumb-trail

**Root cause:** the breadcrumb shows a commit as soon as it is clicked, but the commit's files show only once `git diff-tree` has returned. The test waits for the breadcrumb, then clicks the row of `notes.txt` without waiting for the row. When `git diff-tree` takes longer than the breadcrumb checks, the row is not there. `click` fails at once when its element is missing.

**Proof:** `git diff-tree` is slowed by one second on both sides (`slow-git/git`). The only difference is `EXPERIMENT_WAIT_FOR_FILE=1`, which adds a wait for the row before each click of it.

| Where | Test as it is | With only the wait | Logs |
| --- | --- | --- | --- |
| macOS runner, [run 52892298320](https://github.com/ashleydavis/Graft/actions/runs/52892298320) | 3 of 3 failed | 0 of 3 failed | `macos-52892298320.log` |
| Linux | 5 of 5 failed | 0 of 5 failed | `local-breadcrumb-trail-cause-present.log`, `local-breadcrumb-trail-cause-removed.log` |

Every failure has the failed run's message. The test was not run many times on the runner with git at its usual speed, so how often it fails there is not known.

## copy-key

**Root cause:** the test treats the reply to `press_key` as the end of the key's work, but the reply comes before the page has acted on the key. The test then sends its next command, which reaches the page another way and can get there first. In the last step that command empties the Summary box, so Copy finds nothing selected, the clipboard keeps `docs/new.txt` and the paste puts that in the box.

From reading Ziggy v0.0.33: on macOS `press_key` replies when the application's event queue has handed the key to the web view (`ZiggyKeyPress.swift`). The web view passes the key to the page's own process afterwards. Copy in a text box then goes from the page to the backend, to the native app and back to the page (`ziggy-inject.js`, `ZiggyMenu.swift`). A command such as `type` goes to the page directly. The order of events below was observed. This route was read in the code.

**What the page recorded** (`experiment-log.ts`) in an unforced failure on the runner, run 52893836878:

```
13931.0ms key c in=commit-summary value="Fix the copy key" selected=0-16
13933.0ms input in=commit-summary value="" selected=0-0
13948.0ms copy in=commit-summary value="" selected=0-0
14016.0ms paste data="docs/new.txt" in=commit-summary value="" selected=0-0
```

The box was emptied between the copy key and the copy. In other failures the box was emptied before the key itself arrived. All 14 unforced failures on the runner have the next command ahead of the copy.

**Proof:** the only difference between the sides is `EXPERIMENT_WAIT_FOR_COPY=1`, which waits after each press of the copy key until the page has recorded what the key does.

| Where | Test as it is | With only the wait | Logs |
| --- | --- | --- | --- |
| macOS runner, Copy held back by 300 ms, [run 52898672902](https://github.com/ashleydavis/Graft/actions/runs/52898672902) | 5 of 5 failed | 0 of 5 failed | `macos-52898672902.log` |
| macOS runner, nothing held back, both sides in turn on one runner, same run | 10 of 80 failed | 0 of 80 failed | `macos-52898672902.log` |
| Linux, Copy held back by 300 ms | 5 of 5 failed | 0 of 5 failed | `local-copy-key-cause-present.log`, `local-copy-key-cause-removed.log` |
| Linux, nothing held back, 16 at once | 11 of 64 failed | 0 of 64 failed | `local-copy-key-busy-cause-present.log`, `local-copy-key-busy-cause-removed.log` |

Every failure on the runner in run 52898672902 has the failed run's message. The Linux failures without the hold are the same fault at earlier copies in the test: `held "notes.txt", not "README.md"` and `held "", not "3c4f50f..."`, where the page recorded `key /` before `key c`.

**Runs that did not show it:**

- Run 52892298320 repeated only the last step 300 times in warm apps, 150 a side, with no failures.
- [Run 52896089410](https://github.com/ashleydavis/Graft/actions/runs/52896089410) gave 0 of 60 without the wait and 0 of 120 with it. That runner was faster, with a median 2 ms from the copy key to the copy, against 11 ms in [run 52893836878](https://github.com/ashleydavis/Graft/actions/runs/52893836878), where 4 of 40 failed. The two sides were therefore run in turn on one runner afterwards.

## Files

- `logs/failed-run-52865322548.log`: the failed job's log.
- `logs/macos-*.log`: the full logs of the experiment runs on the macOS runner.
- `logs/local-*.log`: the runs on Linux (x86_64, 24 cores). `local-copy-key-busy-first.log` is the first run of 16 at once and `local-copy-key-natural.log` is the last step repeated 100 times, with no failures.
- `slow-git/git`: runs the real git after a wait, for one git command.
- `repeat-smoke-test.sh`: runs one smoke test a number of times.
- `alternate-copy-key.sh`: runs both sides of `copy-key` in turn on one machine.

The commit log of this branch records each experiment, what it tested and its result.
