//
// Tests the `commit` wrapper with the mock of the Git interface function in place of `git`: the
// arguments it starts git with for a summary alone and for a summary with a description, the text
// the frontend is sent when git fails (git's own error text, such as a hook's), the text sent when
// git cannot be started or the error text cannot be allocated, that a cancelled commit returns the
// cancel with no text, the refusal of an empty summary and that it frees everything when an
// allocation fails.
//

const std = @import("std");
const git_commit = @import("../lib/git-commit.zig");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");

const io = std.testing.io;

//
// The request to commit in the repo at "repo" with a summary and a description of two lines.
//
const commit_request: git_commit.CommitRequest = .{
    .repo_path = "repo",
    .summary = "Add the notes",
    .description = "The notes say what is next.\nThey list the open work.",
};

//
// A mock that is never expected to be called: it fails the test's call if the code starts git.
//
const mock_never_called = git_mock.mock_git(.{
    .expected_args = &.{},
    .expected_shown_args = &.{},
    .exit_code = 0,
    .stdout = "",
    .stderr = "",
    .start_error = error.GitStartedWhenItShouldNotBe,
});

//
// Makes a mock of `git commit --message <summary> --message <description>` in the repo at "repo"
// that exits with the code and writes the text to its standard output and standard error.
//
fn commit_mock(
    comptime exit_code: ?u8,
    comptime stdout: []const u8,
    comptime stderr: []const u8,
) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "commit",
            "--message",
            commit_request.summary,
            "--message",
            commit_request.description,
        },
        .expected_shown_args = &.{
            "commit",
            "--message",
            commit_request.summary,
            "--message",
            commit_request.description,
        },
        .exit_code = exit_code,
        .stdout = stdout,
        .stderr = stderr,
        .start_error = null,
    });
}

//
// Commits with the request through the mock and checks it fails with GitCommitFailed and sends the
// frontend the expected text.
//
fn expect_commit_failure(comptime run_git: git_interface.RunGit, expected_text: []const u8) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.GitCommitFailed, git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        run_git,
        commit_request,
    ));
    try std.testing.expectEqualStrings(expected_text, task.failure.?);
}

//
// A mock of `git commit --message "Add the notes"` in the repo at "repo" that makes the commit,
// for a commit with a summary alone.
//
const mock_summary_only = git_mock.mock_git(.{
    .expected_args = &.{
        "-C",
        "repo",
        "commit",
        "--message",
        "Add the notes",
    },
    .expected_shown_args = &.{
        "commit",
        "--message",
        "Add the notes",
    },
    .exit_code = 0,
    .stdout = "[main 1a2b3c4] Add the notes\n",
    .stderr = "",
    .start_error = null,
});

//
// Commits with the description through the summary only mock and checks the commit is made.
//
fn expect_summary_only_commit(description: []const u8) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_summary_only,
        .{
            .repo_path = "repo",
            .summary = "Add the notes",
            .description = description,
        },
    );
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "commit runs git commit with the summary as one argument when there is no description" {
    try expect_summary_only_commit("");
}

test "commit leaves out a description of only white space" {
    try expect_summary_only_commit(" \n\t");
}

test "commit runs git commit with the summary and the description as one argument each" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime commit_mock(0, "[main 1a2b3c4] Add the notes\n", ""),
        commit_request,
    );
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "commit sends git's error text when a hook refuses the commit" {
    try expect_commit_failure(
        comptime commit_mock(1, "", "The pre-commit hook found a problem.\n"),
        "Git did not make the commit:\nThe pre-commit hook found a problem.",
    );
}

test "commit sends what git wrote to its standard output when its standard error is empty" {
    try expect_commit_failure(
        comptime commit_mock(1, "On branch main\nnothing to commit, working tree clean\n", " \n"),
        "Git did not make the commit:\nOn branch main\nnothing to commit, working tree clean",
    );
}

test "commit sends that git gave no reason when git ends without exiting and wrote nothing" {
    try expect_commit_failure(
        comptime commit_mock(null, "", ""),
        "Git did not make the commit and gave no reason. Graft's log has the details.",
    );
}

test "commit refuses a summary of only white space without starting git" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.EmptyCommitSummary, git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_never_called,
        .{
            .repo_path = "repo",
            .summary = " \n\t",
            .description = "The notes say what is next.",
        },
    ));
    try std.testing.expectEqualStrings(
        "The commit task got an empty summary, so no commit was made. Write a summary and " ++
            "commit again.",
        task.failure.?,
    );
}

test "commit sends what to check when git cannot be started" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock_start_fails = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.FileNotFound,
    });
    try std.testing.expectError(error.FileNotFound, git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_start_fails,
        commit_request,
    ));
    try std.testing.expectEqualStrings(
        "Graft could not run git commit. Check that git is installed and on the PATH, then " ++
            "check the commit pane for the commit before committing again.",
        task.failure.?,
    );
}

test "commit returns the cancel with no error text when the commit is cancelled" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock_cancelled = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.Cancelled,
    });
    try std.testing.expectError(error.Cancelled, git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_cancelled,
        commit_request,
    ));
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "commit sends that git made no commit when its error text cannot be allocated" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    //
    // The mock allocates what git wrote to its standard output and standard error, so the third
    // allocation is the one that builds the failure text.
    //
    var failing = std.testing.FailingAllocator.init(arena.allocator(), .{
        .fail_index = 2,
    });
    try std.testing.expectError(error.OutOfMemory, git_commit.commit(
        io,
        git_mock.mock_services(&task),
        failing.allocator(),
        comptime commit_mock(1, "", "The pre-commit hook found a problem.\n"),
        commit_request,
    ));
    try std.testing.expectEqualStrings(
        "Git did not make the commit. Graft's log has git's output.",
        task.failure.?,
    );
}

//
// Commits with the request through a mock whose git fails, with the allocator, for the allocation
// failure test, so both the commit and the failure text it builds are covered. What git wrote is
// allocated in an arena over the allocator, as a task's is.
//
fn commit_failing(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    git_commit.commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime commit_mock(1, "", "The pre-commit hook found a problem.\n"),
        commit_request,
    ) catch |err| {
        if (err == error.GitCommitFailed) {
            return;
        }
        return err;
    };
    return error.CommitDidNotFail;
}

test "commit frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, commit_failing, .{});
}
