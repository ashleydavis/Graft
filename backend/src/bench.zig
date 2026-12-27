//
// The benchmark program: times Graft's parsing of the git log and git status output the runner
// script captured from the performance test repos and Graft's reading of the directory with
// thousands of entries the runner script names, prints each benchmark's median and 95th percentile
// and appends each benchmark's results line to perf-tests/results.jsonl. All of the benchmarks' own
// code, the timing, the median and the 95th percentile and the results line, is in bench-stats.zig,
// which its unit tests cover. This file only reads the captured files, prints and writes the lines,
// so it holds no timing or reporting logic of its own.
//

const std = @import("std");
const bench_stats = @import("benchmarks/bench-stats.zig");

const assert = std.debug.assert;

//
// Starts the benchmark program, giving run_benchmarks the process's stdout and stderr.
//
pub fn main(init: std.process.Init) !u8 {
    return run_benchmarks(init, std.Io.File.stdout(), std.Io.File.stderr());
}

//
// What every results line of one run records besides the benchmark's own timing: the results file
// the lines are appended to, and the run's time text, commit hash and machine id, which the runner
// script reads or makes the same way perf-tests/run.sh records them for the performance tests. The
// fields are named, so no call can pass them in the wrong order.
//
const RunRecord = struct {
    //
    // The results file the lines are appended to.
    //
    results_path: []const u8,

    //
    // The ISO UTC text of when the run was made.
    //
    time_text: []const u8,

    //
    // The hash of the commit checked out.
    //
    commit: []const u8,

    //
    // The id of the machine the run was made on.
    //
    machine: []const u8,
};

//
// Runs the benchmarks on the output perf-tests/benchmarks/run.sh captured into the captures
// directory and on the directory it names to list, and appends the results to the results file. The
// arguments name the captures directory, the directory the list-directory benchmark lists, the
// results file, the time of the run in ISO UTC text, the commit checked out and the machine's id,
// each the runner script reads or makes. The summaries print to `out` and the usage to `err`,
// passed in so a unit test can run them on files of its own instead of the process's streams.
//
pub fn run_benchmarks(init: std.process.Init, out: std.Io.File, err: std.Io.File) !u8 {
    const args = try init.minimal.args.toSlice(init.arena.allocator());
    if (args.len != 7) {
        try print_line(
            err,
            init.io,
            "Usage: graft-benchmarks <captures directory> <directory to list> " ++
            "<results file> <time> <commit> <machine>",
        );
        return 2;
    }

    var arena_state = std.heap.ArenaAllocator.init(init.gpa);
    defer arena_state.deinit();

    const arena = arena_state.allocator();

    const captures_dir = args[1];
    const listed_directory = args[2];
    const results_path = args[3];
    const time_text = args[4];
    const commit = args[5];
    const machine = args[6];
    assert(captures_dir.len > 0);
    assert(listed_directory.len > 0);
    assert(results_path.len > 0);

    const run = RunRecord{
        .results_path = results_path,
        .time_text = time_text,
        .commit = commit,
        .machine = machine,
    };

    const log_page_output = try read_capture(init.io, arena, captures_dir, "log-page.z");
    const log_whole_output = try read_capture(init.io, arena, captures_dir, "log-whole.z");
    const status_output = try read_capture(init.io, arena, captures_dir, "status.z");

    //
    // Each benchmark: the captured output it parses, its name in the results, and the page size the
    // parse is given. The page benchmark parses one page of the commit pane, whose page size is the
    // frontend's COMMIT_PAGE_SIZE; the whole benchmark parses every commit in one page, so it is
    // given the largest page size there is. The last benchmark reads the directory the runner
    // script names rather than captured output, as the directory browser reads it.
    //
    const log_page_timings = try bench_stats.time_parse_log(init.io, init.gpa, log_page_output, 50);
    try report_benchmark(init.io, out, arena, run, "parse-log-page", log_page_timings);

    const log_whole_timings = try bench_stats.time_parse_log(
        init.io,
        init.gpa,
        log_whole_output,
        std.math.maxInt(u32),
    );
    try report_benchmark(init.io, out, arena, run, "parse-log-whole", log_whole_timings);

    const status_timings = try bench_stats.time_parse_status(init.io, init.gpa, status_output);
    try report_benchmark(init.io, out, arena, run, "parse-status", status_timings);

    const listing_timings = try bench_stats.time_list_directory(
        init.io,
        init.gpa,
        listed_directory,
    );
    try report_benchmark(init.io, out, arena, run, "list-directory", listing_timings);

    return 0;
}

//
// Reads one of the captured git output files from the captures directory, owned by the allocator.
//
fn read_capture(
    io: std.Io,
    arena: std.mem.Allocator,
    captures_dir: []const u8,
    file_name: []const u8,
) ![]u8 {
    assert(captures_dir.len > 0);
    assert(file_name.len > 0);

    const path = try std.fs.path.join(arena, &.{ captures_dir, file_name });
    const output = try std.Io.Dir.cwd().readFileAlloc(io, path, arena, .unlimited);
    assert(output.len > 0);
    return output;
}

//
// Prints one benchmark's summary to `out` and appends its results line to the results file, so the
// run shows what it measured and results.jsonl keeps the record.
//
fn report_benchmark(
    io: std.Io,
    out: std.Io.File,
    arena: std.mem.Allocator,
    run: RunRecord,
    scenario: []const u8,
    timings: bench_stats.RunTimings,
) !void {
    assert(scenario.len > 0);
    assert(bench_stats.has_no_json_escaped_characters(scenario));

    const summary = bench_stats.summarize_run_timings(timings);
    const printed = try std.fmt.allocPrint(arena,
        "{s}: median {d} ms, p95 {d} ms, cold {d} ms",
        .{ scenario, summary.median_ms, summary.p95_ms, summary.cold_ms },
    );
    try print_line(out, io, printed);

    const line = try bench_stats.results_line(arena, .{
        .time = run.time_text,
        .commit = run.commit,
        .machine = run.machine,
        .scenario = scenario,
        .summary = summary,
    });
    try append_line(io, arena, run.results_path, line);
}

//
// Writes one line, with its ending newline, to a standard stream.
//
fn print_line(file: std.Io.File, io: std.Io, text: []const u8) !void {
    assert(text.len > 0);

    try file.writeStreamingAll(io, text);
    try file.writeStreamingAll(io, "\n");
}

//
// Appends one line, with its ending newline, to the end of the results file, creating the file
// when it is missing, so each run adds its lines after the lines earlier runs left.
//
fn append_line(
    io: std.Io,
    arena: std.mem.Allocator,
    results_path: []const u8,
    line: []const u8,
) !void {
    assert(results_path.len > 0);
    assert(line.len > 0);

    var file = try std.Io.Dir.cwd().createFile(io, results_path, .{
        .truncate = false,
        .read = true,
    });
    defer file.close(io);

    const size = (try file.stat(io)).size;
    const line_with_newline = try std.mem.concat(arena, u8, &.{ line, "\n" });
    try file.writePositionalAll(io, line_with_newline, size);
}