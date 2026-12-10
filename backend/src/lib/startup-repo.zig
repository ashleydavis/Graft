//
// The startup repo: the repo a window of Graft opens as it starts, which the directory browser's
// "Open in new window" gives the new window on its command line as `--open-repo <path>`. The
// backend keeps the path from its arguments and the frontend reads it with the startup-repo
// message.
//

const std = @import("std");
const ziggy = @import("ziggy");

const assert = std.debug.assert;
const HandlerServices = ziggy.core.HandlerServices;
const Timers = ziggy.timers.Timers;

//
// The path of the repo this window opens as it starts, or null when its command line names none.
// It is a global because Ziggy gives the command line only to on_create, and the startup-repo
// message's handler has to read it later. Ziggy passes handlers no state of the app's own, and the
// frontend cannot read the command line, so nothing else reaches it. Only on_create writes it,
// only on_destroy frees it and both run on the backend's main thread, as the handler does.
//
var startup_repo_path: ?[]u8 = null;

//
// Keeps the repo path the command line names, so the startup-repo message can return it. It is
// copied with the global allocator, because on_create's own memory is freed when it returns.
//
pub fn startup_repo_on_create(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    arguments: []const []const u8,
) anyerror!void {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    assert(startup_repo_path == null);
    const path = repo_path_argument(arguments) orelse {
        return;
    };
    assert(path.len > 0);
    startup_repo_path = try std.heap.smp_allocator.dupe(u8, path);
}

//
// Frees the kept repo path once every task has stopped, so the next backend created in the same
// process, as the tests create them, starts with none.
//
pub fn startup_repo_on_destroy(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    phase: ziggy.core.DestroyPhase,
) void {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    if (phase == .after_tasks_stopped) {
        free_startup_repo_path();
    }
}

//
// Frees the kept repo path, if there is one, and clears it.
//
pub fn free_startup_repo_path() void {
    if (startup_repo_path) |path| {
        assert(path.len > 0);
        std.heap.smp_allocator.free(path);
    }
    startup_repo_path = null;
}

//
// Reads the repo path from the arguments: the argument after the last `--open-repo`, or null when
// there is none. A window opened from another window gets that window's command line before its
// own arguments, so the last option is the one the new window was given. An option with no path
// after it, or an empty one, names no repo.
//
pub fn repo_path_argument(arguments: []const []const u8) ?[]const u8 {
    var path: ?[]const u8 = null;
    for (arguments, 0..) |argument, index| {
        if (!std.mem.eql(u8, argument, "--open-repo")) {
            continue;
        }
        if (index + 1 < arguments.len) {
            if (arguments[index + 1].len > 0) {
                path = arguments[index + 1];
            }
        }
    }
    if (path) |found| assert(found.len > 0);
    return path;
}

//
// The data of the startup-repo message. The frontend sends null.
//
pub const StartupRepoRequest = struct {};

//
// Handles the frontend's startup-repo message, which it sends as it starts: returns the path of
// the repo the window's command line names, or null when it names none, so the frontend opens that
// repo in the repo explorer.
//
pub fn startup_repo_message_handler(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    payload: StartupRepoRequest,
) !?[]const u8 {
    _ = services;
    _ = timers;
    _ = io;
    _ = payload;
    const path = startup_repo_path orelse {
        return null;
    };
    assert(path.len > 0);
    return try allocator.dupe(u8, path);
}
