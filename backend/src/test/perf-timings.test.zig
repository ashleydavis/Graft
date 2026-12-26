//
// Tests the backend's performance timings: starts a backend of an app whose tasks and messages are
// wrapped by the timings, with the Git interface mocked, and checks the records the backend sends
// the frontend. A task that runs two mocked git commands records a git time equal to the sum of the
// durations the mock sends with their events and its run time, a message records its run time and a
// git time of zero, a task whose git event holds no duration records its run time and a git time of
// zero without failing, a task cancelled before it starts records nothing, a message that fails is
// still recorded, the events the timings cannot read are logged without failing the message, and
// outside test mode neither a task nor a message records anything.
//
// The scenarios run in one test block, in order, because the module's state (the test mode reading
// and the records) is process-wide and Zig runs tests in parallel, so two blocks at once would set
// the reading one block needs while the other runs. Each scenario starts its own backend, notes
// test mode with the address query as the frontend does, and stops the backend before the next
// starts.
//

const std = @import("std");
const ziggy = @import("ziggy");
const commits_task = @import("../lib/commits-task.zig");
const git_interface = @import("../lib/git-interface.zig");
const perf_timings = @import("../lib/perf-timings.zig");
const test_mode_query = @import("../lib/test-mode-query.zig");
const git_mock = @import("git-mock.zig");
const test_environment = @import("test-environment.zig");

const assert = std.debug.assert;
const FakeNativeApp = ziggy.fake_native_app.FakeNativeApp;
const HandlerServices = ziggy.core.HandlerServices;
const TaskContext = ziggy.task_runner.TaskContext;
const TaskServices = ziggy.task_runner.TaskServices;
const Timers = ziggy.timers.Timers;

//
// The Io the tests run on. It is named test_io rather than io because the handler functions below
// take their worker's or the main thread's Io as a parameter named io, and a parameter may not
// shadow a declaration in the file.
//
const test_io = std.testing.io;

//
// The hash of the one commit the mocked commands return.
//
const commit_hash = "1111111111111111111111111111111111111111";

//
// What `git log -z` writes for a repo of one commit.
//
const one_commit_output = commit_hash ++ "\x1f\x1fHEAD -> main\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "Ada Author\x1fada@example.com\x1f2026-01-01T00:00:00+00:00\x1f" ++
    "The first commit\x1f\x00";

//
// The format argument the `log` wrapper passes.
//
const format_arg = "--format=%H%x1f%P%x1f%D%x1f%an%x1f%ae%x1f%aI%x1f%cn%x1f%ce%x1f%cI%x1f%s%x1f%b";

//
// The durations the mocked commands send with their events, in whole milliseconds, and the sum the
// record of a task that runs both must hold.
//
const branch_refs_duration_ms = 7;
const log_duration_ms = 11;
const both_durations_ms = branch_refs_duration_ms + log_duration_ms;

//
// The mocked `git for-each-ref` the commits task runs for a page of visible branches, sending its
// duration with the event.
//
const branch_refs_call: git_mock.MockGitOptions = .{
    .expected_args = &.{
        "-C",
        "/repo",
        "for-each-ref",
        "--sort=refname",
        "--format=%(refname) %(symref)",
        "refs/heads/",
        "refs/remotes/",
    },
    .expected_shown_args = &.{
        "for-each-ref",
        "--sort=refname",
        "--format=%(refname) %(symref)",
        "refs/heads/",
        "refs/remotes/",
    },
    .exit_code = 0,
    .stdout = "refs/heads/main \n",
    .stderr = "",
    .start_error = null,
    .command_event_duration_ms = branch_refs_duration_ms,
};

//
// The mocked `git log` the commits task runs for the page, sending its duration with the event.
//
const log_call: git_mock.MockGitOptions = .{
    .expected_args = &.{
        "-C",
        "/repo",
        "log",
        "-z",
        "--no-show-signature",
        "--max-count=50",
        format_arg,
        "refs/heads/main",
        "--",
    },
    .expected_shown_args = &.{
        "log",
        "--no-show-signature",
        "--max-count=50",
        "refs/heads/main",
        "--",
    },
    .exit_code = 0,
    .stdout = one_commit_output,
    .stderr = "",
    .start_error = null,
    .command_event_duration_ms = log_duration_ms,
};

//
// The commits task's mock: the two commands a page of one visible branch runs, each sending its
// duration.
//
const commits_mock = git_mock.mock_git_calls(&.{ branch_refs_call, log_call });

//
// A message handler that returns at once, for the message timing scenario: its run time is what
// the record holds.
//
const PingRequest = struct {};

fn ping_message_handler(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    payload: PingRequest,
) ![]const u8 {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    _ = payload;
    return "pong";
}

//
// A message handler that fails, for the failure path of the message timing: the wrapper sends the
// record whether the handler succeeded or failed, because a message that ran and then failed still
// ran.
//
fn failing_message_handler(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    payload: PingRequest,
) ![]const u8 {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    _ = payload;
    return error.Failed;
}

//
// A message handler that exercises the timings' fault paths and the freeing of kept records, by
// calling the hooks directly: the event whose JSON cannot be read cannot come through the task
// pipeline, because a task's event is serialised into readable JSON on its way. The handler keeps
// a record for a task that will never end, frees the records and then calls on_task_end for the
// freed task's record, which must have gone: a record still kept would send a backend-timing event
// the test fails on.
//
fn faults_message_handler(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    payload: PingRequest,
) ![]const u8 {
    _ = payload;
    perf_timings.on_task_event(services, timers, io, allocator, .{
        .task_id = "fault-parse",
        .task_type = "fault",
        .source = "fault",
        .event_json = "not json",
    });
    perf_timings.on_task_event(services, timers, io, allocator, .{
        .task_id = "fault-type",
        .task_type = "fault",
        .source = "fault",
        .event_json = "{\"noType\":1}",
    });
    perf_timings.on_task_event(services, timers, io, allocator, .{
        .task_id = "fault-negative",
        .task_type = "fault",
        .source = "fault",
        .event_json = "{\"type\":\"git-command\",\"durationMs\":-3}",
    });
    perf_timings.on_task_event(services, timers, io, allocator, .{
        .task_id = "leftover",
        .task_type = "leftover-task",
        .source = "leftover",
        .event_json = "{\"type\":\"backend-run\",\"runMs\":5}",
    });
    perf_timings.free_task_records();
    perf_timings.on_task_end(services, timers, io, allocator, .{
        .task_id = "leftover",
        .task_type = "leftover-task",
        .source = "leftover",
        .input_json = "{}",
        .status = .succeeded,
        .error_message = null,
        .result_json = null,
        .started = true,
    });
    return "done";
}

//
// A task that sends the frontend a started event and then holds its worker until its source is
// cancelled. The test queues one as the occupier, waits for its started event so the worker is
// known to be busy, queues another behind it, and cancels the second before it starts.
//
fn waiter_task_handler(
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: std.json.Value,
) !void {
    _ = context;
    _ = payload;
    try services.sendEvent(io, allocator, .{
        .type = "waiter-started",
    });
    services.waitUntilCancelled(io, allocator, timers);
}

//
// A task that sends a `git-command` event with no duration, as a fault of the code that sent it:
// the timings log it and keep the task's run time and a git time of zero.
//
fn bad_git_task_handler(
    services: TaskServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    context: TaskContext,
    payload: std.json.Value,
) !void {
    _ = timers;
    _ = context;
    _ = payload;
    try services.sendEvent(io, allocator, .{
        .type = "git-command",
    });
}

//
// Starts the backend's timing state and the records afresh, as the app's on_create does, so each
// backend of the tests starts with neither the test mode reading nor the records of the last.
//
fn on_create(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    arguments: []const []const u8,
) anyerror!void {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    _ = arguments;
    perf_timings.start_backend();
}

//
// Frees whatever the timings still kept once every task has stopped, as the app's on_destroy does.
//
fn on_destroy(
    services: HandlerServices,
    timers: Timers,
    io: std.Io,
    allocator: std.mem.Allocator,
    phase: ziggy.core.DestroyPhase,
) void {
    _ = services;
    _ = timers;
    _ = io;
    _ = allocator;
    if (phase == .after_tasks_stopped) {
        perf_timings.free_task_records();
    }
}

//
// Declares a backend whose messages and tasks are wrapped by the performance timings, as Graft's
// app declares them, with the commits task run with `run_git`.
//
fn declare_app(comptime run_git: git_interface.RunGit) ziggy.core.RegisteredApp {
    return ziggy.core.App(.{
        .messages = perf_timings.timed_messages(.{
            .ping = ping_message_handler,
            .faults = faults_message_handler,
            .failing = failing_message_handler,
        }),
        .tasks = perf_timings.timed_tasks(.{
            .commits = commits_task.commits_task_handler(run_git),
            .occupier = waiter_task_handler,
            .victim = waiter_task_handler,
            .bad_git = bad_git_task_handler,
        }),
        .menu = &.{},
        .ui_files = &.{},
        .ui_query = test_mode_query.test_mode_query,
        .on_task_end = perf_timings.on_task_end,
        .on_task_event = perf_timings.on_task_event,
        .on_create = on_create,
        .on_destroy = on_destroy,
    });
}

//
// The fields of a backend-timing record the test checks.
//
const TimingCheck = struct {
    //
    // What was timed: a task or a message.
    //
    kind: []const u8,

    //
    // The task type or the message's name.
    //
    name: []const u8,

    //
    // How long the handler ran, in whole milliseconds.
    //
    run_ms: u64,

    //
    // The total time the `git` commands ran, in whole milliseconds.
    //
    git_ms: u64,
};

//
// Returns the fields of the first backend-timing record in the messages whose name is `name`, or
// null when no record of that name has arrived. The record is the data of an app event the main
// thread sent, and a record with no run time or git time fails the test, because the main thread
// sends none without both.
//
fn find_backend_timing(
    native_app: *FakeNativeApp,
    name: []const u8,
) !?TimingCheck {
    const count = native_app.count(test_io, std.testing.allocator);
    var index: usize = 0;
    while (index < count) : (index += 1) {
        const message = try native_app.messageAt(test_io, std.testing.allocator, index);
        defer std.testing.allocator.free(message);
        if (std.mem.indexOf(u8, message, "\"type\":\"backend-timing\"") == null) {
            continue;
        }
        var parsed = try std.json.parseFromSlice(
            std.json.Value,
            std.testing.allocator,
            message,
            .{},
        );
        defer parsed.deinit();
        const data = parsed.value.object.get("data") orelse continue;
        if (data != .object) {
            continue;
        }
        const record_name = ziggy.json.getString(data, "name") orelse continue;
        if (!std.mem.eql(u8, record_name, name)) {
            continue;
        }
        const kind = ziggy.json.getString(data, "kind") orelse return error.NoKind;
        const run_ms = ziggy.json.getInteger(data, "runMs") orelse return error.NoRunTime;
        const git_ms = ziggy.json.getInteger(data, "gitMs") orelse return error.NoGitTime;
        assert(run_ms >= 0);
        assert(git_ms >= 0);
        return .{
            .kind = kind,
            .name = record_name,
            .run_ms = @intCast(run_ms),
            .git_ms = @intCast(git_ms),
        };
    }
    return null;
}

//
// Counts the backend-timing records in the messages.
//
fn count_backend_timings(native_app: *FakeNativeApp) !usize {
    const count = native_app.count(test_io, std.testing.allocator);
    var records: usize = 0;
    var index: usize = 0;
    while (index < count) : (index += 1) {
        const message = try native_app.messageAt(test_io, std.testing.allocator, index);
        defer std.testing.allocator.free(message);
        if (std.mem.indexOf(u8, message, "\"type\":\"backend-timing\"") != null) {
            records += 1;
        }
    }
    return records;
}

test "the timings record run and git times for each message and task, and none outside test mode" {
    //
    // A task that runs two git commands records the sum of their durations and its run time.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        //
        // The address query notes test mode with the timings, as the frontend's query does as it
        // loads.
        //
        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        //
        // The commits task for a page of one visible branch reads the branches with git
        // for-each-ref and then the page with git log, each mocked command sending its
        // duration.
        //
        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"t1\"," ++
                "\"taskType\":\"commits\",\"source\":\"commits\",\"data\":" ++
                "{\"repoPath\":\"/repo\",\"pageSize\":50,\"refNames\":[\"refs/heads/main\"]}}}",
        );

        //
        // The task's wrapper sends its run time to the main thread as the task's event, and the
        // frontend receives it too.
        //
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"type\":\"backend-run\"",
        );

        //
        // The record the main thread sends when the task ends holds the task type, the run time
        // and the git time, the sum of the two durations.
        //
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"type\":\"backend-timing\"",
        );
        const timing = (try find_backend_timing(&native_app, "commits")).?;
        try std.testing.expectEqualStrings("task", timing.kind);
        try std.testing.expectEqualStrings("commits", timing.name);
        try std.testing.expect(timing.run_ms >= 0);
        try std.testing.expectEqual(@as(u64, both_durations_ms), timing.git_ms);
    }

    //
    // A message records its run time and a git time of zero.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"app\",\"name\":\"ping\",\"data\":{},\"id\":1}",
        );
        try native_app.expectMessageContaining(test_io, std.testing.allocator, "pong");
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"type\":\"backend-timing\"",
        );
        const timing = (try find_backend_timing(&native_app, "ping")).?;
        try std.testing.expectEqualStrings("message", timing.kind);
        try std.testing.expectEqualStrings("ping", timing.name);
        try std.testing.expect(timing.run_ms >= 0);
        try std.testing.expectEqual(@as(u64, 0), timing.git_ms);
    }

    //
    // A task whose git event holds no duration records its run time and a git time of zero,
    // without the fault failing the task.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"t2\"," ++
                "\"taskType\":\"bad_git\",\"source\":\"bad-git\",\"data\":null}}",
        );
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"status\":\"succeeded\"",
        );
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"type\":\"backend-timing\"",
        );
        const timing = (try find_backend_timing(&native_app, "bad_git")).?;
        try std.testing.expectEqualStrings("task", timing.kind);
        try std.testing.expect(timing.run_ms >= 0);
        try std.testing.expectEqual(@as(u64, 0), timing.git_ms);
    }

    //
    // A task cancelled before it starts records nothing, and the task that ran records itself.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        //
        // One worker, so the task queued behind the occupier waits in the queue.
        //
        var config = native_app.config(1, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"occupier\"," ++
                "\"taskType\":\"occupier\",\"source\":\"occupier\",\"data\":null}}",
        );

        //
        // The occupier's started event proves the worker is busy with it, so the task queued
        // behind it waits in the queue and is cancelled before it starts.
        //
        try native_app.expectMessageContaining(test_io, std.testing.allocator, "waiter-started");

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"victim\"," ++
                "\"taskType\":\"victim\",\"source\":\"victim\",\"data\":null}}",
        );
        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"cancel-tasks\",\"data\":\"victim\"}",
        );
        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"cancel-tasks\",\"data\":\"occupier\"}",
        );

        //
        // The occupier runs until its own cancel, then records itself; the victim never started
        // and has no record.
        //
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"name\":\"occupier\"",
        );
        try std.testing.expect((try find_backend_timing(&native_app, "occupier")) != null);
        try std.testing.expect((try find_backend_timing(&native_app, "victim")) == null);
        try std.testing.expectEqual(@as(usize, 1), try count_backend_timings(&native_app));
    }

    //
    // Outside test mode, neither a task nor a message records anything, though the task still runs
    // its git commands and sends their events.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = false;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"system\",\"name\":\"add-task\",\"data\":{\"taskId\":\"t3\"," ++
                "\"taskType\":\"commits\",\"source\":\"commits\",\"data\":" ++
                "{\"repoPath\":\"/repo\",\"pageSize\":50,\"refNames\":[\"refs/heads/main\"]}}}",
        );
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"status\":\"succeeded\"",
        );
        try native_app.handled(test_io, std.testing.allocator);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"app\",\"name\":\"ping\",\"data\":{},\"id\":1}",
        );
        try native_app.expectMessageContaining(test_io, std.testing.allocator, "pong");
        try native_app.handled(test_io, std.testing.allocator);

        try std.testing.expectEqual(
            @as(usize, 0),
            native_app.countContaining(
                test_io,
                std.testing.allocator,
                "\"type\":\"backend-timing\"",
            ),
        );
    }

    //
    // The events the timings cannot read are logged without failing the message: an event whose
    // JSON cannot be read, an event with no type and a git event with a negative duration each log
    // their fault, and the record kept for a task that will never end is freed, so asking
    // on_task_end for it sends no event. The message itself is still recorded.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"app\",\"name\":\"faults\",\"data\":{},\"id\":1}",
        );
        try native_app.expectMessageContaining(test_io, std.testing.allocator, "done");
        try native_app.handled(test_io, std.testing.allocator);

        //
        // The freed task's record sent no event, and the one record that arrived is the message's
        // own.
        //
        try std.testing.expect((try find_backend_timing(&native_app, "leftover-task")) == null);
        const timing = (try find_backend_timing(&native_app, "faults")).?;
        try std.testing.expectEqualStrings("message", timing.kind);
        try std.testing.expectEqualStrings("faults", timing.name);
        try std.testing.expect(timing.run_ms >= 0);
        try std.testing.expectEqual(@as(u64, 0), timing.git_ms);
        try std.testing.expectEqual(@as(usize, 1), try count_backend_timings(&native_app));
    }

    //
    // A message that fails is still recorded, with its run time and a git time of zero, and the
    // frontend gets the error response.
    //
    {
        var native_app: FakeNativeApp = undefined;
        native_app.init();
        const directories = try test_environment.useTestEnvironment(
            std.testing.allocator,
            native_app.data_tmp,
        );
        defer test_environment.freeTestEnvironment(std.testing.allocator, directories);
        defer native_app.deinit(test_io, std.testing.allocator);

        var config = native_app.config(2, 2);
        config.test_mode = true;
        try native_app.start(test_io, std.testing.allocator, config, declare_app(commits_mock));
        defer native_app.stop(test_io, std.testing.allocator);

        const query = try native_app.uiQuery(std.testing.allocator);
        defer std.testing.allocator.free(query);
        try std.testing.expectEqualStrings("testMode=1", query);

        try native_app.send(
            test_io,
            std.testing.allocator,
            "{\"kind\":\"app\",\"name\":\"failing\",\"data\":{},\"id\":1}",
        );
        try native_app.expectMessageContaining(
            test_io,
            std.testing.allocator,
            "\"ok\":false",
        );
        try native_app.handled(test_io, std.testing.allocator);

        const timing = (try find_backend_timing(&native_app, "failing")).?;
        try std.testing.expectEqualStrings("message", timing.kind);
        try std.testing.expectEqualStrings("failing", timing.name);
        try std.testing.expect(timing.run_ms >= 0);
        try std.testing.expectEqual(@as(u64, 0), timing.git_ms);
    }
}