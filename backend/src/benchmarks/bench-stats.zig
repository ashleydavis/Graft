//
// The benchmarks' own code: runs one of Graft's parsers once to warm up and measured_run_count
// times to measure, on the awake clock as the Git interface times git, works out the median and
// the 95th percentile (nearest rank) of the measured runs and builds the results line a benchmark
// appends to perf-tests/results.jsonl. It starts no git, so its unit tests run the parsers on
// output held in memory and the directory listing on a directory of the test's own.
//

const std = @import("std");
const directory_reader = @import("../lib/directory-reader.zig");
const git_log = @import("../lib/git-log.zig");
const git_status = @import("../lib/git-status.zig");

const assert = std.debug.assert;

//
// The measured runs after the warm-up run, the count perf-tests/lib/perf.sh measures with, so a
// benchmark reports its median and 95th percentile over as many runs as a performance test does.
//
pub const measured_run_count = 5;

//
// The nanoseconds each run of one benchmark took, in order: the warm-up run first, then
// measured_run_count measured runs.
//
pub const RunTimings = struct {
    //
    // The nanoseconds each run took, in order: the warm-up run first, then the measured runs.
    //
    nanoseconds: [measured_run_count + 1]u64,
};

//
// One benchmark's reported timing, in milliseconds rounded to one decimal, the rounding
// perf-tests/lib/perf.sh gives the numbers it writes to results.jsonl.
//
pub const BenchmarkSummary = struct {
    //
    // The median of the measured runs, in milliseconds.
    //
    median_ms: f64,

    //
    // The 95th percentile of the measured runs at the nearest rank, in milliseconds.
    //
    p95_ms: f64,

    //
    // The warm-up run, the cold start, in milliseconds.
    //
    cold_ms: f64,
};

//
// Works out one benchmark's summary from its runs' nanoseconds, for the line the benchmark prints
// and appends: the warm-up run is the cold start and the measured runs, sorted, give the median and
// the 95th percentile, each at the nearest rank the performance tests use.
//
pub fn summarize_run_timings(runnings: RunTimings) BenchmarkSummary {
    assert(runnings.nanoseconds.len == measured_run_count + 1);

    var measured: [measured_run_count]u64 = undefined;
    @memcpy(&measured, runnings.nanoseconds[1..]);
    std.mem.sort(u64, &measured, {}, std.sort.asc(u64));

    return .{
        .median_ms = milliseconds_to_one_decimal(measured[median_index(@intCast(measured.len))]),
        .p95_ms = milliseconds_to_one_decimal(
            measured[percentile_rank_index(@intCast(measured.len), 0.95)],
        ),
        .cold_ms = milliseconds_to_one_decimal(runnings.nanoseconds[0]),
    };
}

//
// Works out the index of the median in a sorted list of runs, the index perf-tests/lib/perf.sh
// takes: floor((count - 1) / 2). Returns the index into the sorted list.
//
pub fn median_index(count: u32) u32 {
    assert(count > 0);
    const index = @divFloor(count - 1, 2);
    assert(index < count);
    return index;
}

//
// Works out the index of a percentile at the nearest rank in a sorted list of runs, the rank
// perf-tests/lib/perf.sh takes: ceil(count * percentile) - 1. Returns the index into the sorted
// list.
//
pub fn percentile_rank_index(count: u32, percentile: f64) u32 {
    assert(count > 0);
    assert(percentile > 0);
    assert(percentile <= 1);
    const rank = @as(u32, @intFromFloat(@ceil(@as(f64, @floatFromInt(count)) * percentile)));
    assert(rank > 0);
    const index = rank - 1;
    assert(index < count);
    return index;
}

//
// Converts a run's nanoseconds to milliseconds rounded to one decimal, so a benchmark's numbers
// carry the same precision as the numbers the performance tests write.
//
pub fn milliseconds_to_one_decimal(nanoseconds: u64) f64 {
    const milliseconds = @as(f64, @floatFromInt(nanoseconds)) /
        @as(f64, @floatFromInt(std.time.ns_per_ms));
    return @round(milliseconds * 10) / 10;
}

//
// What a benchmark's results line reports: when the run was made and where, and the benchmark's
// summary under the benchmark's name. The time is the ISO UTC text the runner script gives, the
// commit and the machine are the hashes perf-tests/run.sh records, and every benchmark runs on the
// large repo, so the repo size is always large.
//
pub const ResultsLine = struct {
    //
    // The ISO UTC text of when the run was made, which the runner script reads from the clock.
    //
    time: []const u8,

    //
    // The hash of the commit checked out, which the runner script reads from git.
    //
    commit: []const u8,

    //
    // The id of the machine the run was made on, which the runner script reads from its script.
    //
    machine: []const u8,

    //
    // The benchmark's name in the results, such as "parse-log-page".
    //
    scenario: []const u8,

    //
    // The benchmark's reported timing, the numbers the results line carries.
    //
    summary: BenchmarkSummary,
};

//
// Checks whether text holds no character JSON would escape, so a results line built from the texts
// needs no escaping: a quote, a backslash or a control character below a space. The ISO times, the
// commit hashes, the machine ids and the benchmark names all hold none, and a line carrying one
// would be broken JSON in results.jsonl, so results_line asserts it of every text it writes.
//
pub fn has_no_json_escaped_characters(text: []const u8) bool {
    for (text) |byte| {
        if (byte < 0x20) {
            return false;
        }
        if (byte == '"') {
            return false;
        }
        if (byte == '\\') {
            return false;
        }
    }
    return true;
}

//
// Builds the results line one benchmark appends to perf-tests/results.jsonl, in the fields and the
// order perf-tests/lib/perf.sh writes them, with the machine's id under both machine and where. The
// texts in the line are the run's own, an ISO time, a commit hash, a machine id and a benchmark
// name, each holding no character JSON would escape, so the line needs no escaping. Returns the
// line owned by the allocator, without its ending newline, which bench.zig writes with it.
//
pub fn results_line(allocator: std.mem.Allocator, line: ResultsLine) ![]const u8 {
    assert(line.time.len > 0);
    assert(line.commit.len > 0);
    assert(line.machine.len > 0);
    assert(line.scenario.len > 0);
    assert(has_no_json_escaped_characters(line.time));
    assert(has_no_json_escaped_characters(line.commit));
    assert(has_no_json_escaped_characters(line.machine));
    assert(has_no_json_escaped_characters(line.scenario));

    return std.fmt.allocPrint(
        allocator,
        "{{\"time\":\"{s}\",\"commit\":\"{s}\",\"machine\":\"{s}\",\"where\":\"{s}\"," ++
            "\"scenario\":\"{s}\",\"repoSize\":\"large\",\"timings\":{{\"{s}\":{{" ++
            "\"medianMs\":{d}," ++
            "\"p95Ms\":{d},\"coldMs\":{d}}}}}}}",
        .{
            line.time,
            line.commit,
            line.machine,
            line.machine,
            line.scenario,
            line.scenario,
            line.summary.median_ms,
            line.summary.p95_ms,
            line.summary.cold_ms,
        },
    );
}

//
// Runs one of Graft's parsers once to warm up and measured_run_count times to measure, timing each
// run on the awake clock, which never jumps when the system time is changed, as run_git in the Git
// interface times git. Each run parses `output` with a fresh arena backed by `allocator`, which the
// parsers need because their strings point into git's output, so one run's allocations do not pile
// onto the next. The parse is given the page size and returns how many records it parsed, so every
// timed run does the parse and nothing else. Returns the runs' nanoseconds, the warm-up run first.
//
pub fn time_parse(
    io: std.Io,
    allocator: std.mem.Allocator,
    output: []const u8,
    page_size: u32,
    comptime parse: fn (
        arena: std.mem.Allocator,
        output: []const u8,
        page_size: u32,
    ) anyerror!usize,
) !RunTimings {
    assert(output.len > 0);

    var nanoseconds: [measured_run_count + 1]u64 = undefined;
    for (&nanoseconds) |*slot| {
        var arena_state = std.heap.ArenaAllocator.init(allocator);
        defer arena_state.deinit();

        const started = std.Io.Clock.awake.now(io);
        const records = try parse(arena_state.allocator(), output, page_size);
        const ended = std.Io.Clock.awake.now(io);

        assert(records > 0);
        assert(ended.nanoseconds >= started.nanoseconds);
        slot.* = @intCast(started.durationTo(ended).nanoseconds);
        assert(slot.* > 0);
    }
    assert(nanoseconds.len == measured_run_count + 1);
    return .{
        .nanoseconds = nanoseconds,
    };
}

//
// Times Graft's parsing of the output of `git log -z` in the format read_log_page_command builds,
// at page_size records per page, for the parse-log benchmarks: one warm-up run and
// measured_run_count measured runs.
//
pub fn time_parse_log(
    io: std.Io,
    allocator: std.mem.Allocator,
    output: []const u8,
    page_size: u32,
) !RunTimings {
    assert(output.len > 0);

    return time_parse(io, allocator, output, page_size, time_parse_log_parse);
}

//
// Runs Graft's `git log` parser on the captured output and returns how many commits it parsed,
// the parse `time_parse_log` times.
//
fn time_parse_log_parse(arena: std.mem.Allocator, output: []const u8, page_size: u32) !usize {
    const commits = try git_log.parse_log_output(arena, output, page_size);
    return commits.len;
}

//
// Times Graft's parsing of the output of `git status --porcelain=v1 -z --untracked-files=all
// --no-renames`, for the parse-status benchmark: one warm-up run and measured_run_count measured
// runs. The status parser takes no page size, so time_parse is given 0.
//
pub fn time_parse_status(
    io: std.Io,
    allocator: std.mem.Allocator,
    output: []const u8,
) !RunTimings {
    assert(output.len > 0);

    return time_parse(io, allocator, output, 0, time_parse_status_parse);
}

//
// Runs Graft's `git status` parser on the captured output and returns how many files it listed in
// both lists, the parse `time_parse_status` times.
//
fn time_parse_status_parse(arena: std.mem.Allocator, output: []const u8, page_size: u32) !usize {
    assert(page_size == 0);
    const changes = try git_status.parse_status_output(arena, output);
    return changes.staged.len + changes.unstaged.len;
}

//
// Times Graft's reading of the directories inside the directory at the absolute path, for the
// list-directory benchmark: one warm-up run and measured_run_count measured runs. The path is the
// large performance test repo's wide directory, which holds thousands of entries, so what the runs
// measure is the reader's work of listing a directory of that size. Each run reads the directory
// and frees what it read before the next starts, so one run's allocations do not pile onto the
// next. Returns the runs' nanoseconds, the warm-up run first.
//
pub fn time_list_directory(
    io: std.Io,
    allocator: std.mem.Allocator,
    path: []const u8,
) !RunTimings {
    assert(path.len > 0);
    assert(std.fs.path.isAbsolute(path));

    var nanoseconds: [measured_run_count + 1]u64 = undefined;
    for (&nanoseconds) |*slot| {
        const started = std.Io.Clock.awake.now(io);
        const subdirectories = try directory_reader.read_subdirectories(io, allocator, path);
        const ended = std.Io.Clock.awake.now(io);

        directory_reader.free_subdirectory_names(allocator, subdirectories);
        allocator.free(subdirectories);

        assert(ended.nanoseconds >= started.nanoseconds);
        slot.* = @intCast(started.durationTo(ended).nanoseconds);
        assert(slot.* > 0);
    }
    assert(nanoseconds.len == measured_run_count + 1);
    return .{
        .nanoseconds = nanoseconds,
    };
}