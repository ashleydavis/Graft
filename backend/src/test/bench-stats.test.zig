//
// Tests the benchmarks' own code with git's output held in memory: the warm-up and measured runs
// each parser is timed over, the median and the 95th percentile at the nearest ranks the
// performance tests use, the rounding of the milliseconds, and the results line a benchmark
// appends to perf-tests/results.jsonl. The directory listing benchmark is timed on a directory of
// the test's own, as directory-reader.test.zig runs the reader on a real one. It runs no git, as
// the benchmarks' rule for their unit tests asks.
//

const std = @import("std");
const bench_stats = @import("../benchmarks/bench-stats.zig");

const io = std.testing.io;

//
// The hashes of the two commits in `two_commits_output`, the same two the `log` wrapper's tests
// parse.
//
const second_hash = "1111111111111111111111111111111111111111";
const first_hash = "2222222222222222222222222222222222222222";

//
// What `git log -z` writes for a repo of two commits, in the format the wrapper runs git with.
//
const two_commits_output = second_hash ++ "\x1f" ++ first_hash ++ "\x1f" ++
    "HEAD -> main\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-02T03:04:05+10:00\x1f" ++
    "Cy Committer\x1fcy@example.com\x1f2026-01-02T03:04:06+10:00\x1f" ++
    "The second commit\x1fThe first line.\n\x00" ++
    first_hash ++ "\x1f\x1f\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "The first commit\x1f\x00";

//
// What `git status --porcelain=v1 -z --untracked-files=all --no-renames` writes for a repo with one
// staged file, one changed file and one untracked file.
//
const status_output = "M  staged.txt\x00 M changed.txt\x00?? untracked.txt\x00";

test "summarize takes the warm-up run as the cold start and the nearest ranks of the runs" {
    const timings: bench_stats.RunTimings = .{
        .nanoseconds = .{
            10_000_000, // The warm-up run, the cold start.
            1_000_000,
            5_000_000,
            3_000_000,
            2_000_000,
            4_000_000,
        },
    };
    const summary = bench_stats.summarize_run_timings(timings);
    //
    // The measured runs sorted are 1, 2, 3, 4 and 5 milliseconds: the median is the third and the
    // 95th percentile at the nearest rank is the fifth, the slowest.
    //
    try std.testing.expectEqual(@as(f64, 3), summary.median_ms);
    try std.testing.expectEqual(@as(f64, 5), summary.p95_ms);
    try std.testing.expectEqual(@as(f64, 10), summary.cold_ms);
}

test "median_index and percentile_rank_index take the ranks perf.sh computes" {
    try std.testing.expectEqual(@as(u32, 0), bench_stats.median_index(1));
    try std.testing.expectEqual(@as(u32, 2), bench_stats.median_index(5));
    try std.testing.expectEqual(@as(u32, 3), bench_stats.median_index(7));
    try std.testing.expectEqual(@as(u32, 0), bench_stats.percentile_rank_index(1, 0.95));
    try std.testing.expectEqual(@as(u32, 4), bench_stats.percentile_rank_index(5, 0.95));
    try std.testing.expectEqual(@as(u32, 6), bench_stats.percentile_rank_index(7, 0.95));
}

test "milliseconds_to_one_decimal rounds like the performance tests' jq" {
    try std.testing.expectEqual(@as(f64, 1.2), bench_stats.milliseconds_to_one_decimal(1_234_567));
    //
    // Halfway values round away from zero, as jq's round does.
    //
    try std.testing.expectEqual(@as(f64, 1.3), bench_stats.milliseconds_to_one_decimal(1_250_000));
    try std.testing.expectEqual(@as(f64, 31), bench_stats.milliseconds_to_one_decimal(31_000_000));
}

test "results_line holds the fields and the order perf.sh writes, under the machine's id" {
    const summary: bench_stats.BenchmarkSummary = .{
        .median_ms = 31,
        .p95_ms = 43.5,
        .cold_ms = 96.3,
    };
    const line = try bench_stats.results_line(std.testing.allocator, .{
        .time = "2026-12-19T09:00:00Z",
        .commit = "d2ff0f1c743672990993776594f656227bd32d6f",
        .machine = "ce4a31dd7838",
        .scenario = "parse-log-page",
        .summary = summary,
    });
    defer std.testing.allocator.free(line);

    try std.testing.expectEqualStrings(
        "{\"time\":\"2026-12-19T09:00:00Z\",\"commit\":" ++
            "\"d2ff0f1c743672990993776594f656227bd32d6f\",\"machine\":" ++
            "\"ce4a31dd7838\",\"where\":\"ce4a31dd7838\",\"scenario\":" ++
            "\"parse-log-page\",\"repoSize\":\"large\",\"timings\":{" ++
            "\"parse-log-page\":{\"medianMs\":31,\"p95Ms\":43.5,\"coldMs\":96.3}}}",
        line,
    );
}

test "results_line frees cleanly when every allocation can fail" {
    const report = bench_stats.ResultsLine{
        .time = "2026-12-19T09:00:00Z",
        .commit = "d2ff0f1c743672990993776594f656227bd32d6f",
        .machine = "ce4a31dd7838",
        .scenario = "parse-log-page",
        .summary = .{
            .median_ms = 1,
            .p95_ms = 1,
            .cold_ms = 1,
        },
    };
    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        build_and_free_line,
        .{report},
    );
}

//
// Builds a results line and frees it, for the allocation failure test. It takes the allocator as
// its first argument, as checkAllAllocationFailures asks of the function it runs.
//
fn build_and_free_line(allocator: std.mem.Allocator, report: bench_stats.ResultsLine) !void {
    const line = try bench_stats.results_line(allocator, report);
    allocator.free(line);
}

test "time_parse_log runs the log parser once to warm up and five times to measure" {
    const timings = try bench_stats.time_parse_log(
        io,
        std.testing.allocator,
        two_commits_output,
        50,
    );
    try std.testing.expectEqual(@as(u32, 6), timings.nanoseconds.len);
    for (timings.nanoseconds) |nanoseconds| {
        try std.testing.expect(nanoseconds > 0);
    }
}

test "time_parse_log refuses a page too small for the captured output" {
    //
    // The capture holds two commits, so a page of one is too small and the parser refuses it, as
    // the wrapper does when git writes more records than the page asked for.
    //
    try std.testing.expectError(
        error.UnexpectedGitLogOutput,
        bench_stats.time_parse_log(io, std.testing.allocator, two_commits_output, 1),
    );
}

test "time_parse_status runs the status parser once to warm up and five times to measure" {
    const timings = try bench_stats.time_parse_status(io, std.testing.allocator, status_output);
    try std.testing.expectEqual(@as(u32, 6), timings.nanoseconds.len);
    for (timings.nanoseconds) |nanoseconds| {
        try std.testing.expect(nanoseconds > 0);
    }
}

test "time_parse_status refuses output that does not end with a NUL" {
    try std.testing.expectError(
        error.UnexpectedGitStatusOutput,
        bench_stats.time_parse_status(io, std.testing.allocator, "M  staged.txt"),
    );
}

test "has_no_json_escaped_characters finds the characters JSON would escape" {
    try std.testing.expect(bench_stats.has_no_json_escaped_characters("parse-log-page"));
    try std.testing.expect(bench_stats.has_no_json_escaped_characters("2026-12-19T09:00:00Z"));
    try std.testing.expect(!bench_stats.has_no_json_escaped_characters("a\"b"));
    try std.testing.expect(!bench_stats.has_no_json_escaped_characters("a\\b"));
    try std.testing.expect(!bench_stats.has_no_json_escaped_characters("a\nb"));
}

test "time_parse_log frees cleanly when every allocation can fail" {
    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        run_log_parse,
        .{ two_commits_output, 50 },
    );
}

//
// Runs the log benchmark's timing on the given allocator, for checkAllAllocationFailures. It takes
// the allocator as its first argument, as checkAllAllocationFailures asks of the function it runs.
//
fn run_log_parse(
    allocator: std.mem.Allocator,
    output: []const u8,
    page_size: u32,
) !void {
    _ = try bench_stats.time_parse_log(std.testing.io, allocator, output, page_size);
}

test "time_parse_status frees cleanly when every allocation can fail" {
    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        run_status_parse,
        .{ status_output },
    );
}

//
// Runs the status benchmark's timing on the given allocator, for checkAllAllocationFailures. It
// takes the allocator as its first argument, as checkAllAllocationFailures asks of the function it
// runs.
//
fn run_status_parse(
    allocator: std.mem.Allocator,
    output: []const u8,
) !void {
    _ = try bench_stats.time_parse_status(std.testing.io, allocator, output);
}

test "time_list_directory runs the directory reader once to warm up and five times to measure" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();
    try tmp_dir.dir.createDirPath(io, "listed/repo/.git");
    try tmp_dir.dir.createDirPath(io, "listed/plain");
    const path = try tmp_dir.dir.realPathFileAlloc(io, "listed", std.testing.allocator);
    defer std.testing.allocator.free(path);

    const timings = try bench_stats.time_list_directory(io, std.testing.allocator, path);
    try std.testing.expectEqual(@as(u32, 6), timings.nanoseconds.len);
    for (timings.nanoseconds) |nanoseconds| {
        try std.testing.expect(nanoseconds > 0);
    }
}

test "time_list_directory frees cleanly when every allocation can fail" {
    var tmp_dir = std.testing.tmpDir(.{});
    defer tmp_dir.cleanup();
    try tmp_dir.dir.createDirPath(io, "listed/repo/.git");
    try tmp_dir.dir.createDirPath(io, "listed/plain");
    const path = try tmp_dir.dir.realPathFileAlloc(io, "listed", std.testing.allocator);
    defer std.testing.allocator.free(path);

    try std.testing.checkAllAllocationFailures(
        std.testing.allocator,
        run_list_directory,
        .{path},
    );
}

//
// Runs the directory listing benchmark's timing on the given allocator, for
// checkAllAllocationFailures. It takes the allocator as its first argument, as
// checkAllAllocationFailures requires of the function it runs.
//
fn run_list_directory(
    allocator: std.mem.Allocator,
    path: []const u8,
) !void {
    _ = try bench_stats.time_list_directory(std.testing.io, allocator, path);
}