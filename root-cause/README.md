# Root causes of the failed Release Windows, Release macOS arm64 and Performance Tests runs

All four failures are on commit `d7311a3` of `qwen4`, run on 2026-12-30. The experiments are on this branch, `tmp-root-cause-windows-macos-perf`, which is temporary. It holds no fix. The commit log, read oldest first, records each experiment and its result.

## 1. Release Windows: what-changed is not installed

**Failure:** [run 52712364592](https://github.com/ashleydavis/Graft/actions/runs/52712364592), job `app-smoke-tests`: `Passed 76, failed 0.`, then `bun: command not found: what-changed`.

**Root cause:** `bun run test:smoke` ends with `what-changed baseline capture test-smoke`, and `release-windows.yml` installs only `zig jq`. Commit `c204d09` added what-changed to the CI, Linux and macOS arm64 jobs and left Windows out, stating that Release Windows runs none of the commands that need it.

**Proof:** two jobs whose only difference is `github:ashleydavis/what-changed` in the install list, each run twice. Both run the end of the `test:smoke` script, with `zig version` and `jq --version` in place of the smoke tests.

| Run | Without it (`cause-present`) | With it (`cause-removed`) |
| --- | --- | --- |
| [52746299650](https://github.com/ashleydavis/Graft/actions/runs/52746299650) | Failed: `bun: command not found: what-changed` | Passed: `Captured the baseline for 1 target(s): test-smoke.` |
| [52746718236](https://github.com/ashleydavis/Graft/actions/runs/52746718236) | Failed: `bun: command not found: what-changed` | Passed: `Captured the baseline for 1 target(s): test-smoke.` |

**Not explained:** the last green run, 49035561393, had the same install list, and mise installed what-changed during its smoke tests. Putting mise's shims first on `PATH` did not bring that back (job `shims-first`). The `mise-action-v2` job could not test it, because the image has no `unzip`.

## 2. Release macOS arm64: search-changed-files does not wait for the commit

**Failure:** [run 52712364450](https://github.com/ashleydavis/Graft/actions/runs/52712364450), job `app-smoke-tests`: `click commit-1949785... failed: {"ok":false,"error":"No element has the data-id commit-1949785..."}`.

**Root cause:** the commit pane shows before its commits are read. The test waits for the pane only and clicks the newest commit at once, so it fails whenever `git log` takes longer than the test takes to send the click.

**Proof:** [run 52746299635](https://github.com/ashleydavis/Graft/actions/runs/52746299635) on `macos-26`, one build, with `git log` held for a second. The only difference is a wait for the commit's row before the click.

- Without the wait, 3 of 3 runs failed with the same error. The row showed 994 to 1183 ms after the failed click.
- With the wait, 3 of 3 runs passed.

The same happened on Linux, 3 of 3 on each side.

**How often:** with the runner's own git, 40 of 40 runs passed without the wait and 40 of 40 with it. The failure is rare there, and the slow `git log` in the failed run is inferred from its error, not measured.

## 3. Performance Tests, startup: the runner's date drops a zero from the milliseconds

**Failure:** [run 52712364489](https://github.com/ashleydavis/Graft/actions/runs/52712364489), job `performance-tests`: `The timing splash:shown ends at 1798620300282.0002, before it starts at 1798620300810.`

**Root cause:** `process_start_epoch_ms` in `perf-tests/lib/perf.sh` reads the time with `date +%s%3N`. The `date` of Ubuntu 26.04 is `uutils coreutils 0.10.0`, which drops the leading zeros of the milliseconds: it prints 1000.045 s as `1000451`. Graft's start time is then up to 0.9 s late, and when that is later than the splash, the timing ends before it starts.

**Proof:** [run 52748653821](https://github.com/ashleydavis/Graft/actions/runs/52748653821) on `ubuntu-26.04`, one build.

| | The runner's `date` | GNU `date` 9.7 (`gnudate`) |
| --- | --- | --- |
| `-d @1000.045123456 +%s%3N` prints | `1000451` | `1000045` |
| Called 50 to 90 ms into a second | 5 of 5 runs failed with `ends at ... before it starts` | 5 of 5 runs passed |
| Called at any time | 6 of 24 runs failed that way (run 52746299861) | 24 of 24 runs passed |

**Ruled out:** a clock that is stepped back. In [run 52746299861](https://github.com/ashleydavis/Graft/actions/runs/52746299861) the clock had 0 steps while the scenario failed, with the time service running and with it stopped.

## 4. Performance Tests, changes: every changed file has a row on the page

**Failure:** the same run: `changes pane lists updated 7257 ms OVER BUDGET (budget 6290 ms)` on the medium repo, which has 5000 changed files.

**Root cause:** the changes pane puts a row on the page for every file, though only a few are in view. On the runner each redraw of the page then takes about 3 s, and after a file is staged the page is redrawn two or more times, with other pauses of about 3 s. How many happen before the new lists show changes with timing: two redraws take about 5.8 s on the runner of run 52746299725 and three about 8.8 s. The 6290 ms budget has room for the fewest only.

**Proof:** [run 52754051673](https://github.com/ashleydavis/Graft/actions/runs/52754051673) on `ubuntu-26.04`. Both jobs stage a file among 5000 and redraw the page as often. The only difference in the code is how many rows of each list are on the page.

| | All 5000 rows (`cause-present`) | 50 rows (`cause-removed`) |
| --- | --- | --- |
| `git status` held for half a second | 3 of 3 runs over budget: 14627, 12626 and 12506 ms | 3 of 3 passed: 1006, 1007 and 1003 ms |
| The runner's own git | 4 of 5 runs over budget: 6289 (passed), 6303, 6337, 9485 and 11550 ms | 5 of 5 passed: 573 to 619 ms |

The two jobs got different processors (AMD EPYC 9V74 and 7763). On one machine the same change took the update from about 4.7 s to 196 ms, with three redraws on both sides.

**Only part of the cause:** redrawing the rows when their lists have not changed. With those redraws taken away ([run 52748843244](https://github.com/ashleydavis/Graft/actions/runs/52748843244)), 1 of 3 held runs and 4 of 8 others were still over budget.

**Inferred, not measured:** that the pauses between the redraws are the web view laying the rows out.

## Files

- `failed-runs/`: the failed steps' logs of the three runs investigated.
- `logs/windows-52746299650.log`, `logs/windows-52746718236.log`: what-changed in and out of the install list.
- `logs/macos-52746299635.log`: search-changed-files with and without the wait on macOS.
- `logs/local-search-changed-files.log`: the same on Linux.
- `logs/startup-52746299861.log`: the startup scenario with no clock steps, and with steps made on purpose.
- `logs/startup-52748653821.log`: what each `date` prints, and the startup scenario with each.
- `logs/changes-52746299725.log`: every redraw after a stage, with two or three of them.
- `logs/changes-52748843244.log`: the redraws of unchanged lists taken away.
- `logs/changes-52754051673.log`: 5000 rows and 50 rows.
- `logs/local-changes-render-marks.log`, `logs/local-changes-fewer-redraws.log`, `logs/local-changes-50-rows.log`: the same three on one machine.
- `logs/local-build.log`: the build used for the local smoke test runs.
- `summarise-redraws.py`: prints the redraws of each stage from a changes log.
- `repeat-search-changed-files.sh`, `repeat-startup.sh`, `repeat-changes.sh`: run each experiment a number of times.
- `slow-git/`, `date-at-low-milliseconds/`, `gnu-date/`: the `git` and `date` commands the experiments put first on `PATH`.
