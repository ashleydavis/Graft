/readme-gif records docs/images/repo-explorer.gif with scripts/make-readme-gif.sh.

It checks that this machine can record (Linux X11, a window manager, a screen at least 2880x1400, no other Graft window), runs the script through mise, and checks the GIF afterwards.

The script occasionally misses its first pointer click and reports that the repo explorer did not show. The command retries it up to three times for that failure only.

Leave the mouse and keyboard alone while it runs, because it drives the real pointer in a real Graft window.
