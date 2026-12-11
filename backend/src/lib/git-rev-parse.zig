//
// The `rev-parse --show-toplevel` wrapper: finds the root of the repo a folder is in through the
// Git interface function, so Graft opens the repo's root when the user opens a folder inside it.
//

const builtin = @import("builtin");
const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const TaskServices = ziggy.task_runner.TaskServices;

//
// The arguments `read_repo_root` starts git with after `-C <folder>`. git prints the root of the
// working tree the folder is in: the repo's root, or the root of the submodule or linked worktree
// the folder is in. The Git interface tests run them with real `git`.
//
pub const show_toplevel_args: []const []const u8 = &.{
    "rev-parse",
    "--show-toplevel",
};

//
// Reads the root of the repo the folder is in by running `show_toplevel_args` through `run_git`
// in the folder, so every Git command Graft runs after the folder is opened runs in the repo's
// root, where the paths `git status` prints are found. The root is allocated with the allocator
// and returned owned, written with the platform's own separators (see `repo_root_from_output`).
// An empty folder path is refused before git starts. When git fails, such as for a folder outside
// any repo, what it wrote goes to the task's log, the text the frontend is sent holds git's own
// error text and the function returns error.GitRevParseFailed. When the task is cancelled or git
// cannot be started, the Git interface function's error is returned as it is.
//
pub fn read_repo_root(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    run_git: git_interface.RunGit,
    folder_path: []const u8,
) ![]u8 {
    if (folder_path.len == 0) {
        services.fail_with("The repo root task got an empty folder path, so no repo was " ++
            "opened. Give the path of the folder the user chose.");
        return error.EmptyFolderPath;
    }
    assert(folder_path.len > 0);

    const result = try run_git(io, services, allocator, .{
        .repo_path = folder_path,
        .args = show_toplevel_args,
    });
    defer allocator.free(result.stdout);
    defer allocator.free(result.stderr);

    if (result.exit_code != 0) {
        services.log.tool("git", .{
            .stdout = result.stdout,
            .stderr = result.stderr,
        });
        services.log.err("git rev-parse exited with an error, so the repo's root was not found.");
        const output = std.mem.trim(u8, result.stderr, &std.ascii.whitespace);
        if (output.len == 0) {
            services.fail_with("Git could not find the repo the folder is in and gave no " ++
                "reason. Graft's log has the details.");
            return error.GitRevParseFailed;
        }
        const text = rev_parse_failure_text(allocator, output) catch |err| {
            services.fail_with("Git could not find the repo the folder is in. Graft's log " ++
                "has git's output.");
            return err;
        };
        services.fail_with(text);
        return error.GitRevParseFailed;
    }
    assert(result.exit_code.? == 0);

    const root = repo_root_from_output(allocator, result.stdout, builtin.os.tag) catch |err| {
        if (err == error.EmptyRepoRoot) {
            services.fail_with("Git rev-parse printed no repo root, so no repo was opened. " ++
                "Graft's log has git's output.");
        }
        return err;
    };
    assert(root.len > 0);
    return root;
}

//
// Builds the text the frontend is sent when git rev-parse fails: that git could not find the repo,
// then git's error text, the trimmed standard error such as "fatal: not a git repository", so the
// user reads git's own reason. The text is allocated with the allocator and returned owned.
//
pub fn rev_parse_failure_text(allocator: std.mem.Allocator, output: []const u8) ![]u8 {
    assert(output.len > 0);

    const text = try std.fmt.allocPrint(
        allocator,
        "Git could not find the repo the folder is in:\n{s}",
        .{output},
    );
    assert(text.len > output.len);
    return text;
}

//
// Turns what `git rev-parse --show-toplevel` printed into the repo's root: the path without the
// line ending git ends it with, allocated with the allocator and returned owned. git prints `/`
// between the parts of the path on every platform, so on Windows (the operating system given)
// each `/` becomes `\`, the separator the folder picker's paths and the rest of Graft's paths use
// there. Output with no path is refused with error.EmptyRepoRoot.
//
pub fn repo_root_from_output(
    allocator: std.mem.Allocator,
    stdout: []const u8,
    os_tag: std.Target.Os.Tag,
) ![]u8 {
    const path = std.mem.trimEnd(u8, stdout, "\r\n");
    if (path.len == 0) {
        return error.EmptyRepoRoot;
    }
    assert(path.len > 0);

    const root = try allocator.dupe(u8, path);
    if (os_tag == .windows) {
        std.mem.replaceScalar(u8, root, '/', '\\');
    }
    assert(root.len == path.len);
    return root;
}
