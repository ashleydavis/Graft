//
// Tests the directory reader on a real directory of the test's own, as the Git interface
// function's tests run real git: it checks only that the reader lists the directories inside a
// directory, marks the repos among them and reports a directory it cannot read. Every other unit
// test of the directory browser mocks the reader.
//

const std = @import("std");
const builtin = @import("builtin");
const directory_reader = @import("../lib/directory-reader.zig");

const io = std.testing.io;

//
// Makes the full path of the test's temporary directory, owned by the caller.
//
fn tmp_dir_path(tmp_dir: std.testing.TmpDir) ![:0]u8 {
    return try tmp_dir.dir.realPathFileAlloc(io, ".", std.testing.allocator);
}

//
// Frees what read_subdirectories returned with the allocator: every name, then the slice.
//
fn free_subdirectories(
    allocator: std.mem.Allocator,
    subdirectories: []const directory_reader.Subdirectory,
) void {
    directory_reader.free_subdirectory_names(allocator, subdirectories);
    allocator.free(subdirectories);
}

//
// Returns the subdirectory of the name, or null when the reader did not list it.
//
fn subdirectory_named(
    subdirectories: []const directory_reader.Subdirectory,
    name: []const u8,
) ?directory_reader.Subdirectory {
    for (subdirectories) |subdirectory| {
        if (std.mem.eql(u8, subdirectory.name, name)) {
            return subdirectory;
        }
    }
    return null;
}

test "read_subdirectories lists the directories, marks repos and leaves out files and hidden ones" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "repo/.git");
    try tmp_dir.dir.createDirPath(io, "worktree");
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "worktree/.git",
        .data = "gitdir: /elsewhere\n",
    });
    try tmp_dir.dir.createDirPath(io, "plain/inner");
    try tmp_dir.dir.createDirPath(io, ".hidden");
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "notes.txt",
        .data = "notes\n",
    });

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const subdirectories = try directory_reader.read_subdirectories(
        io,
        std.testing.allocator,
        path,
    );
    defer free_subdirectories(std.testing.allocator, subdirectories);

    try std.testing.expectEqual(@as(usize, 3), subdirectories.len);
    try std.testing.expect(subdirectory_named(subdirectories, "repo").?.is_repo);
    try std.testing.expect(subdirectory_named(subdirectories, "worktree").?.is_repo);
    try std.testing.expect(!subdirectory_named(subdirectories, "plain").?.is_repo);
    try std.testing.expect(subdirectory_named(subdirectories, ".hidden") == null);
    try std.testing.expect(subdirectory_named(subdirectories, "notes.txt") == null);
}

test "read_subdirectories lists a link to a directory and leaves out a link whose target is gone" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "target/.git");
    try tmp_dir.dir.symLink(io, "target", "linked", .{
        .is_directory = true,
    });
    try tmp_dir.dir.symLink(io, "missing", "broken", .{
        .is_directory = true,
    });
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "file.txt",
        .data = "text\n",
    });
    try tmp_dir.dir.symLink(io, "file.txt", "file-link", .{
        .is_directory = false,
    });

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const subdirectories = try directory_reader.read_subdirectories(
        io,
        std.testing.allocator,
        path,
    );
    defer free_subdirectories(std.testing.allocator, subdirectories);

    try std.testing.expectEqual(@as(usize, 2), subdirectories.len);
    try std.testing.expect(subdirectory_named(subdirectories, "linked").?.is_repo);
    try std.testing.expect(subdirectory_named(subdirectories, "target").?.is_repo);
    try std.testing.expect(subdirectory_named(subdirectories, "broken") == null);
    try std.testing.expect(subdirectory_named(subdirectories, "file-link") == null);
}

test "read_subdirectories lists no directories in an empty directory" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const subdirectories = try directory_reader.read_subdirectories(
        io,
        std.testing.allocator,
        path,
    );
    defer free_subdirectories(std.testing.allocator, subdirectories);

    try std.testing.expectEqual(@as(usize, 0), subdirectories.len);
}

test "read_subdirectories fails with FileNotFound for a directory that does not exist" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const missing = try std.fs.path.join(std.testing.allocator, &.{
        path,
        "missing",
    });
    defer std.testing.allocator.free(missing);

    try std.testing.expectError(
        error.FileNotFound,
        directory_reader.read_subdirectories(io, std.testing.allocator, missing),
    );
}

test "read_subdirectories fails with NotDir for a file" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "file.txt",
        .data = "text\n",
    });
    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const file_path = try std.fs.path.join(std.testing.allocator, &.{
        path,
        "file.txt",
    });
    defer std.testing.allocator.free(file_path);

    try std.testing.expectError(
        error.NotDir,
        directory_reader.read_subdirectories(io, std.testing.allocator, file_path),
    );
}

test "read_subdirectories fails with the error of a `.git` it cannot check" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "looped");
    try tmp_dir.dir.symLink(io, ".git", "looped/.git", .{
        .is_directory = false,
    });
    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);

    try std.testing.expectError(
        error.SymLinkLoop,
        directory_reader.read_subdirectories(io, std.testing.allocator, path),
    );
}

test "read_subdirectories fails with TooManyEntries for a directory over the limit" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    var name_buffer: [32]u8 = undefined;
    var index: u32 = 0;
    while (index < directory_reader.directory_entries_max + 1) : (index += 1) {
        const name = try std.fmt.bufPrint(&name_buffer, "file-{d}", .{index});
        const file = try tmp_dir.dir.createFile(io, name, .{});
        file.close(io);
    }
    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);

    try std.testing.expectError(
        error.TooManyEntries,
        directory_reader.read_subdirectories(io, std.testing.allocator, path),
    );
}

test "read_subdirectories frees what it read when an allocation fails" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "first/.git");
    try tmp_dir.dir.createDirPath(io, "second");
    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);

    try std.testing.checkAllAllocationFailures(std.testing.allocator, read_and_free, .{path});
}

//
// Reads the directory at the path and frees what it read, for checkAllAllocationFailures.
//
fn read_and_free(allocator: std.mem.Allocator, path: []const u8) !void {
    const subdirectories = try directory_reader.read_subdirectories(io, allocator, path);
    free_subdirectories(allocator, subdirectories);
}

//
// Sets the permissions of the directory at the path inside the test's directory to the mode, such
// as 0 to lock everyone out of it or 0o755 to let the test's clean-up remove it again.
//
fn set_directory_mode(tmp_dir: std.testing.TmpDir, sub_path: []const u8, mode: u32) !void {
    try tmp_dir.dir.setFilePermissions(io, sub_path, @enumFromInt(mode), .{
        .follow_symlinks = true,
    });
}

test "read_subdirectories lists a directory it cannot look inside as no repo" {
    if (builtin.os.tag == .windows) {
        //
        // Windows keeps no POSIX permission bits, so a directory cannot be locked this way.
        //
        return error.SkipZigTest;
    }
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "locked/.git");
    try set_directory_mode(tmp_dir, "locked", 0);
    defer set_directory_mode(tmp_dir, "locked", 0o755) catch |err| {
        std.debug.panic("The test could not unlock its directory: {s}.", .{@errorName(err)});
    };

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const subdirectories = try directory_reader.read_subdirectories(
        io,
        std.testing.allocator,
        path,
    );
    defer free_subdirectories(std.testing.allocator, subdirectories);

    try std.testing.expectEqual(@as(usize, 1), subdirectories.len);
    try std.testing.expect(!subdirectories[0].is_repo);
}

test "read_subdirectories fails with AccessDenied for a directory it has no permission to read" {
    if (builtin.os.tag == .windows) {
        //
        // Windows keeps no POSIX permission bits, so a directory cannot be locked this way.
        //
        return error.SkipZigTest;
    }
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();

    try tmp_dir.dir.createDirPath(io, "locked");
    try set_directory_mode(tmp_dir, "locked", 0);
    defer set_directory_mode(tmp_dir, "locked", 0o755) catch |err| {
        std.debug.panic("The test could not unlock its directory: {s}.", .{@errorName(err)});
    };

    const path = try tmp_dir_path(tmp_dir);
    defer std.testing.allocator.free(path);
    const locked = try std.fs.path.join(std.testing.allocator, &.{
        path,
        "locked",
    });
    defer std.testing.allocator.free(locked);

    try std.testing.expectError(
        error.AccessDenied,
        directory_reader.read_subdirectories(io, std.testing.allocator, locked),
    );
}
