//
// Tests the commits task the way the frontend runs it: each test starts a backend with Ziggy's
// fake native app, registering the commits task made with a mock of the Git interface function,
// queues the task as the frontend does and checks how it ends.
//

const std = @import("std");
const ziggy = @import("ziggy");
const commits_task = @import("../lib/commits-task.zig");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");

const io = std.testing.io;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;
const test_environment = @import("test-environment.zig");

//
// The hash of the one commit the mocks answer with.
//
const commit_hash = "1111111111111111111111111111111111111111";

//
// What `git log -z` writes for a repo of one commit.
//
const one_commit_output = commit_hash ++ "\x1f\x1fHEAD -> main\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "The first commit\x1f\x00";

//
// The format argument the `log` wrapper passes.
//
const format_arg = "--format=%H%x1f%P%x1f%D%x1f%an%x1f%ae%x1f%aI%x1f%cn%x1f%ce%x1f%cI%x1f%s%x1f%b";

//
// Declares a backend whose only task is the commits task, run with the Git interface function.
//
fn declare_app(comptime run_git: git_interface.RunGit) ziggy.core.RegisteredApp {
    return ziggy.core.App(.{
        .messages = .{},
        .tasks = .{
            .commits = commits_task.commits_task_handler(run_git),
        },
        .menu = &.{},
        .ui_files = &.{},
    });
}

//
// Starts a backend of the app, queues the commits task with the data and waits for the message
// containing the text.
//
fn expect_task_message(
    comptime run_git: git_interface.RunGit,
    data_json: []const u8,
    expected_text: []const u8,
) !void {
    var native_app: FakeNativeApp = undefined;
    native_app.init();
    const directories = try test_environment.useTestEnvironment(std.testing.allocator, native_app.data_tmp);
    defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
    defer native_app.deinit(io, std.testing.allocator);

    try native_app.start(io, std.testing.allocator, native_app.config(2, 2), declare_app(run_git));
    defer native_app.stop(io, std.testing.allocator);

    const message = try std.fmt.allocPrint(
        std.testing.allocator,
        "{{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{{\"taskId\":\"t1\"," ++
            "\"taskType\":\"commits\",\"source\":\"commits\",\"data\":{s}}}}}",
        .{data_json},
    );
    defer std.testing.allocator.free(message);

    try native_app.send(io, std.testing.allocator, message);
    try native_app.expectMessageContaining(io, std.testing.allocator, expected_text);
}

//
// Starts a backend of the app, queues the commits task with data the backend refuses, waits
// for the message containing the failure text and checks the backend still handles a later
// message, so a test fails when the refusal crashes the backend.
//
fn expect_task_refused(
    comptime run_git: git_interface.RunGit,
    data_json: []const u8,
    failure_text: []const u8,
) !void {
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

    const message = try std.fmt.allocPrint(
        std.testing.allocator,
        "{{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{{\"taskId\":\"t1\"," ++
            "\"taskType\":\"commits\",\"source\":\"commits\",\"data\":{s}}}}}",
        .{data_json},
    );
    defer std.testing.allocator.free(message);

    try native_app.send(io, std.testing.allocator, message);
    try native_app.expectMessageContaining(io, std.testing.allocator, "\"status\":\"failed\"");
    try native_app.expectMessageContaining(io, std.testing.allocator, failure_text);
    try native_app.send(
        io,
        std.testing.allocator,
        "{\"kind\":\"system\",\"id\":2,\"name\":\"get-platform\"}",
    );
    try native_app.expectMessageContaining(io, std.testing.allocator, "{\"id\":2,\"ok\":true");
}

test "the commits task reads the first page and gives it as its result" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "/repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 0,
        .stdout = one_commit_output,
        .stderr = "",
        .start_error = null,
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50}",
        "\"status\":\"succeeded\",\"outputs\":{\"commits\":[{\"hash\":\"" ++ commit_hash ++
            "\",\"parentHashes\":[],\"refs\":[\"HEAD -> main\"],\"authorName\":\"Ada Author\"",
    );
}

test "the commits task reads a later page from every branch and HEAD, skipping the count given" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "/repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=5",
            format_arg,
            "--skip=10",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=5",
            "--skip=10",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 0,
        .stdout = one_commit_output,
        .stderr = "",
        .start_error = null,
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":5," ++
            "\"start\":{\"skipCount\":10}}",
        "\"status\":\"succeeded\"",
    );
}

test "the commits task reads the first page from every branch and HEAD when the start is null" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "/repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 0,
        .stdout = one_commit_output,
        .stderr = "",
        .start_error = null,
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"start\":null}",
        "\"status\":\"succeeded\"",
    );
}

test "the commits task fails with a description of the error when git log fails" {
    const mock = comptime git_mock.mock_git_calls(&.{ .{
        .expected_args = &.{
            "-C",
            "/repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: not a git repository\n",
        .start_error = null,
    }, .{
        .expected_args = &.{
            "-C",
            "/repo",
            "rev-parse",
            "--verify",
            "--quiet",
            "HEAD",
        },
        .expected_shown_args = &.{
            "rev-parse",
            "--verify",
            "--quiet",
            "HEAD",
        },
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: not a git repository\n",
        .start_error = null,
    } });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50}",
        "Running git log failed, so the commits could not be read.",
    );
}

test "the commits task fails when its data has no page size" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try expect_task_message(mock, "{\"repoPath\":\"/repo\"}", "\"status\":\"failed\"");
}

test "the commits task refuses an empty repo path and the backend keeps running" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try expect_task_refused(
        mock,
        "{\"repoPath\":\"\",\"pageSize\":50}",
        "The repo path is empty. Give the path of the repo to read.",
    );
}

//
// The call to `git for-each-ref` the commits task makes for a branch's first page, answered with
// main and feature/x, so the task finds feature/x among the repo's branches.
//
const branch_call: git_mock.MockGitOptions = .{
    .expected_args = &.{
        "-C",
        "/repo",
        "for-each-ref",
        "--sort=refname",
        "--format=%(HEAD) %(refname)",
        "refs/heads/",
    },
    .expected_shown_args = &.{
        "for-each-ref",
        "--sort=refname",
        "--format=%(HEAD) %(refname)",
        "refs/heads/",
    },
    .exit_code = 0,
    .stdout = "  refs/heads/feature/x\n* refs/heads/main\n",
    .stderr = "",
    .start_error = null,
};

test "the commits task reads a listed branch's first page from the branch's full ref name" {
    const mock = comptime git_mock.mock_git_calls(&.{
        branch_call,
        .{
            .expected_args = &.{
                "-C",
                "/repo",
                "log",
                "-z",
                "--no-show-signature",
                "--max-count=50",
                format_arg,
                "refs/heads/feature/x",
                "--",
            },
            .expected_shown_args = &.{
                "log",
                "--no-show-signature",
                "--max-count=50",
                "refs/heads/feature/x",
                "--",
            },
            .exit_code = 0,
            .stdout = one_commit_output,
            .stderr = "",
            .start_error = null,
        },
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"start\":null,\"branch\":\"feature/x\"}",
        "\"status\":\"succeeded\",\"outputs\":{\"commits\":[{\"hash\":\"" ++ commit_hash,
    );
}

test "the commits task refuses a branch git does not list without running git log" {
    const mock = comptime git_mock.mock_git_calls(&.{branch_call});
    try expect_task_refused(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"branch\":\"--all\"}",
        "The commits of a branch the repo does not have were asked for.",
    );
}

test "the commits task fails when the branches cannot be read for a branch's page" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = branch_call.expected_args,
        .expected_shown_args = branch_call.expected_shown_args,
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: not a git repository\n",
        .start_error = null,
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"branch\":\"main\"}",
        "Running git for-each-ref failed, so the repo's branches could not be read.",
    );
}

test "the commits task reads a listed branch's later page after --skip" {
    const mock = comptime git_mock.mock_git_calls(&.{
        branch_call,
        .{
            .expected_args = &.{
                "-C",
                "/repo",
                "log",
                "-z",
                "--no-show-signature",
                "--max-count=50",
                format_arg,
                "--skip=10",
                "refs/heads/main",
                "--",
            },
            .expected_shown_args = &.{
                "log",
                "--no-show-signature",
                "--max-count=50",
                "--skip=10",
                "refs/heads/main",
                "--",
            },
            .exit_code = 0,
            .stdout = one_commit_output,
            .stderr = "",
            .start_error = null,
        },
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"start\":{\"skipCount\":10}," ++
            "\"branch\":\"main\"}",
        "\"status\":\"succeeded\",\"outputs\":{\"commits\":[{\"hash\":\"" ++ commit_hash,
    );
}

//
// The call to `git for-each-ref` the commits task makes for a page of the visible branches,
// answered with main, other and origin/main, so the task finds the ref names it is sent among the
// repo's branches.
//
const branch_refs_call: git_mock.MockGitOptions = .{
    .expected_args = &.{
        "-C",
        "/repo",
        "for-each-ref",
        "--sort=refname",
        "--format=%(refname) %(symref)",
        "refs/heads/",
        "refs/remotes/",
    },
    .expected_shown_args = &.{
        "for-each-ref",
        "--sort=refname",
        "--format=%(refname) %(symref)",
        "refs/heads/",
        "refs/remotes/",
    },
    .exit_code = 0,
    .stdout = "refs/heads/main \nrefs/heads/other \nrefs/remotes/origin/main \n",
    .stderr = "",
    .start_error = null,
};

test "the commits task reads a page of only the visible branches it is sent" {
    const mock = comptime git_mock.mock_git_calls(&.{
        branch_refs_call,
        .{
            .expected_args = &.{
                "-C",
                "/repo",
                "log",
                "-z",
                "--no-show-signature",
                "--max-count=50",
                format_arg,
                "--skip=50",
                "refs/heads/main",
                "refs/remotes/origin/main",
                "--",
            },
            .expected_shown_args = &.{
                "log",
                "--no-show-signature",
                "--max-count=50",
                "--skip=50",
                "refs/heads/main",
                "refs/remotes/origin/main",
                "--",
            },
            .exit_code = 0,
            .stdout = one_commit_output,
            .stderr = "",
            .start_error = null,
        },
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"start\":{\"skipCount\":50}," ++
            "\"branch\":null,\"refNames\":[\"refs/heads/main\",\"refs/remotes/origin/main\"]}",
        "\"status\":\"succeeded\",\"outputs\":{\"commits\":[{\"hash\":\"" ++ commit_hash,
    );
}

test "the commits task refuses a visible branch git does not list without running git log" {
    const mock = comptime git_mock.mock_git_calls(&.{branch_refs_call});
    try expect_task_refused(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"refNames\":[\"refs/heads/main\",\"--all\"]}",
        "The commits of a branch the repo does not have were asked for.",
    );
}

test "the commits task refuses an empty list of visible branches without running git log" {
    const mock = comptime git_mock.mock_git_calls(&.{branch_refs_call});
    try expect_task_refused(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"refNames\":[]}",
        "The commits of a list of branches were asked for with no branch",
    );
}

test "the commits task fails when the branches cannot be read for a page of visible branches" {
    const mock = comptime git_mock.mock_git(.{
        .expected_args = branch_refs_call.expected_args,
        .expected_shown_args = branch_refs_call.expected_shown_args,
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: not a git repository\n",
        .start_error = null,
    });
    try expect_task_message(
        mock,
        "{\"repoPath\":\"/repo\",\"pageSize\":50,\"refNames\":[\"refs/heads/main\"]}",
        "Running git for-each-ref failed, so the repo's branches could not be read.",
    );
}
