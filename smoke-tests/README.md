# Graft's smoke tests

Each directory here that holds a `test.sh` is a smoke test, which starts the real app and checks what it shows. [smoker](https://github.com/ashleydavis/smoker)'s command, `smk`, runs them side by side, each in a lane. Terms are defined in [Ziggy's glossary](https://github.com/ashleydavis/ziggy/blob/main/docs/glossary.md).

## How to run them

`mise.toml` locks the version of `smk`. Run these from anywhere in the project:

| Command | What it does |
| --- | --- |
| `bun run test:smoke` | Runs every smoke test and records the pass with what-changed. |
| `smk` | Runs every smoke test. |
| `smk about-page` | Runs one smoke test. |
| `smk 'commit-*'` | Runs the smoke tests whose names start with `commit-`. |
| `smk --lanes 1 about-page` | Runs one smoke test and shows every line of its output, for debugging. |
| `smk --repeat 2 about-page` | Runs two copies of a smoke test at once, to check it can run beside others. |

After a failure `smk` prints the test's output and its logs, and keeps its directory to look at. smoker's [reference](https://github.com/ashleydavis/smoker/blob/HEAD/docs/reference.md) covers every option.

## How many run at once

`lanes` in `smoke.toml` sets how many smoke tests run at once, and `SMK_LANES` changes it for one run. On Linux each test's app has a virtual display of its own, so the tests share no window focus or clipboard.

On macOS and Windows every app opens on the one desktop, so two tests at once would share its clipboard and its focus. Run them in one lane there, as the release workflows do:

```bash
SMK_LANES=1 bun run test:smoke
```

## How a run works

[setup.sh](setup.md) builds Graft once and puts it in the run directory. `smk` then gives each test an empty directory of its own and the timeout `smoke.toml` sets, and fails a test that leaves a process running.

`start_test_app` starts the [remote control server](https://github.com/ashleydavis/ziggy/blob/main/tools/remote-control-server/README.md) on ports the system chooses, reads the ports from the line it prints when it listens and starts the app with `--remote-control` and the server's app port. The app connects out to the server. The smoke test sends its commands to the server's script port. Every smoke test runs in the light theme, passed as `--theme`, unless `ZIGGY_THEME` is set, so none depends on the system's theme. Each keeps the app's config and state files in its own directory, through `GRAFT_CONFIG_DIR` and `GRAFT_STATE_DIR`, so none reads or writes the developer's own.

## How to add one

Make a directory here with a `test.sh` that sources `../lib/common.sh` and a `test.md` that describes it. The test writes only inside `$ZIGGY_TEST_DIR`, so it can run beside every other test. It starts the app with `start_app_on_start_page`, opens pages with `open_sidebar_page`, and finds the page's elements by their `data-id` with `click`, `text_of` and `wait_for_text`. [lib/common.md](lib/common.md) describes every helper.
