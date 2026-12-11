//
// The toolbar's declarations to Ziggy: the Pull and Push actions, whose frontend handlers the
// toolbar's buttons and their shortcuts run, and the pull and push tasks the handlers queue.
// actions.zig and app.zig build Graft's lists from them.
//

const ziggy = @import("ziggy");
const git_interface = @import("../lib/git-interface.zig");
const pull_task = @import("../lib/pull-task.zig");
const push_task = @import("../lib/push-task.zig");

//
// Pull and Push, run by the toolbar's buttons and by their shortcuts. Their keys are
// CmdOrCtrl+Shift+L and CmdOrCtrl+Shift+K, with Ctrl (Cmd on macOS) as Graft's other actions
// have, so Ziggy runs them even while a text box has the focus. CmdOrCtrl+Shift+P is the command
// palette's, so Push takes K. Both are kept clear of the web view's own keys, as actions.test.zig
// checks.
//
pub const actions: []const ziggy.action.Action = &.{
    .{
        .name = "pull",
        .label = "Pull",
        .shortcut = "CmdOrCtrl+Shift+L",
    },
    .{
        .name = "push",
        .label = "Push",
        .shortcut = "CmdOrCtrl+Shift+K",
    },
};

//
// The pull and push tasks, each run with the real Git interface function on a worker thread, so
// the backend's main thread and the UI thread keep running while git works with the remote.
//
pub const tasks = .{
    .pull = pull_task.pull_task_handler(git_interface.run_git),
    .push = push_task.push_task_handler(git_interface.run_git),
};
