//
// The Git interface: the one function that starts `git`. Every Git operation in Graft goes through
// it, so a test can give the code above it a mock in its place, and it sends the frontend an
// event naming each command it ran and how long it took, so the help panel shows every Git command
// Graft runs. It stops git, and every process git started, when the task running it is
// cancelled.
//

const builtin = @import("builtin");
const std = @import("std");
const ziggy = @import("ziggy");

const assert = std.debug.assert;
const native_os = builtin.os.tag;
const windows = std.os.windows;
const TaskServices = ziggy.task_runner.TaskServices;

//
// What `git` reported when it ended. The caller owns `stdout` and `stderr` and frees them with the
// allocator it passed.
//
pub const GitResult = struct {
    //
    // The code `git` exited with, or null when it ended without exiting, such as when a signal
    // killed it. Zero means it succeeded.
    //
    exit_code: ?u8,

    //
    // Everything `git` wrote to its standard output.
    //
    stdout: []const u8,

    //
    // Everything `git` wrote to its standard error.
    //
    stderr: []const u8,
};

//
// One Git command a wrapper runs: the repo it runs in and the arguments Graft starts git with. The
// help panel shows the command `shown_args` derives from the arguments, so each wrapper writes its
// arguments once.
//
pub const GitCommand = struct {
    //
    // The path of the repo git runs in. Graft passes it with `-C` and the help panel shows it as
    // `cd <repo>` above the command.
    //
    repo_path: []const u8,

    //
    // The arguments after `git -C <repo>` that Graft starts git with.
    //
    args: []const []const u8,
};

//
// The event `run_git` sends the frontend for each command it ran. The field names are camelCase
// because Ziggy turns the struct into the JSON the frontend reads.
//
pub const GitCommandEvent = struct {
    //
    // What the event is, so the frontend can pick it out from the other events a task sends.
    //
    type: []const u8,

    //
    // The `cd` command that moves a terminal into the repo, quoted for a shell.
    //
    directoryCommand: []const u8,

    //
    // The Git command as the help panel shows it, quoted for a shell.
    //
    command: []const u8,

    //
    // How long `git` ran, from just before it started to just after it ended, in whole
    // milliseconds, so the help panel shows what each command cost the page.
    //
    durationMs: u64,
};

//
// The type of the Git interface function: starts `git`, sends the frontend the command and how
// long it took, and reports how it ended, or returns error.Cancelled when the task was cancelled.
// A plain function pointer, so the code that runs Git takes `run_git` itself as an argument, and a
// unit test passes a mock instead.
//
pub const RunGit = *const fn (
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    command: GitCommand,
) anyerror!GitResult;

//
// The text the error toast shows when Graft cannot find git on PATH, so the user knows to
// install git or add its directory to PATH and start Graft again.
//
pub const git_not_on_path_text = "Graft could not find git on PATH. Install git, or add the " ++
    "directory that holds git to PATH, then start Graft again.";

//
// The Git interface function. Starts `git -C <repo>` with the command's arguments through
// `start_git`, timing it on the awake clock, which never jumps when the system time is changed.
// Then it sends the task's event naming the command as the help panel shows it, with how long git
// ran, so the event is sent once the duration is known. A command the task's cancel stopped is sent
// too, so the help panel lists it, and then the function returns error.Cancelled. Everything it
// allocates for the event is freed before it returns. When the event cannot be sent, it frees git's
// output and returns the error. When git is not on PATH it sets `git_not_on_path_text` as the
// task's failure text, so the pane that ran the task shows it in an error toast and in its error
// row, and returns the error. Any other failure to start git is returned as it is.
//
pub fn run_git(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    command: GitCommand,
) anyerror!GitResult {
    assert(command.repo_path.len > 0);
    assert(command.args.len > 0);

    const argv = try allocator.alloc([]const u8, command.args.len + 2);
    defer allocator.free(argv);

    argv[0] = "-C";
    argv[1] = command.repo_path;
    @memcpy(argv[2..], command.args);
    assert(argv.len == command.args.len + 2);
    const started = std.Io.Clock.awake.now(io);

    const result = start_git(io, services, allocator, argv) catch |err| {
        if (err == error.GitNotOnPath) {
            services.fail_with(git_not_on_path_text);
        }
        if (err == error.Cancelled) {
            try send_git_command_event(
                io,
                services,
                allocator,
                command,
                elapsed_milliseconds(.{
                    .start = started,
                    .end = std.Io.Clock.awake.now(io),
                }),
            );
        }
        return err;
    };
    errdefer allocator.free(result.stdout);
    errdefer allocator.free(result.stderr);

    const ended = std.Io.Clock.awake.now(io);
    try send_git_command_event(
        io,
        services,
        allocator,
        command,
        elapsed_milliseconds(.{
            .start = started,
            .end = ended,
        }),
    );
    return result;
}

//
// Two readings of the awake clock, taken just before `git` starts and just after it ends. They are
// named fields, so each call says which reading is the start and which is the end.
//
pub const ClockReadings = struct {
    //
    // The reading taken just before `git` starts.
    //
    start: std.Io.Timestamp,

    //
    // The reading taken just after `git` ends, never earlier than `start`.
    //
    end: std.Io.Timestamp,
};

//
// Works out the whole milliseconds from the start reading to the end reading, rounded down, for
// the duration `run_git` sends with each command. Both come from the awake clock, which never goes
// backwards.
//
pub fn elapsed_milliseconds(readings: ClockReadings) u64 {
    assert(readings.end.nanoseconds >= readings.start.nanoseconds);

    const nanoseconds = readings.start.durationTo(readings.end).nanoseconds;
    assert(nanoseconds >= 0);
    return @intCast(@divFloor(nanoseconds, std.time.ns_per_ms));
}

//
// Sends the event naming the command and how long it ran, so the help panel shows the `cd` into
// the repo, the command a user can paste into a terminal there and its duration.
//
pub fn send_git_command_event(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    command: GitCommand,
    duration_ms: u64,
) !void {
    var arena_state = std.heap.ArenaAllocator.init(allocator);
    defer arena_state.deinit();

    const arena = arena_state.allocator();
    const event = try git_command_event(arena, command, duration_ms);
    assert(event.durationMs == duration_ms);
    assert(std.mem.startsWith(u8, event.command, "git "));
    try services.sendEvent(io, arena, event);
}

//
// Builds the event for the command: `cd <repo>` and `git <shown arguments>`, each quoted for a
// shell and allocated with the allocator, and how long git ran.
//
pub fn git_command_event(
    allocator: std.mem.Allocator,
    command: GitCommand,
    duration_ms: u64,
) !GitCommandEvent {
    assert(command.repo_path.len > 0);
    assert(command.args.len > 0);

    const shown = try shown_args(allocator, command.args);
    defer allocator.free(shown);

    const shown_words = try allocator.alloc([]const u8, shown.len + 1);
    defer allocator.free(shown_words);

    shown_words[0] = "git";
    @memcpy(shown_words[1..], shown);
    return .{
        .type = "git-command",
        .directoryCommand = try format_command_line(allocator, &.{
            "cd",
            command.repo_path,
        }),
        .command = try format_command_line(allocator, shown_words),
        .durationMs = duration_ms,
    };
}

//
// Works out the arguments the help panel shows after `git` from the arguments Graft runs: the
// same arguments without `-z` and without a `--format` that writes bytes by their hex code (`%x`),
// which Graft adds only to read git's output, so the command shown prints git's own output when
// pasted into a terminal. The arguments from `--` on are paths, so they are all shown, even one
// named `-z`. Each is shown with the `:(literal)` Graft puts in front of a path left out, so the
// help panel shows the path as the user would type it. The list is allocated with the allocator,
// and its words point into `args`.
//
pub fn shown_args(allocator: std.mem.Allocator, args: []const []const u8) ![]const []const u8 {
    assert(args.len > 0);

    var path_index: u32 = @intCast(args.len);
    var parser_count: u32 = 0;
    for (args, 0..) |arg, index| {
        if (std.mem.eql(u8, arg, "--")) {
            path_index = @intCast(index);
            break;
        }
        if (is_parser_arg(arg)) {
            parser_count += 1;
        }
    }
    assert(parser_count < path_index);

    const shown = try allocator.alloc([]const u8, args.len - parser_count);
    var shown_count: u32 = 0;
    for (args[0..path_index]) |arg| {
        if (!is_parser_arg(arg)) {
            shown[shown_count] = arg;
            shown_count += 1;
        }
    }
    assert(shown_count == path_index - parser_count);
    for (args[path_index..], shown[shown_count..]) |arg, *shown_arg| {
        shown_arg.* = shown_path(arg);
    }
    assert(shown.len > 0);
    return shown;
}

//
// The text Graft puts in front of a path it passes after `--` so git reads the path as it is, with
// `*`, `?` and `[` in it read as those characters. The value is git's own name for this, its
// `literal` pathspec magic, written in the long form.
//
pub const literal_path_prefix = ":(literal)";

//
// Works out an argument after `--` as the help panel shows it: the path without the
// `:(literal)` Graft puts in front of it, or the argument as it is when it has none.
//
pub fn shown_path(arg: []const u8) []const u8 {
    if (std.mem.startsWith(u8, arg, literal_path_prefix)) {
        const path = arg[literal_path_prefix.len..];
        assert(path.len + literal_path_prefix.len == arg.len);
        return path;
    }
    assert(!std.mem.startsWith(u8, arg, literal_path_prefix));
    return arg;
}

//
// Checks whether the argument is one Graft adds only so it can read git's output: `-z`, or a
// `--format` that writes bytes by their hex code, which is how Graft writes the separator
// characters between fields: `%x1f` in git log's format and `%1f` in git for-each-ref's.
// `shown_args` calls it to leave those arguments out of the command the help panel shows.
//
pub fn is_parser_arg(arg: []const u8) bool {
    assert(arg.len > 0);

    if (std.mem.eql(u8, arg, "-z")) {
        return true;
    }
    if (std.mem.startsWith(u8, arg, "--format=")) {
        if (std.mem.indexOf(u8, arg, "%x") != null) {
            return true;
        }
        return std.mem.indexOf(u8, arg, "%1f") != null;
    }
    return false;
}

//
// Joins the words into one command line, with spaces between them and each word quoted for a
// POSIX shell where it needs to be, so the line runs the same words when pasted into a terminal.
// The line is allocated with the allocator.
//
pub fn format_command_line(allocator: std.mem.Allocator, words: []const []const u8) ![]const u8 {
    assert(words.len > 0);

    var line: std.ArrayList(u8) = .empty;
    errdefer line.deinit(allocator);

    for (words, 0..) |word, index| {
        if (index > 0) {
            try line.append(allocator, ' ');
        }
        try append_shell_word(allocator, &line, word);
    }
    assert(line.items.len >= words.len);
    return try line.toOwnedSlice(allocator);
}

//
// Appends the word as a shell reads it: as it is when every character is one a shell leaves
// alone, and otherwise inside single quotes, with each single quote in it written as `'\''`.
//
pub fn append_shell_word(
    allocator: std.mem.Allocator,
    line: *std.ArrayList(u8),
    word: []const u8,
) !void {
    const length_before = line.items.len;
    if (is_plain_shell_word(word)) {
        try line.appendSlice(allocator, word);
    } else {
        try line.append(allocator, '\'');
        for (word) |character| {
            if (character == '\'') {
                try line.appendSlice(allocator, "'\\''");
            } else {
                try line.append(allocator, character);
            }
        }
        try line.append(allocator, '\'');
    }
    assert(line.items.len >= length_before + word.len);
}

//
// Whether a shell reads the word as it is: it has at least one character and every character is
// a letter, a digit or one of `-_./=:,+@%`, which a POSIX shell reads as plain text.
//
pub fn is_plain_shell_word(word: []const u8) bool {
    if (word.len == 0) {
        return false;
    }
    for (word) |character| {
        if (!std.ascii.isAlphanumeric(character)) {
            if (std.mem.indexOfScalar(u8, "-_./=:,+@%", character) == null) {
                return false;
            }
        }
    }
    assert(word.len > 0);
    return true;
}

//
// How long `start_git` waits for git to write more before it checks again whether the task was
// cancelled. A tenth of a second stops a cancelled git as soon as a person sees, and the check
// reads only the messages already waiting for the worker, so each check is quick while git runs.
//
const cancel_check_interval_ms = 100;

//
// The bytes `start_git` makes room for before each read of git's output, as the standard
// library's `std.process.run` does, so a read never has a buffer too small to make progress.
//
const git_output_reserve = 64;

//
// What `start_git` holds so it can end git and every process git started, such as a hook: a job
// object on Windows, which the processes git starts join too. On Linux and macOS it is `void`,
// because git leads a process group of its own, whose id is git's own process id.
//
const GitJob = switch (native_os) {
    .windows => windows.HANDLE,
    else => void,
};

//
// Starts `git` with the arguments, waits for it to end and reports its exit code, standard output
// and standard error. Git runs with the environment `git_environ_map` picks. Git is looked up on
// the PATH of that same environment with `git_program_path`, because the spawn searches the PATH of
// the Io Ziggy gives the task, which on Linux and macOS is Zig's built-in list of system
// directories. Git
// and every process it starts, such as a hook, run in a process group of their own on Linux and
// macOS, or in a job object on Windows, so a cancel ends all of them. While it waits it checks
// whether the task was cancelled each time git writes and at least every tenth of a second. When
// it was, it ends git and the processes git started (`stop_git`), waits for them to end and
// returns error.Cancelled, Ziggy's own error for a cancelled task, so the caller gets the cancel in
// place of a partial result.
// A `git` that exits with an error still returns its result, and the caller reads the exit code,
// because what a failure means depends on the command. It returns error.GitNotOnPath when no
// directory on PATH holds git, and an error when it fails to start `git`.
//
pub fn start_git(
    io: std.Io,
    services: TaskServices,
    allocator: std.mem.Allocator,
    args: []const []const u8,
) anyerror!GitResult {
    assert(args.len > 0);

    var arena_state = std.heap.ArenaAllocator.init(allocator);
    defer arena_state.deinit();

    const environ_map = try git_environ_map(arena_state.allocator());

    {
        const joined_args = try std.mem.join(arena_state.allocator(), " ", args);
        services.log.info(try std.fmt.allocPrint(arena_state.allocator(), "EXPERIMENT git argv: {s}", .{joined_args}));
    }

    const git_path = try git_program_path(
        io,
        arena_state.allocator(),
        environ_map.get("PATH") orelse "",
    ) orelse return error.GitNotOnPath;

    const argv = try allocator.alloc([]const u8, args.len + 1);
    defer allocator.free(argv);

    argv[0] = git_path;
    @memcpy(argv[1..], args);

    var child = try spawn_git(io, argv, environ_map);
    defer child.kill(io);

    const job = try contain_git(&child);
    defer release_git_job(job);

    var multi_reader_buffer: std.Io.File.MultiReader.Buffer(2) = undefined;
    var multi_reader: std.Io.File.MultiReader = undefined;
    multi_reader.init(allocator, io, multi_reader_buffer.toStreams(), &.{
        child.stdout.?,
        child.stderr.?,
    });
    defer multi_reader.deinit();

    //
    // The loop has no fixed bound, because git runs for as long as its command and hooks take. It
    // ends when git and every process holding its output closes it, which a cancel brings about.
    //
    var is_stopped = false;
    while (true) {
        if (!is_stopped) {
            if (services.isCancelled(io, allocator)) {
                try stop_git(&child, job);
                is_stopped = true;
            }
        }
        multi_reader.fill(git_output_reserve, .{
            .duration = .{
                .raw = .fromMilliseconds(cancel_check_interval_ms),
                .clock = .awake,
            },
        }) catch |err| switch (err) {
            error.EndOfStream => break,
            error.Timeout => continue,
            else => return err,
        };
    }
    try multi_reader.checkAnyError();

    const term = try child.wait(io);
    assert(child.id == null);
    if (is_stopped) {
        return error.Cancelled;
    }

    const stdout = try allocator.dupe(u8, multi_reader.reader(0).buffered());
    errdefer allocator.free(stdout);

    const stderr = try allocator.dupe(u8, multi_reader.reader(1).buffered());
    var exit_code: ?u8 = null;
    if (term == .exited) {
        exit_code = term.exited;
    }
    assert(argv.len == args.len + 1);
    return .{
        .exit_code = exit_code,
        .stdout = stdout,
        .stderr = stderr,
    };
}

//
// Picks the environment `start_git` runs git with: Graft's own, so git reads the user's git
// config from their home directory and the variables that set the author of a commit, as git in
// the user's terminal does. A thread Ziggy gave an environment of its own (a test's) gets that
// one. Any other thread gets a copy of the process's environment, allocated with the arena,
// because a spawn given no environment starts git with an empty one on Linux and macOS.
//
pub fn git_environ_map(arena: std.mem.Allocator) !*const std.process.Environ.Map {
    if (ziggy.utils.process_env.getEnvironMap()) |thread_environ| {
        return thread_environ;
    }
    const process_environ = try arena.create(std.process.Environ.Map);
    process_environ.* = try ziggy.new_instance.process_environ_map(arena);
    assert(process_environ.count() > 0);
    return process_environ;
}

//
// Starts git with its standard input closed and its standard output and standard error piped
// back, with no console window on Windows. On Linux and macOS git leads a new process group, which
// the processes it starts join. On Windows git starts suspended, so `contain_git` can put it in a
// job object before it starts any process of its own.
//
fn spawn_git(
    io: std.Io,
    argv: []const []const u8,
    environ_map: *const std.process.Environ.Map,
) !std.process.Child {
    assert(argv.len > 1);
    assert(std.mem.endsWith(u8, argv[0], git_program_name));

    if (native_os == .windows) {
        return try std.process.spawn(io, .{
            .argv = argv,
            .cwd = .inherit,
            .environ_map = environ_map,
            .expand_arg0 = .no_expand,
            .progress_node = .none,
            .stdin = .ignore,
            .stdout = .pipe,
            .stderr = .pipe,
            .request_resource_usage_statistics = false,
            .uid = null,
            .gid = null,
            .pgid = null,
            .start_suspended = true,
            .create_no_window = true,
            .disable_aslr = false,
        });
    } else {
        return try std.process.spawn(io, .{
            .argv = argv,
            .cwd = .inherit,
            .environ_map = environ_map,
            .expand_arg0 = .no_expand,
            .progress_node = .none,
            .stdin = .ignore,
            .stdout = .pipe,
            .stderr = .pipe,
            .request_resource_usage_statistics = false,
            .uid = null,
            .gid = null,
            .pgid = 0,
            .start_suspended = false,
            .create_no_window = true,
            .disable_aslr = false,
        });
    }
}

//
// Makes sure `stop_git` can end git and every process git starts. On Windows it puts the suspended
// git in a new job object, which every process git starts joins, then lets git run. On Linux and
// macOS git already leads its own process group, so it returns at once.
//
fn contain_git(child: *const std.process.Child) !GitJob {
    assert(child.id != null);

    if (native_os == .windows) {
        const job = CreateJobObjectW(null, null) orelse {
            return error.GitJobNotCreated;
        };
        errdefer windows.CloseHandle(job);

        if (!AssignProcessToJobObject(job, child.id.?).toBool()) {
            return error.GitJobNotAssigned;
        }
        if (windows.ntdll.NtResumeThread(child.thread_handle, null) != .SUCCESS) {
            return error.GitNotResumed;
        }
        return job;
    } else {
        return {};
    }
}

//
// Ends git and every process git started, such as a hook. On Linux and macOS it sends SIGTERM to
// git's process group, so git removes its lock files, such as `.git/index.lock`, as it ends, and a
// hook ends with it. On Windows it ends every process in git's job object.
//
fn stop_git(child: *const std.process.Child, job: GitJob) !void {
    assert(child.id != null);

    if (native_os == .windows) {
        if (!TerminateJobObject(job, 1).toBool()) {
            return error.GitNotStopped;
        }
    } else {
        //
        // A process id of 0 would send the signal to Graft's own process group.
        //
        assert(child.id.? > 0);
        std.posix.kill(-child.id.?, .TERM) catch |err| switch (err) {
            //
            // Git and every process in its group have ended already, which is what stopping them
            // brings about, so there is no process left to stop.
            //
            error.ProcessNotFound => {},
            else => return err,
        };
    }
}

//
// Frees what `contain_git` made: closes the job object's handle on Windows. The processes in the
// job keep running until they end or `stop_git` ends them.
//
fn release_git_job(job: GitJob) void {
    if (native_os == .windows) {
        windows.CloseHandle(job);
    } else {
        assert(@TypeOf(job) == void);
    }
}

//
// Windows' CreateJobObjectW, declared here for `contain_git`: makes the job object it puts git in.
//
extern "kernel32" fn CreateJobObjectW(
    attributes: ?*windows.SECURITY_ATTRIBUTES,
    name: ?windows.LPCWSTR,
) callconv(.winapi) ?windows.HANDLE;

//
// Windows' AssignProcessToJobObject, declared here for `contain_git`: puts git in its job object,
// so the processes git starts join it too.
//
extern "kernel32" fn AssignProcessToJobObject(
    job: windows.HANDLE,
    process: windows.HANDLE,
) callconv(.winapi) windows.BOOL;

//
// Windows' TerminateJobObject, declared here for `stop_git`: ends every process in git's job
// object when the task is cancelled.
//
extern "kernel32" fn TerminateJobObject(
    job: windows.HANDLE,
    exit_code: windows.UINT,
) callconv(.winapi) windows.BOOL;

//
// The name of git's program file: `git` with the ending the system gives programs, so it is
// `git.exe` on Windows and `git` on Linux and macOS.
//
pub const git_program_name = "git" ++ builtin.target.exeFileExt();

//
// Looks for git's program in each directory of the PATH value in turn, as a shell does, and
// returns the path of the first one Graft may run, allocated with the arena, or null when no
// directory holds one. `start_git` starts git by that path. A directory that is missing, is not a
// directory or does not let Graft run git from it is passed over, as a shell passes over it. Any
// other error reading a directory is returned, because it is a fault of the file system.
//
pub fn git_program_path(
    io: std.Io,
    arena: std.mem.Allocator,
    path_value: []const u8,
) !?[]const u8 {
    var directories = std.mem.tokenizeScalar(u8, path_value, std.fs.path.delimiter);
    while (directories.next()) |directory| {
        assert(directory.len > 0);
        const candidate = try std.fs.path.join(arena, &.{
            directory,
            git_program_name,
        });
        assert(std.mem.endsWith(u8, candidate, git_program_name));
        if (try is_runnable_file(io, candidate)) {
            return candidate;
        }
    }
    return null;
}

//
// Checks whether the file at the path exists and Graft may run it, for `git_program_path`. A
// missing file and a file Graft may not run are both a no, so the search moves on to the next
// directory. Any other error is returned.
//
fn is_runnable_file(io: std.Io, path: []const u8) !bool {
    assert(path.len > 0);

    std.Io.Dir.cwd().access(io, path, .{
        .follow_symlinks = true,
        .read = false,
        .write = false,
        .execute = true,
    }) catch |err| {
        switch (err) {
            error.FileNotFound, error.AccessDenied, error.PermissionDenied => {
                return false;
            },
            else => {
                return err;
            },
        }
    };
    return true;
}
