# Keyboard shortcuts overlay: manual test steps

## Start Graft

From the repo root, after the setup in `docs/setup.md`, create the test repo Graft reads:

```bash
./scripts/test/create-test-repo.sh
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

1. Wait for Graft's window to open on the welcome page. Check the top bar shows the breadcrumb trail, then the keyboard shortcuts button (a keyboard icon), then the theme menu's button, with no "Ctrl+/: Show hotkeys" text.
2. Press `?`. Check the overlay stays closed. Press Ctrl+/ (Ctrl and the `/` key, with no Shift, Ctrl on macOS too). Check the overlay shows over the page with the heading "Keyboard shortcuts", a search box with the focus and the shortcuts in one column under the one heading "General", and the page behind it is dimmed. Check the first shortcut is "Open repo" with Ctrl+O (Command+O on macOS), and that the menu items with shortcuts, such as Quit and Reload, and the zoom actions Zoom In, Zoom Out and Actual Size are listed with the keys the menus show. Check "Keyboard Shortcuts" is listed once, with Ctrl and `/`. Check "Pull" is listed with Ctrl+Shift+L and "Push" with Ctrl+Shift+K (Command in place of Ctrl on macOS).
3. Check the title row shows a close button (an X icon) at its right. Hover over it and check its tooltip shows "Close". Click it and check the overlay closes. Press Ctrl+/ again, click outside the overlay on the dimmed page and check the overlay closes. Press Ctrl+/ again to show it.
4. Type `open`. Check only "Open repo" is listed. Clear the search and type `ctrl+q` (on macOS, `⌘Q`). Check only "Quit" is listed. Type `branch` in place of it and check the overlay says no shortcut matches "branch".
5. Clear the search and type `?`. Check the search box shows `?`, the overlay shows that no shortcut matches "?" and the overlay stays open. Type `/` in place of it and check only "Keyboard Shortcuts" is listed.
6. Press Escape. Check the overlay closes. Press Ctrl+/ again and check the search box is empty and every shortcut is listed, then press Escape.
7. Click "About" in the breadcrumb trail. Check the drop-down opens with the focus in its search box.
8. Press `?`. Check the search box shows `?`, the drop-down shows that no page matches "?" and the overlay stays closed.
9. Clear the search box, then press Ctrl+/. Check the overlay shows and the drop-down's search box is still empty.
10. Press Ctrl+/ again, with the focus in the overlay's search box. Check the overlay closes and its search box text is unchanged.
11. Press Escape to close the drop-down. Press Ctrl+/ and check the overlay shows, then press Ctrl+/ and check it closes. Press Ctrl+Shift+/ and check the overlay stays closed.
12. Hold Ctrl+/ down for two seconds, so the key repeats, then let go. Check the overlay shows and stays open. Hold the keys down for two seconds again and check the overlay closes and stays closed.
13. Hover over the keyboard shortcuts button in the top bar. Check its tooltip shows "Show keyboard shortcuts" followed by "Ctrl+/" in the code font. Click the button. Check the overlay shows with the focus in an empty search box and every shortcut listed. Press Escape to close it.
14. Pick Dark from the theme menu in the top bar. Check the keyboard shortcuts button shows in dark colours. Hover over the button and check its tooltip shows in dark colours. Click the button and check the overlay, its shortcuts and its close button show in dark colours. Press Escape to close it.
15. Pick Light from the theme menu. Choose File, then Open repo, and open the test repo at `/tmp/graft/test-repo`. The repo explorer page opens with the repo details pane active. Press Ctrl+/. Check the first group is headed "Repo details pane" and lists Up, Down, Right, Enter and Escape, with what each does, and the "General" group follows. Press Escape.
16. Press Down, then Enter, which open the commit pane and make it active. Press Ctrl+/. Check the first group is headed "Commit pane" and lists Up, Down, Left, Right, Enter and Escape. Type `enter` and check the General group is hidden and the Commit pane group lists Enter alone. Press Escape. Press each listed key in turn, closing what it opens, and check it does what the overlay said.
17. Press Down, then Enter, which open the newest commit's details and make the commit details pane active. Press Ctrl+/ and check the first group is headed "Commit details pane" and lists Up, Down, Left, Right, Enter and Escape. Press Escape.
18. Press Enter, which opens the first file's diff and makes the file pane active. Press Ctrl+/ and check the first group is headed "File pane" and lists Left and Escape only. Press Escape twice: once to close the overlay and once to close the file pane.
19. Press Escape twice more, to close the commit details pane and the commit pane. Press Down, then Enter, which select the Changes link and open the changes pane. Press Ctrl+/ and check the first group is headed "Changes pane" and lists Up, Down, Left, Right, Enter and Escape. Press Escape.
20. In a terminal, run `printf 'A change.\n' >> /tmp/graft/test-repo/notes.txt`. In Graft, close the changes pane with Escape and open it again with Enter, then press Down and Enter, which open the changed file's diff and make its file pane active. Press Ctrl+/ and check the first group is headed "File pane" and lists Left and Escape only. Press Escape.
21. Press Escape twice, to close the file pane and the changes pane. Press Down, then Enter, which select the Branches link and open the Branches pane. Press Ctrl+/ and check the first group is headed "Branches pane" and lists Up, Down, Page Up, Page Down, Home, End, Left, Right, Enter and Escape. Press Escape.
22. Pick Dark from the theme menu, press Ctrl+/ and check the group headings show in dark colours. Press Escape, then open the Help page from the left sidebar, press Ctrl+/ and check the overlay lists the General group alone. Press Escape.
23. Close the window.

## Expected result

Ctrl+/ shows and closes the keyboard shortcuts overlay from anywhere, a text box included, and leaves the box's text as it was. `?` leaves the overlay closed. The overlay lists every shortcut of Ziggy's action list in one column, starting with Open repo's Ctrl+O, and lists Ctrl+/ as the Keyboard Shortcuts action's keys. Its search box filters them by label or keys and types `?` without closing the overlay. Escape, a click outside it and its close button close it, and `?` typed in another text box types the character and leaves the overlay closed. Ctrl+/ shows or closes the overlay once each time Control is held, so holding the keys leaves the overlay as the first press left it. On the repo explorer page the overlay lists the active pane's keys first, under the pane's name, and the General group follows. Elsewhere it lists the General group alone. The search filters every group and hides a group with no match. The top bar shows no "Ctrl+/: Show hotkeys" reminder, and its keyboard shortcuts button, whose tooltip names Ctrl+/, shows the overlay.
