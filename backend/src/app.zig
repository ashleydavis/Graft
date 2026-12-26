//
// Graft's declaration to Ziggy: the messages its frontend sends and the tasks it queues, each with
// the Zig function that handles it, its menu, its actions and its built frontend. Each feature
// declares its own messages and tasks in its file under backend/src/features/, and this file lists
// the features. Ziggy's build serves the app declared here.
//

const std = @import("std");
const ziggy = @import("ziggy");
const repo_explorer = @import("features/repo-explorer.zig");
const changes = @import("features/changes.zig");
const directory_browser = @import("features/directory-browser.zig");
const open_repo = @import("features/open-repo.zig");
const open_file = @import("features/open-file.zig");
const toolbar = @import("features/toolbar.zig");
const zoom = @import("features/zoom.zig");
const actions = @import("lib/actions.zig");
const menu = @import("lib/menu.zig");
const merge_fields = @import("lib/merge-fields.zig");
const perf_timings = @import("lib/perf-timings.zig");
const test_mode_query = @import("lib/test-mode-query.zig");
const ui = @import("ui-files");

const HandlerServices = ziggy.core.HandlerServices;
const Timers = ziggy.timers.Timers;

//
// Starts the backend's performance timings afresh and then runs the directory browser's on_create,
// which keeps the startup repo. Both run on the main thread as the backend is created.
//
fn on_create(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    arguments: []const []const u8,
) anyerror!void {
    perf_timings.start_backend();
    try directory_browser.on_create(services, timers, io, allocator, arguments);
}

//
// Runs the directory browser's on_destroy, which frees the startup repo once every task has
// stopped, and then frees whatever the performance timings still kept, because the main thread
// does not drain the pool's notices while it stops and a task's record can be left by a stop.
//
fn on_destroy(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    phase: ziggy.core.DestroyPhase,
) void {
    directory_browser.on_destroy(services, timers, io, allocator, phase);
    if (phase == .after_tasks_stopped) {
        perf_timings.free_task_records();
    }
}

//
// Graft, registered with Ziggy's core: each message name with its handler and each task type with
// its task, gathered from the features that declare them, one feature per line. Every message and
// every task is wrapped by the performance timings, which measure how long each ran and, for a
// task, how long its `git` commands ran, and report the two to the frontend in test mode (see
// lib/perf-timings.zig). Every task runs the real Git interface function, the real program starter
// or the real directory reader. The directory browser keeps the repo a window's command line names
// when the backend is created and frees it when the backend is destroyed.
//
pub const app = registered: {
    // App checks the features, actions and menu at compile time, which takes more than Zig's
    // default 1000 backwards branches.
    @setEvalBranchQuota(10_000);
    break :registered ziggy.core.App(.{
        .messages = perf_timings.timed_messages(merge_fields.merge_fields(.{
            open_repo.messages,
            zoom.messages,
            directory_browser.messages,
        })),
        .tasks = perf_timings.timed_tasks(merge_fields.merge_fields(.{
            repo_explorer.tasks,
            changes.tasks,
            toolbar.tasks,
            open_repo.tasks,
            open_file.tasks,
            directory_browser.tasks,
        })),
        .menu = menu.menu,
        .actions = actions.actions,
        // The window's colour before the page draws: the style guide's --color-bg in each theme (--gray-50 in light and
        // --gray-950 in dark, in frontend/src/graft.css). main.css and index.html draw the page in the same colours.
        .backgrounds = .{
            .light = 0xFAFAFA,
            .dark = 0x09090B,
        },
        .ui_files = &ui.files,
        .ui_query = test_mode_query.test_mode_query,
        .on_task_end = perf_timings.on_task_end,
        .on_task_event = perf_timings.on_task_event,
        .on_create = on_create,
        .on_destroy = on_destroy,
    });
};
