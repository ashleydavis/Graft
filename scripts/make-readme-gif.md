# make-readme-gif.sh

Rebuilds `docs/images/repo-explorer.gif` from the current Graft build. It records the app opening the Graft repo and clicking through to a file diff.

## Usage

```bash
./scripts/make-readme-gif.sh [--commit <hash>] [--file <path>]
```

- `--commit`: the commit whose details the recording opens. Defaults to `e205278a71508400f58ab958965776cc6c8414c3`, the `panes-5` commit.
- `--file`: the changed file whose diff the recording opens. Defaults to `frontend/src/pages/repo-explorer/index.tsx`. The commit must change it.

## What it does

- Builds the Linux app with `build-linux.sh`.
- Opens Graft on the current X11 display at 2880x1400, sets it to Actual Size and records the window with ffmpeg. The recording includes the window title bar and close button.
- Opens the Graft repo through a `tmp/Graft` alias, clicks Commits, the commit and the file, and holds on the file diff.
- Writes `docs/images/repo-explorer.gif` at 1920 wide, 12 frames a second and 128 colours. The temporary recording is deleted.

## Requirements

- Linux and an X11 session with a window manager, so the title bar and close button are in the recording. The script is written for GNOME.
- A screen at least 2880x1400.
- `bun`, `zig`, `ffmpeg`, `jq`, `wmctrl`, `xwininfo`, `xprop` and `xdpyinfo` on `PATH`.
- No other Graft window open. The script refuses to record while one is.

`scripts/lib/xtest.ts` moves and clicks the pointer for the script, through XTest and Bun's FFI.
