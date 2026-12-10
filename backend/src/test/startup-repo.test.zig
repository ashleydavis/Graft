//
// Tests the startup repo: reading `--open-repo <path>` from a window's command line, and the
// startup-repo message as the frontend sends it to a backend started with Ziggy's fake native app
// and that command line.
//

const std = @import("std");
const ziggy = @import("ziggy");
const app = @import("graft-backend");
const startup_repo = @import("../lib/startup-repo.zig");
const test_environment = @import("test-environment.zig");

const io = std.testing.io;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;

test "the repo path is the argument after --open-repo" {
    try std.testing.expectEqualStrings("/repos/graft", startup_repo.repo_path_argument(&.{
        "--open-repo",
        "/repos/graft",
    }).?);
}

test "the last --open-repo names the repo, so a window opened from another opens its own" {
    try std.testing.expectEqualStrings("/repos/second", startup_repo.repo_path_argument(&.{
        "--open-repo",
        "/repos/first",
        "-geometry=640x480",
        "--open-repo",
        "/repos/second",
    }).?);
}

test "a command line with no --open-repo, or none with a path after it, names no repo" {
    try std.testing.expect(startup_repo.repo_path_argument(&.{}) == null);
    try std.testing.expect(startup_repo.repo_path_argument(&.{"-geometry=640x480"}) == null);
    try std.testing.expect(startup_repo.repo_path_argument(&.{"--open-repo"}) == null);
    try std.testing.expect(startup_repo.repo_path_argument(&.{
        "--open-repo",
        "",
    }) == null);
}

//
// Starts Graft's backend with the command line, sends the startup-repo message and waits for the
// reply holding the expected text.
//
fn expect_startup_repo_reply(arguments: []const [*:0]const u8, expected_reply: []const u8) !void {
    var native_app: FakeNativeApp = undefined;
    native_app.init();
    const environment = try test_environment.useTestEnvironment(
        std.testing.allocator,
        native_app.data_tmp,
    );
    defer test_environment.freeTestEnvironment(std.testing.allocator, environment);
    defer native_app.deinit(io, std.testing.allocator);

    var config = native_app.config(2, 2);
    config.arg_count = @intCast(arguments.len);
    config.args = arguments.ptr;
    try native_app.start(io, std.testing.allocator, config, app.app);
    defer native_app.stop(io, std.testing.allocator);

    try native_app.send(
        io,
        std.testing.allocator,
        "{\"kind\":\"app\",\"id\":1,\"name\":\"startup-repo\",\"data\":null}",
    );
    try native_app.expectMessageContaining(io, std.testing.allocator, expected_reply);
}

test "the startup-repo message returns the repo the command line names" {
    try expect_startup_repo_reply(&.{
        "--open-repo",
        "/repos/graft",
    }, "{\"id\":1,\"ok\":true,\"data\":\"/repos/graft\"}");
}

test "the startup-repo message returns null when the command line names no repo" {
    try expect_startup_repo_reply(&.{}, "{\"id\":1,\"ok\":true,\"data\":null}");
}

test "a backend started after one that opened a repo starts with no repo" {
    try expect_startup_repo_reply(&.{
        "--open-repo",
        "/repos/graft",
    }, "\"data\":\"/repos/graft\"");
    try expect_startup_repo_reply(&.{}, "{\"id\":1,\"ok\":true,\"data\":null}");
}
