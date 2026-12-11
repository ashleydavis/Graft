# Root cause: staging a file fails when Graft is opened on a directory inside a repo

## The failure

The developer opened a repo in Graft, clicked a file in the Changes pane (todo.md in the project repo)
and clicked its stage button. Graft showed the error toast:

> Running git add failed, so the file was not staged. Check that the file still has changes. Git's
> output is in Graft's log.

Graft's log (`~/.local/share/au.com.codecapers.graft/logs/`) held only git's own words:

```
[TOOL] == [Worker 3] git stderr ==
fatal: pathspec 'todo.md' did not match any files

[ERROR] [Worker 3] git add exited with an error, so the file was not staged.
```

Clicking the same file showed an empty diff pane. The log does not record the repo path the app
held, so the exact folder opened in that window cannot be recovered from it.

## The root cause

Graft opens whatever folder the user picks as the repo, without checking that the folder is the
repository's top level. When the folder is inside a repository, the git commands run with
`git -C <that folder>`:

- `git status --porcelain`, which fills the Changes pane, prints every path relative to the
  repository's top level, so the pane lists the whole repo's changes and looks exactly like the repo
  opened at its top level.
- `git add` and `git diff` read those paths relative to the folder git runs in, where a file at the
  repository's top level is not, so staging fails with `pathspec ... did not match any files` and the
  diff is empty.

Every change row for a file above the opened folder is therefore unstageable, and its diff pane is
empty. Both Open repo paths (the welcome page's button and the File menu's item) accept such a
folder, and so does anything else that passes a folder into the repo explorer.

## How it was proven

The scenario `smoke-tests/root-cause-stage-subdirectory/test.sh` creates a test repo, changes its
`notes.txt` and adds `docs/keep.txt`, starts the real app, opens the Changes pane and clicks
`notes.txt`'s stage button. The two runs differ in one thing only: the folder opened as the repo.

- **Cause present** (`ROOT_CAUSE_OPEN=<repo>/docs`): the pane shows "2 files, 0 staged" and lists
  notes.txt, the diff pane is open and empty, and the stage click fails with the toast above. The
  app's log holds `fatal: pathspec 'notes.txt' did not match any files`, and the file stays
  unstaged. This is the developer's failure.
- **Cause removed** (`ROOT_CAUSE_OPEN=top`, the repo's top level): the same click stages the file,
  the pane shows "2 files, 1 staged", the diff pane shows the diff and no toast appears.

The scenario exits 0 only when the expected side happens, so each run proves its own side.

Commands, from the experiment worktree:

```
ROOT_CAUSE_EXPECT=fail ROOT_CAUSE_OUT=root-cause/runs/cause-present bash smoke-tests/run.sh linux root-cause-stage-subdirectory
ROOT_CAUSE_EXPECT=pass ROOT_CAUSE_OPEN=top ROOT_CAUSE_OUT=root-cause/runs/cause-removed bash smoke-tests/run.sh linux root-cause-stage-subdirectory
```

(run through `mise exec --`, as the project's tool versions are pinned)

## Files

- `runs/cause-present/output.txt`: the failing run's whole output, with the toast text, the empty
  diff and the git error.
- `runs/cause-present/graft-*-2207981.log` and `graft-*-2207981-errors.log`: that run's app log and
  error log, copied from the app's data directory.
- `runs/cause-removed/output.txt`: the passing run's whole output, with the file staged and the diff
  shown.
- `runs/cause-removed/graft-*-2210720.log` and `graft-*-2210720-errors.log`: that run's app log and
  error log.
- `../smoke-tests/root-cause-stage-subdirectory/test.sh`: the scenario that ran both sides.

## Not shown

- Which folder the developer's window actually had open. The app logs no repo path, so the
  evidence proves the mechanism, not that exact session.
- The behaviour with a folder inside a repo that is git-ignored, such as `worktrees/` in the project
  repo. Git then refuses the path with "The following paths are ignored", a different error.
- Whether every other command has the same mismatch. `git add` and `git diff` were shown; commit,
  restore and the log reads use the same repo path and were not each exercised.
