//
// Tests the `rev-parse --show-toplevel` wrapper with the mock of the Git interface function in
// place of `git`: the root it returns for a folder inside a repo and for the root itself, the line
// ending it takes off, the separators it writes on Windows, the text the frontend is sent when git
// fails, such as for a folder outside any repo, and the refusal of an empty folder path.
//

const std = @import("std");
const git_interface = @import("../lib/git-interface.zig");
const git_mock = @import("git-mock.zig");
const git_rev_parse = @import("../lib/git-rev-parse.zig");

const io = std.testing.io;

//
// Makes a mock of `git rev-parse --show-toplevel` run in the folder that exits with the code and
// writes the standard output and standard error.
//
fn rev_parse_mock(
    comptime folder_path: []const u8,
    comptime exit_code: ?u8,
    comptime stdout: []const u8,
    comptime stderr: []const u8,
) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            folder_path,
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
// What git writes to its standard error for a folder outside any repo.
//
const not_a_repo_stderr = "fatal: not a git repository (or any of the parent directories): .git\n";

test "read_repo_root returns the repo's root for a folder inside the repo" {
    var task = git_mock.mock_task();

    const root = try git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        comptime rev_parse_mock("/repos/my repo/frontend", 0, "/repos/my repo\n", ""),
        "/repos/my repo/frontend",
    );
    defer std.testing.allocator.free(root);

    try std.testing.expectEqualStrings("/repos/my repo", root);
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "read_repo_root returns the repo's root for the root itself" {
    var task = git_mock.mock_task();

    const root = try git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        comptime rev_parse_mock("/repos/graft", 0, "/repos/graft\n", ""),
        "/repos/graft",
    );
    defer std.testing.allocator.free(root);

    try std.testing.expectEqualStrings("/repos/graft", root);
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "read_repo_root fails with git's error text for a folder outside any repo" {
    var task = git_mock.mock_task();

    try std.testing.expectError(error.GitRevParseFailed, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        comptime rev_parse_mock("/home/user/notes", 128, "", not_a_repo_stderr),
        "/home/user/notes",
    ));
    defer std.testing.allocator.free(task.failure.?);

    try std.testing.expectEqualStrings(
        "Git could not find the repo the folder is in:\nfatal: not a git repository (or any " ++
            "of the parent directories): .git",
        task.failure.?,
    );
}

test "read_repo_root fails when git ends without exiting" {
    var task = git_mock.mock_task();

    try std.testing.expectError(error.GitRevParseFailed, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        comptime rev_parse_mock("/repos/graft", null, "", ""),
        "/repos/graft",
    ));
    try std.testing.expectEqualStrings(
        "Git could not find the repo the folder is in and gave no reason. Graft's log has the " ++
            "details.",
        task.failure.?,
    );
}

test "read_repo_root fails when git prints no root" {
    var task = git_mock.mock_task();

    try std.testing.expectError(error.EmptyRepoRoot, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        comptime rev_parse_mock("/repos/graft", 0, "\n", ""),
        "/repos/graft",
    ));
    try std.testing.expectEqualStrings(
        "Git rev-parse printed no repo root, so no repo was opened. Graft's log has git's output.",
        task.failure.?,
    );
}

test "read_repo_root refuses an empty folder path without starting git" {
    var task = git_mock.mock_task();

    try std.testing.expectError(error.EmptyFolderPath, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock_never_called,
        "",
    ));
    try std.testing.expectEqualStrings(
        "The repo root task got an empty folder path, so no repo was opened. Give the path of " ++
            "the folder the user chose.",
        task.failure.?,
    );
}

test "read_repo_root returns the Git interface function's error when git cannot start" {
    var task = git_mock.mock_task();

    const mock_cancelled = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.Cancelled,
    });
    try std.testing.expectError(error.Cancelled, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock_cancelled,
        "/repos/graft",
    ));
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

test "read_repo_root sends a fixed text when its error text cannot be allocated" {
    var task = git_mock.mock_task();

    //
    // The mock allocates what git wrote to its standard output and standard error, so the third
    // allocation is the one that builds the failure text.
    //
    var failing = std.testing.FailingAllocator.init(std.testing.allocator, .{
        .fail_index = 2,
    });
    try std.testing.expectError(error.OutOfMemory, git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        failing.allocator(),
        comptime rev_parse_mock("/home/user/notes", 128, "", not_a_repo_stderr),
        "/home/user/notes",
    ));
    try std.testing.expectEqualStrings(
        "Git could not find the repo the folder is in. Graft's log has git's output.",
        task.failure.?,
    );
}

//
// Reads the root of a folder inside a repo and then of a folder outside any repo through mocks,
// with the allocator, for the allocation failure test, so the root, the failure text and every
// free are covered. Each read's memory is freed with the allocator, so a leak fails the test.
//
fn read_repo_roots_failing(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    const root = try git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        allocator,
        comptime rev_parse_mock("/repos/graft/frontend", 0, "/repos/graft\n", ""),
        "/repos/graft/frontend",
    );
    defer allocator.free(root);

    try std.testing.expectEqualStrings("/repos/graft", root);
    const outside_root = git_rev_parse.read_repo_root(
        io,
        git_mock.mock_services(&task),
        allocator,
        comptime rev_parse_mock("/home/user/notes", 128, "", not_a_repo_stderr),
        "/home/user/notes",
    ) catch |err| {
        if (err == error.GitRevParseFailed) {
            allocator.free(task.failure.?);
            return;
        }
        return err;
    };
    allocator.free(outside_root);
    return error.RevParseDidNotFail;
}

test "read_repo_root frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        read_repo_roots_failing,
        .{},
    );
}

test "repo_root_from_output takes off git's line ending" {
    const root = try git_rev_parse.repo_root_from_output(
        std.testing.allocator,
        "/repos/graft\n",
        .linux,
    );
    defer std.testing.allocator.free(root);

    try std.testing.expectEqualStrings("/repos/graft", root);
}

test "repo_root_from_output takes off a Windows line ending and writes Windows separators" {
    const root = try git_rev_parse.repo_root_from_output(
        std.testing.allocator,
        "C:/Users/me/my repo\r\n",
        .windows,
    );
    defer std.testing.allocator.free(root);

    try std.testing.expectEqualStrings("C:\\Users\\me\\my repo", root);
}

test "repo_root_from_output keeps the separators on macOS" {
    const root = try git_rev_parse.repo_root_from_output(
        std.testing.allocator,
        "/Users/me/graft\n",
        .macos,
    );
    defer std.testing.allocator.free(root);

    try std.testing.expectEqualStrings("/Users/me/graft", root);
}

test "repo_root_from_output refuses output with no path" {
    try std.testing.expectError(
        error.EmptyRepoRoot,
        git_rev_parse.repo_root_from_output(std.testing.allocator, "\n", .linux),
    );
}

test "rev_parse_failure_text holds git's error text" {
    const text = try git_rev_parse.rev_parse_failure_text(
        std.testing.allocator,
        std.mem.trimEnd(u8, not_a_repo_stderr, "\n"),
    );
    defer std.testing.allocator.free(text);

    try std.testing.expectEqualStrings(
        "Git could not find the repo the folder is in:\nfatal: not a git repository (or any " ++
            "of the parent directories): .git",
        text,
    );
}
