//
// The open-repo feature's declarations to Ziggy: the Open repo action, its File menu item, the
// pick-repo-folder message and task the action's frontend handler uses to show the folder picker
// and the repo-root task that finds the root of the repo the folder chosen is in. app.zig,
// actions.zig and menu.zig build Graft's lists from them.
//

const ziggy = @import("ziggy");
const git_interface = @import("../lib/git-interface.zig");
const pick_repo_folder = @import("../lib/pick-repo-folder.zig");
const repo_root_task = @import("../lib/repo-root-task.zig");

//
// Open repo, on the File menu. Its frontend handler shows the folder picker and opens the folder
// chosen in the repo explorer. Its shortcut is CmdOrCtrl+O, the usual key for opening in desktop
// apps, kept clear of the web view's own keys (reload and the developer tools), as
// actions.test.zig checks.
//
pub const actions: []const ziggy.action.Action = &.{
    .{
        .name = "open-repo",
        .label = "Open repo",
        .shortcut = "CmdOrCtrl+O",
    },
};

//
// The File menu's Open repo item, which shows the action's label and shortcut.
//
pub const file_menu_items: []const ziggy.menu.Item = &.{
    .{
        .run = .{
            .action = "open-repo",
        },
    },
};

//
// The pick-repo-folder message, which the action's frontend handler sends to show the folder
// picker.
//
pub const messages = .{
    .@"pick-repo-folder" = pick_repo_folder.pick_repo_folder_message_handler,
};

//
// The pick-repo-folder task, which shows the folder picker and gives the message its response,
// because the picker waits for the user, and the repo-root task, run with the real Git interface
// function, which the frontend queues for the folder chosen and for the repo a new window is
// started on, so it opens the repo's root.
//
pub const tasks = .{
    .@"pick-repo-folder" = pick_repo_folder.pick_repo_folder_task_handler,
    .@"repo-root" = repo_root_task.repo_root_task_handler(git_interface.run_git),
};
