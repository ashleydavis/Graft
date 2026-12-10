//
// The mock of the directory reader, for unit testing the list directory task without reading the
// file system.
//

const std = @import("std");
const directory_reader = @import("../lib/directory-reader.zig");

//
// One directory read of a mock: the path the code under test must ask for and what the mock
// returns for it.
//
pub const MockRead = struct {
    //
    // The path the code under test must read. Any other path fails the call with
    // error.UnexpectedDirectoryPath, so a test fails when the code reads the wrong directory.
    //
    expected_path: []const u8,

    //
    // The directories the mock returns.
    //
    subdirectories: []const directory_reader.Subdirectory,

    //
    // The error the mock fails with in place of a result, as the real reader does when the
    // directory cannot be read, or null to return the directories.
    //
    read_error: ?anyerror,
};

//
// Makes a mock of the directory reader that answers each read from the read whose path it was
// given. The reads are fixed when the mock is made, so the mock keeps no state and can run on any
// thread, as a task does. The directories it returns are allocated with the allocator it is given,
// as the real reader's are.
//
pub fn mock_read_subdirectories(
    comptime reads: []const MockRead,
) directory_reader.ReadSubdirectories {
    return struct {
        //
        // Returns the result of the read for the path.
        //
        fn mock_read_subdirectories_run(
            io: std.Io,
            allocator: std.mem.Allocator,
            path: []const u8,
        ) anyerror![]const directory_reader.Subdirectory {
            _ = io;
            for (reads) |read| {
                if (!std.mem.eql(u8, read.expected_path, path)) {
                    continue;
                }
                if (read.read_error) |err| {
                    return err;
                }
                const subdirectories = try allocator.alloc(
                    directory_reader.Subdirectory,
                    read.subdirectories.len,
                );
                for (read.subdirectories, subdirectories) |source, *target| {
                    target.* = .{
                        .name = try allocator.dupe(u8, source.name),
                        .is_repo = source.is_repo,
                    };
                }
                return subdirectories;
            }
            std.debug.print("A directory was read at an unexpected path: {s}.\n", .{path});
            return error.UnexpectedDirectoryPath;
        }
    }.mock_read_subdirectories_run;
}
