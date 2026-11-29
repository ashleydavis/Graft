//
// Tests the `log` wrapper with the mock of the Git interface function in place of `git`: the
// arguments it starts git with for the first page and a later page, which both name every branch
// and HEAD, and for one commit, how it parses git's output into commits, and every way the
// request or git's output can be refused.
//

const std = @import("std");
const git_interface = @import("../lib/git-interface.zig");
const git_log = @import("../lib/git-log.zig");
const git_mock = @import("git-mock.zig");

const io = std.testing.io;

//
// The format argument the wrapper must pass, spelled out here so a change to it fails the tests.
//
const format_arg = "--format=%H%x1f%P%x1f%D%x1f%an%x1f%ae%x1f%aI%x1f%cn%x1f%ce%x1f%cI%x1f%s%x1f%b";

//
// The hashes of the two commits in `two_commits_output`.
//
const second_hash = "1111111111111111111111111111111111111111";
const first_hash = "2222222222222222222222222222222222222222";

//
// What `git log -z` writes for a repo of two commits: the second, a merge-free commit with refs
// and a description of two lines, then the first, the root commit with no refs and no
// description.
//
const two_commits_output = second_hash ++ "\x1f" ++ first_hash ++ "\x1f" ++
    "HEAD -> main, tag: v1\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-02T03:04:05+10:00\x1f" ++
    "Cy Committer\x1fcy@example.com\x1f2026-01-02T03:04:06+10:00\x1f" ++
    "The second commit\x1fThe first line.\nThe second line.\n\x00" ++
    first_hash ++ "\x1f\x1f\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "The first commit\x1f\x00";

//
// The arguments for the first page of the repo at "repo", 50 commits long.
//
const first_page_args: []const []const u8 = &.{
    "-C",
    "repo",
    "log",
    "-z",
    "--no-show-signature",
    "--max-count=50",
    format_arg,
    "--branches",
    "--remotes",
    "HEAD",
    "--",
};

//
// The arguments the help panel is given to show for the same command.
//
const first_page_shown_args: []const []const u8 = &.{
    "log",
    "--no-show-signature",
    "--max-count=50",
    "--branches",
    "--remotes",
    "HEAD",
    "--",
};

//
// A mock that answers the first page's arguments as git does when it succeeds with the output.
//
fn mock_first_page(comptime output: []const u8) git_interface.RunGit {
    return git_mock.mock_git(.{
        .expected_args = first_page_args,
        .expected_shown_args = first_page_shown_args,
        .exit_code = 0,
        .stdout = output,
        .stderr = "",
        .start_error = null,
    });
}

//
// The request for the first page of the repo at "repo", 50 commits long.
//
const first_page_request: git_log.LogPageRequest = .{
    .repo_path = "repo",
    .page_size = 50,
    .start = null,
};

//
// The arguments `has_no_commits` starts git with in the repo at "repo".
//
const head_commit_args: []const []const u8 = &.{
    "-C",
    "repo",
    "rev-parse",
    "--verify",
    "--quiet",
    "HEAD",
};

//
// The arguments the help panel is given to show for the same command.
//
const head_commit_shown_args: []const []const u8 = &.{
    "rev-parse",
    "--verify",
    "--quiet",
    "HEAD",
};

//
// Builds a mock of a first page git log that exits with the log exit code, followed by
// `git rev-parse --verify --quiet HEAD`, which exits with the head exit code and prints the output.
//
fn mock_failed_first_page(
    comptime log_exit_code: ?u8,
    comptime head_exit_code: ?u8,
    comptime head_stdout: []const u8,
) git_interface.RunGit {
    return git_mock.mock_git_calls(&.{
        .{
            .expected_args = first_page_args,
            .expected_shown_args = first_page_shown_args,
            .exit_code = log_exit_code,
            .stdout = "",
            .stderr = "fatal: your current branch 'main' does not have any commits yet\n",
            .start_error = null,
        },
        .{
            .expected_args = head_commit_args,
            .expected_shown_args = head_commit_shown_args,
            .exit_code = head_exit_code,
            .stdout = head_stdout,
            .stderr = "",
            .start_error = null,
        },
    });
}

//
// The text the frontend is sent when git log fails for a reason other than an empty repo.
//
const git_log_failed_text = "Running git log failed, so the commits could not be read. Check " ++
    "that the repo exists. What git wrote is in Graft's log.";

test "read_log_page reads the first page from every branch and HEAD and parses each commit" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_first_page(two_commits_output),
        first_page_request,
    );
    try std.testing.expectEqual(@as(usize, 2), page.commits.len);

    const second = page.commits[0];
    try std.testing.expectEqualStrings(second_hash, second.hash);
    try std.testing.expectEqual(@as(usize, 1), second.parentHashes.len);
    try std.testing.expectEqualStrings(first_hash, second.parentHashes[0]);
    try std.testing.expectEqual(@as(usize, 2), second.refs.len);
    try std.testing.expectEqualStrings("HEAD -> main", second.refs[0]);
    try std.testing.expectEqualStrings("tag: v1", second.refs[1]);
    try std.testing.expectEqualStrings("Ada Author", second.authorName);
    try std.testing.expectEqualStrings("ada@example.com", second.authorEmail);
    try std.testing.expectEqualStrings("2026-01-02T03:04:05+10:00", second.authorDate);
    try std.testing.expectEqualStrings("Cy Committer", second.committerName);
    try std.testing.expectEqualStrings("cy@example.com", second.committerEmail);
    try std.testing.expectEqualStrings("2026-01-02T03:04:06+10:00", second.committerDate);
    try std.testing.expectEqualStrings("The second commit", second.title);
    try std.testing.expectEqualStrings("The first line.\nThe second line.", second.description);

    const first = page.commits[1];
    try std.testing.expectEqualStrings(first_hash, first.hash);
    try std.testing.expectEqual(@as(usize, 0), first.parentHashes.len);
    try std.testing.expectEqual(@as(usize, 0), first.refs.len);
    try std.testing.expectEqualStrings("The first commit", first.title);
    try std.testing.expectEqualStrings("", first.description);
}

test "read_log_page reads a later page from every branch and HEAD, skipping the commits read" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=1",
            format_arg,
            "--skip=7",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=1",
            "--skip=7",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 0,
        .stdout = first_hash ++ "\x1f\x1f\x1f" ++
            "A\x1fa@example.com\x1fd\x1fA\x1fa@example.com\x1fd\x1f" ++
            "The first commit\x1f\x00",
        .stderr = "",
        .start_error = null,
    });
    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 1,
            .start = .{
                .skip_count = 7,
            },
        },
    );
    try std.testing.expectEqual(@as(usize, 1), page.commits.len);
    try std.testing.expectEqualStrings(first_hash, page.commits[0].hash);
}

test "read_log_page reads an empty page when git lists no commits" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_first_page(""),
        first_page_request,
    );
    try std.testing.expectEqual(@as(usize, 0), page.commits.len);
}

test "read_log_page refuses an empty repo path without starting git" {
    var task = git_mock.mock_task();
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try std.testing.expectError(error.InvalidRepoPath, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock,
        .{
            .repo_path = "",
            .page_size = 10,
            .start = null,
        },
    ));
    try std.testing.expectEqualStrings(
        "The repo path is empty. Give the path of the repo to read.",
        task.failure.?,
    );
}

test "read_log_page refuses a page size of 0 without starting git" {
    var task = git_mock.mock_task();
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try std.testing.expectError(error.InvalidPageSize, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock,
        .{
            .repo_path = "repo",
            .page_size = 0,
            .start = null,
        },
    ));
    try std.testing.expectEqualStrings(
        "The commits were asked for with a page size of 0. Ask for at least one commit.",
        task.failure.?,
    );
}

test "read_log_page reads an empty page when git log fails because the repo has no commits" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_failed_first_page(128, 1, ""),
        first_page_request,
    );
    try std.testing.expectEqual(@as(usize, 0), page.commits.len);
    try std.testing.expect(task.failure == null);
}

test "read_log_page fails with GitLogFailed when git log fails and HEAD has a commit" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.GitLogFailed, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_failed_first_page(128, 0, second_hash ++ "\n"),
        first_page_request,
    ));
    try std.testing.expectEqualStrings(git_log_failed_text, task.failure.?);
}

test "read_log_page fails with GitLogFailed when git exits with an error outside a repo" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.GitLogFailed, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_failed_first_page(128, 128, ""),
        first_page_request,
    ));
    try std.testing.expectEqualStrings(git_log_failed_text, task.failure.?);
}

test "read_log_page fails with GitLogFailed when git ends without exiting" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.GitLogFailed, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_failed_first_page(null, null, ""),
        first_page_request,
    ));
    try std.testing.expectEqualStrings(git_log_failed_text, task.failure.?);
}

test "read_log_page fails with GitLogFailed on a later page with git log as its only git run" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "--skip=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "--skip=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: bad object\n",
        .start_error = null,
    });
    try std.testing.expectError(error.GitLogFailed, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = .{
                .skip_count = 50,
            },
        },
    ));
    try std.testing.expectEqualStrings(git_log_failed_text, task.failure.?);
}

test "has_no_commits passes up the error when git cannot be started" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = head_commit_args,
        .expected_shown_args = head_commit_shown_args,
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.FileNotFound,
    });
    try std.testing.expectError(error.FileNotFound, git_log.has_no_commits(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        "repo",
    ));
}

//
// Reads the first page of a repo with no commits with the allocator, for the allocation failure
// test of the git log that fails and the `git rev-parse` after it. The page is allocated in an
// arena over the allocator, as a task's is.
//
fn read_empty_repo(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    _ = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_failed_first_page(128, 1, ""),
        first_page_request,
    );
}

test "read_log_page frees everything in a repo with no commits when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_empty_repo, .{});
}

test "read_log_page refuses output that does not end with a commit's NUL" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(error.UnexpectedGitLogOutput, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        comptime mock_first_page("not a commit"),
        first_page_request,
    ));
    try std.testing.expectEqualStrings(
        "Git log wrote output Graft could not read, so the commits could not be read. Check " ++
            "that the git on PATH is a standard git.",
        task.failure.?,
    );
}

test "read_log_page passes up the error when git cannot be started" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = first_page_args,
        .expected_shown_args = first_page_shown_args,
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.FileNotFound,
    });
    try std.testing.expectError(error.FileNotFound, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        first_page_request,
    ));
    try std.testing.expectEqual(@as(?[]const u8, null), task.failure);
}

//
// Reads the first page of `two_commits_output` with the allocator, for the allocation failure
// test. The page is allocated in an arena over the allocator, as a task's is.
//
fn read_two_commits(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    _ = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock_first_page(two_commits_output),
        first_page_request,
    );
}

test "read_log_page frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_two_commits, .{});
}

//
// Reads a later page of `two_commits_output` with the allocator, from every branch and HEAD
// skipping the commits read, for the allocation failure test of the later page's `--skip`
// argument. The page is allocated in an arena over the allocator, as a task's is.
//
fn read_later_page(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "--skip=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "--skip=50",
            "--branches",
            "--remotes",
            "HEAD",
            "--",
        },
        .exit_code = 0,
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    _ = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = .{
                .skip_count = 50,
            },
        },
    );
}

test "read_log_page frees everything on a later page when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_later_page, .{});
}

test "parse_log_output refuses more commits than the page holds" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        git_log.parse_log_output(arena.allocator(), two_commits_output, 1),
    );
}

test "parse_log_output refuses output that does not end with a commit's NUL" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        git_log.parse_log_output(arena.allocator(), two_commits_output ++ "extra", 10),
    );
}

test "parse_commit refuses a record with too few fields" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        git_log.parse_commit(arena.allocator(), first_hash ++ "\x1f\x1f"),
    );
}

test "parse_commit refuses a record with every field but the description" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        git_log.parse_commit(
            arena.allocator(),
            first_hash ++ "\x1f\x1f\x1fA\x1fa\x1fd\x1fC\x1fc\x1fd\x1ftitle",
        ),
    );
}

test "parse_commit refuses a record whose hash is not a hash" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        git_log.parse_commit(
            arena.allocator(),
            "not a hash\x1f\x1f\x1fA\x1fa\x1fd\x1fC\x1fc\x1fd\x1ftitle\x1f",
        ),
    );
}

test "parse_commit keeps a description that holds the field separator" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const commit = try git_log.parse_commit(
        arena.allocator(),
        first_hash ++ "\x1f\x1f\x1fA\x1fa\x1fd\x1fC\x1fc\x1fd\x1ftitle\x1fone\x1ftwo\n",
    );
    try std.testing.expectEqualStrings("one\x1ftwo", commit.description);
}

test "split_list splits a list git writes on one line, and an empty line is an empty list" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const empty = try git_log.split_list(arena.allocator(), .{
        .text = "",
        .separator = " ",
    });
    try std.testing.expectEqual(@as(usize, 0), empty.len);

    const one = try git_log.split_list(arena.allocator(), .{
        .text = "abc",
        .separator = " ",
    });
    try std.testing.expectEqual(@as(usize, 1), one.len);
    try std.testing.expectEqualStrings("abc", one[0]);

    const three = try git_log.split_list(arena.allocator(), .{
        .text = "HEAD -> main, origin/main, tag: v1",
        .separator = ", ",
    });
    try std.testing.expectEqual(@as(usize, 3), three.len);
    try std.testing.expectEqualStrings("HEAD -> main", three[0]);
    try std.testing.expectEqualStrings("origin/main", three[1]);
    try std.testing.expectEqualStrings("tag: v1", three[2]);
}

test "is_commit_hash accepts hexadecimal digits only" {
    try std.testing.expect(git_log.is_commit_hash(first_hash));
    try std.testing.expect(git_log.is_commit_hash("abcDEF09"));
    try std.testing.expect(!git_log.is_commit_hash(""));
    try std.testing.expect(!git_log.is_commit_hash("--all"));
    try std.testing.expect(!git_log.is_commit_hash("abc g"));
}

//
// The arguments `read_commit` starts git with for the second commit of the repo at "repo".
//
const commit_args: []const []const u8 = &.{
    "-C",
    "repo",
    "log",
    "-z",
    "--no-show-signature",
    "--max-count=1",
    format_arg,
    second_hash,
    "--",
};

//
// The arguments the help panel is given to show for the same command.
//
const commit_shown_args: []const []const u8 = &.{
    "log",
    "--no-show-signature",
    "--max-count=1",
    second_hash,
    "--",
};

//
// The request for the second commit of the repo at "repo".
//
const commit_request: git_log.CommitRequest = .{
    .repo_path = "repo",
    .hash = second_hash,
};

//
// What `git log -z --max-count=1` writes for the second commit of `two_commits_output`.
//
const second_commit_output = second_hash ++ "\x1f" ++ first_hash ++ "\x1f" ++
    "HEAD -> main, tag: v1\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-02T03:04:05+10:00\x1f" ++
    "Cy Committer\x1fcy@example.com\x1f2026-01-02T03:04:06+10:00\x1f" ++
    "The second commit\x1fThe first line.\nThe second line.\n\x00";

test "read_commit reads the commit the hash names, with -- after it, and parses its fields" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = commit_args,
        .expected_shown_args = commit_shown_args,
        .exit_code = 0,
        .stdout = second_commit_output,
        .stderr = "",
        .start_error = null,
    });
    const commit = try git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        commit_request,
    );
    try std.testing.expectEqualStrings(second_hash, commit.hash);
    try std.testing.expectEqual(@as(usize, 1), commit.parentHashes.len);
    try std.testing.expectEqualStrings(first_hash, commit.parentHashes[0]);
    try std.testing.expectEqualStrings("Cy Committer", commit.committerName);
    try std.testing.expectEqualStrings("The second commit", commit.title);
    try std.testing.expectEqualStrings("The first line.\nThe second line.", commit.description);
}

test "read_commit refuses an empty repo path without starting git" {
    var task = git_mock.mock_task();
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try std.testing.expectError(error.InvalidRepoPath, git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock,
        .{
            .repo_path = "",
            .hash = second_hash,
        },
    ));
    try std.testing.expectEqualStrings(
        "The repo path is empty. Give the path of the repo to read.",
        task.failure.?,
    );
}

test "read_commit refuses a hash that git could read as an option without starting git" {
    var task = git_mock.mock_task();
    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{},
        .expected_shown_args = &.{},
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = error.GitStartedWhenItShouldNotBe,
    });
    try std.testing.expectError(error.InvalidCommitHash, git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        mock,
        .{
            .repo_path = "repo",
            .hash = "--all",
        },
    ));
    try std.testing.expectEqualStrings(
        "A commit was asked for by a hash that is not hexadecimal. Give the hash of a commit.",
        task.failure.?,
    );
}

test "read_commit fails with CommitReadFailed when git exits with an error" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = commit_args,
        .expected_shown_args = commit_shown_args,
        .exit_code = 128,
        .stdout = "",
        .stderr = "fatal: bad object\n",
        .start_error = null,
    });
    try std.testing.expectError(error.CommitReadFailed, git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        commit_request,
    ));
    try std.testing.expectEqualStrings(
        "Running git log failed, so the commit's details could not be read. Check that the " ++
            "repo has the commit. What git said is in Graft's log.",
        task.failure.?,
    );
}

test "read_commit refuses output that holds no commit" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = commit_args,
        .expected_shown_args = commit_shown_args,
        .exit_code = 0,
        .stdout = "",
        .stderr = "",
        .start_error = null,
    });
    try std.testing.expectError(error.UnexpectedGitLogOutput, git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        commit_request,
    ));
    try std.testing.expectEqualStrings(
        "Git log wrote output Graft could not read, so the commits could not be read. Check " ++
            "that the git on PATH is a standard git.",
        task.failure.?,
    );
}

test "read_commit refuses output that holds more than one commit" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = commit_args,
        .expected_shown_args = commit_shown_args,
        .exit_code = 0,
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    try std.testing.expectError(error.UnexpectedGitLogOutput, git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        commit_request,
    ));
    try std.testing.expectEqualStrings(
        "Git log wrote output Graft could not read, so the commits could not be read. Check " ++
            "that the git on PATH is a standard git.",
        task.failure.?,
    );
}

//
// Reads the second commit with the allocator, for the allocation failure test. The commit is
// allocated in an arena over the allocator, as a task's is.
//
fn read_second_commit(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = commit_args,
        .expected_shown_args = commit_shown_args,
        .exit_code = 0,
        .stdout = second_commit_output,
        .stderr = "",
        .start_error = null,
    });
    _ = try git_log.read_commit(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        commit_request,
    );
}

test "read_commit frees everything when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_second_commit, .{});
}

//
// Checks the arguments hold `--no-show-signature`, so a `log.showSignature` in the user's git
// config cannot add signature text to the output the parser reads.
//
fn expect_no_show_signature(args: []const []const u8) !void {
    var found = false;
    for (args) |arg| {
        if (std.mem.eql(u8, arg, "--no-show-signature")) {
            found = true;
        }
    }
    try std.testing.expect(found);
}

//
// Checks a `log.showSignature` in the user's git config cannot break the commit list on any page,
// by building the first page's command and a later page's command and looking for the option in
// each.
//
test "read_log_page_command passes --no-show-signature for the first page and a later page" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const first_page = try git_log.read_log_page_command(
        arena.allocator(),
        first_page_request,
        "--max-count=50",
    );
    try expect_no_show_signature(first_page.args);

    const later_page = try git_log.read_log_page_command(
        arena.allocator(),
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = .{
                .skip_count = 50,
            },
        },
        "--max-count=50",
    );
    try expect_no_show_signature(later_page.args);
}

//
// Checks every page of the commit list covers every branch, by building the first page's command
// and a later page's command and checking each ends with every local branch, every
// remote-tracking branch and HEAD, then `--`.
//
test "read_log_page_command names every branch and HEAD for the first page and a later page" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const refs = [_][]const u8{ "--branches", "--remotes", "HEAD", "--" };
    const first_page = try git_log.read_log_page_command(
        arena.allocator(),
        first_page_request,
        "--max-count=50",
    );
    try std.testing.expectEqualStrings("repo", first_page.repo_path);
    try std.testing.expectEqual(@as(usize, 9), first_page.args.len);
    for (refs, first_page.args[5..]) |expected, arg| {
        try std.testing.expectEqualStrings(expected, arg);
    }

    const later_page = try git_log.read_log_page_command(
        arena.allocator(),
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = .{
                .skip_count = 120,
            },
        },
        "--max-count=50",
    );
    try std.testing.expectEqual(@as(usize, 10), later_page.args.len);
    try std.testing.expectEqualStrings("--skip=120", later_page.args[5]);
    for (refs, later_page.args[6..]) |expected, arg| {
        try std.testing.expectEqualStrings(expected, arg);
    }
}

//
// Checks a `log.showSignature` in the user's git config cannot break the commit details pane, by
// building the one commit command and looking for the option and the repo it runs in.
//
test "read_commit_command passes --no-show-signature" {
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const command = try git_log.read_commit_command(arena.allocator(), commit_request);
    try expect_no_show_signature(command.args);
    try std.testing.expectEqualStrings("repo", command.repo_path);
}

//
// Reads the first page of the branch feature/x with the allocator, with a mock that checks git
// is started from the branch's full ref name with `--` after it. It is used by the test of the
// branch's page and by its allocation failure test, and allocates the page in an arena over the
// allocator, as a task's is.
//
fn read_branch_page(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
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
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = null,
            .branch = "feature/x",
        },
    );
    try std.testing.expectEqual(@as(usize, 2), page.commits.len);
    try std.testing.expectEqualStrings(second_hash, page.commits[0].hash);
}

test "read_log_page reads a branch's first page from the branch's full ref name, with -- after it" {
    try read_branch_page(std.testing.allocator);
}

test "read_log_page frees everything on a branch's page when an allocation fails" {
    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_branch_page, .{});
}

//
// A mock for the requests the `log` wrapper refuses before it starts git, which fails the test
// when git is started.
//
const refused_mock = git_mock.mock_git(.{
    .expected_args = &.{},
    .expected_shown_args = &.{},
    .exit_code = 0,
    .stdout = "",
    .stderr = "",
    .start_error = error.GitStartedWhenItShouldNotBe,
});

test "read_log_page refuses a branch name git could read as an option" {
    var task = git_mock.mock_task();
    try std.testing.expectError(error.InvalidBranchName, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        refused_mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = null,
            .branch = "--all",
        },
    ));
    try std.testing.expect(std.mem.indexOf(
        u8,
        task.failure.?,
        "A branch's commits were asked for by a name git could read as an option.",
    ) != null);
}

test "read_log_page reads a branch's later page from the branch's full ref name, after --skip" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=10",
            format_arg,
            "--skip=10",
            "refs/heads/main",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=10",
            "--skip=10",
            "refs/heads/main",
            "--",
        },
        .exit_code = 0,
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = .{ .skip_count = 10 },
            .branch = "main",
        },
    );
    try std.testing.expectEqual(@as(usize, 2), page.commits.len);
}

test "is_branch_name accepts a name and refuses an empty one or one starting with -" {
    try std.testing.expect(git_log.is_branch_name("main"));
    try std.testing.expect(git_log.is_branch_name("feature/x"));
    try std.testing.expect(!git_log.is_branch_name(""));
    try std.testing.expect(!git_log.is_branch_name("--all"));
}

//
// Reads the first page of the visible branches main and origin/main, with the mock checking git
// is started with only those two refs, so a test fails when a hidden branch reaches git.
//
fn read_visible_branches_page(allocator: std.mem.Allocator) !void {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=50",
            format_arg,
            "refs/heads/main",
            "refs/remotes/origin/main",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=50",
            "refs/heads/main",
            "refs/remotes/origin/main",
            "--",
        },
        .exit_code = 0,
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 50,
            .start = null,
            .refs = &.{
                "refs/heads/main",
                "refs/remotes/origin/main",
            },
        },
    );
    try std.testing.expectEqual(@as(usize, 2), page.commits.len);
    try std.testing.expectEqualStrings(second_hash, page.commits[0].hash);
}

test "read_log_page passes git only the visible branches it is given, with -- after them" {
    try read_visible_branches_page(std.testing.allocator);
}

test "read_log_page frees everything on a page of visible branches when an allocation fails" {
    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        read_visible_branches_page,
        .{},
    );
}

test "read_log_page reads a later page of the visible branches after --skip" {
    var task = git_mock.mock_task();
    var arena = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena.deinit();

    const mock = comptime git_mock.mock_git(.{
        .expected_args = &.{
            "-C",
            "repo",
            "log",
            "-z",
            "--no-show-signature",
            "--max-count=10",
            format_arg,
            "--skip=10",
            "refs/heads/other",
            "--",
        },
        .expected_shown_args = &.{
            "log",
            "--no-show-signature",
            "--max-count=10",
            "--skip=10",
            "refs/heads/other",
            "--",
        },
        .exit_code = 0,
        .stdout = two_commits_output,
        .stderr = "",
        .start_error = null,
    });
    const page = try git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        arena.allocator(),
        mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = .{ .skip_count = 10 },
            .refs = &.{"refs/heads/other"},
        },
    );
    try std.testing.expectEqual(@as(usize, 2), page.commits.len);
}

test "read_log_page refuses an empty list of visible branches without starting git" {
    var task = git_mock.mock_task();
    try std.testing.expectError(error.InvalidRefs, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        refused_mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = null,
            .refs = &.{},
        },
    ));
    try std.testing.expect(std.mem.indexOf(
        u8,
        task.failure.?,
        "The commits of a list of branches were asked for with no branch",
    ) != null);
}

test "read_log_page refuses a visible branch git could read as an option without starting git" {
    var task = git_mock.mock_task();
    try std.testing.expectError(error.InvalidRefs, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        refused_mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = null,
            .refs = &.{
                "refs/heads/main",
                "--all",
            },
        },
    ));
    try std.testing.expect(task.failure != null);
}

test "read_log_page refuses a branch and a list of visible branches at once" {
    var task = git_mock.mock_task();
    try std.testing.expectError(error.InvalidRefs, git_log.read_log_page(
        io,
        git_mock.mock_services(&task),
        std.testing.allocator,
        refused_mock,
        .{
            .repo_path = "repo",
            .page_size = 10,
            .start = null,
            .branch = "main",
            .refs = &.{"refs/heads/main"},
        },
    ));
    try std.testing.expect(std.mem.indexOf(
        u8,
        task.failure.?,
        "asked for by a branch and by a list of branches at once",
    ) != null);
}

test "is_ref_list accepts refs and refuses an empty list or a ref starting with -" {
    try std.testing.expect(git_log.is_ref_list(&.{"refs/heads/main"}));
    try std.testing.expect(git_log.is_ref_list(&.{
        "refs/heads/main",
        "refs/remotes/origin/main",
    }));
    try std.testing.expect(!git_log.is_ref_list(&.{}));
    try std.testing.expect(!git_log.is_ref_list(&.{
        "refs/heads/main",
        "",
    }));
    try std.testing.expect(!git_log.is_ref_list(&.{"--all"}));
}
