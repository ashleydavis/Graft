//
// The push task: the background task that pushes the open repo's branch through the `push` wrapper,
// for the toolbar's Push button and its shortcut.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_push = @import("git-push.zig");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The data the frontend queues the push task with. The field name is camelCase because it is the
// JSON the frontend sends and the frontend's names are camelCase.
//
pub const PushTaskRequest = struct {
    //
    // The path of the repo whose current branch is pushed.
    //
    repoPath: []const u8,
};

//
// The result of the push task: the repo it pushed, an object so the frontend reads a named field,
// as the commit task's result is.
//
pub const PushTaskResult = struct {
    //
    // The path of the repo whose current branch was pushed.
    //
    repoPath: []const u8,
};

//
// The type of the push task handler, as Ziggy calls it.
//
pub const PushTaskHandler = fn (
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: PushTaskRequest,
) anyerror!PushTaskResult;

//
// Makes the push task handler that runs Git with `run_git`. Ziggy passes a task handler only its
// standard arguments, so the Git interface function is chosen when the handler is made, as for the
// commit task.
//
pub fn push_task_handler(comptime run_git: git_interface.RunGit) PushTaskHandler {
    return struct {
        //
        // Pushes the current branch of the payload's repo.
        //
        fn push_task_handler_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: PushTaskRequest,
        ) anyerror!PushTaskResult {
            _ = timers;
            assert(context.task_id.len > 0);
            assert(payload.repoPath.len > 0);

            try git_push.push(io, services, allocator, run_git, payload.repoPath);
            return .{
                .repoPath = payload.repoPath,
            };
        }
    }.push_task_handler_run;
}
