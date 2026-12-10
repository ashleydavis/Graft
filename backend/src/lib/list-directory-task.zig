//
// The list directory task: the background task that lists the directories inside one directory for
// the directory browser, each with its full path and whether it is a Git repo, through the
// directory reader.
//

const std = @import("std");
const ziggy = @import("ziggy");
const directory_reader = @import("directory-reader.zig");

const assert = std.debug.assert;
const ReadSubdirectories = directory_reader.ReadSubdirectories;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The data the frontend queues the list directory task with. The field names are camelCase because
// they are the JSON the frontend sends and the frontend's names are camelCase.
//
pub const ListDirectoryTaskRequest = struct {
    //
    // The absolute path of the directory to list, or null to list the user's home directory, which
    // the browser's Home button and its first start show.
    //
    path: ?[]const u8,

    //
    // Whether the home directory is listed in place of a directory that does not exist, as when
    // the browser starts in the directory browsed to last and that directory has gone since.
    //
    listsHomeWhenMissing: bool,
};

//
// One directory inside the listed directory, as the frontend reads it.
//
pub const ListedDirectory = struct {
    //
    // The directory's name.
    //
    name: []const u8,

    //
    // The directory's full path, which the frontend lists or opens it by.
    //
    path: []const u8,

    //
    // Whether the directory holds a `.git` directory or file, which makes it a Git repo.
    //
    isRepo: bool,
};

//
// The result of the list directory task, which Ziggy turns into the JSON the frontend reads.
//
pub const DirectoryListing = struct {
    //
    // The full path of the directory listed: the one asked for, or the home directory.
    //
    path: []const u8,

    //
    // The full path of the directory that holds it, or null for the root of the file system.
    //
    parentPath: ?[]const u8,

    //
    // The directories inside it, in the order the file system gives them.
    //
    directories: []const ListedDirectory,
};

//
// The type of a list directory task handler, as Ziggy calls it.
//
pub const ListDirectoryTaskHandler = fn (
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: ListDirectoryTaskRequest,
) anyerror!DirectoryListing;

//
// What list_directory reads and how.
//
pub const ListDirectoryOptions = struct {
    //
    // The reader the directories are read with.
    //
    read_subdirectories: ReadSubdirectories,

    //
    // The operating system Graft runs on, which picks the variable that holds the home directory.
    //
    os_tag: std.Target.Os.Tag,

    //
    // The request the frontend sent.
    //
    request: ListDirectoryTaskRequest,
};

//
// Makes the list directory task handler that reads the file system with `read_subdirectories` on
// the operating system. Ziggy passes a task handler only its standard arguments, so the reader and
// the operating system are chosen when the handler is made, as the Git interface function is for
// the Git tasks.
//
pub fn list_directory_task_handler(
    comptime read_subdirectories: ReadSubdirectories,
    comptime os_tag: std.Target.Os.Tag,
) ListDirectoryTaskHandler {
    return struct {
        //
        // Lists the directory the payload names, in the task's arena.
        //
        fn list_directory_task_handler_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: ListDirectoryTaskRequest,
        ) anyerror!DirectoryListing {
            _ = timers;
            assert(context.task_id.len > 0);

            const listing = try list_directory(io, services, allocator, .{
                .read_subdirectories = read_subdirectories,
                .os_tag = os_tag,
                .request = payload,
            });
            assert(listing.path.len > 0);
            return listing;
        }
    }.list_directory_task_handler_run;
}

//
// Lists the directory the request names, or the home directory for no path or, when the request
// asks for it, in place of a directory that does not exist. Each failure fails the task with text
// that names the directory and says why it could not be read, so the browser shows it.
//
pub fn list_directory(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    options: ListDirectoryOptions,
) !DirectoryListing {
    const requested_path = options.request.path orelse {
        return try list_home_directory(io, services, allocator, options);
    };
    if (!std.fs.path.isAbsolute(requested_path)) {
        services.fail_with("The list directory task was given a path that is not absolute, so " ++
            "no directory was listed. Give the directory's full path.");
        return error.InvalidDirectoryPath;
    }
    assert(requested_path.len > 0);

    const subdirectories = options.read_subdirectories(io, allocator, requested_path) catch |err| {
        if (err == error.FileNotFound) {
            if (options.request.listsHomeWhenMissing) {
                return try list_home_directory(io, services, allocator, options);
            }
        }
        services.fail_with(try read_failure_text(allocator, requested_path, err));
        return err;
    };
    return try directory_listing(allocator, requested_path, subdirectories);
}

//
// Lists the user's home directory, as the variable the operating system keeps it in names it. A
// home directory that is not set or cannot be read fails the task with text that says so.
//
pub fn list_home_directory(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    options: ListDirectoryOptions,
) !DirectoryListing {
    const variable_name = home_variable_name(options.os_tag);
    assert(variable_name.len > 0);
    const home_path = try read_environment_variable(allocator, variable_name) orelse {
        services.fail_with(try std.fmt.allocPrint(
            allocator,
            "Graft could not find your home directory because {s} is not set. Set {s} to " ++
                "your home directory and start Graft again.",
            .{
                variable_name,
                variable_name,
            },
        ));
        return error.HomeDirectoryMissing;
    };
    assert(home_path.len > 0);
    if (!std.fs.path.isAbsolute(home_path)) {
        services.fail_with(try std.fmt.allocPrint(
            allocator,
            "Graft could not list your home directory because {s} holds {s}, which is not a " ++
                "full path. Set {s} to your home directory's full path and start Graft again.",
            .{
                variable_name,
                home_path,
                variable_name,
            },
        ));
        return error.InvalidDirectoryPath;
    }
    const subdirectories = options.read_subdirectories(io, allocator, home_path) catch |err| {
        services.fail_with(try read_failure_text(allocator, home_path, err));
        return err;
    };
    return try directory_listing(allocator, home_path, subdirectories);
}

//
// Picks the environment variable that holds the user's home directory: USERPROFILE on Windows and
// HOME elsewhere.
//
pub fn home_variable_name(os_tag: std.Target.Os.Tag) []const u8 {
    if (os_tag == .windows) {
        return "USERPROFILE";
    }
    return "HOME";
}

//
// Reads the environment variable of the name, copied with the allocator, or null when it is not
// set or empty. A thread Ziggy gave an environment of its own (a test's) reads that one, and any
// other thread reads the process's environment.
//
pub fn read_environment_variable(allocator: std.mem.Allocator, name: []const u8) !?[]const u8 {
    assert(name.len > 0);

    if (ziggy.utils.process_env.getEnvironMap()) |thread_environ| {
        return non_empty_copy(allocator, thread_environ.get(name));
    }
    const process_environ = try ziggy.new_instance.process_environ_map(allocator);
    return non_empty_copy(allocator, process_environ.get(name));
}

//
// Copies the value with the allocator, or returns null for no value or an empty one, so an empty
// variable reads as one that is not set.
//
pub fn non_empty_copy(allocator: std.mem.Allocator, value: ?[]const u8) !?[]const u8 {
    const text = value orelse {
        return null;
    };
    if (text.len == 0) {
        return null;
    }
    return try allocator.dupe(u8, text);
}

//
// Builds the text the frontend is sent when the directory at the path could not be read, from the
// reader's error: the directory and the reason in words, so the user knows what to change.
//
pub fn read_failure_text(
    allocator: std.mem.Allocator,
    path: []const u8,
    read_error: anyerror,
) ![]const u8 {
    assert(path.len > 0);

    const reason: []const u8 = switch (read_error) {
        error.FileNotFound => "it does not exist. It may have been moved or deleted",
        error.AccessDenied, error.PermissionDenied => "Graft has no permission to read it. " ++
            "Give your user permission to read it, or choose another directory",
        error.NotDir => "it is not a directory",
        error.TooManyEntries => "it holds too many entries to list. Choose a directory " ++
            "nearer the one you want",
        else => {
            return try std.fmt.allocPrint(
                allocator,
                "Graft could not read the directory {s} ({s}).",
                .{
                    path,
                    @errorName(read_error),
                },
            );
        },
    };
    return try std.fmt.allocPrint(
        allocator,
        "Graft could not read the directory {s} because {s}.",
        .{
            path,
            reason,
        },
    );
}

//
// Builds the listing of the directory at the path from the directories the reader found in it,
// each with its full path, and the path of the directory that holds it. The path is resolved
// first, so it has no trailing separator, no "." or ".." and only the platform's own separator,
// which the browser's breadcrumbs split it at.
//
pub fn directory_listing(
    allocator: std.mem.Allocator,
    given_path: []const u8,
    subdirectories: []const directory_reader.Subdirectory,
) !DirectoryListing {
    assert(given_path.len > 0);
    const path = try std.fs.path.resolve(allocator, &.{given_path});
    assert(path.len > 0);

    const directories = try allocator.alloc(ListedDirectory, subdirectories.len);
    for (subdirectories, directories) |subdirectory, *directory| {
        assert(subdirectory.name.len > 0);
        directory.* = .{
            .name = subdirectory.name,
            .path = try std.fs.path.join(allocator, &.{
                path,
                subdirectory.name,
            }),
            .isRepo = subdirectory.is_repo,
        };
    }
    assert(directories.len == subdirectories.len);
    return .{
        .path = path,
        .parentPath = std.fs.path.dirname(path),
        .directories = directories,
    };
}
