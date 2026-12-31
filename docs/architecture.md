# Graft architecture

How Graft is built: its parts, how they fit together and why. For how to set up and develop it, see [development.md](development.md). For what it does, see the spec in [spec/](spec/README.md).

## Overview

Graft is a Ziggy app. A React frontend runs in the system web view and holds most of the code. A Zig backend does everything that touches Git, the file system or the computer. A native app for each platform opens the window, hosts the web view and carries messages between the two. The split is the line between what can be drawn and decided in the page and what has to reach outside it: the frontend asks, the backend does the work and answers.

High level overview of the project:

```mermaid
flowchart LR
    user[User] --> frontend[Frontend<br/>React in the system web view]
    frontend -- messages and tasks<br/>window.ziggy --> native[Native app<br/>window, web view, menu, dialogs]
    native -- message bridge --> main[Backend main thread<br/>message handlers]
    main -- queues --> workers[Backend worker threads<br/>tasks]
    workers -- runs --> git[git]
    workers --> fs[(File system)]
    main -- message responses and events --> native
    workers -- task events and results --> native
    native --> frontend
```

## Components

### Frontend

- Lives in `frontend/`. TypeScript, React, TanStack, MaterialUI, Tailwind and Font Awesome icons, bundled by Vite and embedded in the app.
- Owns everything the user sees: the pages, the layout and the state of the window. The open repo's path is part of that state, kept in `RepoContext` above the router so it stays loaded while the user moves between pages. The repo explorer page sends the breadcrumb trail a step for each open pane through `PaneTrailContext`, which the layout fills, because the layout draws the trail and the router shows the page without passing it props. In the same way the repo explorer page sets its active pane through `ActivePaneContext`, and the layout keeps the selected pane or page, the active pane or else the page shown, so the command palette and the keyboard shortcuts overlay drawn over every page and the right sidebar's Help pane, whose text is written in `lib/context-help.ts`, read one value.
- Keeps its logic in plain functions under `src/lib/`, so the UI is a thin layer over unit tested code.
- Every tree draws with the tree view's rows, guide lines and toggles, so every tree looks and behaves the same. The directory browser's tree is drawn by the `TreeView` component, which draws the items a page gives it and sends the page each directory the user opens, so a page that reads a directory's items through the backend reads them only as they are needed. A file list's tree lays its files out as tree rows, with `fileTreeEntries` in `lib/file-list-view.ts`, and draws them with the same row component.
- Every table draws with the one table component, `DataTable`, so every table's header row and its columns look and behave the same. A table's columns are defined in `frontend/src/lib/table-columns.ts` with the width each starts at and the limits it may be dragged within, and the resize handle after each column, drawn over the header row and the rows alike, sets a width the table saves in Graft's state file, so a table opens with its columns as the user left them.
- The layout listens for every task's `git-command` event and keeps each pane's and page's commands and their durations by the source its tasks are queued under, for as long as the app runs. Each repo explorer pane queues its tasks under its own name (`frontend/src/lib/panes.ts`). The right sidebar's Git commands panel shows the two most recent commands of the active pane (three for the repo details pane, so its branch and tag reads and the `git rev-parse --show-toplevel` that opened the repo all show), which the repo explorer page sets through `ActivePaneContext` as it changes and clears when it closes, or of the page shown while no pane is active, how long each took and the total time of every command kept for it.
- Each feature whose action works on every page registers the action's handler in a hook of its own, such as `useOpenRepoAction`, and the layout calls one hook per feature.
- Must not reach Git, the file system or the computer. It asks the backend through `window.ziggy`.

### Backend

- Lives in `backend/`. Zig, declared to Ziggy in `backend/src/app.zig`. Each feature declares its actions, menu items, messages and tasks in its own file under `backend/src/features/`, and `app.zig`, `lib/actions.zig` and `lib/menu.zig` build Graft's lists from them, so a new feature adds a file and one line per list, and features added side by side rarely change the same lines.
- Owns every call to `git`, every file read and write and anything else that reaches the computer.
- Message handlers run on the backend's main thread and answer quickly. Anything slow is a task on a worker thread.
- Starts `git` through one Git interface function, `run_git` in `backend/src/lib/git-interface.zig`. It takes the task's services and a Git command: the repo and the arguments Graft runs. It starts `git -C <repo>` with the arguments and Graft's own environment, so git reads the user's git config, hooks and commit author as in their terminal, and times it on the awake clock, which never jumps when the system time is changed. Then it sends a `git-command` task event with `cd <repo>`, the command the help panel shows and the duration in milliseconds, with the `cd` line and the command each quoted for a POSIX shell. It returns the exit code, standard output and standard error. The event is sent after `git` ends because the duration is known only then. While git runs it checks whether the task was cancelled. When it was, it stops git and every process git started, such as a hook, sends the event and returns `error.Cancelled`. Git runs in a process group of its own on Linux and macOS, which it stops with SIGTERM so git removes its lock files, and in a job object on Windows, which it ends. It looks for `git` in each directory on the `PATH` of that same environment and starts the first one it finds, because the Io Ziggy gives a task searches Zig's built-in list of system directories on Linux and macOS in place of the user's `PATH`. When no directory holds `git`, it sets the task's failure text to the text that Graft could not find git on PATH and what to do, so the pane that ran the task shows that text in an error toast and in its error row. Every other piece of backend code that needs Git calls it.
- Wraps each Git command in a function that builds its arguments and parses its output, such as the `log` wrapper in `backend/src/lib/git-log.zig`. The Git interface function derives the command the help panel shows from the wrapper's arguments, leaving out what only Graft's parsing needs (`-z` and a `--format` with separator characters) and keeping every argument after `--` with the `:(literal)` Graft puts in front of a path left out, so the command shown works pasted into a terminal in the repo. A wrapper takes the Git interface function as an argument, so its unit tests pass a mock.
- The `log` wrapper reads one page of commits at a time with `git log -z`, its fields split by the unit separator (0x1f). It passes `--no-show-signature`, so `log.showSignature=true` in the user's git config cannot add signature text to the output it parses. Every page starts from every local branch, every remote-tracking branch and HEAD (`--branches --remotes HEAD`, which leaves stashes out), and every page after the first skips the commits already read, so the pages list the commits of every branch, the commits from both sides of a merge included. A later page reads the branches as they stand then, so when a branch moves on between pages git can list a commit again, and the commit list leaves out a commit it has already listed. The commit list reads the next page as it scrolls near the last commit read and draws its rows with TanStack Virtual, which draws only the rows in view, so a repo of any size lists every commit without drawing them all.
- The `log` wrapper also reads one commit by its hash, for the commit details pane. The `diff-tree` wrapper in `backend/src/lib/git-diff-tree.zig` reads what one commit changed with `git diff-tree`: its changed files with their line counts and the diff of one of them. Both refuse a hash that is not hexadecimal and put `--` after the hash, so git reads text from the frontend only as a commit, even when a file in the repo has the hash as its name.
- The `branch` wrapper in `backend/src/lib/git-branch.zig` reads the repo's local branches with `git for-each-ref` over `refs/heads/`, each with whether HEAD points at it. While the commit pane's options show only some branches, as the branch pane's do from the start with only its branch, `refs/heads/<branch>`, the commits task is sent the visible branches' full ref names, checks each against the `branch` wrapper's list of local and remote-tracking branches and passes the `log` wrapper only those, with `--` after them, so a name from the frontend reaches git only when git itself gave it.
- The `status` wrapper in `backend/src/lib/git-status.zig` reads the working tree's staged and unstaged files with `git status --porcelain=v1 -z`. The `diff` wrapper in `backend/src/lib/git-diff.zig` reads one changed file's diff, and the `add` and `restore --staged` wrappers in `backend/src/lib/git-stage.zig` stage and unstage one file. Each passes the file's path after `--` and refuses a path that is empty, absolute or has a `..` part, so git reads and changes files inside the repo only, even with `git diff --no-index`, which reads any file it is given.
- File, Open repo runs the `open-repo` action, whose handler is in the frontend. It sends the `pick-repo-folder` message, whose response comes from a task of that name, because the system folder picker it shows waits for the user. Then it queues the `repo-root` task, in `backend/src/lib/repo-root-task.zig`, which runs `git rev-parse --show-toplevel` in the folder chosen through the wrapper in `backend/src/lib/git-rev-parse.zig`, and opens the root it returns. Every Git command reads paths from the folder it runs in, while `git status` prints them from the root, so the open repo's path is fixed once, at open, and every wrapper runs in the root. A window started with `--open-repo <path>` opens the root of that path's repo the same way.
- The zoom actions' handlers send the backend's `zoom` message, which has the native app zoom through Ziggy's handler services. Graft can only step the native app's zoom, so Graft keeps the zoom level itself to save it in the state file.
- The repo explorer page queues one task per pane: the branches task and the tags task (git for-each-ref) for the repo details pane's number of branches and its tags, the branches shown in the Branches pane as well, the commits task for the commit pane and the branch pane, the branch refs task (git for-each-ref over `refs/heads/` and `refs/remotes/`) for the commit pane's options drop-down, the commit details task (the commit and its changed files) for the commit details pane and the file diff task for the file pane and the tag details task for the tag pane. The tag details task lists the tags first and passes git only a tag it listed. The changes pane queues the working changes task (git status) for its lists, the working file diff task (git diff) for a changed file's pane and the stage file and unstage file tasks (git add and git restore --staged) for its buttons, then reads the changes again.
- The toolbar, which the layout shows in the middle of the top bar while a repo is open, queues the pull task and the push task, declared in `backend/src/features/toolbar.zig`, through the `pull` wrapper (`git pull --rebase`, in `backend/src/lib/git-pull.zig`) and the `push` wrapper (`git push`, in `backend/src/lib/git-push.zig`). It queues each under the active pane, or the page shown, so the Git commands panel lists the command. When either ends, the repo context counts it and the repo explorer reads the commits again.
- The repo explorer page's directory browser pane queues the list directory task, in `backend/src/lib/list-directory-task.zig`, for each directory it shows or opens in its tree. The task reads only that directory, through the directory reader in `backend/src/lib/directory-reader.zig`, which lists its directories and checks each for a `.git` entry. The task handler is made with the reader it runs, so a unit test registers one made with a mock. The frontend keeps the directory browsed to last in Graft's state file. Its "Open in new window" starts a new window through `window.ziggy.newWindow` with `--open-repo <path>`, which `backend/src/lib/startup-repo.zig` reads from the command line on start and gives the frontend through its `startup-repo` message.
- The file path menu's open items queue the show file in file manager task and the open file in editor task, in `backend/src/lib/open-file.zig`. Each starts its program through the program starter, `start_program` in `backend/src/lib/start-program.zig`, the one function that starts a program other than `git`. It starts the program with Graft's own environment, so the file manager and the editor open in the user's desktop session, waits for it to end and returns its exit code and standard error. Each task handler is made with the program starter it runs, as the Git tasks are made with the Git interface function, so a unit test registers one made with the mock. The open file in editor task reads the `editor` setting from Graft's config file each time it runs.
- Must not share state between threads or use locks.

### Native apps

- Live in `native/<platform>/`, each built on the native app Ziggy provides: a Zig executable on Linux (WebKitGTK) and Windows (WebView2) and Swift on macOS (WKWebView).
- Own the window, the system web view, the desktop menu, native dialogs and the message bridge.
- Must not hold Graft's logic. They carry messages without reading them.

### Ziggy

- A dependency, locked to a release tag in `package.json` and `build.zig.zon`. It provides the core library (message bridge, task runner, remote control), the native apps and Ziggy's frontend types.
- Graft owns the code that came from the Ziggy template and changes it freely. It does not change Ziggy itself.

## How the components talk to each other

- The frontend sends a message with `window.ziggy.invoke(name, data)` and gets a message response back, or queues a task with `window.ziggy.addTask` and hears its progress through `onTaskEvent` and its end through `onTaskCompleted`.
- The native app passes each message to the backend through Ziggy's C interface. The backend's main thread finds the handler registered for its name and sends back what it returns.
- A message handler can have a task give its response, so a slow answer still reaches the frontend as one message response.
- The backend sends the frontend events of its own with `sendEvent`. The native app sends a menu item the frontend runs as a menu event.
- The backend declares Graft's actions, each in the file of the feature that owns it, and the frontend registers each one's handler with `window.ziggy.registerAction`, in a hook the feature owns. Ziggy runs an action's keyboard shortcut in the frontend. Each feature's section of the [spec](spec/index.md) describes what its actions and their shortcuts do. Ziggy's action list, which `window.ziggy.listActions()` gives, is the one list of shortcuts: the overlay is built from it, so a shortcut is written only where its action is declared. The one exception is Ctrl+/, because Ziggy's shortcut syntax refuses `/` as a key: the overlay matches it with a keydown listener of its own and adds it to the list it shows. The listener opens or closes the overlay once per hold of Control, because on some Linux desktops each repeat of a held key reaches the page as a keyup and a keydown with `repeat` false, the same as a new press. The repo explorer page handles its own keys (the arrow keys, Page Up, Page Down, Home, End, Enter, Escape, M and C) itself while it is shown, because they mean something only there. Each pane's keys and what they do there are written in one table in the frontend, which the page takes the keys it handles from and the overlay lists the active pane's keys from.
- Every message, response and event is the JSON text of one object.

## Where work runs

- The UI thread belongs to the native app and the web view. It only draws and passes messages on.
- The backend's main thread runs message handlers, menu functions and timers. It does quick work only, such as answering from state it already holds or queuing a task.
- Every expensive operation (running `git`, walking a folder, reading a large file, reaching the network) is a Ziggy task on the backend's pool of worker threads. A task the user is waiting on is queued as `interactive`, which puts it at the head of the queue. Everything else is `background`.
- A task gets its input as JSON when it is queued, reports with `sendEvent`, ends with its result and is cancelled by its source with `cancelTasks`. A task that loops calls `checkCancelled()` at every step.
- Threads keep their own state and talk only by messages. A lock in the code means this rule is being broken.

## Data flow

A user action that needs data from Git:

1. The frontend queues a task as `interactive` and shows that it is loading.
2. The native app passes the `add-task` message to the backend, which queues the task.
3. A worker thread runs the task. It calls the Git interface function, which starts `git` in the repo's folder and reads its output, then sends the frontend a `git-command` task event naming the command and how long it took.
4. The task parses the output and returns it as its result.
5. The native app delivers the `task-completed` event to the frontend, which renders the result.
6. If `git` fails, the task fails with an error that says what went wrong. The frontend shows it.

## User interface

Graft's UI grows one small piece at a time, one ticket at a time. Each page, button, menu and feature exists only once a ticket adds it.

## Key design decisions

- **Ziggy, with the frontend in the system web view.** Graft gets one frontend for every desktop platform, written in TypeScript and React. Everything that reaches the computer is in Zig.
- **All access to Git, the file system and the computer goes through Zig.** The frontend only asks. The backend is the one place that touches the computer. The frontend can be unit tested without it.
- **Expensive work runs in tasks.** Rejected: running it in message handlers, because they share the main thread with every other message and a slow one would hold up the whole UI.
- **Threads share no state.** Rejected: shared state with locks. Threads that talk only by messages need no locks. Each piece of the backend's state belongs to one thread.
- **Graft runs the `git` command.** One Git interface function starts it. Every other unit test mocks that function.
- **Opening a file outside Graft goes through the backend.** The file manager and the editor are programs on the computer, so the backend starts them through one program starter and the frontend only queues a task. Rejected: opening them from the web view, which reaches the computer from the frontend.
- **A task handler is made with the Git interface function it runs.** Ziggy passes a task handler only its standard arguments, so `commits_task_handler` takes the Git interface function at compile time: the app registers the handler made with `run_git` and a unit test registers one made with the mock. Rejected: a global holding the function, which tests would have to swap.
- **The Git interface function sends the frontend each command it starts.** Every Git operation goes through it, so the panel lists every command Graft runs from one place. The command shown is derived from the arguments Graft runs and written as a command line in the backend, so the frontend only shows text and each wrapper writes its arguments once. Rejected: building the command line in the frontend, which would have to know each wrapper's arguments. Rejected: each wrapper writing the arguments it shows beside the arguments it runs, which kept two lists that could drift apart.
- **No Git interfaces, abstractions or mocks until a feature needs them.** Rejected: designing them upfront, which is overengineering for features that do not exist yet.
- **Graft owns the template code and depends on Ziggy.** The template is a starting point to change freely. Ziggy is upgraded with `/ziggy:upgrade`.
- **One process per window.** Several instances of Graft can run at once, for example on different virtual desktops. Each is a separate process with one window, so instances share no state in memory. File, New window starts one through Ziggy's support for new windows.

## Constraints

- Every access to Git, the file system and the computer goes through the Zig backend.
- Expensive work never runs on the backend's main thread or the UI thread.
- Threads share no state and use no locks. They talk only by messages, as JSON or binary.
- Standard services such as IO and the allocator, as well as Graft's own services, are passed to functions as parameters and are not stored in structs.
- Several instances run at once, each a separate process with one window. Anything Graft keeps on disk must allow for that.
- Graft runs on Linux, Windows and macOS (Intel and Apple silicon).
- The smoke tests drive the release build itself, started with `--remote-control`. Without that option the app opens no remote control connection.
- Only in test mode, which `--remote-control` turns on, does the frontend record performance marks with the web view's `performance.mark`. The `perf-marks` remote control command returns them, so the performance tests time Graft from inside it.
- Only in test mode does the backend also record, for each message and each task, how long its handler ran and how long its `git` commands ran, and send each record to the frontend, where the `perf-marks` command returns them with the marks. The travel is by messages, so no state is shared between the threads: a task's wrapper, on the task's worker, measures the run time and sends it to the main thread as a task event, while the Git interface function already sends each command's duration as a `git-command` event. The main thread's `on_task_event` hook adds the durations up and its `on_task_end` hook turns the run time and the `git` time into one record, which the main thread sends to the frontend as an event of the app's own. A message's wrapper runs on the main thread, measures its run time and sends its record the same way. The threads keep no shared state: the worker measures and sends, and the main thread keeps the records it has been sent.

## Similar products

- **Other Git clients.** Graft follows their conventions for commits, branches, staging and history, so it is familiar from the first use. It differs where the developer's own use shows a better way. It is customised for the developer's workflow.
- **GitHub's web pages for commits and branches.** Graft follows how they lay out a commit with its changed files and diff. It also follows how they list branches. It differs by working on the local repo through `git`, as a desktop app.

## Related docs

- [development.md](development.md): how to develop, test and contribute.
- [setup.md](setup.md): how to set up the project and a worktree.
- [spec/README.md](spec/README.md): what the system does, feature by feature.
- Ziggy's [architecture](https://github.com/ashleydavis/ziggy/blob/v0.0.25/docs/development/architecture.md): the message bridge, tasks, menus and remote control in detail.
