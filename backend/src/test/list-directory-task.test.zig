//
// Tests the list directory task: the task as the frontend runs it, each test starting a backend
// with Ziggy's fake native app and the task made with a mock of the directory reader, and the
// functions it is made of, called with the reader mocked. No test reads the file system.
//

const std = @import("std");
const ziggy = @import("ziggy");
const directory_reader = @import("../lib/directory-reader.zig");
const list_directory_task = @import("../lib/list-directory-task.zig");
const directory_reader_mock = @import("directory-reader-mock.zig");
const git_mock = @import("git-mock.zig");
const test_environment = @import("test-environment.zig");

const io = std.testing.io;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;

//
// The directories the mock reader finds in /home/user: a repo and a directory that is not one.
//
const home_subdirectories: []const directory_reader.Subdirectory = &.{
    .{
        .name = "graft",
        .is_repo = true,
    },
    .{
        .name = "notes",
        .is_repo = false,
    },
};

//
// A mock reader that finds home_subdirectories in /home/user, nothing in /projects, finds that
// /gone does not exist and has no permission to read /locked.
//
const mock_reader = directory_reader_mock.mock_read_subdirectories(&.{
    .{
        .expected_path = "/home/user",
        .subdirectories = home_subdirectories,
        .read_error = null,
    },
    .{
        .expected_path = "/projects",
        .subdirectories = &.{},
        .read_error = null,
    },
    .{
        .expected_path = "/gone",
        .subdirectories = &.{},
        .read_error = error.FileNotFound,
    },
    .{
        .expected_path = "/locked",
        .subdirectories = &.{},
        .read_error = error.AccessDenied,
    },
});

//
// Declares a backend whose only task is the list directory task, run with the mock reader on
// Linux.
//
fn declare_app() ziggy.core.RegisteredApp {
    return ziggy.core.App(.{
        .messages = .{},
        .tasks = .{
            .@"list-directory" = list_directory_task.list_directory_task_handler(
                mock_reader,
                .linux,
            ),
        },
        .menu = &.{},
        .ui_files = &.{},
    });
}

//
// Starts a backend of the app with HOME set to the home path, or not set for null, queues the list
// directory task with the data and waits for the message containing the text.
//
fn expect_task_message(home: ?[]const u8, data_json: []const u8, expected_text: []const u8) !void {
    var native_app: FakeNativeApp = undefined;
    native_app.init();
    const environment = try test_environment.useTestEnvironment(
        std.testing.allocator,
        native_app.data_tmp,
    );
    defer test_environment.freeTestEnvironment(std.testing.allocator, environment);
    defer native_app.deinit(io, std.testing.allocator);
    if (home) |home_path| {
        try environment.map.put("HOME", home_path);
    } else {
        _ = environment.map.swapRemove("HOME");
    }

    try native_app.start(io, std.testing.allocator, native_app.config(2, 2), declare_app());
    defer native_app.stop(io, std.testing.allocator);

    const message = try std.fmt.allocPrint(
        std.testing.allocator,
        "{{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{{\"taskId\":\"t1\"," ++
            "\"taskType\":\"list-directory\",\"source\":\"directory-browser-pane\"," ++
            "\"data\":{s}}}}}",
        .{data_json},
    );
    defer std.testing.allocator.free(message);

    try native_app.send(io, std.testing.allocator, message);
    try native_app.expectMessageContaining(io, std.testing.allocator, expected_text);
}

test "the list directory task lists each directory's name, full path and whether it is a repo" {
    try expect_task_message(
        "/home/user",
        "{\"path\":\"/home/user\",\"listsHomeWhenMissing\":false}",
        "\"status\":\"succeeded\",\"outputs\":{\"path\":\"/home/user\"," ++
            "\"parentPath\":\"/home\",\"directories\":[{\"name\":\"graft\"," ++
            "\"path\":\"/home/user/graft\",\"isRepo\":true}," ++
            "{\"name\":\"notes\",\"path\":\"/home/user/notes\",\"isRepo\":false}]}",
    );
}

test "the list directory task lists the home directory for no path" {
    try expect_task_message(
        "/home/user",
        "{\"path\":null,\"listsHomeWhenMissing\":false}",
        "\"outputs\":{\"path\":\"/home/user\",\"parentPath\":\"/home\"",
    );
}

test "the list directory task lists home in place of a directory that has gone when asked to" {
    try expect_task_message(
        "/home/user",
        "{\"path\":\"/gone\",\"listsHomeWhenMissing\":true}",
        "\"outputs\":{\"path\":\"/home/user\",\"parentPath\":\"/home\"",
    );
}

test "the list directory task fails with why for a directory that has gone" {
    try expect_task_message(
        "/home/user",
        "{\"path\":\"/gone\",\"listsHomeWhenMissing\":false}",
        "Graft could not read the directory /gone because it does not exist. It may have been " ++
            "moved or deleted.",
    );
}

test "the list directory task fails with why for a directory it has no permission to read" {
    try expect_task_message(
        "/home/user",
        "{\"path\":\"/locked\",\"listsHomeWhenMissing\":true}",
        "Graft could not read the directory /locked because Graft has no permission to read it.",
    );
}

test "the list directory task lists a directory with no directories in it" {
    try expect_task_message(
        "/projects",
        "{\"path\":null,\"listsHomeWhenMissing\":false}",
        "\"outputs\":{\"path\":\"/projects\",\"parentPath\":\"/\",\"directories\":[]}",
    );
}

test "the list directory task refuses a path that is not absolute" {
    try expect_task_message(
        "/home/user",
        "{\"path\":\"relative\",\"listsHomeWhenMissing\":false}",
        "The list directory task was given a path that is not absolute",
    );
}

test "the list directory task fails with why when HOME is not set" {
    try expect_task_message(
        null,
        "{\"path\":null,\"listsHomeWhenMissing\":false}",
        "Graft could not find your home directory because HOME is not set.",
    );
}

test "the list directory task fails with why when HOME is not a full path" {
    try expect_task_message(
        "home",
        "{\"path\":null,\"listsHomeWhenMissing\":false}",
        "Graft could not list your home directory because HOME holds home, which is not a " ++
            "full path.",
    );
}

test "the list directory task fails with why when the home directory cannot be read" {
    try expect_task_message(
        "/locked",
        "{\"path\":null,\"listsHomeWhenMissing\":false}",
        "Graft could not read the directory /locked because Graft has no permission to read it.",
    );
}

test "the home directory is in USERPROFILE on Windows and in HOME elsewhere" {
    try std.testing.expectEqualStrings(
        "USERPROFILE",
        list_directory_task.home_variable_name(.windows),
    );
    try std.testing.expectEqualStrings("HOME", list_directory_task.home_variable_name(.linux));
    try std.testing.expectEqualStrings("HOME", list_directory_task.home_variable_name(.macos));
}

test "list_directory lists the root of the file system with no parent" {
    const root_reader = comptime directory_reader_mock.mock_read_subdirectories(&.{
        .{
            .expected_path = "/",
            .subdirectories = &.{
                .{
                    .name = "home",
                    .is_repo = false,
                },
            },
            .read_error = null,
        },
    });
    var arena: std.heap.ArenaAllocator = .init(std.testing.allocator);
    defer arena.deinit();
    var task = git_mock.mock_task();

    const listing = try list_directory_task.list_directory(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        .{
            .read_subdirectories = root_reader,
            .os_tag = .linux,
            .request = .{
                .path = "/",
                .listsHomeWhenMissing = false,
            },
        },
    );

    try std.testing.expectEqualStrings("/", listing.path);
    try std.testing.expect(listing.parentPath == null);
    try std.testing.expectEqualStrings("/home", listing.directories[0].path);
}

test "the failure text says why for each reason the reader gives" {
    var arena: std.heap.ArenaAllocator = .init(std.testing.allocator);
    defer arena.deinit();
    const allocator = arena.allocator();

    try std.testing.expectEqualStrings(
        "Graft could not read the directory /a because it is not a directory.",
        try list_directory_task.read_failure_text(allocator, "/a", error.NotDir),
    );
    try std.testing.expectEqualStrings(
        "Graft could not read the directory /a because Graft has no permission to read it. " ++
            "Give your user permission to read it, or choose another directory.",
        try list_directory_task.read_failure_text(allocator, "/a", error.PermissionDenied),
    );
    try std.testing.expectEqualStrings(
        "Graft could not read the directory /a because it holds too many entries to list. " ++
            "Choose a directory nearer the one you want.",
        try list_directory_task.read_failure_text(allocator, "/a", error.TooManyEntries),
    );
    try std.testing.expectEqualStrings(
        "Graft could not read the directory /a (SystemResources).",
        try list_directory_task.read_failure_text(allocator, "/a", error.SystemResources),
    );
}

test "an environment variable reads from the process's environment when the thread has none" {
    ziggy.utils.process_env.setEnvironMap(null);
    var arena: std.heap.ArenaAllocator = .init(std.testing.allocator);
    defer arena.deinit();

    const path = try list_directory_task.read_environment_variable(arena.allocator(), "PATH");
    try std.testing.expect(path != null);
    try std.testing.expect(path.?.len > 0);
}

test "an empty environment variable reads as one that is not set" {
    var arena: std.heap.ArenaAllocator = .init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expect(try list_directory_task.non_empty_copy(arena.allocator(), "") == null);
    try std.testing.expect(try list_directory_task.non_empty_copy(arena.allocator(), null) == null);
    try std.testing.expectEqualStrings(
        "/home/user",
        (try list_directory_task.non_empty_copy(arena.allocator(), "/home/user")).?,
    );
}

test "a listing resolves its path, so it has no trailing separator and no . or .." {
    var arena: std.heap.ArenaAllocator = .init(std.testing.allocator);
    defer arena.deinit();

    const listing = try list_directory_task.directory_listing(
        arena.allocator(),
        "/home/user/./notes/../",
        home_subdirectories,
    );

    try std.testing.expectEqualStrings("/home/user", listing.path);
    try std.testing.expectEqualStrings("/home", listing.parentPath.?);
    try std.testing.expectEqualStrings("/home/user/graft", listing.directories[0].path);
}

//
// Lists the directory at the path with the mock reader in an arena of the allocator and frees it,
// for the allocation failure tests.
//
fn list_in_arena(allocator: std.mem.Allocator, path: []const u8) !void {
    var arena: std.heap.ArenaAllocator = .init(allocator);
    defer arena.deinit();
    var task = git_mock.mock_task();

    _ = try list_directory_task.list_directory(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        .{
            .read_subdirectories = mock_reader,
            .os_tag = .linux,
            .request = .{
                .path = path,
                .listsHomeWhenMissing = false,
            },
        },
    );
}

//
// Lists /home/user, which the mock reader reads, for the allocation failure test of a listing.
//
fn list_home_user(allocator: std.mem.Allocator) !void {
    try list_in_arena(allocator, "/home/user");
}

//
// Lists /locked, which the mock reader has no permission to read, for the allocation failure test
// of the failure text. It passes on error.OutOfMemory, which checkAllAllocationFailures expects,
// and fails the test on any result other than error.AccessDenied.
//
fn list_locked(allocator: std.mem.Allocator) !void {
    list_in_arena(allocator, "/locked") catch |err| {
        if (err == error.OutOfMemory) {
            return err;
        }
        try std.testing.expectEqual(error.AccessDenied, err);
        return;
    };
    return error.TestExpectedError;
}

test "list_directory frees everything when an allocation fails while it lists a directory" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, list_home_user, .{});
}

test "list_directory frees everything when an allocation fails while it builds the failure text" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, list_locked, .{});
}

//
// Copies the value in an arena of the allocator and frees it, for the allocation failure test.
//
fn copy_and_free(allocator: std.mem.Allocator) !void {
    var arena: std.heap.ArenaAllocator = .init(allocator);
    defer arena.deinit();

    _ = try list_directory_task.non_empty_copy(arena.allocator(), "/home/user");
}

test "non_empty_copy frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, copy_and_free, .{});
}
