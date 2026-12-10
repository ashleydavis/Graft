//
// The directory browser's declarations to Ziggy: the task that lists a directory for the repo
// explorer's directory browser pane, and the startup-repo message and the functions that keep the
// repo a new window opens, for its "Open in new window". app.zig builds Graft's lists from them.
//

const builtin = @import("builtin");
const directory_reader = @import("../lib/directory-reader.zig");
const list_directory_task = @import("../lib/list-directory-task.zig");
const startup_repo = @import("../lib/startup-repo.zig");

//
// The startup-repo message, which the frontend sends as it starts to learn the repo the window
// opens.
//
pub const messages = .{
    .@"startup-repo" = startup_repo.startup_repo_message_handler,
};

//
// The list directory task, run with the real directory reader on the operating system Graft is
// built for.
//
pub const tasks = .{
    .@"list-directory" = list_directory_task.list_directory_task_handler(
        directory_reader.read_subdirectories,
        builtin.os.tag,
    ),
};

//
// Keeps the repo the window's command line names, when the backend is created.
//
pub const on_create = startup_repo.startup_repo_on_create;

//
// Frees the kept repo when the backend is destroyed.
//
pub const on_destroy = startup_repo.startup_repo_on_destroy;
