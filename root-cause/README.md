# The app-smoke-tests fork failure

## The failure

Release Windows run [47056593059](https://github.com/ashleydavis/Graft/actions/runs/47056593059) failed its `app-smoke-tests` job in the `Run the smoke tests` step, 3 minutes 45 seconds in, on image `windows-2025-vs2026` version `20261129.326.1`.

The five scenarios before the crash passed. `breadcrumb-trail` started, created its test repo, and then, 35 seconds later, Git Bash could not start a child process:

```
0 [main] bash 3242 dofork: child -1 - forked process 9536 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
/d/a/Graft/Graft/smoke-tests/lib/process-control.sh: fork: retry: Resource temporarily unavailable
1027588 [main] bash 3242 dofork: child -1 - forked process 3760 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
...
3036953 [main] bash 3242 dofork: child -1 - forked process 9968 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
##[error]Process completed with exit code 3840.
```

`0xC0000142` is `STATUS_DLL_INIT_FAILED`: the child process died while its DLLs were being initialized. `errno 11` is `EAGAIN`. Cygwin's `dofork` retried three times and then exited with `0xF00`, which GitHub reports as 3840. Bash cannot recover from a failed fork, so the suite runner died and every scenario after it was lost.

The commit that triggered the run, `e5d37ae`, changes `.claude/commands/`, `README.md`, `docs/images/repo-explorer.gif`, `scripts/lib/xtest.ts` and `scripts/make-readme-gif.*`. It changes no app or smoke test code.

The job was rerun on 2026-12-04 and failed again as attempt 2, but differently: its smoke step stayed in progress for 54 minutes and the job ended with `The hosted runner lost communication with the server`. That attempt's log does not exist (`BlobNotFound`). It is recorded here and is not the fork failure.

## Root cause

Git for Windows 2.56.1 ships `C:\Program Files\Git\usr\bin\msys-2.0.dll` version 3.6.10 with `DllCharacteristics` 0x0000, so `DYNAMIC_BASE` is off. That runtime DLL cannot be relocated and has to load at its preferred base. Every fork child must load the DLL; when another module in that child already occupies its preferred base, the load fails in DLL initialization with `STATUS_DLL_INIT_FAILED` (0xC0000142), `dofork` retries three times and exits `0xF00`, and the suite dies.

msys2-runtime PR #381 links the DLL with `--dynamicbase` again to fix exactly this failure. The standalone MSYS2 that the image ships has `msys-2.0.dll` 3.6.12 with `DllCharacteristics` 0x0040, so `DYNAMIC_BASE` is on, and the same forced-relocation test forks all fifty children with it.

In the failing run the collision happened by chance under the runner's normal ASLR. The experiment below forces the collision with Mandatory ASLR so it happens on every run. With Git's runtime the fork fails with the failing run's exact messages; with MSYS2's fixed runtime the same test passes. Memory was measured at the moment of a reproduced fatal exit and was not short: 12.8 GB of 16.8 GB free, 4.3 GB committed, 4.9 GB of working sets.

## Experiments

Every experiment runs in a temporary worktree on branch `tmp-root-cause-windows-fork`, with only its workflow kept under `.github/workflows/` so a push runs it and nothing else. The workflows are kept under `root-cause/workflows/`.

1. [47201248848](https://github.com/ashleydavis/Graft/actions/runs/47201248848): the image probe and a plain fork loop. `ForceRelocateImages` was `NOTSET`, D: was NTFS, and a loop of command substitutions, subshells and `ps` forks reached 1000 forks on `windows-2025` and 1500 on `windows-2022` with no failure. A plain fork loop does not fail; the fault needs the app's load.
2. [47201757649](https://github.com/ashleydavis/Graft/actions/runs/47201757649): the five scenarios that had run by the crash, ten times on each image, each scenario in a new suite process. 50 scenario runs on each image, no fork failure. The `windows-2025` job ran on image `20261123.321.1`, the stable build, so it did not test the failing build.
3. [47205580712](https://github.com/ashleydavis/Graft/actions/runs/47205580712): the failing step's own command, one full suite per job on each image. `windows-2022` passed 59 of 61 scenarios and failed two app test flakes. `windows-2025` lost its runner and its log.
4. [47214755031](https://github.com/ashleydavis/Graft/actions/runs/47214755031): the first cause pair. Two jobs on `windows-2022`, same commit, steps and commands. With `ForceRelocateImages` on for `bash.exe`, the suite failed at its first fork with `dofork ... 0xC0000142, errno 11`; with only that mitigation off, the same five scenarios passed. That proved what a failed fork does, before the runtime cause was found.
5. [47274001266](https://github.com/ashleydavis/Graft/actions/runs/47274001266): the suite in groups of ten. `windows-2025` passed all 61 scenarios in groups on the stable image `20261123.321.1`; `windows-2022` hung in the first group past its own step timeout and was cancelled.
6. [47278027309](https://github.com/ashleydavis/Graft/actions/runs/47278027309): eight tagged jobs, 15 scenario runs each. Five ran on `20261129.326.1` and three on `20261123.321.1`, with no fork failure on either. The label was serving both builds then.
7. [48010428500](https://github.com/ashleydavis/Graft/actions/runs/48010428500): the image probe again. All eight jobs reported `20261129.326.1`, so the failing build could be tested directly.
8. [48010642197](https://github.com/ashleydavis/Graft/actions/runs/48010642197): the full suite in one process, eight times on `20261129.326.1`. Four suites completed with test flakes only, one died with exit 3840 at `changes-stage` (the tenth scenario), and three lost their runners. The first full-suite reproduction of the fatal exit on the failing build.
9. [48016057134](https://github.com/ashleydavis/Graft/actions/runs/48016057134): the current teardown against the teardown that also calls `kill_process_tree` on the recorded pid. Ten suites passed and two lost their runners; no fork failure on either side. Every scenario's stop line showed one Graft process and up to thirty WebView2 processes still alive in both variants, so the extra kill did not remove the overlap.
10. [48020964858](https://github.com/ashleydavis/Graft/actions/runs/48020964858): the full suite with memory telemetry. One job died with exit 3840 during `commit-columns`; the last sample before it read `free_kb=12767704 total_kb=16771836 committed=4269621248 workingset=4917440512`. Memory was not exhausted.
11. [48025422318](https://github.com/ashleydavis/Graft/actions/runs/48025422318): the runtime DLL flags:
    ```
    C:\Program Files\Git\usr\bin\msys-2.0.dll  3.6.10  DllCharacteristics=0x0000 DYNAMIC_BASE=False
    C:\msys64\usr\bin\msys-2.0.dll             3.6.12  DllCharacteristics=0x0040 DYNAMIC_BASE=True
    ```
12. [48025628635](https://github.com/ashleydavis/Graft/actions/runs/48025628635): the cause present against the cause removed. Each job copies its runtime's `bash.exe` to a new image name, turns `ForceRelocateImages` on for that name, and forks fifty children with it. The only difference between the jobs is the runtime DLL beside the copy.

    ```
    runtime=git   exit=254
    dofork: child -1 - forked process 8548 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
    fork: retry: Resource temporarily unavailable

    runtime=msys2 exit=0
    FORKED 50
    ```

## Fix options

1. Run the Windows smoke tests with the image's MSYS2 bash (`C:\msys64\usr\bin\bash.exe`, runtime 3.6.12) instead of Git Bash: one step in the workflow, and experiment 12 shows that runtime passing under the same forced relocation.
2. Upgrade Git for Windows to a build whose `msys-2.0.dll` has `DYNAMIC_BASE` on (the PR #381 fix), by installing it in the workflow before the suite.
3. Retry the smoke step on exit 254 or 3840 until a fixed runtime is in use, because bash cannot survive a failed fork.
4. Run the suite in chunks with a per-chunk timeout and artifact upload, so one failed fork loses one chunk rather than the job.
5. Report the runtime version to Git for Windows, which needs the MSYS2 3.6.12 rebase.

## Files

- `logs/47056593059-app-smoke-tests.log`: the failing job's whole log, attempt 1.
- `logs/47056593059-attempt2-app-smoke-tests.log`: the rerun's missing log, with the runner's `log not found: 144771361057`.
- `logs/47056593059-failure-extract.log`: the failing step's image, test and error lines.
- `logs/46991938622-app-smoke-tests.log`: the last passing job's whole log.
- `logs/47201248848-probe.log`, `logs/47201757649-windows-*.log`, `logs/47205580712-windows-*.log`, `logs/47214755031-mitigation-*.log`: experiments 1 to 4.
- `logs/47274001266-windows-2025.log` and `artifacts-47274001266/`: experiment 5.
- `logs/47278027309-*.log`: experiment 6.
- `logs/48010428500/`: experiment 7's probe logs.
- `logs/48010642197/` and `artifacts-48010642197/`: experiment 8's eight full-suite jobs.
- `artifacts-48016057134/`: experiment 9's suite logs and telemetry, control and tree kill.
- `artifacts-48020964858/`: experiment 10's memory telemetry.
- `logs/48025422318-dll-flags.log`: experiment 11's DLL flags.
- `logs/48025628635/`: experiment 12's two runtime jobs.
- `workflows/`: every experiment's workflow, kept so it can be run again.
