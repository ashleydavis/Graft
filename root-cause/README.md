# The restart WebView2 wait failure

## The failure

Release Windows run [48160245055](https://github.com/ashleydavis/graft/actions/runs/48160245055), job `app-smoke-tests`, step `Run the smoke tests`, on image `windows-2025-vs2026` version `20261129.326` with WebView2 `158.0.4370.45`.

The suite ended with `Passed 57, failed 4`:

```
2026-12-08T21:21:21.7635629Z A WebView2 process was still running 60 seconds after the app was stopped.
2026-12-08T21:21:21.7636455Z FAILED: the app did not stop cleanly before it was started again
2026-12-08T21:21:21.9100028Z FAILED: page-links (exit 1). Its files are in C:/msys64/tmp/ziggy-tests/graft-page-links-CJWeph
...
2026-12-08T21:29:20.5968886Z Failed: page-links pane-resize sidebar-state zoom-saved
```

The four are the only scenarios that restart the app through `restart_test_app`, which stops it and starts it again on the data it kept. The stop is in `smoke-tests/lib/windows.sh`: after the app's process group is killed, it polls `tasklist` for any `msedgewebview2.exe` and fails when one is still there after 60 seconds:

```
while tasklist //fo csv //nh //fi "IMAGENAME eq msedgewebview2.exe" | grep -q "msedgewebview2.exe"; do
    if [ "$waited" -ge 120 ]; then
        echo "A WebView2 process was still running 60 seconds after the app was stopped." >&2
        return 1
    fi
```

The previous run of this branch, `48042734557` on `90242af`, passed the same job on the same image. The failure has appeared once in two runs of this branch and in none of the ~30 Release Windows runs before it.

## Root cause

The suite stops each scenario's app by killing its process group. The app process is gone within a few seconds, but its `msedgewebview2.exe` browser process and that process's children stay alive for about 60 seconds after the kill. The restart check waits for every `msedgewebview2.exe` on the machine to exit, not only the one that belongs to the restarting scenario, and its whole budget is 60 seconds, the same length as the linger. So the check normally passes only just, with the browser exiting at 59 to 60 seconds, and on a slower run it crosses the boundary and fails. Several recent scenarios' browsers are alive at once, so a restart waits on browsers from scenarios other than its own as well.

The 60 second budget is where the failure shows, but the condition that makes the wait last 60 seconds is the kill. An app that quits through its own menu releases WebView2, and the browser is gone before the check runs: in experiment 7 both restart waits ended at `waited=0 half-seconds elapsed=0s`.

## Experiments

Every experiment ran on the failing run's image, `windows-2025-vs2026` `20261129.326`, with the instrumented `smoke-tests/lib/windows.sh` printing every `graft.exe` and `msedgewebview2.exe` with its PID, parent, start time and command line. The command line names the scenario's data folder.

1. [48169971455](https://github.com/ashleydavis/graft/actions/runs/48169971455): the full suite, the kill, the real 60 second wait. Passed, and every restart wait ended at 59 or 60 seconds (`waited=91 half-seconds elapsed=59s` and so on). At the page-links stop, browsers from `open-repo-shortcut` and `page-keys` were still alive, and page-links's own browser stayed alive until the wait ended.
2. [48176150774](https://github.com/ashleydavis/graft/actions/runs/48176150774): the full suite, the kill, the wait lowered to 30 seconds. Failed exactly the failing run's four scenarios. Each timeout snapshot lists `msedgewebview2.exe` processes and no `graft.exe`: the app was dead, the browsers were not.
3. [48180685706](https://github.com/ashleydavis/graft/actions/runs/48180685706): the full suite, closing the window with the File menu before the stop, 30 seconds. Failed the same four, but for a different reason: `close-window` closed one window of the multi-window `new-window` app, which stayed alive with its browser and blocked the machine-wide check. The browsers of every other scenario were gone at the timeout, so a real quit was tried next.
4. [48188764483](https://github.com/ashleydavis/graft/actions/runs/48188764483): six scenarios including `new-window`, the kill, 30 seconds. Passed 4, failed 2: page-links and pane-resize.
5. [48190036057](https://github.com/ashleydavis/graft/actions/runs/48190036057): the same six, quitting through the File menu before the stop, 30 seconds. Passed 4, failed 2, again page-links and pane-resize, and again only because `new-window`'s second window or process survived the quit. No browser from the other scenarios remained, so a quit that reaches the app does release WebView2.
6. [48197359936](https://github.com/ashleydavis/graft/actions/runs/48197359936): five scenarios without `new-window`, the kill, 30 seconds. Passed 3, failed 2: page-links and pane-resize, both timed out.
7. [48198625115](https://github.com/ashleydavis/graft/actions/runs/48198625115): the same five, quitting through the File menu before the stop, 30 seconds. Passed 5, failed 0. Both restart waits ended at `waited=0 half-seconds elapsed=0s`.

## Proof

Experiments 6 and 7 are the pair. They run the same five scenarios, open-repo, open-repo-shortcut, page-keys, page-links and pane-resize, with the same 30 second wait, on the same runner image, and differ in one thing: whether the app is quit through its menu before the stop or only killed.

- With the kill, both restart checks time out at 30 seconds with `msedgewebview2.exe` processes still alive.
- With the quit, both restart checks end at once and every scenario passes.

Experiment 1 measures the linger at the real budget: every restart wait took 59 or 60 seconds and the browser process was alive throughout. The failing run crossed that same boundary. Experiment 2 makes the boundary crossing deterministic at half the budget and fails exactly the four scenarios the failing run failed.

## Fix options

1. Quit the app through its menu before a restart stop, so it releases WebView2 and the wait ends at once.
2. Match the wait to the restarting scenario's own WebView2 processes by the data folder in their command line, so other scenarios' browsers cannot block it.
3. Raise the wait above 60 seconds, since the measured linger at the real budget is 59 to 60 seconds.
4. Make a killed app release WebView2 first, with a console control handler or a kill-on-close job object in the app or the native layer.
5. Change the restart scenarios not to stop the app between their two runs.

## What was not checked

The internal reason WebView2 keeps the browser process for about a minute after its host process is killed was not examined. The evidence measures the delay and shows that a normal quit removes it. The moment each browser exited lies between the 5 second snapshots.

## Files

- `logs/ci-48160245055-app-smoke-tests.log`: the failing job's whole log.
- `logs/experiment-1-48169971455-full-suite-kill-60s.log`: the full suite at the real wait, with the process snapshots.
- `logs/experiment-2-48176150774-full-suite-kill-30s.log`: the full suite failing the four restarts at half the wait.
- `logs/experiment-3-48180685706-full-suite-close-30s.log`: the close-window run and the leaked multi-window app.
- `logs/experiment-4-48188764483-six-scenarios-kill-30s.log` and `logs/experiment-5-48190036057-six-scenarios-quit-30s.log`: the six-scenario pair.
- `logs/experiment-6-48197359936-five-scenarios-kill-30s.log` and `logs/experiment-7-48198625115-five-scenarios-quit-30s.log`: the five-scenario pair that proves the cause.
