# Root cause: staging fails when the folder opened as the repo is not the repo's top level

## The failure

The developer opened the project repo in Graft, clicked todo.md in the Changes pane and clicked its
stage button. Graft showed the error toast:

> Running git add failed, so the file was not staged. Check that the file still has changes. Git's
> output is in Graft's log.

Clicking the same file showed an empty diff pane. Graft's log held git's own words each time,
at 20:22, 20:50 and 21:14:

```
[TOOL] == [Worker N] git stderr ==
fatal: pathspec 'todo.md' did not match any files

[ERROR] [Worker N] git add exited with an error, so the file was not staged.
```

Graft's log records the error but not the repo path, so the folder that window had open cannot be
recovered from it. That gap is why the folder below is shown by experiment rather than from the log.

## The root cause

Graft takes the folder the user picks as the repo and runs every git command with
`git -C <that folder>`, without checking the folder is the repository's top level. Inside a
repository, that mismatch does this:

- `git status --porcelain`, which fills the Changes pane, prints paths relative to the repository's
  top level. The pane therefore lists the whole repository's changes and looks exactly like the
  repository opened at its top.
- `git add` and `git diff` read those paths relative to the folder git runs in. A file at the
  repository's top level is not there, so staging fails with `pathspec ... did not match any files`
  and the diff is empty.

Every row for a file above the opened folder is unstageable and has an empty diff. Both Open repo
paths, the welcome page's button and the File menu's item, accept such a folder, and so does the
repo explorer's "Open in new window".

## How it was proven

All runs are local, on Linux, with the app built from the failing branch commit 1d2d474. Each run
uses `smoke-tests/root-cause-project-open/test.sh`, which opens a given folder as the repo, clicks
todo.md's row, clicks its stage button and prints the diff, the toast and every git command the
instrumented backend logged with its arguments (the repo path after `-C`).

- **Cause present, on the developer's own repo**: opened `.../playbook/project/docs`, a folder
  inside the repo. The Changes pane showed "2 files, 1 staged" with todo.md in it, the diff pane
  was empty, and the stage click showed the toast above. The log held:
  `EXPERIMENT git argv: -C /home/ash/projects/git-client/playbook/project/docs add -- todo.md` and
  `fatal: pathspec 'todo.md' did not match any files`. The file stayed unstaged.
  Run: `runs/project-docs/output.txt`.
- **Cause removed, on the same repo's own tree**: the project repo's linked worktree at its top
  level, with todo.md modified, staged the file ("5 files, 1 staged") and showed the diff, no toast.
  Run: `runs/worktree-top/output.txt`.
- **The developer's repo opened by its own path works**: opened `.../playbook/project`, every
  command ran with `-C` at that path and the todo.md row's diff pane showed the diff. So the repo
  itself is not the failing condition; the folder opened is.
  Run: `runs/project-open/output.txt`.
- **Both sides with nothing else varying**, on a test repo made for the purpose: opened on its
  `docs/` folder, staging failed ("2 files, 0 staged" after the click); opened on the test repo
  itself, the same click staged the file ("2 files, 1 staged"). Runs: `runs/cause-present/output.txt`
  and `runs/cause-removed/output.txt`, by `smoke-tests/root-cause-stage-subdirectory/test.sh`.

The scenario exits 0 only when the expected side happens, so each run proves its own side.

Commands, from the experiment worktree, each run through `mise exec --`:

```
ROOT_CAUSE_OPEN=<folder> ROOT_CAUSE_EXPECT=fail|pass ROOT_CAUSE_OUT=root-cause/runs/<name> bash smoke-tests/run.sh linux root-cause-project-open
ROOT_CAUSE_EXPECT=fail|pass ROOT_CAUSE_OPEN=top bash smoke-tests/run.sh linux root-cause-stage-subdirectory
```

## Files

- `runs/project-docs/output.txt`: the failing run on the developer's repo, with the empty diff, the
  toast, the logged `-C .../project/docs` and the pathspec error.
- `runs/project-docs/graft-*.log`, `graft-*-errors.log`: that run's app log and error log.
- `runs/project-open/output.txt` and its logs: the project repo opened by its own path, with the
  diff shown and every command logged at that path.
- `runs/worktree-top/output.txt` and its logs: the passing side at the top level of a linked
  worktree of the same repo.
- `runs/cause-present/` and `runs/cause-removed/`: the two sides on a test repo made for the
  experiment, each with its whole output and app logs.
- `../smoke-tests/root-cause-project-open/test.sh` and
  `../smoke-tests/root-cause-stage-subdirectory/test.sh`: the scenarios.
- `../backend/src/lib/git-interface.zig`: the instrumentation that logs each command's arguments.

## Not shown

- Which folder the developer's window actually had open. The app logs no repo path. The
  instrumented build now logs it, so the next occurrence names it.
- Staging a file in the project repo's main checkout. Doing so would change that checkout's index,
  so the passing side was shown on a linked worktree of the same repo and on a test repo instead.
- Whether every command has the same mismatch. `add` and `diff` were shown; commit, restore and the
  log reads use the same repo path and were not each exercised.
