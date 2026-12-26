//
// The backend's performance timings: in test mode, how long each message and each task ran and how
// long its `git` commands ran, sent to the frontend so the performance tests read them beside the
// frontend's marks through the perf-marks command. A task's run time is measured by the wrapper
// around its handler and sent to the main thread as the task's event, and the time in `git` is the
// sum of the durations `run_git` already sends with each command, which the main thread adds up as
// the task sends them. The main thread turns the two into one record when the task ends and sends
// it to the frontend as an event of the app's own. Outside test mode the main thread keeps no
// records and sends no record.
//
// Ziggy gives no way to read when a message or a task was queued, so the time a message or a task
// waited in the queue is not recorded: the worker pool keeps no reading of the queue's arrival and
// sends the task none (Ziggy's docs/user-guide/tasks.md describes the queue and names no way to
// read the wait). Recording it would need a change to Ziggy, which stays on its release tag.
//
// Threads share no state and use no locks. The worker measures and sends; the main thread keeps the
// records and sends the record to the frontend. The main thread's state below is read and changed
// only on the main thread, by the hooks Ziggy calls there and the message handlers it runs.
//

const std = @import("std");
const ziggy = @import("ziggy");
const git_interface = @import("git-interface.zig");

const assert = std.debug.assert;
const HandlerServices = ziggy.core.HandlerServices;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskEnd = ziggy.types.TaskEnd;
const TaskSentEvent = ziggy.types.TaskSentEvent;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// Whether the app was started with --remote-control, which the frontend's address query reports and
// nothing else does: Ziggy gives the app's own code no other reading of test mode, and the native
// app takes --remote-control out of the command line before on_create sees it. It is a global
// because only the main thread reads it and Ziggy passes the hooks no state of the app's own, as
// startup-repo.zig keeps the startup repo the same way. Only set_test_mode writes it, and only on
// the main thread, from the address query the frontend makes as it loads, before any message or
// task runs.
//
var test_mode = false;

//
// What the main thread has kept of a task that has started and not ended yet: how long its handler
// ran, or null when its run-time event has not arrived, and the sum of the durations of the `git`
// commands it has run. The task type names the record when it ends, which TaskEnd carries.
//
const TaskRecord = struct {
    //
    // How long the task's handler ran, in whole milliseconds, or null when the task has sent no
    // run-time event.
    //
    run_ms: ?u64,

    //
    // The sum of the durations `run_git` sent for the commands the task ran, in whole milliseconds.
    //
    git_ms: u64,
};

//
// The records of the tasks that have started and not ended yet, by task id. It is a global because
// the main thread's state has to live somewhere between the hooks Ziggy calls, as startup-repo.zig
// keeps its path the same way. Only the main thread reads and changes it, in on_task_event,
// on_task_end, start_backend and free_task_records. Its keys and its entries are allocated with the
// global allocator, because the allocator a hook is given is freed when the hook returns and the
// map outlives every hook call, as startup-repo.zig allocates its path with the global allocator
// for the same reason.
//
var task_records: std.StringHashMapUnmanaged(TaskRecord) = .empty;

//
// Notes whether the app runs in test mode, which the frontend's address query reports as it loads.
// Called on the main thread, before any message or task runs, so the message wrapper and the task
// hooks read the reading taken.
//
pub fn set_test_mode(enabled: bool) void {
    test_mode = enabled;
}

//
// Starts the backend's timing state afresh: not in test mode and no records kept. The app's
// on_create calls it, so a backend created after another in the same process, as the tests create
// them, starts with neither. It runs on the main thread.
//
pub fn start_backend() void {
    test_mode = false;
    free_task_records();
}

//
// Frees every record still kept and empties them, so the next backend in the same process starts
// with none. A task's record is freed when the task ends; this frees whatever a stop left, because
// the main thread does not drain the pool's notices while it stops. It is safe to call with none
// kept, and the app's on_destroy calls it once every task has stopped.
//
pub fn free_task_records() void {
    var iterator = task_records.iterator();
    while (iterator.next()) |entry| {
        std.heap.smp_allocator.free(entry.key_ptr.*);
    }
    task_records.clearAndFree(std.heap.smp_allocator);
}

//
// Keeps the timings a task's events carry, in test mode only. A `git` command's event adds its
// duration to the task's record, and the run-time event the task's wrapper sends sets the record's
// run time. The task's id comes with the event, and the record is sent to the frontend when the
// task ends (see on_task_end). An event that cannot be read is logged, because the events are the
// backend's own and one that cannot be read is a fault of the code that sent it. Running out of
// memory keeping a record panics, because the hook cannot return an error and out of memory is
// fatal in the backend's own paths, as Ziggy's core shows in its panics for the same cause.
//
pub fn on_task_event(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    sent: TaskSentEvent,
) void {
    _ = timers;
    _ = io;
    assert(sent.task_id.len > 0);
    if (!test_mode) {
        return;
    }
    var parsed = std.json.parseFromSlice(
        std.json.Value,
        allocator,
        sent.event_json,
        .{},
    ) catch |err| {
        services.log.exception("A task sent an event the backend's timings could not read", err);
        return;
    };
    defer parsed.deinit();
    const event = parsed.value;
    const event_type = ziggy.json.getString(event, "type") orelse {
        services.log.exception(
            "A task sent an event with no type to the backend's timings",
            error.MissingType,
        );
        return;
    };
    const is_git_command = std.mem.eql(u8, event_type, "git-command");
    const is_backend_run = std.mem.eql(u8, event_type, "backend-run");
    if (!is_git_command and !is_backend_run) {
        return;
    }
    const record = task_record(sent.task_id) catch @panic("out of memory keeping a record");
    if (is_git_command) {
        add_git_duration(services, record, event);
    } else {
        set_run_time(services, record, event);
    }
}

//
// Adds the duration of one `git` command's event to the task's record the caller kept. An event
// with no duration the timings can read is logged, because run_git always sends the duration it
// measured.
//
fn add_git_duration(
    services: HandlerServices,
    record: *TaskRecord,
    event: std.json.Value,
) void {
    const duration = whole_milliseconds("durationMs", services, event) orelse return;
    record.git_ms += duration;
}

//
// Sets the task's record's run time from the run-time event the task's wrapper sent. A task runs
// its handler once, so the event sets the run time rather than adding to it. An event with no run
// time the timings can read is logged, because the wrapper always sends the time it measured.
//
fn set_run_time(
    services: HandlerServices,
    record: *TaskRecord,
    event: std.json.Value,
) void {
    const run_ms = whole_milliseconds("runMs", services, event) orelse return;
    record.run_ms = run_ms;
}

//
// Returns the task's record, making it when the task id names no record yet, or an error when the
// record could not be kept. The key and the entry are allocated with the global allocator, because
// the map outlives the hook's own allocator (see task_records), and out of memory there is fatal,
// which the caller turns into a panic. The getPtr above and the single main thread make
// found_existing impossible, and the assert enforces it.
//
fn task_record(task_id: []const u8) !*TaskRecord {
    if (task_records.getPtr(task_id)) |record| {
        return record;
    }
    const key = try std.heap.smp_allocator.dupe(u8, task_id);
    const found = try task_records.getOrPut(std.heap.smp_allocator, key);
    assert(!found.found_existing);
    found.value_ptr.* = .{
        .run_ms = null,
        .git_ms = 0,
    };
    return found.value_ptr;
}

//
// Reads a whole-milliseconds field of a task's event, or null after logging why it could not be
// read. The field's name is comptime, so the log line names it. A negative reading is logged too,
// because a duration or a run time is never negative.
//
fn whole_milliseconds(
    comptime field: []const u8,
    services: HandlerServices,
    event: std.json.Value,
) ?u64 {
    const value = ziggy.json.getInteger(event, field) orelse {
        services.log.exception(
            "A task's event has no " ++ field ++ " the backend's timings can read",
            error.MissingField,
        );
        return null;
    };
    if (value < 0) {
        services.log.exception(
            "A task's event has a " ++ field ++ " that is negative",
            error.NegativeField,
        );
        return null;
    }
    return @intCast(value);
}

//
// Sends the frontend the task's timing record, in test mode only, and frees the record. A task
// that never started ran nothing and has no record. A task whose run-time event never arrived has
// no measured run time to report, so its record is freed without being sent: the run-time event
// fails only when the task's own event could not be sent, which failed the task too. The record's
// name is the task type TaskEnd carries. Running out of memory building or sending the record
// panics, because the hook cannot return an error and the send fails only on out of memory.
//
pub fn on_task_end(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    end: TaskEnd,
) void {
    _ = timers;
    if (!test_mode) {
        return;
    }
    if (!end.started) {
        return;
    }
    assert(end.task_id.len > 0);
    assert(end.task_type.len > 0);
    const removed = task_records.fetchRemove(end.task_id) orelse return;
    defer std.heap.smp_allocator.free(removed.key);
    const record = removed.value;
    const run_ms = record.run_ms orelse return;
    const timing = MessageTimingEvent{
        .kind = "task",
        .name = end.task_type,
        .runMs = run_ms,
        .gitMs = record.git_ms,
    };
    const event = ziggy.json.stringify(allocator, timing) catch @panic("no memory for a record");

    defer allocator.free(event);

    services.sendEvent(io, allocator, event) catch @panic("out of memory sending a record");
}

//
// The run-time event a task's wrapper sends to the main thread once the task's handler has run,
// with how long it ran. The main thread's on_task_event hook keeps it with the task's `git` time,
// and the frontend leaves the event alone: it is the backend's own measure between the worker and
// the main thread.
//
const BackendRunEvent = struct {
    //
    // What the event is, so the main thread picks it out from the other events a task sends.
    //
    type: []const u8 = "backend-run",

    //
    // How long the task's handler ran, in whole milliseconds.
    //
    runMs: u64,
};

//
// Sends the run-time event with the time measured, whether the handler succeeded or failed, because
// a task that ran and then failed still ran. The wrapper's return type is the handler's own, so a
// send that fails cannot fail the task through it: the task's real work is done, and a performance
// measure that could not be sent is logged, not a failure of the task.
//
fn send_backend_run_event(
    services: TaskServices,
    io: std.Io,
    allocator: std.mem.Allocator,
    run_ms: u64,
) void {
    services.sendEvent(io, allocator, BackendRunEvent{
        .runMs = run_ms,
    }) catch |err| {
        services.log.exception("The backend's timings could not send a task's run time", err);
    };
}

//
// The record the main thread sends the frontend for a message or a task, as an event of the app's
// own.
//
const MessageTimingEvent = struct {
    //
    // What the event is, so the frontend picks it out from the app's other events.
    //
    type: []const u8 = "backend-timing",

    //
    // What was timed: a message, the default, or a task, which on_task_end sets.
    //
    kind: []const u8 = "message",

    //
    // The message's name or the task's type.
    //
    name: []const u8,

    //
    // How long the handler ran, in whole milliseconds.
    //
    runMs: u64,

    //
    // The total time the `git` commands ran. A message handler cannot run `git`, because the Git
    // interface function takes the task's services and a message handler is given the main
    // thread's, so a message's record always holds zero.
    //
    gitMs: u64 = 0,
};

//
// Sends the frontend a message's timing record, with the text built by the allocator given.
// Running out of memory building or sending the record panics, because the wrapper's return type
// is the handler's own and cannot carry the failure, and out of memory is fatal in the backend's
// own paths.
//
fn send_message_timing(
    services: HandlerServices,
    io: std.Io,
    allocator: std.mem.Allocator,
    name: []const u8,
    run_ms: u64,
) void {
    const timing = MessageTimingEvent{
        .name = name,
        .runMs = run_ms,
    };
    const event = ziggy.json.stringify(allocator, timing) catch @panic("no memory for a record");

    defer allocator.free(event);

    services.sendEvent(io, allocator, event) catch @panic("out of memory sending a record");
}

//
// Works out the whole milliseconds from the start reading to now, with the same clock `run_git`
// times each `git` command with, which never jumps when the system time is changed.
//
fn elapsed_ms(started: std.Io.Timestamp, io: std.Io) u64 {
    return git_interface.elapsed_milliseconds(.{
        .start = started,
        .end = std.Io.Clock.awake.now(io),
    });
}

//
// Returns the type of the task handler that `timed_task_handler` makes from `handler`: the
// handler's own type, so Ziggy's task table treats the wrapper exactly as it treats the handler it
// replaces. This matters because Ziggy takes a handler whose type is its own raw task handler type
// (a `std.json.Value` payload and an `anyerror!?[]const u8` result) as already turned into JSON
// text and serialises nothing; a wrapper that widened the result to `anyerror` would have that
// type for such a handler and its result would reach the frontend unserialised. Keeping the
// handler's type, with its own error set, avoids that. A handler that is not a function, or that
// takes parameters other than these, fails the build here, and the error names the parameters a
// task handler takes.
//
pub fn TimedTaskHandlerType(comptime handler: anytype) type {
    const Handler = @TypeOf(handler);
    if (@typeInfo(Handler) != .@"fn") {
        @compileError("ziggy: the task handler timed by perf_timings is not a function.");
    }
    const info = @typeInfo(Handler).@"fn";
    if (info.params.len != 6 or
        info.params[0].type != TaskServices or
        info.params[1].type != Timers or
        info.params[2].type != std.Io or
        info.params[3].type != std.mem.Allocator or
        info.params[4].type != TaskContext or
        info.params[5].type == null or
        info.return_type == null)
    {
        @compileError("ziggy: the task handler timed by perf_timings has the wrong parameters. " ++
            "A task handler is fn (services: ziggy.task_runner.TaskServices, " ++
            "timers: ziggy.timers.Timers, io: std.Io, " ++
            "allocator: std.mem.Allocator, " ++
            "context: ziggy.task_runner.TaskContext, payload: YourPayload) " ++
            "anyerror!YourResult.");
    }
    return Handler;
}

//
// Makes the task handler that measures how long `handler` runs and sends the main thread the
// run-time event, so every task type the app registers is timed from the one place app.zig wraps
// them. The wrapper has the handler's own type, so Ziggy serialises its result as it serialises
// the handler's. Ziggy passes a task handler only its standard arguments, so the handler's payload
// and result are taken from its type and passed through unchanged. The measurement runs on the
// task's worker, which knows no test mode, so the event is sent whatever the mode: it is a message
// between threads, as `run_git` sends each command's event in every mode, and only the main
// thread's recording is held to test mode.
//
pub fn timed_task_handler(comptime handler: anytype) TimedTaskHandlerType(handler) {
    const info = @typeInfo(@TypeOf(handler)).@"fn";
    const Payload = info.params[5].type.?;
    const Return = info.return_type.?;
    const returns_error = @typeInfo(Return) == .error_union;
    return struct {
        //
        // Runs the handler between two readings of the awake clock and sends the main thread how
        // long it ran, whether it succeeded or failed. The return type is the handler's own, so a
        // run-time event that cannot be sent is logged inside send_backend_run_event rather than
        // failing the task through a return type that cannot carry the send's errors.
        //
        fn timed_run(
            services: TaskServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            context: TaskContext,
            payload: Payload,
        ) Return {
            const started = std.Io.Clock.awake.now(io);
            if (returns_error) {
                const result = handler(
                    services,
                    timers,
                    io,
                    allocator,
                    context,
                    payload,
                ) catch |err| {
                    send_backend_run_event(services, io, allocator, elapsed_ms(started, io));
                    return err;
                };
                send_backend_run_event(services, io, allocator, elapsed_ms(started, io));
                return result;
            }
            const result = handler(services, timers, io, allocator, context, payload);
            send_backend_run_event(services, io, allocator, elapsed_ms(started, io));
            return result;
        }
    }.timed_run;
}

//
// Returns the type of the message handler that `timed_message_handler` makes from `handler`: the
// handler's own type, the five standard arguments and the handler's own result, so Ziggy wraps it
// as it wraps the handler it replaces. A handler that is not a function, or that takes parameters
// other than these, fails the build here, and the error names the parameters a message handler
// takes.
//
pub fn TimedMessageHandlerType(comptime handler: anytype) type {
    const Handler = @TypeOf(handler);
    if (@typeInfo(Handler) != .@"fn") {
        @compileError("ziggy: the message handler timed by perf_timings is not a function.");
    }
    const info = @typeInfo(Handler).@"fn";
    if (info.params.len != 5 or
        info.params[0].type != HandlerServices or
        info.params[1].type != Timers or
        info.params[2].type != std.Io or
        info.params[3].type != std.mem.Allocator or
        info.params[4].type == null or
        info.return_type == null)
    {
        @compileError("ziggy: the message handler timed by perf_timings has the wrong " ++
            "parameters. A message handler is fn (services: ziggy.core.HandlerServices, " ++
            "timers: ziggy.timers.Timers, io: std.Io, " ++
            "allocator: std.mem.Allocator, payload: YourPayload) " ++
            "anyerror!YourResult.");
    }
    return Handler;
}

//
// Makes the message handler that measures how long `handler` runs and sends the frontend the
// message's timing record, in test mode only, so every message the app registers is timed from the
// one place app.zig wraps them. The wrapper has the handler's own type, so Ziggy wraps it as it
// wraps the handler it replaces. Outside test mode the handler runs as it is, with no measurement
// and no record. A message handler runs on the main thread, which knows test mode, so the
// recording is held to it here, unlike a task's, whose worker knows none. The message's name is
// given because Ziggy passes a message handler no reading of the name its frontend sends it under.
//
pub fn timed_message_handler(
    comptime name: []const u8,
    comptime handler: anytype,
) TimedMessageHandlerType(handler) {
    const info = @typeInfo(@TypeOf(handler)).@"fn";
    const Payload = info.params[4].type.?;
    const Return = info.return_type.?;
    const returns_error = @typeInfo(Return) == .error_union;
    return struct {
        //
        // Runs the handler between two readings of the awake clock in test mode and sends the
        // frontend how long it ran, or runs it as it is outside test mode. The return type is the
        // handler's own, so the record's building and sending are handled inside
        // send_message_timing, which panics on out of memory, rather than failing the message
        // through a return type that cannot carry an error.
        //
        fn timed_run(
            services: HandlerServices,
            timers: Timers,
            io: std.Io,
            allocator: std.mem.Allocator,
            payload: Payload,
        ) Return {
            if (!test_mode) {
                return handler(services, timers, io, allocator, payload);
            }
            const started = std.Io.Clock.awake.now(io);
            if (returns_error) {
                const result = handler(services, timers, io, allocator, payload) catch |err| {
                    send_message_timing(services, io, allocator, name, elapsed_ms(started, io));
                    return err;
                };
                send_message_timing(services, io, allocator, name, elapsed_ms(started, io));
                return result;
            }
            const result = handler(services, timers, io, allocator, payload);
            send_message_timing(services, io, allocator, name, elapsed_ms(started, io));
            return result;
        }
    }.timed_run;
}

//
// Makes the struct type that holds every field of `messages` with its handler replaced by the one
// `timed_message_handler` makes of it, the field names kept, so ziggy.core.App reads it as the
// message table it is. The build fails on a field that is not a message handler, naming the
// parameters a message handler takes, so a message that cannot be timed is caught at the build.
//
pub fn TimedMessages(comptime messages: anytype) type {
    const fields = @typeInfo(@TypeOf(messages)).@"struct".fields;
    var names: [fields.len][]const u8 = undefined;
    var types: [fields.len]type = undefined;
    var attributes: [fields.len]std.builtin.Type.StructField.Attributes = undefined;
    for (fields, 0..) |field, index| {
        const value = timed_message_handler(field.name, @field(messages, field.name));
        names[index] = field.name;
        types[index] = @TypeOf(value);
        attributes[index] = .{
            .@"comptime" = true,
            .default_value_ptr = @ptrCast(&value),
        };
    }
    const final_names = names;
    const final_types = types;
    const final_attributes = attributes;
    return @Struct(.auto, null, &final_names, &final_types, &final_attributes);
}

//
// Wraps every message handler in `messages` with the one that times it, keeping the field names, so
// app.zig hands ziggy.core.App one timed table built from the features' messages.
//
pub fn timed_messages(comptime messages: anytype) TimedMessages(messages) {
    const wrapped: TimedMessages(messages) = .{};
    comptime {
        const wrapped_fields = @typeInfo(@TypeOf(wrapped)).@"struct".fields.len;
        const declared_fields = @typeInfo(@TypeOf(messages)).@"struct".fields.len;
        assert(wrapped_fields == declared_fields);
    }
    return wrapped;
}

//
// Makes the struct type that holds every field of `tasks` with its handler replaced by the one
// `timed_task_handler` makes of it, the field names kept, so ziggy.core.App reads it as the task
// table it is. The build fails on a field that is not a task handler, naming the parameters a task
// handler takes, so a task that cannot be timed is caught at the build.
//
pub fn TimedTasks(comptime tasks: anytype) type {
    const fields = @typeInfo(@TypeOf(tasks)).@"struct".fields;
    var names: [fields.len][]const u8 = undefined;
    var types: [fields.len]type = undefined;
    var attributes: [fields.len]std.builtin.Type.StructField.Attributes = undefined;
    for (fields, 0..) |field, index| {
        const value = timed_task_handler(@field(tasks, field.name));
        names[index] = field.name;
        types[index] = @TypeOf(value);
        attributes[index] = .{
            .@"comptime" = true,
            .default_value_ptr = @ptrCast(&value),
        };
    }
    const final_names = names;
    const final_types = types;
    const final_attributes = attributes;
    return @Struct(.auto, null, &final_names, &final_types, &final_attributes);
}

//
// Wraps every task handler in `tasks` with the one that times it, keeping the field names, so
// app.zig hands ziggy.core.App one timed table built from the features' tasks.
//
pub fn timed_tasks(comptime tasks: anytype) TimedTasks(tasks) {
    const wrapped: TimedTasks(tasks) = .{};
    comptime {
        const wrapped_fields = @typeInfo(@TypeOf(wrapped)).@"struct".fields.len;
        const declared_fields = @typeInfo(@TypeOf(tasks)).@"struct".fields.len;
        assert(wrapped_fields == declared_fields);
    }
    return wrapped;
}

test {
    _ = @import("../test/perf-timings.test.zig");
}