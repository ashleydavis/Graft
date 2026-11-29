# Toasts: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create the test repo at `/tmp/graft/test-repo`, change a file in it, add a pre-commit hook to it that fails and make a folder that is not a repo:

```bash
./scripts/test/create-test-repo.sh
printf 'The changed note.\n' > /tmp/graft/test-repo/notes.txt
mkdir -p /tmp/graft/test-repo/.git/hooks
printf '#!/bin/sh\necho "The pre-commit hook refused the commit." >&2\nexit 1\n' > /tmp/graft/test-repo/.git/hooks/pre-commit
chmod +x /tmp/graft/test-repo/.git/hooks/pre-commit
mkdir -p /tmp/graft/not-a-repo
```

Then build and run Graft with the command for your platform:

```bash
bun run linux
```

```bash
bun run windows
```

```bash
bun run macos
```

## Steps

1. Wait for Graft's window to open on the welcome page, then click "Open repo" and choose `/tmp/graft/test-repo`.
2. Click "Changes", then the double chevron on the notes.txt row to stage it.
3. Type "Change the note" in the message box and click the Commit button. Check an error toast slides up at the bottom left of the window, no wider than 360 pixels, with a red tint, the red circled cross icon, a shadow under it and a Dismiss button with an X. Check it shows "Git did not make the commit:" with "The pre-commit hook refused the commit." on the line under it, the commit section shows no error and the message stays in the box.
4. Wait a few seconds and check the toast closes by itself.
5. Click the Commit button twice, quickly. Check two toasts show, one above the other, the newer one at the bottom. Click the top toast's Dismiss button and check it closes at once while the other stays.
6. Hover a toast's Dismiss button and check its tooltip shows "Dismiss".
7. Choose File, then "Open repo", and choose `/tmp/graft/not-a-repo`. Click the "Commits" link. Check an error toast shows "Running git log failed, so the commits could not be read." and the commit pane's error row shows it too. Check the error row stays after the toast closes.
8. Choose Dark from the theme menu in the top bar and repeat steps 1 to 3. Check the toast is drawn in dark colours, its text is readable and the shadow shows against the page.
9. Close the window.

## Expected result

Every failed Git operation shows the backend's error text in an error toast at the bottom left of the window, with git's line breaks kept. Toasts stack with the newest at the bottom, close on Dismiss and close themselves after a few seconds, in the light and dark themes. A pane that could not read its content keeps its error row once the toast has closed.
