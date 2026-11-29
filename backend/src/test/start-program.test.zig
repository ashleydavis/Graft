//
// Tests the program starter with a real program, `git`, which every machine that builds Graft has,
// as the Git interface function's tests do: it checks only that the starter starts a program,
// waits for it and reports how it ended, and that it passes the program the environment Ziggy
// gives the calling thread.
//

const std = @import("std");
const ziggy = @import("ziggy");
const start_program = @import("../lib/start-program.zig");
const test_environment = @import("test-environment.zig");

const io = std.testing.io;

test "start_program runs the program with the environment Ziggy gives the calling thread" {
    var environment = try std.testing.environ.createMap(std.testing.allocator);
    defer environment.deinit();

    try environment.put("GRAFT_START_PROGRAM_TEST", "thread");
    ziggy.utils.process_env.setEnvironMap(&environment);
    defer ziggy.utils.process_env.setEnvironMap(null);

    const result = try start_program.start_program(io, std.testing.allocator, &.{
        "git",
        "-c",
        "alias.has-thread-environment=!test \"$GRAFT_START_PROGRAM_TEST\" = thread",
        "has-thread-environment",
    });
    defer std.testing.allocator.free(result.stderr);

    try std.testing.expectEqual(@as(?u8, 0), result.exit_code);
}

test "start_program reports a program that succeeded" {
    const result = try start_program.start_program(io, std.testing.allocator, &.{
        "git",
        "--version",
    });
    defer std.testing.allocator.free(result.stderr);

    try std.testing.expectEqual(@as(?u8, 0), result.exit_code);
}

test "start_program reports the exit code and standard error of a program that failed" {
    const result = try start_program.start_program(io, std.testing.allocator, &.{
        "git",
        "graft-no-such-command",
    });
    defer std.testing.allocator.free(result.stderr);

    try std.testing.expect(result.exit_code != null);
    try std.testing.expect(result.exit_code.? != 0);
    try std.testing.expect(std.mem.indexOf(u8, result.stderr, "graft-no-such-command") != null);
}

test "start_program runs the program with the GIT_DIR the thread's environment gives it" {
    var environment = try std.testing.environ.createMap(std.testing.allocator);
    defer environment.deinit();

    try environment.put("GIT_DIR", "graft-no-such-git-dir");
    ziggy.utils.process_env.setEnvironMap(&environment);
    defer ziggy.utils.process_env.setEnvironMap(null);

    const result = try start_program.start_program(io, std.testing.allocator, &.{
        "git",
        "rev-parse",
        "--git-dir",
    });
    defer std.testing.allocator.free(result.stderr);

    try std.testing.expect(result.exit_code != null);
    try std.testing.expect(result.exit_code.? != 0);
    try std.testing.expect(std.mem.indexOf(u8, result.stderr, "graft-no-such-git-dir") != null);
}

test "start_program starts a program with the environment the thread was given" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();
    const environment = try test_environment.useTestEnvironment(std.testing.allocator, tmp_dir);
    defer test_environment.freeTestEnvironment(std.testing.allocator, environment);

    const result = try start_program.start_program(io, std.testing.allocator, &.{
        "git",
        "--version",
    });
    defer std.testing.allocator.free(result.stderr);

    try std.testing.expectEqual(@as(?u8, 0), result.exit_code);
}

test "start_program fails when the program is not on the PATH" {
    try std.testing.expectError(error.FileNotFound, start_program.start_program(
        io,
        std.testing.allocator,
        &.{"graft-no-such-program"},
    ));
}
