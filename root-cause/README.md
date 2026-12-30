# Root causes of the failed release workflows

The `app-smoke-tests` job failed in three release workflows on commit `abd3249`, on 2026-12-30. Each failure has a cause of its own. Every cause below was proven by a run that has it and fails, and a run without it that passes.

## Release Windows

- **Failure:** [run 52680195858](https://github.com/ashleydavis/Graft/actions/runs/52680195858), step "Give git a name and email for the smoke tests": `error: could not lock config file C:/msys64/home/runneradmin/.gitconfig: No such file or directory`, exit code 255.
- **Root cause:** the step before it puts `C:/msys64/usr/bin` first on `PATH`, so `bash` is MSYS2's, which sets `HOME` to `/home/runneradmin`. The runner image has no such directory, so `git config --global` cannot create its file there. The Git identity step was added in `33aec87` without making that directory. No smoke test starts.
- **Proof:** [run 52701584185](https://github.com/ashleydavis/Graft/actions/runs/52701584185), and the same result in [run 52699996675](https://github.com/ashleydavis/Graft/actions/runs/52699996675).

| Job | Difference | Result |
|---|---|---|
| `cause-present` | The two steps as the release workflow has them. | Failed with the same message. |
| `home-directory-made` | Only `mkdir -p "$HOME"` added. | Passed. |
| `git-for-windows-bash` | Only the MSYS2 step left out, so `HOME` is `/c/Users/runneradmin`. | Passed. |

- **Not checked:** the Windows smoke tests themselves. These runs cover the step that failed, and the smoke tests come after it.

## Release macOS arm64

- **Failure:** [run 52680195823](https://github.com/ashleydavis/Graft/actions/runs/52680195823), test `directory-browser`: `directory-browser-current never showed "runner". It showed: home`.
- **Root cause:** `smoke-tests/lib/macos.sh` starts the app with `HOME` set to a directory named `home` inside the test's own directory. `smoke-tests/directory-browser/test.sh` expects the name of the `HOME` the test itself runs with, which is `/Users/runner`. The app shows the home directory it was given, so the test can never pass on macOS.
- **Proof:** [run 52701584146](https://github.com/ashleydavis/Graft/actions/runs/52701584146), and the same result in [run 52699996683](https://github.com/ashleydavis/Graft/actions/runs/52699996683). Both sides use one build of the app.

| Step | Difference | Result |
|---|---|---|
| Cause present | The test expects the name of its own `HOME`, `runner`. | Failed with the same message. |
| Cause removed | The test expects the name of the app's `HOME`, `home`. | Passed. |

## Release Linux

- **Failure:** [run 52680195817](https://github.com/ashleydavis/Graft/actions/runs/52680195817), tests `breadcrumb-collapse` (`the page still showed breadcrumb-collapsed`) and `breadcrumb-trail` (`breadcrumb-page never showed "Repo explorer"`).
- **Root cause:** `bc7ac40` moved the Pull and Push buttons into the top bar and took their width out of the breadcrumb trail's room. In the default 900px window that leaves less room than the full trail needs with the runner's text widths, so the trail collapses where both tests expect it in full.
- **Why it passes on the development machine:** the runner has FreeType 2.14.2 and the development machine has 2.13.2. In the normal hinting mode 2.14.2 gives Mona Sans wider letters, by whole pixels. The full trail needs 557.5px of the 552px it has with 2.14.2, and 542.5px of 556px with 2.13.2.
- **Proof on the runner:** [run 52701584191](https://github.com/ashleydavis/Graft/actions/runs/52701584191), on the failing commit's code. [Run 52699996722](https://github.com/ashleydavis/Graft/actions/runs/52699996722) gave the first measurements.

| Difference | Needed | Room | `breadcrumb-collapse` | `breadcrumb-trail` |
|---|---|---|---|---|
| Cause present | 557.5px | 552px | Failed | Failed |
| Only the buttons take no room | 557.5px | 608px | Passed | Passed |
| Only FreeType 2.13.2 loaded | 542.5px | 556px | Passed | Passed |

- **Proof of the commit:** run locally on `bc7ac40` and its parent `6c0ad82`. Both had the compile fix `5979110` applied, because neither builds without it.

| Commit | FreeType 2.13.2, both tests | FreeType 2.14.2, both tests |
|---|---|---|
| `6c0ad82`, before the buttons moved | Passed | Passed |
| `bc7ac40`, which moved them | Passed | Failed |

- **Other library ruled out:** HarfBuzz 12.3.2, the runner's version, changes no width and the test passes with it.

## Files

| File | What it shows |
|---|---|
| `failed-runs/` | The log of the failed step of each release run. |
| `logs/windows-52701584185.log`, `logs/windows-52699996675.log` | The Windows experiment, all three jobs. |
| `logs/macos-52701584146.log`, `logs/macos-52699996683.log` | The macOS experiment, both sides. |
| `logs/linux-52701584191.log` | The Linux experiment, all three ways, with the trail's measurements. |
| `logs/linux-52699996722.log` | The first Linux measurements on the runner, with its text library versions. |
| `logs/local-libs-1.log`, `logs/local-libs-2.log`, `logs/local-libs-3.log` | `breadcrumb-collapse` locally with the system's libraries, with FreeType 2.14.2 and with HarfBuzz 12.3.2. |
| `logs/local-commit-6c0ad82.log`, `logs/local-commit-bc7ac40.log` | Both breadcrumb tests on each commit with each FreeType. |
| `logs/local-text-widths.log` | The width each FreeType gives the trail's texts in each hinting mode. |
| `test-text-libraries.sh` | Runs a breadcrumb test with chosen FreeType and HarfBuzz packages. |
| `print-text-widths.c` | Prints the widths in `logs/local-text-widths.log`. |

The experiments are the workflows in `.github/workflows/` on this branch. The local runs were on Ubuntu 24.04 with WebKitGTK 2.52.6, the runner's WebKitGTK version.
