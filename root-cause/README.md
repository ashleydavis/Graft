# The app-smoke-tests fork failure on the Windows runner

## The failure

Release Windows run [47056593059](https://github.com/ashleydavis/Graft/actions/runs/47056593059) failed its `app-smoke-tests` job in the `Run the smoke tests` step, 3 minutes 45 seconds in. It ran on image `windows-2025-vs2026` version `20261129.326.1`.

The five scenarios before the crash passed. `breadcrumb-trail` started, created its test repo, and then, 35 seconds later, Git Bash could not start a child process:

```
0 [main] bash 3242 dofork: child -1 - forked process 9536 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
/d/a/Graft/Graft/smoke-tests/lib/process-control.sh: fork: retry: Resource temporarily unavailable
1027588 [main] bash 3242 dofork: child -1 - forked process 3760 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
...
3036953 [main] bash 3242 dofork: child -1 - forked process 9968 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
##[error]Process completed with exit code 3840.
```

The failing bash was a script that sources `smoke-tests/lib/process-control.sh`, so either the suite runner or a scenario. `fork: retry: Resource temporarily unavailable` is bash's report of Cygwin's `dofork` retries, and `0xC0000142` is `STATUS_DLL_INIT_FAILED`: the child process could not initialize its DLLs. Bash retried three times, a second or two apart, then the whole step exited with 3840.

The run was the first on the new image. The run 8 hours before, [46991938622](https://github.com/ashleydavis/Graft/actions/runs/46991938622), passed the same job on the same commit's parent at `cc2855a`, on image `20261123.321.1`. The commits between them, `cc2855a..e5d37ae`, touch `.claude/commands/`, `README.md`, `docs/images/repo-explorer.gif`, `scripts/lib/xtest.ts` and `scripts/make-readme-gif.*`. They change no app or smoke test code, so the failure is not a change in the code under test.

Earlier Windows runs on the old image also had flaky failures, at `commit-info-copy` and `file-path-menu`, so the job was already unreliable on Windows.

The job was rerun on 2026-12-04 and the run failed again, as attempt 2, but not with the fork error. Its `Run the smoke tests` step started at 02:34:37Z and was still in progress when the job ended at 03:29:09Z, 54 minutes later, so the step never reached its 45-minute timeout or its result. The job's log is gone (the job's log URL returns `BlobNotFound`) and the check run's annotation is `The hosted runner lost communication with the server. Anything in your workflow that terminates the runner process, starves it for CPU/Memory, or blocks its network access can cause this error.` No artifact was uploaded. So the rerun does not show the fork failure recurring; it shows the same hosted runner losing the job in a second way. Every full-suite run on `windows-2025` so far has failed, this one and experiment 3's, while the fifty-scenario prefix job on the same image passed and the full suite on `windows-2022` completed. The job failure on this image is therefore not one-off, and the trigger is not simply the fork condition.

## Experiments

Each experiment runs on a branch of its own, with only its workflow kept on the branch so a push runs it and nothing else. The workflows and their logs are beside this file.

### Experiment 1: what changed in the image, and does a plain fork loop fail?

Run [47201248848](https://github.com/ashleydavis/Graft/actions/runs/47201248848), on `windows-2025` and `windows-2022` in parallel. The job printed the image version, the D: volume's filesystem, the system exploit protections and `ForceRelocateImages` (the documented cause of this dofork message), then ran a loop of command substitutions, subshells and `ps` forks, the primitives the suite uses.

Both images reported `ForceRelocateImages NOTSET` and `File System Name : NTFS` for D:. Neither failed a fork: `windows-2022` reached 1500 forks and `windows-2025` reached 1000, both with 0 failures, when the run was cancelled at 20:57:54Z, 89 seconds into the step and before the loop's 2000th fork.

That rules out the documented causes for this runner: Mandatory ASLR is off, and D: is still NTFS, so the new image's ReFS change does not apply. A plain fork loop is not enough to fail the runtime. The fault needs the suite's own load.

### Experiment 2: the five scenarios that ran before the crash, ten times on each image

Run [47201757649](https://github.com/ashleydavis/Graft/actions/runs/47201757649). It builds once, then runs `about-page`, `active-pane-in-view`, `breadcrumb-collapse`, `breadcrumb-drop-downs` and `breadcrumb-trail` ten times each, on `windows-2025` and `windows-2022` in parallel. It prints the process count before each scenario, and the whole scenario log when a fork failure hits.

Stated before the runs: any fork failure in any iteration fails that side. `windows-2022` must show none. `windows-2025` must show at least one.

Result: both jobs succeeded. Fifty scenario runs on each image, zero fork failures on either. But the `windows-2025` job ran on image `20261123.321.1`, the stable image, not the failing prerelease `20261129.326.1`: the `windows-2025` label was serving both builds on 2026-12-03, with the probe getting the prerelease at 20:56 and this job the stable build at 20:59. So this experiment shows the stable build passes, and it does not test the failing build.

### Experiment 3: the failing step's own command, three full-suite runs on each image

Run [47205580712](https://github.com/ashleydavis/Graft/actions/runs/47205580712). Experiment 2 ran the suite through `bash smoke-tests/run.sh`, without the `bun run test:smoke` wrapper or the `tee` pipeline the failing step uses, so it did not have the environment the suite saw on the runner. This experiment runs the step's own command, `bun run test:smoke 2>&1 | tee <log>`, three times on each image. It prints C: and D: free space and free physical memory before each run.

Stated before the runs: any fork failure in any of the three full-suite runs fails that side. `windows-2025` must show at least one. `windows-2022` must show none.

Result: the `windows-2022` job ran one full suite and failed it on two app test flakes, not on a fork: `Passed 59, failed 2. Failed: commit-info-copy page-keys.` The step's loop stopped there because GitHub's bash shell runs the step with `-e`, which the experiment did not turn off. The `windows-2025` job ran for 50 minutes and its log is not available: the job's log URL returns `BlobNotFound`, and the job's annotation is `The hosted runner lost communication with the server. Anything in your workflow that terminates the runner process, starves it for CPU/Memory, or blocks its network access can cause this error.` That is the same runner-level loss the failing workflow's own comments describe for runs 45790519666 and 45815238631, and it left no log to read.

So the full suite through the failing step's command runs on `windows-2022` with no fork failure in 61 scenarios, and hits the app's known test flakiness. On `windows-2025` the runner itself was lost before it could report, which is a failure of the same environment and not of the code under test.

### Experiment 4: make the cause happen, and take only it away

Run [47214755031](https://github.com/ashleydavis/Graft/actions/runs/47214755031). The original failure's trigger was a transient fork failure on the hosted runner, which experiment 2 could not reproduce in fifty scenario runs on either image and experiment 3 lost to the runner's own failure. What the original failure does show is a fork failure in the suite runner. Mandatory ASLR (`ForceRelocateImages`) is the documented way to make Cygwin's fork fail with the same `dofork` error and `0xC0000142`, so this experiment makes the cause happen every time on one side and takes only that mitigation away on the other. Both sides run on `windows-2022`, which kept its logs, so the evidence survives.

Stated before the runs: the mitigation on job fails with `dofork` and `0xC0000142`. The mitigation off job runs the same five scenarios and passes. Everything else, the image, commit, steps and commands, is the same on both sides.

Result: the mitigation on job failed its five-scenario step at its first child launch, 0.3 seconds in, with the retries stretching over the next 15 seconds. `Get-ProcessMitigation` printed `ForceRelocateImages : ON`, and the failure carried the same messages as the original run:

```
0 [main] bash 770 dofork: child -1 - forked process 7660 died unexpectedly, retry 0, exit code 0xC0000142, errno 11
D:\a\_temp\b1402df0-8a15-4e73-8620-01081ae5d4c6.sh: fork: retry: Resource temporarily unavailable
...
##[error]Process completed with exit code 254.
```

It failed at the step shell's first fork, so it died before the suite started, and its exit code is 254 rather than the original's 3840: the original died later, inside the suite runner, after the suite had run four scenarios. The fork failure itself is the same, `retry 0` three times then `Resource temporarily unavailable` with `0xC0000142`.

The mitigation off job found no policy for `bash.exe`, ran all five scenarios, and passed each (`Passed 1, failed 0`), ending `all five scenarios passed`.

### Experiment 5: the full suite in groups, to find the scenario that fails on `windows-2025`

Run [47274001266](https://github.com/ashleydavis/Graft/actions/runs/47274001266). The rerun's attempt 2 and experiment 3 both lost the `windows-2025` job around fifty minutes in, with no log, while `windows-2022` completed the suite. To find the scenario where the new image fails and keep the evidence when the runner is lost, this experiment runs the suite in groups of ten scenarios, each group through the failing step's own command in the same suite process. `run.sh` on this branch takes `ZIGGY_SMOKE_FIRST` and `ZIGGY_SMOKE_LAST`, its first and last place in the sorted scenario list. Each group step has a 25-minute timeout and uploads its log as an artifact before the next group starts, so a group that hangs or kills the runner leaves the groups before it intact.

Stated before the runs: every scenario passes on `windows-2022`. On `windows-2025`, the group that fails, hangs or loses the runner names the scenario and the error.

Result: the `windows-2025` job passed all seven groups, 61 scenarios, with no fork failure. It ran on image `20261123.321.1`, the stable image, not the failing prerelease `20261129.326.1`. So the stable image passes the whole suite in groups, and this experiment does not test the failing build.

The `windows-2022` job hung in "Group 1 to 10": the step started at 05:30:26Z and was still in progress when its own 25-minute timeout passed at 05:55:26Z, with no result and no artifact, so its log could not be read. The run was cancelled at 06:01Z. That is the third job to pass its step timeout without ending, after the rerun's attempt 2 and experiment 3's `windows-2025` job.

### Experiment 6: tag each result with the image build the runner gave it

The failing run used image `20261129.326.1`, which GitHub publishes as a prerelease of `windows-2025-vs2026`. The last green run used `20261123.321.1`, the stable build. The label serves both: experiment 1's probe got `20261129` at 20:56 on 2026-12-03 and experiment 2 got `20261123` three minutes later. So the earlier experiments' passes on `windows-2025` are passes of the stable build, and the failing build has only been seen in the failing run and the probe. This experiment runs eight `windows-2025` jobs of the same five-scenario prefix, three times each, prints the image version in every job, and reports the fork failures under the version they happened on.

Stated before the runs: on a job whose runner reports `20261129`, any fork failure in its three prefix runs fails that job. On a job whose runner reports `20261123`, none may fail. If no job lands on `20261129`, the experiment cannot answer the question and is repeated.

RESULT GOES HERE.

## Root cause

Git Bash's `fork` failed in the smoke suite's runner on the hosted runner, and bash cannot recover from a fork failure: Cygwin's `dofork` retries three times and exits, so one failed fork kills the whole suite and every scenario after it. The commit is not the trigger, because `e5d37ae` changes no app or smoke test code and it is the first run on the new image, and the image is not a sufficient trigger either: the same five scenarios ran fifty times on `windows-2025` and fifty on `windows-2022` with no fork failure, and a full suite on `windows-2022` completed with no fork failure. The trigger is the hosted runner's own fork condition, which experiment 3 also saw lose a job outright. A fork failure made certain, with Mandatory ASLR, fails the job with the same `dofork` and `0xC0000142` error, and taking only that mitigation away passes the same five scenarios.

## Files

- `logs/47056593059-app-smoke-tests.log`: the failing job's whole log, attempt 1.
- `logs/47056593059-attempt2-app-smoke-tests.log`: the rerun's job log, which does not exist; the file holds the runner's answer, `log not found: 144771361057`.
- `logs/47056593059-failure-extract.log`: the failing step's image, test and error lines.
- `logs/46991938622-app-smoke-tests.log`: the last passing job's whole log, on the old image.
- `logs/47201248848-probe.log`: experiment 1's log.
- `logs/47201757649-windows-2025.log`, `logs/47201757649-windows-2022.log`: experiment 2's logs, both with `fork failures 0 in 50 scenario runs`.
- `logs/47205580712-windows-2022.log`: experiment 3's log, the full suite with two app test flakes and no fork failure.
- `logs/47205580712-windows-2025.log`: experiment 3's other job, whose log is lost. The file holds the runner's answer, `log not found: 144608682579`, and the job's annotation names the lost communication.
- `logs/47214755031-mitigation-on.log`: experiment 4's cause present log, with `ForceRelocateImages : ON` and the `dofork` failure.
- `logs/47214755031-mitigation-off.log`: experiment 4's cause removed log, all five scenarios passed.
- `workflows/experiment-1-probe.yml` to `workflows/experiment-4-mandatory-aslr.yml`: each experiment's workflow, kept so it can be run again.
