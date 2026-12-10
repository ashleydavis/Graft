//
// The directory reader: the one function that reads the file system for the directory browser. It
// lists the directories inside a directory and which of them are Git repos, so a unit test gives
// the code above it a mock in its place.
//

const std = @import("std");

const assert = std.debug.assert;

//
// The most entries, files and directories alike, the reader reads from one directory. A directory
// that holds more is refused with error.TooManyEntries, so a huge directory cannot hold a worker
// thread for long or fill the frontend with rows no one could look through.
//
pub const directory_entries_max = 100_000;

//
// One directory inside the directory that was read.
//
pub const Subdirectory = struct {
    //
    // The directory's name, without the path of the directory that holds it.
    //
    name: []const u8,

    //
    // Whether the directory holds a `.git` directory or file, which makes it a Git repo.
    //
    is_repo: bool,
};

//
// The type of the directory reader: lists the directories inside the directory at the absolute
// path. A plain function pointer, so the directory listing task takes the reader as an argument and
// a unit test passes a mock instead. The slice and every name in it are allocated with the
// allocator and owned by the caller.
//
pub const ReadSubdirectories = *const fn (
    io: std.Io,
    allocator: std.mem.Allocator,
    path: []const u8,
) anyerror![]const Subdirectory;

//
// Lists the directories inside the directory at the absolute path, in the order the file system
// gives them, each with whether it holds a `.git` directory or file. A symbolic link to a directory
// is listed as a directory. Hidden directories, whose names start with ".", are left out, as file
// browsers leave them out, which hides `.git` itself and the folders of settings. It returns
// the file system's error when the directory cannot be opened or read, such as
// error.FileNotFound, error.AccessDenied or error.NotDir, and error.TooManyEntries for a directory
// with more than directory_entries_max entries. The caller owns the result: the slice and every
// name in it.
//
pub fn read_subdirectories(
    io: std.Io,
    allocator: std.mem.Allocator,
    path: []const u8,
) anyerror![]const Subdirectory {
    assert(path.len > 0);
    assert(std.fs.path.isAbsolute(path));

    var directory = try std.Io.Dir.openDirAbsolute(io, path, .{
        .access_sub_paths = true,
        .iterate = true,
        .follow_symlinks = true,
    });
    defer directory.close(io);

    var subdirectories: std.ArrayList(Subdirectory) = .empty;
    errdefer subdirectories.deinit(allocator);
    errdefer free_subdirectory_names(allocator, subdirectories.items);

    var iterator = directory.iterate();
    var entry_count: u32 = 0;
    while (try iterator.next(io)) |entry| {
        entry_count += 1;
        if (entry_count > directory_entries_max) {
            return error.TooManyEntries;
        }
        if (std.mem.startsWith(u8, entry.name, ".")) {
            continue;
        }
        if (!try is_directory_entry(io, directory, entry)) {
            continue;
        }
        const name = try allocator.dupe(u8, entry.name);
        errdefer allocator.free(name);
        try subdirectories.append(allocator, .{
            .name = name,
            .is_repo = try is_repo_directory(io, directory, name),
        });
    }
    assert(entry_count <= directory_entries_max);
    assert(subdirectories.items.len <= entry_count);
    return try subdirectories.toOwnedSlice(allocator);
}

//
// Frees the names of the subdirectories, for read_subdirectories when it fails part way through
// the directory and for an owner that frees what read_subdirectories returned.
//
pub fn free_subdirectory_names(
    allocator: std.mem.Allocator,
    subdirectories: []const Subdirectory,
) void {
    for (subdirectories) |subdirectory| {
        assert(subdirectory.name.len > 0);
        allocator.free(subdirectory.name);
    }
}

//
// Returns true when the entry of the open directory is a directory, or a symbolic link to one,
// which the reader lists. A file system that gives no kind for its entries is asked for the
// entry's kind. A link whose target is gone, or one the user has no permission to follow, is left
// out, because the user cannot open it.
//
pub fn is_directory_entry(io: std.Io, directory: std.Io.Dir, entry: std.Io.Dir.Entry) !bool {
    assert(entry.name.len > 0);

    if (entry.kind == .directory) {
        return true;
    }
    if (entry.kind != .sym_link) {
        if (entry.kind != .unknown) {
            return false;
        }
    }
    const stat = directory.statFile(io, entry.name, .{
        .follow_symlinks = true,
    }) catch |err| {
        switch (err) {
            error.FileNotFound, error.AccessDenied, error.PermissionDenied => return false,
            else => return err,
        }
    };
    return stat.kind == .directory;
}

//
// Returns true when the directory of the name, inside the open directory, holds a `.git` directory
// or file, as a repo's working tree does. A directory the user has no permission to look inside
// counts as no repo, because Graft opens a repo only when the user can look inside it.
//
pub fn is_repo_directory(io: std.Io, directory: std.Io.Dir, name: []const u8) !bool {
    assert(name.len > 0);

    var git_path_buffer: [std.fs.max_path_bytes]u8 = undefined;
    const git_path = try std.fmt.bufPrint(&git_path_buffer, "{s}{c}.git", .{
        name,
        std.fs.path.sep,
    });
    assert(git_path.len > name.len);
    directory.access(io, git_path, .{
        .follow_symlinks = true,
        .read = false,
        .write = false,
        .execute = false,
    }) catch |err| {
        switch (err) {
            error.FileNotFound, error.AccessDenied, error.PermissionDenied => return false,
            else => return err,
        }
    };
    return true;
}
