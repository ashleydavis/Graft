# test-everything.sh

Runs the checks whose watched files changed since each last passed, so a change runs only the checks it can affect. The checks run at the same time, so a run takes about as long as its slowest check. what-changed decides which checks changed, from the targets in `what-changed.yaml`. This script runs them. The Git pre-commit hook runs it before every commit. It follows the driver script in what-changed's AI quick reference (https://github.com/ashleydavis/what-changed/blob/main/docs/AI-QUICK-REF.md).

## Usage

`bash scripts/test-everything.sh [--plan]`, from anywhere: it runs from the app's directory. `what-changed` and `bun` must be on `PATH`, at the versions `mise.toml` locks.

## Options

- No option: runs every check `what-changed targets` reports, all at once.
- `--force`: runs every check that can run on this machine (`what-changed targets list`), changed or not.
- `--plan`: prints the checks that would run and runs none of them.

## Behaviour

Each target maps to one command: `compile` to `bun run compile`, `test` to `bun run test`, `test-zig` to `bun run test:zig` and `test-smoke` to `bun run test:smoke`. A target with no command in the script stops the run with an error.

Each of those `package.json` commands ends with `what-changed baseline capture <target>`, chained with `&&`, so a check records its baseline when it passes however it was started. Each check writes to a log of its own under `tmp/`, and the script prints that log when the check ends, so the output of two checks is never mixed. When a check fails, the script stops the checks still running and exits non-zero. It removes the logs on every exit.
