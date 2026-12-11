//
// Tests the repo root task the way the frontend runs it: each test starts a backend with Ziggy's
// fake native app, registering the task made with a mock of the Git interface function, queues it
// as the frontend does and checks how it ends: with the repo's root, or with git's error text when
// git fails.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");
const repo_root_task = @import("../lib/repo-root-task.zig");
const test_environment = @import("test-environment.zig");

const io = std.testing.io;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;

//
// Declares a backend whose only task is the repo root task, run with the Git interface function.
//
fn declare_app(comptime run_git: git_interface.RunGit) ziggy.core.RegisteredApp {
    return ziggy.core.App(.{
        .messages = .{},
        .tasks = .{
            .@"repo-root" = repo_root_task.repo_root_task_handler(run_git),
        },
        .menu = &.{},
        .ui_files = &.{},
    });
}

//
// Starts a backend of the app, queues the repo root task for the folder "/repos/graft/frontend"
// and waits for the message containing the text.
//
fn expect_task_message(comptime run_git: git_interface.RunGit, expected_text: []const u8) !void {
    var native_app: FakeNativeApp = undefined;
    native_app.init();
    const directories = try test_environment.useTestEnvironment(
        std.testing.allocator,
        native_app.data_tmp,
    );
    defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
    defer native_app.deinit(io, std.testing.allocator);

    try native_app.start(io, std.testing.allocator, native_app.config(2, 2), declare_app(run_git));
    defer native_app.stop(io, std.testing.allocator);

    try native_app.send(
        io,
        std.testing.allocator,
        "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"t1\"," ++
            "\"taskType\":\"repo-root\",\"source\":\"repo-details-pane\"," ++
            "\"data\":{\"folderPath\":\"/repos/graft/frontend\"}}}",
    );
    try native_app.expectMessageContaining(io, std.testing.allocator, expected_text);
}

//
// Makes a mock of `git rev-parse --show-toplevel` in "/repos/graft/frontend" that exits with the
// code and writes the standard output and standard error.
//
fn rev_parse_mock(
    comptime exit_code: ?u8,
    comptime stdout: []const u8,
    comptime stderr: []const u8,
) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "/repos/graft/frontend",
            "rev-parse",
            "--show-toplevel",
        },
        .expected_shown_args = &.{
            "rev-parse",
            "--show-toplevel",
        },
        .exit_code = exit_code,
        .stdout = stdout,
        .stderr = stderr,
        .start_error = null,
    });
}

test "the repo root task gives the root of the repo the folder is in" {
    try expect_task_message(
        comptime rev_parse_mock(0, "/repos/graft\n", ""),
        "\"status\":\"succeeded\",\"outputs\":{\"repoPath\":\"/repos/graft\"}",
    );
}

test "the repo root task fails with git's error text for a folder outside any repo" {
    try expect_task_message(
        comptime rev_parse_mock(128, "", "fatal: not a git repository\n"),
        "\"errorMessage\":\"Git could not find the repo the folder is in:\\nfatal: not a git " ++
            "repository\"",
    );
}
