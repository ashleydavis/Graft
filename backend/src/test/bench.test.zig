//
// Tests the benchmark program end to end on a temporary directory of the test's own, as
// directory-reader.test.zig tests the directory reader on a real directory: it checks that
// run_benchmarks reads the captured git output, times each benchmark on it, times the directory
// listing on a directory of the test's own, prints the summaries and appends the results lines to
// the results file, and that main prints the usage and exits with 2 when the run is given the
// wrong number of arguments. It runs no git, as the benchmarks' rule for their unit tests asks.
//

const std = @import("std");
const bench = @import("../bench.zig");

const io = std.testing.io;

//
// The commit hash and the machine id of the test's run, which run_benchmarks_on passes to the
// benchmark program and the results lines record. They hold no character JSON would escape.
//
const test_commit = "0000000000000000000000000000000000000000";
const test_machine = "test-machine";

//
// The ISO UTC time text of the test's run, which run_benchmarks_on passes and the results lines
// record.
//
const test_time = "2026-12-20T00:00:00Z";

//
// The prefix every results line of the test's run starts with: the run's time, commit and machine
// id, up to the scenario name that follows.
//
const results_line_prefix =
    "{\"time\":\"" ++ test_time ++ "\",\"commit\":\"" ++ test_commit ++
    "\",\"machine\":\"" ++ test_machine ++ "\",\"where\":\"" ++ test_machine ++
    "\",\"scenario\":\"";

//
// A results line an earlier run left in the results file, which the append test writes before
// running the program and checks is still the first line after the run.
//
const earlier_line =
    "{\"time\":\"2026-12-19T00:00:00Z\",\"commit\":\"" ++ test_commit ++
    "\",\"machine\":\"" ++ test_machine ++ "\",\"where\":\"" ++ test_machine ++
    "\",\"scenario\":\"startup\",\"repoSize\":\"large\",\"timings\":{" ++
    "\"startup\":{\"medianMs\":1,\"p95Ms\":1,\"coldMs\":1}}}\n";

//
// The hashes of the two commits in `captured_log_output`, written as repeated digits so the fixture
// holds no character that could be misread.
//
const first_commit_hash = "1111111111111111111111111111111111111111";
const second_commit_hash = "2222222222222222222222222222222222222222";

//
// What `git log -z` writes for a repo of two commits, in the format the wrapper runs git with, the
// output the log captures hold.
//
const captured_log_output = second_commit_hash ++ "\x1f" ++ first_commit_hash ++ "\x1f" ++
    "HEAD -> main\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-02T03:04:05+10:00\x1f" ++
    "Cy Committer\x1fcy@example.com\x1f2026-01-02T03:04:06+10:00\x1f" ++
    "The second commit\x1fThe first line.\n\x00" ++
    first_commit_hash ++ "\x1f\x1f\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "The first commit\x1f\x00";

//
// What `git status --porcelain=v1 -z --untracked-files=all --no-renames` writes for a repo with one
// staged file, one changed file and one untracked file, the output the status capture holds.
//
const captured_status_output = "M  staged.txt\x00 M changed.txt\x00?? untracked.txt\x00";

//
// Duplicates text into a NUL-terminated copy the allocator owns, for the argument vector the
// benchmark program reads its arguments from.
//
fn duplicate_with_sentinel(allocator: std.mem.Allocator, text: []const u8) ![*:0]u8 {
    const copy = try allocator.allocSentinel(u8, text.len, 0);
    @memcpy(copy[0..text.len], text);
    return copy;
}

//
// Runs the benchmarks on the captures directory, the directory to list and the results file given,
// the way perf-tests/benchmarks/run.sh runs them, and returns the code the program exits with. The
// summaries print to a file of the test's own in the temporary directory, never to the process's
// stdout, because the build's test mode reads test results from the process's stdout. The run's
// time, commit and machine id are the test's own.
//
fn run_benchmarks_on(
    tmp_dir: std.testing.TmpDir,
    captures_dir: []const u8,
    listed_directory: []const u8,
    results_path: []const u8,
) !u8 {
    var arena_state = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena_state.deinit();

    const captures_arg = try duplicate_with_sentinel(arena_state.allocator(), captures_dir);
    const listed_arg = try duplicate_with_sentinel(arena_state.allocator(), listed_directory);
    const results_arg = try duplicate_with_sentinel(arena_state.allocator(), results_path);
    const argv = [_][*:0]const u8{
        "graft-benchmarks",
        captures_arg,
        listed_arg,
        results_arg,
        test_time,
        test_commit,
        test_machine,
    };
    var environ_map: std.process.Environ.Map = .{
        .array_hash_map = .empty,
        .allocator = std.testing.allocator,
    };
    const init = std.process.Init{
        .minimal = .{
            .environ = std.process.Environ.empty,
            .args = .{
                .vector = &argv,
            },
        },
        .arena = &arena_state,
        .gpa = std.testing.allocator,
        .io = io,
        .environ_map = &environ_map,
        .preopens = std.process.Preopens.empty,
    };

    var stdout_file = try tmp_dir.dir.createFile(io, "stdout.txt", .{
        .read = true,
    });
    defer stdout_file.close(io);
    var stderr_file = try tmp_dir.dir.createFile(io, "stderr.txt", .{
        .read = true,
    });
    defer stderr_file.close(io);

    return try bench.run_benchmarks(init, stdout_file, stderr_file);
}

//
// Writes the three captured git output files the benchmark program reads into the temporary
// directory: one page of the large repo's log, its whole log and the status of the changed copy.
// It also makes the directory the list-directory benchmark lists, holding a repo and a directory
// that is not one.
//
fn write_captures(tmp_dir: std.testing.TmpDir) !void {
    try tmp_dir.dir.createDirPath(io, "listed/repo/.git");
    try tmp_dir.dir.createDirPath(io, "listed/plain");
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "log-page.z",
        .data = captured_log_output,
    });
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "log-whole.z",
        .data = captured_log_output,
    });
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "status.z",
        .data = captured_status_output,
    });
}

//
// Checks the results lines a run left in the results file: exactly `expected_count` lines, in the
// order the program runs the benchmarks, each starting with the run's time, commit and machine id
// and naming the benchmark under its own name.
//
fn check_results_lines(lines: []const u8, expected_count: usize) !void {
    const scenarios = [_][]const u8{
        "parse-log-page",
        "parse-log-whole",
        "parse-status",
        "list-directory",
    };

    var line_count: usize = 0;
    var counter = std.mem.splitScalar(u8, lines, '\n');
    while (counter.next()) |line| {
        if (line.len > 0) {
            line_count += 1;
        }
    }
    try std.testing.expectEqual(expected_count, line_count);

    var index: usize = 0;
    var iterator = std.mem.splitScalar(u8, lines, '\n');
    while (iterator.next()) |line| {
        if (line.len == 0) {
            continue;
        }
        try std.testing.expect(std.mem.startsWith(u8, line, results_line_prefix));
        try std.testing.expect(std.mem.indexOf(u8, line, scenarios[index]) != null);
        try std.testing.expect(std.mem.endsWith(u8, line, "}}}"));
        index += 1;
    }
}

//
// Checks the summaries the program printed: one line per benchmark, in the order it runs them,
// each naming the benchmark and giving its median, p95 and cold numbers in milliseconds.
//
fn check_printed_summaries(printed: []const u8) !void {
    const scenarios = [_][]const u8{
        "parse-log-page",
        "parse-log-whole",
        "parse-status",
        "list-directory",
    };

    var line_count: usize = 0;
    var counter = std.mem.splitScalar(u8, printed, '\n');
    while (counter.next()) |line| {
        if (line.len > 0) {
            line_count += 1;
        }
    }
    try std.testing.expectEqual(scenarios.len, line_count);

    var index: usize = 0;
    var iterator = std.mem.splitScalar(u8, printed, '\n');
    while (iterator.next()) |line| {
        if (line.len == 0) {
            continue;
        }
        try std.testing.expect(std.mem.startsWith(u8, line, scenarios[index]));
        try std.testing.expect(std.mem.indexOf(u8, line, ": median ") != null);
        try std.testing.expect(std.mem.indexOf(u8, line, " ms, p95 ") != null);
        try std.testing.expect(std.mem.indexOf(u8, line, " ms, cold ") != null);
        try std.testing.expect(std.mem.endsWith(u8, line, " ms"));
        index += 1;
    }
}

test "main prints the usage and exits with 2 on the wrong number of arguments" {
    var arena_state = std.heap.ArenaAllocator.init(std.testing.allocator);
    defer arena_state.deinit();

    const argv = [_][*:0]const u8{ "graft-benchmarks", "only-one-argument" };
    var environ_map: std.process.Environ.Map = .{
        .array_hash_map = .empty,
        .allocator = std.testing.allocator,
    };
    const init = std.process.Init{
        .minimal = .{
            .environ = std.process.Environ.empty,
            .args = .{
                .vector = &argv,
            },
        },
        .arena = &arena_state,
        .gpa = std.testing.allocator,
        .io = io,
        .environ_map = &environ_map,
        .preopens = std.process.Preopens.empty,
    };

    try std.testing.expectEqual(@as(u8, 2), try bench.main(init));
}

test "run_benchmarks writes the results lines to a new results file" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();
    try write_captures(tmp_dir);

    const tmp_path = try tmp_dir.dir.realPathFileAlloc(io, ".", std.testing.allocator);
    defer std.testing.allocator.free(tmp_path);
    const results_path = try std.fs.path.join(
        std.testing.allocator,
        &.{ tmp_path, "results.jsonl" },
    );
    defer std.testing.allocator.free(results_path);
    const listed_directory = try std.fs.path.join(
        std.testing.allocator,
        &.{ tmp_path, "listed" },
    );
    defer std.testing.allocator.free(listed_directory);

    try std.testing.expectEqual(
        @as(u8, 0),
        try run_benchmarks_on(tmp_dir, tmp_path, listed_directory, results_path),
    );

    const lines = try tmp_dir.dir.readFileAlloc(
        io,
        "results.jsonl",
        std.testing.allocator,
        .unlimited,
    );
    defer std.testing.allocator.free(lines);
    try check_results_lines(lines, 4);

    const printed = try tmp_dir.dir.readFileAlloc(
        io,
        "stdout.txt",
        std.testing.allocator,
        .unlimited,
    );
    defer std.testing.allocator.free(printed);
    try check_printed_summaries(printed);
}

test "run_benchmarks appends the results lines after the lines earlier runs left" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();
    try write_captures(tmp_dir);
    try tmp_dir.dir.writeFile(io, .{
        .sub_path = "results.jsonl",
        .data = earlier_line,
    });

    const tmp_path = try tmp_dir.dir.realPathFileAlloc(io, ".", std.testing.allocator);
    defer std.testing.allocator.free(tmp_path);
    const results_path = try std.fs.path.join(
        std.testing.allocator,
        &.{ tmp_path, "results.jsonl" },
    );
    defer std.testing.allocator.free(results_path);
    const listed_directory = try std.fs.path.join(
        std.testing.allocator,
        &.{ tmp_path, "listed" },
    );
    defer std.testing.allocator.free(listed_directory);

    try std.testing.expectEqual(
        @as(u8, 0),
        try run_benchmarks_on(tmp_dir, tmp_path, listed_directory, results_path),
    );

    const lines = try tmp_dir.dir.readFileAlloc(
        io,
        "results.jsonl",
        std.testing.allocator,
        .unlimited,
    );
    defer std.testing.allocator.free(lines);

    try std.testing.expect(std.mem.startsWith(u8, lines, earlier_line));
    try check_results_lines(lines[earlier_line.len..], 4);
}