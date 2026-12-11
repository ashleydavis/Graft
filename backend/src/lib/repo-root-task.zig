//
// The repo root task: the background task that finds the root of the repo a folder is in with the
// `rev-parse --show-toplevel` wrapper, so the frontend opens the repo's root when the user opens a
// folder inside it.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("git-interface.zig");
const git_rev_parse = @import("git-rev-parse.zig");

const assert = std.debug.assert;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The data the frontend queues the repo root task with. The field name is camelCase because it is
// the JSON the frontend sends and the frontend's names are camelCase.
//
pub const RepoRootTaskRequest = struct {
    //
    // The path of the folder the user opened.
    //
    folderPath: []const u8,
};

//
// The result of the repo root task: the root of the repo the folder is in, an object so the
// frontend reads a named field, as the stage file task's result is.
//
pub const RepoRootTaskResult = struct {
    //
    // The path of the repo's root, which the frontend opens.
    //
    repoPath: []const u8,
};

//
// The type of the repo root task handler, as Ziggy calls it.
//
pub const RepoRootTaskHandler = fn (
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: RepoRootTaskRequest,
) anyerror!RepoRootTaskResult;

//
// Makes the repo root task handler that runs Git with `run_git`. Ziggy passes a task handler only
// its standard arguments, so the Git interface function is chosen when the handler is made, as for
// the stage file task.
//
pub fn repo_root_task_handler(comptime run_git: git_interface.RunGit) RepoRootTaskHandler {
    return struct {
        //
        // Finds the root of the repo the payload's folder is in, in the task's arena.
        //
        fn repo_root_task_handler_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: RepoRootTaskRequest,
        ) anyerror!RepoRootTaskResult {
            _ = timers;
            assert(context.task_id.len > 0);

            const root = try git_rev_parse.read_repo_root(
                io,
                services,
                allocator,
                run_git,
                payload.folderPath,
            );
            assert(root.len > 0);
            return .{
                .repoPath = root,
            };
        }
    }.repo_root_task_handler_run;
}
