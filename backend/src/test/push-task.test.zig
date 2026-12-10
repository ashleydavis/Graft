//
// Tests the push task the way the frontend runs it: each test starts a backend with Ziggy's fake
// native app, registering the task made with a mock of the Git interface function, queues it as
// the frontend does and checks how it ends: with the repo as its result when git succeeds, with
// git's error text when git fails and as cancelled, with no text of its own, when git is
// cancelled.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");
const push_task = @import("../lib/push-task.zig");
const test_environment = @import("test-environment.zig");

const io = std.testing.io;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;

//
// Declares a backend whose only task is the push task, run with the Git interface function.
//
fn declare_app(comptime run_git: git_interface.RunGit) ziggy.core.RegisteredApp {
    return ziggy.core.App(.{
        .messages = .{},
        .tasks = .{
            .push = push_task.push_task_handler(run_git),
        },
        .menu = &.{},
        .ui_files = &.{},
    });
}

//
// Starts a backend of the app, queues the push task in the repo at "/repo" as the toolbar does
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
            "\"taskType\":\"push\",\"source\":\"repo-details-pane\"," ++
            "\"data\":{\"repoPath\":\"/repo\"}}}",
    );
    try native_app.expectMessageContaining(io, std.testing.allocator, expected_text);
}

//
// Makes a mock of `git push` in the repo at "/repo" that returns the exit code and the standard
// error.
//
fn push_mock(comptime exit_code: ?u8, comptime stderr: []const u8) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "/repo",
            "push",
        },
        .expected_shown_args = &.{
            "push",
        },
        .exit_code = exit_code,
        .stdout = "",
        .stderr = stderr,
        .start_error = null,
    });
}

test "the push task pushes and gives the repo as its result" {
    try expect_task_message(
        comptime push_mock(0, ""),
        "\"status\":\"succeeded\",\"outputs\":{\"repoPath\":\"/repo\"}",
    );
}

test "the push task fails with git's error text when git fails" {
    try expect_task_message(
        comptime push_mock(1, "fatal: The current branch main has no upstream branch.\n"),
        "Git did not push:\\nfatal: The current branch main has no upstream branch.",
    );
}

test "the push task ends as cancelled with no error text of its own when git is cancelled" {
    try expect_task_message(
        comptime git_mock.mock_git(.{
            .expected_args = &.{},
            .expected_shown_args = &.{},
            .exit_code = 0,
            .stdout = "",
            .stderr = "",
            .start_error = error.Cancelled,
        }),
        "\"status\":\"failed\",\"error\":{\"message\":\"Cancelled\"}," ++
            "\"errorMessage\":\"Cancelled\"",
    );
}
