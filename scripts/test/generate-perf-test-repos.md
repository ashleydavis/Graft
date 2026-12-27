# test/generate-perf-test-repos.sh

Generates the performance test repos at small, medium and large sizes, so the performance tests measure Graft on the same repos on every machine and every run. Each repo comes out with the same commits and the same hashes every time.

Every input that decides a repo's content is fixed in the script: the random seed, the author and committer names and emails, the commit dates and the commit messages. Git runs with an empty global config, the system config switched off and an empty template, as in `create-test-repo.sh`, so the repos come out the same on every machine. Because every input is in the script, the script's hash changes whenever the repos would. A cache of the repos can be keyed on it.

The script builds each repo with one `git fast-import` stream and then checks out `main`, so the working tree is ready to open in Graft.

## Sizes

Each count is taken at the last commit on `main`.

- `small`: 10 commits and 10 files.
- `medium`: 10,000 commits and 5,000 files.
- `large`: 100,000 commits and 50,000 files.

The files are added evenly through the history, starting with the first commit. The other commits each change one short text file picked at random. Authors are picked at random from a fixed list. Commits are ten minutes apart from 2026-01-01.

## The large repo's extras

The large repo also holds the files below, counted among its files and commits. Their sizes are named constants at the top of the script.

- A deep directory: `deep/` with `DEEP_DIRECTORY_DEPTH` (40) nested directories below it and one file at every level.
- A wide directory: `wide/` with `WIDE_DIRECTORY_ENTRY_COUNT` (5000) subdirectories, each holding one file, so one directory holds thousands of directories for a directory browser to list.
- Big binary files: `BINARY_FILE_COUNT` (4) files in `assets/`, each `BINARY_FILE_SIZE_BYTES` (8388608 bytes, 8 MiB) of random bytes.
- Big diffs: `big-diff/generated.txt` has `BIG_DIFF_LINE_COUNT` (20000) lines. `BIG_DIFF_COMMIT_COUNT` (5) commits spread through the history rewrite every line of it, so each of those diffs removes every line and adds as many new ones.

## How it is invoked

```bash
./scripts/test/generate-perf-test-repos.sh <size>
./scripts/test/generate-perf-test-repos.sh <size> <directory>
```

With no argument it prints its usage and exits with 2.

## Arguments

- `size`: `small`, `medium`, `large` or `all`. `all` generates every size.
- `directory` (optional): the directory each repo is generated into, as `<directory>/<size>`. Without it the repos are generated into `tmp/perf-test-repos/` in the project, so each worktree generates its own.

The script marks each repo it makes. Run again on the same directory, it deletes the repo it made before and makes it again. It runs only when each `<directory>/<size>` is missing or is a repo it made. It checks every size before it touches any repo, so it deletes only the repos it made.

It exits with 2 when the size is missing or unknown or when given more than two arguments. It exits with 1 when it refuses a repo's directory.
