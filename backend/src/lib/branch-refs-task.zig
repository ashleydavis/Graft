//
// The branch refs task: the background task that reads the full ref names of a repo's local and
// remote-tracking branches with the `branch` wrapper, for the commit pane's options drop-down.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_branch = @import("git-branch.zig");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The data the frontend queues the branch refs task with. The field name is camelCase because it
// is the JSON the frontend sends and the frontend's names are camelCase.
//
pub const BranchRefsTaskRequest = struct {
    //
    // The path of the repo to read.
    //
    repoPath: []const u8,
};

//
// The type of a branch refs task handler, as Ziggy calls it: its result is the ref names, which
// Ziggy turns into the JSON of the task's result.
//
pub const BranchRefsTaskHandler = fn (
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: BranchRefsTaskRequest,
) anyerror!git_branch.BranchRefs;

//
// Makes the branch refs task handler that runs Git with `run_git`. Ziggy passes a task handler
// only its standard arguments, so the Git interface function is chosen when the handler is made,
// as for the commits task.
//
pub fn branch_refs_task_handler(comptime run_git: git_interface.RunGit) BranchRefsTaskHandler {
    return struct {
        //
        // Reads the full ref names of the repo's branches, in the task's arena.
        //
        fn branch_refs_task_handler_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: BranchRefsTaskRequest,
        ) anyerror!git_branch.BranchRefs {
            _ = timers;
            assert(context.task_id.len > 0);

            const branch_refs = try git_branch.read_branch_refs(
                io,
                services,
                allocator,
                run_git,
                payload.repoPath,
            );
            assert(payload.repoPath.len > 0);
            return branch_refs;
        }
    }.branch_refs_task_handler_run;
}
