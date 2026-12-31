# Keyboard shortcuts overlay

## Overview

The keyboard shortcuts overlay is a dialog over Graft's window. It is the place Graft lists its keyboard shortcuts. It is built from Ziggy's action list, so each shortcut is written only where its action is declared, and a search box filters it. On the repo explorer page it lists the keys of the active pane first.

## Behaviour

- Ctrl+/ is the one key that shows the overlay. `?` is no shortcut: pressed on a page it leaves the overlay closed, and in a text box it types a question mark.
- Ctrl+/ shows the overlay when it is closed and closes it when it is open, from anywhere in the window, a text box included. A text box with the focus keeps its text as it was. It is Ctrl+/ on every platform, macOS included, matching the Help page and the top bar button's tooltip. Ctrl+/ is the key that gives `/` with Control held and neither Alt nor Command: on a US layout that is Ctrl and the `/` key, with no Shift. Ctrl+Shift+/ gives `?` on that layout, so it leaves the overlay alone. Ctrl+/ opens or closes the overlay once each time Control is held down: holding the keys long enough to repeat, or pressing `/` again before Control is released, leaves the overlay as the first press left it. This is because on some Linux desktops each repeat of a held key reaches the page as a key release and a new press, the same as the user pressing `/` again. Control sends one press when it goes down and one release when it comes up.
- Ziggy's shortcut syntax refuses `/` as a key. Graft matches Ctrl+/ itself, in the overlay, and the overlay keeps the key from doing anything else.
- Graft's Keyboard Shortcuts action, a Ziggy action named `toggle-shortcuts-overlay` with no shortcut, shows the overlay when it is closed and closes it when it is open.
- The Help page's Keyboard entry names Ctrl+/ as the key that works from a text box too (see [help](../help/detail.md)).
- The top bar's keyboard shortcuts button, just after the breadcrumb trail, shows the overlay too. A click runs the Keyboard Shortcuts action. Its tooltip shows "Show keyboard shortcuts" and names Ctrl+/ (see [layout](../layout/detail.md)).
- The overlay reads its shortcuts from `window.ziggy.listActions()`, which gives every action of Graft's and every standard item of its menu with its shortcut as the platform shows it (`Ctrl+O` on Linux and Windows, `⌘O` on macOS). The overlay lists each one that has a shortcut, with its label and its keys, in the order Ziggy lists them, so Graft's own actions come first and the list starts with Open repo's `Ctrl+O`. It lists the Keyboard Shortcuts action in its place in that order with Ctrl+/ as its keys. Ctrl+/ is the one shortcut the overlay writes itself, because Ziggy's list holds only Ziggy's shortcuts. Any tooltip that shows a shortcut reads it from the same list.
- Every action's shortcut is kept clear of the web view's own keys (reload and the developer tools), as `backend/src/test/actions.test.zig` checks. The zoom keys belong to Graft's own zoom actions (see [zoom](../zoom/detail.md)).
- The General group lists the toolbar's Pull with Ctrl+Shift+L and Push with Ctrl+Shift+K (Cmd on macOS), read from the action list like every other shortcut (see [toolbar](../toolbar/detail.md)).
- The shortcuts are listed in groups, each under a heading, as the style guide's keyboard shortcuts overlay groups its shortcuts. The shortcuts from Ziggy's action list, Ctrl+/ among them, are in a group headed "General".
- On the repo explorer page the overlay lists the keys of the active pane first, in a group headed by the pane's name, and the General group follows. The active pane is the one the keys act on (see [repo explorer keys](../repo-explorer/keys/detail.md)). There is a group for each pane: "Repo details pane", "Branches pane", "Commit pane", "Commit details pane", "File pane", "Changes pane" and, for the changes pane's file pane, "File pane". Each group lists only the keys that do something in its pane, with what each does there:
  - Repo details pane: Up and Down select the link above or below, Right makes the pane to the right active, Enter opens the selected link's pane and Escape closes the rightmost pane.
  - Branches pane: Up and Down open the branch above or below, Page Up and Page Down the branch a page above or below, Home and End the first or last branch, Left makes the repo details pane active, Right makes the commit pane active, Enter opens the selected branch's commits and Escape closes the rightmost pane.
  - Commit pane: Up and Down select the commit above or below, Left makes the pane to the left active, Right makes the commit details pane active, Enter opens the selected commit's details and Escape closes the rightmost pane.
  - Commit details pane: Up and Down open the commit above or below, or the file above or below while a file is open, Left makes the commit pane active, Right makes the file pane active, Enter opens the selected file's diff and Escape closes the rightmost pane.
  - File pane of a commit: Left makes the commit details pane active and Escape closes the file pane.
  - Changes pane: Up and Down select the changed file above or below, Left makes the repo details pane active, Right makes the file pane active, Enter opens the selected file's diff and Escape closes the rightmost pane.
  - File pane of a changed file: Left makes the changes pane active and Escape closes the file pane.
- Each pane's keys are written in one table in the frontend, with what each does in that pane. The repo explorer page takes the keys it handles from the same table.
- The repo explorer page sets the active pane in the layout each time another pane becomes active, and clears it when the page closes, and the layout keeps the selected pane or page that the command palette reads too, so the overlay opened while another pane is active shows that pane's group first. On every other page, and on the repo explorer page with no repo open, the overlay lists the General group alone.
- The groups are listed in one column, which scrolls when it is taller than the overlay leaves room for.
- A search box at the top of the overlay has the focus when the overlay opens. Typing there filters every group to the shortcuts whose label or keys contain the text, ignoring case, and hides a group with no match. When no shortcut in any group matches, the overlay says no shortcut matches the text. The search is cleared each time the overlay closes.
- The search box is a text box, so `?` typed there types a question mark, which no shortcut matches, and the overlay stays open. Escape closes the overlay.
- When Ziggy cannot give the action list, the overlay shows why in place of the list.
- A click outside the overlay closes it.
- The overlay's title row has a close button at its right, an X icon button with the tooltip "Close", as the style guide's overlay has. A click on it closes the overlay.
- The overlay shows over every page. The page behind it is dimmed.
- The overlay shows the heading "Keyboard shortcuts" with the close button at its right, then the search box, then the groups of shortcuts.

## Acceptance criteria

- [x] Ctrl+/ is the only key that shows the keyboard shortcuts overlay. `?` pressed on a page leaves it closed.
- [x] Ctrl+/ or Escape closes it.
- [x] A click outside the overlay closes it.
- [x] The overlay's title row has a close button at its right, an X icon button with a "Close" tooltip, that closes the overlay.
- [x] `?` typed in a text box types the character and leaves the overlay closed.
- [x] Showing and closing the overlay is a Ziggy action with no shortcut, which the top bar's button runs.
- [x] The overlay and any tooltip read the shortcuts from `window.ziggy.listActions()`. The one shortcut written into the overlay itself is Ctrl+/, which Ziggy's shortcut syntax refuses.
- [x] The overlay shows each action's label and shortcut and lists Ctrl+O first.
- [x] No shortcut clashes with the web view's own keys (reload, developer tools).
- [x] The overlay lists the toolbar's Pull and Push with their keys, Ctrl+Shift+L and Ctrl+Shift+K.
- [x] The shortcuts are listed in one column that scrolls when it is long.
- [x] A search box at the top of the overlay has the focus when it opens. Typing filters the shortcuts to those whose label or keys match.
- [x] While typing in the search box, `?` types a question mark and does not close the overlay. Escape still closes it.
- [x] Ctrl+/ opens the shortcuts overlay, and closes it when it is open.
- [x] Ctrl+/ opens it while the focus is in a text box, and does not type into the box.
- [x] The Help page names Ctrl+/ as the key that shows the overlay, and the top bar runs from the breadcrumb trail straight to the keyboard shortcuts button.
- [x] The overlay lists Ctrl+/ as the Keyboard Shortcuts action's keys, and lists no `?`.
- [x] The top bar has a button, with a tooltip naming Ctrl+/, that opens the overlay.
- [x] The button follows the Graft style guide.
- [x] The overlay lists the keys of the active pane first, in a group headed by the pane's name, and every other shortcut follows in a group headed General.
- [x] On the repo explorer page the first group lists each key that does something in the active pane and what it does there.
- [x] There is a group for each pane: the repo details pane, the Branches pane, the commit pane, the commit details pane, the file pane, the changes pane and the changes pane's file pane.
- [x] On a page with no keys of its own, the overlay lists the Ziggy shortcuts in one group.
- [x] Each pane's keys are written in one table in the frontend, with what each does in that pane.
- [x] The overlay opened while another pane is active shows that pane's group first.
- [x] The search box filters every group by label or keys, ignoring case, and hides a group with no match. When no shortcut matches, the overlay says so.

## Open questions

None.
