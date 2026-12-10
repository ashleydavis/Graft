# Directory browser pane

## Overview

The directory browser pane is the first pane of the repo explorer page, following the Graft style guide's directory browser. It shows the directories inside one directory as a tree, drawn with the tree view component (see [tree-view](../../tree-view/detail.md)) and marks each repo with the Git icon. Opening a repo from it shows the repo's commit history to its right. The pane is there whether or not a repo is open, so the repo explorer page is where repos are found and opened.

## Behaviour

- The pane is a rounded card headed "Directories", laid out as the other panes of the repo explorer are, with the Graft style guide's tokens in the light and dark themes. It is the leftmost pane of the repo explorer page and keeps its width.
- Under its title it shows a Home directory button, an Up one directory button and the breadcrumbs of the directory being looked at, from the root of the file system (the drive on Windows) to that directory. Each step of the breadcrumbs is a button that goes to its directory. The last step is the directory being looked at. Up one directory is disabled at the root.
- Under them it shows the directories inside the directory being looked at as a tree. The tree hides directories whose names start with a dot. A directory that holds a `.git` directory or file is a repo and shows the Git icon in place of the directory icon. A directory with no directories inside it shows "This directory has no directories inside it."
- The browser starts in the directory browsed to last, which Graft keeps as `directoryBrowser.directory` in its state file, or in the user's home directory when none is kept or the kept one is gone. Each directory the browser goes to is kept there.
- Every listing of the file system goes through the Zig backend in the list directory task, a Ziggy task on a worker thread. The frontend never reads the file system itself. The task lists only the directory asked for, so opening the browser reads only the directory being looked at and a directory's contents are read when it is first opened in the tree.
- While a directory is being read, the pane shows "Reading…" in place of the breadcrumbs. A directory that cannot be read shows why in the pane, for example "Graft could not read the directory /data/locked because Graft has no permission to read it. Give your user permission to read it, or choose another directory." A directory opened in the tree that cannot be read shows why under the breadcrumbs and the tree stays as it was.
- Clicking a directory that is a repo, or Enter on it, opens that repo in place of the repo open before and shows its commit history to the right of the directory browser pane: the repo details pane, with its Commits link selected and the commit pane open and active to its right. The commit details, file and changes panes open further to the right as they do from the repo details pane. Clicking a directory that is not a repo only selects it and Enter on it goes into it.
- Each repo row has a menu button at its end, which lists "Open in this window" and "Open in new window". "Open in this window" opens the repo as a click does. "Open in new window" starts a new window of Graft, through `window.ziggy.newWindow`, which opens on the repo explorer with that repo open and its commits showing and leaves this window as it was. The new window is given the repo with the `--open-repo <path>` option on its command line.
- The pane takes part in the repo explorer's keys (see [keys](../keys/detail.md)). It is the active pane when the page opens with no repo open. Right makes the repo details pane active, Left in the repo details pane makes the directory browser pane active and Escape in the repo details pane with no other pane open closes the repo and makes the directory browser pane active. Inside the pane Up and Down move the selection, Enter opens the selected repo or goes into the selected directory, Backspace goes up a directory and the tree view's keys work: E or Space opens or closes the selected directory, F focuses the tree on it, U goes to the directory above and A expands or collapses every directory.
- The breadcrumb trail's "Repo explorer" step stands for the directory browser pane and the steps of the panes to its right follow it (see [layout](../../layout/detail.md)).
- Every element a smoke test touches has a `data-id`.

## Acceptance criteria

- [x] The repo explorer page's first pane is a directory browser pane, a rounded card laid out as the other panes of the repo explorer are. The left sidebar's "Repo explorer" link shows whether or not a repo is open and the page opens on the directory browser pane when no repo is open.
- [x] The pane follows the style guide's directory browser: a Home directory button, an Up one directory button, the breadcrumbs of the directory being looked at (each step a button that goes to that directory) and, under them, the directories inside it as a tree drawn with the tree view component.
- [x] The browser starts in the directory browsed to last, kept in Graft's state file, or in the user's home directory when none is kept or the kept one is gone.
- [x] Each directory that holds a `.git` directory or file is a repo and shows the Git icon in place of the directory icon, as in the style guide.
- [x] While a directory is being read, the pane shows "Reading…" in place of the breadcrumbs. A directory that cannot be read (for example one without read permission) shows why in the pane.
- [x] Every listing of the file system goes through the Zig backend in a Ziggy task. The frontend never reads the file system itself.
- [x] A directory's contents are read when it is first opened in the tree, so opening the browser reads only the directory being looked at.
- [x] Clicking a directory that is a repo (or Enter on it) opens that repo in place of the repo open before and opens its commit history to the right of the directory browser pane: the repo details pane, with its Commits link selected and the commit pane open to its right. The other panes open further to the right as they do from the repo details pane. Clicking a directory that is not a repo only selects it.
- [x] Each repo row has "Open in this window" and "Open in new window". "Open in this window" opens the repo as a click does. "Open in new window" starts a new window of Graft (through `window.ziggy.newWindow`) that opens on the repo explorer with that repo open and leaves this window as it was.
- [x] The pane takes part in the repo explorer's keys: Left and Right move between it and the panes to its right and Escape in the pane to its right closes that pane and makes the directory browser pane active. Inside the pane, Up and Down move the selection, Enter opens the selected repo or goes into the selected directory, Backspace goes up a directory and the tree keys work.
- [x] The breadcrumb trail follows the panes as they open and close, with the directory browser pane as the first pane.
- [x] Every element a smoke test touches has a `data-id`.

## Open questions

None.
