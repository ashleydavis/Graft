# Toasts

## Overview

A user sees why a Git operation failed in the same place every time, whichever pane ran it, and the message stays until they close it, so they have time to read it and copy it out.

## Behaviour

- A toast is the style guide's error message: a MaterialUI `Alert` with the error icon, the danger tint behind the text, a Dismiss button with the tooltip "Dismiss" and, below it, a Copy button with the tooltip "Copy". The two buttons are 16 pixels apart, so a click meant for Copy lands on Copy. Both tooltips open to the right of their buttons, so the Dismiss button stays in view while the Copy tooltip shows. It uses the style guide's tokens, so it follows Graft's light and dark themes.
- Toasts sit at the bottom left of the window, over the page, 360 pixels wide at most, with the style guide's overlay shadow. Each new toast slides up into place under the toasts already there, so the newest is at the bottom. The space around the toasts lets clicks through to the page.
- A toast never closes itself. It stays on screen until its Dismiss button is clicked, so a long error can be read and copied.
- The Copy button copies the toast's full text, with its line breaks, to the clipboard. The button shows a tick with the tooltip "Copied" for a moment once it has copied. The toast stays open.
- The toast's text can be selected with the mouse and copied with Ctrl+C (Cmd+C on macOS).
- At most 5 toasts show at once. A new toast past the limit closes the oldest.
- The text is the backend's error text, with its line breaks kept, so git's output reads as git wrote it. A long text scrolls inside the toast.
- These Git operations show an error toast when they fail: reading the commits, a commit's details, a file's diff in a commit, the working changes and a working file's diff, staging a file, unstaging a file and committing.
- A refused commit shows "Git did not make the commit:" and git's error text. The message stays in the commit message box.
- A pane whose content failed to load (the commit pane, the commit details pane, the changes pane and the file panes) keeps its error row in place of its content, so it still shows why once the toast is dismissed.
- Each toast has the data-id `error-toast`, its text `error-toast-text`, its Copy button `error-toast-copy` and its Dismiss button `error-toast-dismiss`. The area that holds them is `toasts`.

## Acceptance criteria

- [x] A toast is an error `Alert` with its icon, 360 pixels wide at most, at the bottom left of the window, each new toast under the ones already there, with the overlay shadow, a Dismiss button and a Copy button 16 pixels below it.
- [x] A toast never closes itself. It stays on screen until its Dismiss button is clicked.
- [x] The Copy button copies the toast's full text, with its line breaks, to the clipboard.
- [x] The toast's text can be selected with the mouse and copied with Ctrl+C (Cmd+C on macOS).
- [x] At most 5 toasts show at once, and a new toast past the limit closes the oldest.
- [x] Every Git operation that fails shows an error toast with the backend's error text: reading the commits, a commit's details, a file's diff, the working changes and a working file's diff, staging a file, unstaging a file and committing.
- [x] A refused commit shows "Git did not make the commit:" and git's error text, with git's line breaks kept, and the message stays in the box.
- [x] The toast uses the style guide's tokens in the light and dark themes.

## Open questions

None.
