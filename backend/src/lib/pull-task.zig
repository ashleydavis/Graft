//
// The pull task: the background task that pulls the open repo's branch through the `pull` wrapper,
// for the toolbar's Pull button and its shortcut.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_pull = @import("git-pull.zig");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The data the frontend queues the pull task with. The field name is camelCase because it is the
// JSON the frontend sends and the frontend's names are camelCase.
//
pub const PullTaskRequest = struct {
    //
    // The path of the repo whose current branch is pulled.
    //
    repoPath: []const u8,
};

//
// The result of the pull task: the repo it pulled, an object so the frontend reads a named field,
// as the commit task's result is.
//
pub const PullTaskResult = struct {
    //
    // The path of the repo whose current branch was pulled.
    //
    repoPath: []const u8,
};

//
// The type of the pull task handler, as Ziggy calls it.
//
pub const PullTaskHandler = fn (
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: PullTaskRequest,
) anyerror!PullTaskResult;

//
// Makes the pull task handler that runs Git with `run_git`. Ziggy passes a task handler only its
// standard arguments, so the Git interface function is chosen when the handler is made, as for the
// commit task.
//
pub fn pull_task_handler(comptime run_git: git_interface.RunGit) PullTaskHandler {
    return struct {
        //
        // Pulls the current branch of the payload's repo.
        //
        fn pull_task_handler_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: PullTaskRequest,
        ) anyerror!PullTaskResult {
            _ = timers;
            assert(context.task_id.len > 0);
            assert(payload.repoPath.len > 0);

            try git_pull.pull(io, services, allocator, run_git, payload.repoPath);
            return .{
                .repoPath = payload.repoPath,
            };
        }
    }.pull_task_handler_run;
}
