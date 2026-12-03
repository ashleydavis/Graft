---
description: Record Graft's README GIF from the current build, retrying the known intermittent first click, and check the GIF that is written.
---

# Record the README GIF

Rebuild `docs/images/repo-explorer.gif` by running `scripts/make-readme-gif.sh`. The script builds the Linux app, opens Graft, records the window as the repo explorer opens a commit and a file diff, and turns the recording into the GIF. Read `scripts/make-readme-gif.md` first.

## Before running

Check these first. Report the one that fails and make no change.

- Linux with an X11 session: `echo "$XDG_SESSION_TYPE"` prints `x11`.
- A window manager is running: `wmctrl -m` names one.
- A screen at least 2880x1400: `xdpyinfo | awk '/dimensions:/ {print $2}'`.
- No other Graft window is open. The script refuses to record while one is.
- `tmp/Graft` is either absent or a symlink to `..`. The script opens the repo through it.

The script drives a real Graft window and moves the real pointer. Tell the human the window will open and the pointer will move, and ask them to leave the mouse and keyboard alone until it finishes. Do not touch the recorded window or switch desktops.

## Run

Run from the project root through mise, so the pinned `bun` and `zig` are used:

```bash
mkdir -p tmp
mise exec -- bash ./scripts/make-readme-gif.sh 2>&1 | tee tmp/readme-gif-run.log
```

The build takes a minute and the recording about fifteen seconds. The script writes `docs/images/repo-explorer.gif`, replacing the old one. Its recording and palette are temporary and it deletes them.

## When it fails

The script has been seen to fail intermittently at its first click: it prints `The page never showed repo-explorer-page.` and then `The repo explorer did not show.`, and nothing else, because the synthetic click on the welcome page's Open repo button did not land. Run it again, up to three times, and say how many attempts it took. Change nothing in the script.

Any other failure names its own cause. Report it with the log and stop.

## Check the result

- The GIF's time is after the run started, and its size is not zero: `stat -c '%y %s' docs/images/repo-explorer.gif`.
- It is 1920 pixels wide, 12 frames a second and about eight to ten seconds long: `ffprobe -v error -show_entries format=duration,size:stream=width,height,nb_frames,r_frame_rate -of default=noprint_wrappers=1 docs/images/repo-explorer.gif`.
- The last frame shows the repo explorer with the Commits list, the selected commit's changed files and the file diff. Extract it under `tmp/` with ffmpeg and look at it before saying the GIF is good.

## Report

One short list: whether the GIF was written, the attempts it took, its width, height, frame count, duration and size, and its path. Say plainly if it failed.
