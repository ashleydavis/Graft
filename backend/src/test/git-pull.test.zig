//
// Tests the `pull` wrapper with the mock of the Git interface function in place of `git`: the
// arguments it starts git with, the text the frontend is sent when git fails (git's own error
// text), the text sent when git cannot be started or the error text cannot be allocated, that a
// cancelled pull returns the cancel with no text and that it frees everything when an allocation
// fails.
//

const std = @import("std");
const git_pull = @import("../lib/git-pull.zig");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");

const io = std.testing.io;

//
// Makes a mock of `git pull --rebase` in the repo at "repo" that exits with the code and writes
// the text to its standard output and standard error.
//
fn pull_mock(
    comptime exit_code: ?u8,
    comptime stdout: []const u8,
    comptime stderr: []const u8,
) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "pull",
            "--rebase",
        },
        .expected_shown_args = &.{
            "pull",
            "--rebase",
        },
        .exit_code = exit_code,
        .stdout = stdout,
        .stderr = stderr,
        .start_error = null,
    });
}

//
// Makes a mock of the Git interface function that fails to start git with the error, as the real
// function does when git cannot be started or the task is cancelled.
//
fn start_error_mock(comptime start_error: anyerror) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = start_error,
    });
}

//
// Runs the pull through the mock and checks it fails with GitPullFailed and sends the frontend the
// expected text.
//
fn expect_pull_failure(comptime run_git: git_interface.RunGit, expected_text: []const u8) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.GitPullFailed, git_pull.pull(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        run_git,
        "repo",
    ));
    try std.testing.expectEqualStrings(expected_text, task.failure.?);
}

test "pull runs git pull --rebase in the repo and sends no error text when git succeeds" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try git_pull.pull(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime pull_mock(0, "Already up to date.\n", ""),
        "repo",
    );
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "pull sends git's error text when git fails" {
    try expect_pull_failure(
        comptime pull_mock(1, "", "There is no tracking information for the current branch.\n"),
        "Git did not pull:\nThere is no tracking information for the current branch.",
    );
}

test "pull sends what git wrote to its standard output when its standard error is empty" {
    try expect_pull_failure(
        comptime pull_mock(1, "CONFLICT (content): Merge conflict in notes.txt\n", " \n"),
        "Git did not pull:\nCONFLICT (content): Merge conflict in notes.txt",
    );
}

test "pull sends that git gave no reason when git ends without exiting and wrote nothing" {
    try expect_pull_failure(
        comptime pull_mock(null, "", ""),
        "Git did not pull and gave no reason. Graft's log has the details.",
    );
}

test "pull sends what to check when git cannot be started" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.FileNotFound, git_pull.pull(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime start_error_mock(error.FileNotFound),
        "repo",
    ));
    try std.testing.expectEqualStrings(
        "Graft could not run git pull. Check that git is installed and on the PATH, then pull " ++
            "again.",
        task.failure.?,
    );
}

test "pull returns the cancel with no error text when the pull is cancelled" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.Cancelled, git_pull.pull(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime start_error_mock(error.Cancelled),
        "repo",
    ));
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "pull sends that git did not pull when its error text cannot be allocated" {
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
    try std.testing.expectError(error.OutOfMemory, git_pull.pull(
        io,
        git_mock.mock_services(&task),
        failing.allocator(),
        comptime pull_mock(1, "", "There is no tracking information for the current branch.\n"),
        "repo",
    ));
    try std.testing.expectEqualStrings(
        "Git did not pull. Graft's log has git's output.",
        task.failure.?,
    );
}

//
// Runs the pull through a mock whose git fails, with the allocator, for the allocation failure
// test, so both the pull and the failure text it builds are covered. What git wrote is allocated
// in an arena over the allocator, as a task's is.
//
fn pull_failing(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    git_pull.pull(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime pull_mock(1, "", "There is no tracking information for the current branch.\n"),
        "repo",
    ) catch |err| {
        if (err == error.GitPullFailed) {
            return;
        }
        return err;
    };
    return error.PullDidNotFail;
}

test "pull frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, pull_failing, .{});
}
