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

## Experiments

Each experiment runs on a branch of its own, with only its workflow kept on the branch so a push runs it and nothing else. The workflows and their logs are beside this file.

### Experiment 1: what changed in the image, and does a plain fork loop fail?

Run [47201248848](https://github.com/ashleydavis/Graft/actions/runs/47201248848), on `windows-2025` and `windows-2022` in parallel. The job printed the image version, the D: volume's filesystem, the system exploit protections and `ForceRelocateImages` (the documented cause of this dofork message), then ran a loop of command substitutions, subshells and `ps` forks, the primitives the suite uses.

Both images reported `ForceRelocateImages NOTSET` and `File System Name : NTFS` for D:. Neither failed a fork: `windows-2022` reached 1500 forks and `windows-2025` reached 1000, both with 0 failures, when the run was cancelled at 20:57:54Z, 89 seconds into the step and before the loop's 2000th fork.

That rules out the documented causes for this runner: Mandatory ASLR is off, and D: is still NTFS, so the new image's ReFS change does not apply. A plain fork loop is not enough to fail the runtime. The fault needs the suite's own load.

### Experiment 2: the five scenarios that ran before the crash, ten times on each image

Run [47201757649](https://github.com/ashleydavis/Graft/actions/runs/47201757649). It builds once, then runs `about-page`, `active-pane-in-view`, `breadcrumb-collapse`, `breadcrumb-drop-downs` and `breadcrumb-trail` ten times each, on `windows-2025` and `windows-2022` in parallel. It prints the process count before each scenario, and the whole scenario log when a fork failure hits.

Stated before the runs: any fork failure in any iteration fails that side. `windows-2022` must show none. `windows-2025` must show at least one.

Result: both jobs succeeded. Fifty scenario runs on each image, zero fork failures on either. That shows the failure is rarer than one in fifty of these scenario runs, and rules the image out as a sufficient cause for the five scenarios alone.

### Experiment 3: the failing step's own command, three full-suite runs on each image

Run [47202386579](https://github.com/ashleydavis/Graft/actions/runs/47202386579). Experiment 2 ran the suite through `bash smoke-tests/run.sh`, without the `bun run test:smoke` wrapper or the `tee` pipeline the failing step uses, so it did not have the environment the suite saw on the runner. This experiment runs the step's own command, `bun run test:smoke 2>&1 | tee <log>`, three times on each image. It prints C: and D: free space and free physical memory before each run.

Stated before the runs: any fork failure in any of the three full-suite runs fails that side. `windows-2025` must show at least one. `windows-2022` must show none.

Result: the `windows-2022` job ran one full suite and failed it on two app test flakes, not on a fork: `Passed 59, failed 2. Failed: commit-info-copy page-keys.` The step's loop stopped there because GitHub's bash shell runs the step with `-e`, which the experiment did not turn off. The `windows-2025` job ran for 50 minutes and its log is not available: the job's log URL returns `BlobNotFound`, and the job's annotation is `The hosted runner lost communication with the server. Anything in your workflow that terminates the runner process, starves it for CPU/Memory, or blocks its network access can cause this error.` That is the same runner-level loss the failing workflow's own comments describe for runs 45790519666 and 45815238631, and it left no log to read.

So the full suite through the failing step's command runs on `windows-2022` with no fork failure in 61 scenarios, and hits the app's known test flakiness. On `windows-2025` the runner itself was lost before it could report, which is a failure of the same environment and not of the code under test.

### Experiment 4: make the cause happen, and take only it away

The run link goes here once it has run. The original failure's trigger was a transient fork failure on the hosted runner, which experiment 2 could not reproduce in fifty scenario runs on either image and experiment 3 lost to the runner's own failure. What the original failure does show is a fork failure in the suite runner. Mandatory ASLR (`ForceRelocateImages`) is the documented way to make Cygwin's fork fail with the same `dofork` error and `0xC0000142`, so this experiment makes the cause happen every time on one side and takes only that mitigation away on the other. Both sides run on `windows-2022`, which kept its logs, so the evidence survives.

Stated before the runs: the mitigation on job fails in the suite with `dofork` and `0xC0000142`. The mitigation off job runs the same five scenarios and passes. Everything else, the image, commit, steps and commands, is the same on both sides.

RESULT GOES HERE.

## Root cause

ROOT CAUSE GOES HERE.

## Files

- `logs/47056593059-app-smoke-tests.log`: the failing job's whole log.
- `logs/47056593059-failure-extract.log`: the failing step's image, test and error lines.
- `logs/46991938622-app-smoke-tests.log`: the last passing job's whole log, on the old image.
- `logs/47201248848-probe.log`: experiment 1's log.
