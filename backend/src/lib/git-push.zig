//
// The `push` wrapper: pushes the open repo's branch to its remote through the Git interface
// function, for the toolbar's Push button and its shortcut.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const TaskServices = ziggy.task_runner.TaskServices;

//
// Pushes the current branch of the repo at the path by running `git push` through `run_git`, so
// git pushes where the user's own git config sends it, as `git push` in a terminal does. When git
// fails, such as when the branch has no upstream or the remote has commits the branch lacks, what
// it wrote goes to the task's log and the text the frontend is sent holds git's own error text,
// allocated with the allocator, so the user sees why. The function then returns
// error.GitPushFailed. When the task is cancelled, the Git interface function stops git and the
// function returns error.Cancelled with no text, so Ziggy reports the task as cancelled. Every
// other error it returns, such as git failing to start or an allocation failing, reaches the user
// as text of its own, in place of the error's bare name.
//
pub fn push(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    run_git: git_interface.RunGit,
    repo_path: []const u8,
) !void {
    assert(repo_path.len > 0);

    const result = run_git(io, services, allocator, .{
        .repo_path = repo_path,
        .args = &.{
            "push",
        },
    }) catch |err| {
        if (err == error.Cancelled) {
            return err;
        }
        services.fail_with("Graft could not run git push. Check that git is installed and on " ++
            "the PATH, then push again.");
        return err;
    };
    if (result.exit_code != 0) {
        services.log.tool("git", .{
            .stdout = result.stdout,
            .stderr = result.stderr,
        });
        services.log.err("git push exited with an error, so the push did not finish.");
        const text = push_failure_text(allocator, result) catch |err| {
            services.fail_with("Git did not push. Graft's log has git's output.");
            return err;
        };
        services.fail_with(text);
        return error.GitPushFailed;
    }
    assert(result.exit_code.? == 0);
}

//
// Builds the text the frontend is sent when git push fails: that the push did not finish, then
// what git wrote, so the user reads git's own reason, such as a missing upstream or a refused
// update. Git writes its errors to its standard error, so the text takes the standard error and
// falls back to the standard output when the standard error is empty. The text is allocated with
// the allocator, or is a fixed text when git wrote nothing.
//
pub fn push_failure_text(
    allocator: std.mem.Allocator,
    result: git_interface.GitResult,
) ![]const u8 {
    var output = std.mem.trim(u8, result.stderr, &std.ascii.whitespace);
    if (output.len == 0) {
        output = std.mem.trim(u8, result.stdout, &std.ascii.whitespace);
    }
    if (output.len == 0) {
        return "Git did not push and gave no reason. Graft's log has the details.";
    }
    const text = try std.fmt.allocPrint(allocator, "Git did not push:\n{s}", .{output});
    assert(text.len > output.len);
    return text;
}
