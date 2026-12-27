//
// The performance results: how a scenario's recorded timings are summed into the line appended to
// perf-tests/results.jsonl, and how the results are checked against the budgets, the last run's
// medians and the run's exit code. The performance tests run it through the entry point beside it,
// perf-tests/lib/check-results.ts.
//

//
// A new budget is 125% of a timing's first measured median, so the first run under a budget leaves
// the developer a budget with room for the machine's normal variation.
//
const PROPOSED_BUDGET_FACTOR = 1.25;

//
// A median more than this ratio above the run before it is slower than that run: the 10% warning
// margin, the same one the at-a-glance report marks a timing with.
//
const SLOWDOWN_RATIO = 1.1;

//
// How many result lines of one where, scenario and repo size the results file keeps. Every reader
// of the file needs the newest line of a group and the one before it, the at-a-glance view's last
// run and the budget check's compare against the previous same-machine line, so a handful of each
// group is enough. It is a handful rather than two because a run whose numbers look wrong is worth
// checking against the runs around it. Every run appends one line per scenario and repo size to a
// file that is committed, so capping each group is what stops the file growing open endedly.
//
const RESULT_LINES_PER_GROUP = 5;

//
// One timing recorded for one run: run 0 is the warm-up run, whose time is the cold start.
//
export interface ITimingRecord {
    run: number;
    name: string;
    ms: number;
}

//
// One timing's summary over the measured runs.
//
export interface ITimingSummary {
    medianMs: number;
    p95Ms: number;
    coldMs: number;
}

//
// One backend timing a run recorded for one message or task: which run it was, what was timed, its
// name, how long the handler ran and how long its `git` commands ran, in whole milliseconds. The
// backend records these only in test mode, so a run that recorded none has no lines for them.
//
export interface IBackendTimingRecord {
    run: number;
    kind: string;
    name: string;
    runMs: number;
    gitMs: number;
}

//
// One backend timing's median and 95th percentile (nearest rank) over the measured runs, for one of
// the handler's or the `git` commands' times.
//
export interface IBackendTimingStat {
    medianMs: number;
    p95Ms: number;
}

//
// One message name or task type's backend timings over the measured runs: the handler's run time and
// the `git` commands' time, each a median and a 95th percentile.
//
export interface IBackendTimingSummary {
    runMs: IBackendTimingStat;
    gitMs: IBackendTimingStat;
}

//
// The resources one run's Graft processes used, read from /proc on Linux.
//
export interface IResources {
    peakMemoryKb: number;
    cpuMs: number;
    fileWatchers: number;
}

//
// One line of results.jsonl. A scenario that opens no repo leaves repoSize out, and a platform
// without /proc leaves resources out, as the results format the performance tests keep requires.
// backendTimings is left out when the runs recorded no backend timing, as repoSize and resources
// are left out when they have nothing to hold.
//
export interface IResultsLine {
    time: Date;
    commit: string;
    machine: string;
    where: string;
    scenario: string;
    repoSize?: string;
    timings: Record<string, ITimingSummary>;
    backendTimings?: Record<string, IBackendTimingSummary>;
    resources?: IResources;
    idleMemoryKb?: number;

    // How many tasks blocked the UI thread for longer than 50 ms during the last run, counted
    // through the long-tasks test command. A line recorded before the field was kept has none.
    longTasks?: number;
}

//
// The outside world the command line runs on: the files it reads, the file the trim command writes
// back, the lines it prints and the environment it reads for CI and the workflow's name.
//
export interface ICliIo {
    readFile(path: string): Promise<string>;
    writeFile(path: string, text: string): Promise<void>;
    writeLine(line: string): void;
    env: Record<string, string | undefined>;
}

//
// What one results line holds, from the scenario's timings, the backend timings the runs recorded
// and the run's resources.
//
export interface IResultsLineInput {
    time: Date;
    commit: string;
    machine: string;
    where: string;
    scenario: string;
    repoSize: string;
    records: ITimingRecord[];
    backendRecords: IBackendTimingRecord[];
    runCount: number;
    resources: IResources | undefined;
    idleMemoryKb: number | undefined;

    // How many tasks blocked the UI thread for longer than 50 ms during the last run, or undefined
    // when the scenario did not read the count.
    longTasks: number | undefined;
}

//
// Sums one timing's records into its summary: the warm-up run (run 0) as the cold start, and the
// median and the 95th percentile (nearest rank) of the measured runs, sorted from the least.
//
export function summariseTimings(records: ITimingRecord[], runCount: number): ITimingSummary {
    console.assert(records.length > 0, "A timing was summarised with no records.");
    console.assert(runCount > 0, `The run count ${runCount} is not positive.`);
    const cold = records.filter(record => record.run === 0);
    console.assert(cold.length === 1, `The timing has ${cold.length} warm-up runs instead of 1.`);
    const measured = records
        .filter(record => record.run > 0)
        .map(record => record.ms)
        .sort((first, second) => first - second);
    console.assert(measured.length === runCount, `The timing has ${measured.length} measured runs instead of ${runCount}.`);
    return {
        medianMs: measured[Math.floor((runCount - 1) / 2)],
        p95Ms: measured[Math.ceil(runCount * 0.95) - 1],
        coldMs: cold[0].ms,
    };
}

//
// Sums one message name or task type's backend timing records into its summary: the median and the
// 95th percentile (nearest rank) of the handler's run time and of the `git` commands' time, over the
// measured runs (run after the warm-up), sorted from the least. The warm-up run (run 0) is left out,
// as it is from the marks' median and 95th percentile. Returns undefined when the name was recorded
// in no measured run, so the caller leaves it out of the line.
//
export function summariseBackendTimings(records: IBackendTimingRecord[]): IBackendTimingSummary | undefined {
    const measured = records.filter(record => record.run > 0);
    if (measured.length === 0) {
        return undefined;
    }
    const runMs = measured
        .map(record => record.runMs)
        .sort((first, second) => first - second);
    const gitMs = measured
        .map(record => record.gitMs)
        .sort((first, second) => first - second);
    return {
        runMs: {
            medianMs: runMs[Math.floor((runMs.length - 1) / 2)],
            p95Ms: runMs[Math.ceil(runMs.length * 0.95) - 1],
        },
        gitMs: {
            medianMs: gitMs[Math.floor((gitMs.length - 1) / 2)],
            p95Ms: gitMs[Math.ceil(gitMs.length * 0.95) - 1],
        },
    };
}

//
// Returns the name a run's results and budgets are kept under, from the environment the run has:
// the workflow's name on GitHub Actions, where every run of that workflow shares the name whatever
// runner it lands on, and the machine's id everywhere else. Returns undefined when the run has no
// name to use: on GitHub Actions with no GITHUB_WORKFLOW workflow name, or off it with no machine
// id, so the caller can report why instead of recording the run under an empty name.
//
export function resolveWhere(env: Record<string, string | undefined>, machineId: string): string | undefined {
    if (env["GITHUB_ACTIONS"] === "true") {
        const workflowName = env["GITHUB_WORKFLOW"];
        if (!workflowName) {
            return undefined;
        }
        return workflowName;
    }
    if (!machineId) {
        return undefined;
    }
    return machineId;
}

//
// Builds the results line for one scenario and repo size from its timing records and the backend
// timings the runs recorded, with the timings in the order they were first recorded, so the report
// lists them in the order a user meets them. The backend timings are left out when the runs recorded
// none, or none in a measured run.
//
export function buildResultsLine(input: IResultsLineInput): IResultsLine {
    console.assert(input.records.length > 0, "A results line was built with no timing records.");
    const names: string[] = [];
    for (const record of input.records) {
        if (!names.includes(record.name)) {
            names.push(record.name);
        }
    }
    const timings: Record<string, ITimingSummary> = {};
    for (const name of names) {
        timings[name] = summariseTimings(input.records.filter(record => record.name === name), input.runCount);
    }
    const line: IResultsLine = {
        time: input.time,
        commit: input.commit,
        machine: input.machine,
        where: input.where,
        scenario: input.scenario,
        timings: timings,
    };
    const backendNames: string[] = [];
    for (const record of input.backendRecords) {
        if (!backendNames.includes(record.name)) {
            backendNames.push(record.name);
        }
    }
    const backendTimings: Record<string, IBackendTimingSummary> = {};
    for (const name of backendNames) {
        const summary = summariseBackendTimings(input.backendRecords.filter(record => record.name === name));
        if (summary !== undefined) {
            backendTimings[name] = summary;
        }
    }
    if (Object.keys(backendTimings).length > 0) {
        line.backendTimings = backendTimings;
    }
    if (input.repoSize !== "") {
        line.repoSize = input.repoSize;
    }
    if (input.resources !== undefined) {
        line.resources = input.resources;
    }
    if (input.idleMemoryKb !== undefined) {
        line.idleMemoryKb = input.idleMemoryKb;
    }
    if (input.longTasks !== undefined) {
        line.longTasks = input.longTasks;
    }
    return line;
}

//
// Returns the budget a timing with no budget yet would get: 125% of its median, rounded up to a
// whole millisecond, for the developer to approve.
//
export function proposeBudget(medianMs: number): number {
    console.assert(medianMs >= 0, `A budget was proposed for the median ${medianMs}, which is negative.`);
    return Math.ceil(medianMs * PROPOSED_BUDGET_FACTOR);
}

//
// Returns the repo size key a results line's budget is kept under: "none" for a scenario that opens
// no repo, the size itself otherwise.
//
export function sizeKey(line: IResultsLine): string {
    console.assert(line.scenario !== "", "A results line with no scenario reached sizeKey.");
    if (line.repoSize === undefined) {
        return "none";
    }
    return line.repoSize;
}

//
// Returns the key a results line is capped under: the machine or workflow it was recorded under,
// then the scenario, then the repo size. The at-a-glance view and the budget check both read a
// group one where at a time, so each machine's and each workflow's lines are capped on their own
// and one busy machine cannot push another's history out of the file.
//
export function resultGroupKey(line: IResultsLine): string {
    console.assert(line.scenario !== "", "A results line with no scenario reached resultGroupKey.");
    return `${line.where} ${line.scenario} ${sizeKey(line)}`;
}

//
// Returns the positions in the results file's lines of the lines the cap keeps: the newest
// RESULT_LINES_PER_GROUP of each where, scenario and repo size, with no other line kept. They are
// positions: the trim command writes back the text of the lines it keeps as it read them, so
// trimming a file changes only the lines the cap drops.
//
export function keptResultLinePositions(lines: IResultsLine[]): Set<number> {
    const groups = new Map<string, number[]>();
    for (const [position, line] of lines.entries()) {
        const key = resultGroupKey(line);
        const positions = groups.get(key);
        if (positions === undefined) {
            groups.set(key, [position]);
        }
        else {
            positions.push(position);
        }
    }
    const kept = new Set<number>();
    for (const positions of groups.values()) {
        const firstKept = Math.max(0, positions.length - RESULT_LINES_PER_GROUP);
        for (const position of positions.slice(firstKept)) {
            kept.add(position);
        }
    }
    console.assert(kept.size <= lines.length, `The cap kept ${kept.size} of ${lines.length} results lines, which is more than there are.`);
    console.assert(lines.length === 0 || kept.size > 0, "The cap kept no line of a results file that holds lines.");
    return kept;
}

//
// Returns the budget a timing has for where the run was made, or undefined when it has none. The
// budgets are keyed by where (the machine's id locally, a workflow's name in CI), then by scenario,
// then by repo size ("none" for a scenario that opens no repo), then by timing, each a budget in
// milliseconds. Every level is read as a plain object and the budget as a number, so a budgets file
// holding something else at any level reads as no budget.
//
export function findBudget(budgets: Record<string, unknown>, where: string, line: IResultsLine, timing: string): number | undefined {
    console.assert(timing !== "", "A timing with no name reached findBudget.");
    const whereBudgets = budgets[where];
    if (!isObject(whereBudgets)) {
        return undefined;
    }
    const scenarioBudgets = whereBudgets[line.scenario];
    if (!isObject(scenarioBudgets)) {
        return undefined;
    }
    const sizeBudgets = scenarioBudgets[sizeKey(line)];
    if (!isObject(sizeBudgets)) {
        return undefined;
    }
    const budget = sizeBudgets[timing];
    if (typeof budget !== "number") {
        return undefined;
    }
    return budget;
}

//
// Heads a results line for a message, such as "open-repo, large repo" or "startup, no repo".
//
export function lineHeading(line: IResultsLine): string {
    console.assert(line.scenario !== "", "A results line with no scenario reached lineHeading.");
    if (line.repoSize === undefined) {
        return `${line.scenario}, no repo`;
    }
    return `${line.scenario}, ${line.repoSize} repo`;
}

//
// Returns one message for every timing whose median is over its budget for where the run was made,
// naming the scenario, the repo size, the timing, the median and the budget.
//
export function budgetViolations(lines: IResultsLine[], budgets: Record<string, unknown>, where: string): string[] {
    const violations: string[] = [];
    for (const line of lines) {
        for (const [timing, summary] of Object.entries(line.timings)) {
            const budget = findBudget(budgets, where, line, timing);
            if (budget !== undefined) {
                if (summary.medianMs > budget) {
                    violations.push(`${lineHeading(line)} ${timing}: the median ${summary.medianMs} ms is over its budget of ${budget} ms.`);
                }
            }
        }
    }
    return violations;
}

//
// Returns one message for every timing with no budget for where the run was made, giving the
// budget 125% of its median would set, for the developer to approve.
//
export function budgetProposals(lines: IResultsLine[], budgets: Record<string, unknown>, where: string): string[] {
    const proposals: string[] = [];
    for (const line of lines) {
        for (const [timing, summary] of Object.entries(line.timings)) {
            const budget = findBudget(budgets, where, line, timing);
            if (budget === undefined) {
                const proposed = proposeBudget(summary.medianMs);
                proposals.push(`${lineHeading(line)} ${timing} has no budget; 125% of its median ${summary.medianMs} ms would be ${proposed} ms.`);
            }
        }
    }
    return proposals;
}

//
// Returns one message for every timing whose latest median is more than 10% above the run before
// it, for the same scenario and repo size: the slowdown warning. A timing with no earlier run to
// compare with is left out.
//
export function slownessWarnings(lines: IResultsLine[]): string[] {
    const warnings: string[] = [];
    const byGroup = new Map<string, IResultsLine[]>();
    for (const line of lines) {
        const key = `${line.scenario} ${sizeKey(line)}`;
        const group = byGroup.get(key);
        if (group === undefined) {
            byGroup.set(key, [line]);
        }
        else {
            group.push(line);
        }
    }
    for (const group of byGroup.values()) {
        if (group.length < 2) {
            continue;
        }
        const latest = group[group.length - 1];
        const previous = group[group.length - 2];
        for (const [timing, summary] of Object.entries(latest.timings)) {
            const before = previous.timings[timing];
            if (before === undefined) {
                continue;
            }
            if (before.medianMs > 0 && summary.medianMs > before.medianMs * SLOWDOWN_RATIO) {
                const percent = Math.round((summary.medianMs - before.medianMs) / before.medianMs * 100);
                warnings.push(`${lineHeading(latest)} ${timing} is ${percent}% slower than the last run: ${summary.medianMs} ms after ${before.medianMs} ms.`);
            }
        }
    }
    return warnings;
}

//
// Returns the value of a --name flag from the argument list, or undefined when the flag is absent.
//
export function flagValue(args: string[], name: string): string | undefined {
    console.assert(name !== "", "A flag with no name reached flagValue.");
    for (let index = 0; index < args.length - 1; index += 1) {
        if (args[index] === `--${name}`) {
            return args[index + 1];
        }
    }
    return undefined;
}

//
// Returns whether a parsed value is a plain object, the kind every JSON record in the files is.
// Arrays are left out, because only a plain object is a record.
//
export function isObject(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

//
// Returns the value as a timing record when it holds the run, the name and the milliseconds the
// scenarios record, and undefined otherwise.
//
export function toTimingRecord(value: unknown): ITimingRecord | undefined {
    if (!isObject(value)) {
        return undefined;
    }
    if (typeof value.run !== "number" || !Number.isInteger(value.run) || value.run < 0) {
        return undefined;
    }
    if (typeof value.name !== "string" || value.name === "") {
        return undefined;
    }
    if (typeof value.ms !== "number" || value.ms < 0) {
        return undefined;
    }
    return {
        run: value.run,
        name: value.name,
        ms: value.ms,
    };
}

//
// Returns the value as a backend timing record when it holds the run, what was timed, its name and
// the two times the backend recorded, and undefined otherwise.
//
export function toBackendTimingRecord(value: unknown): IBackendTimingRecord | undefined {
    if (!isObject(value)) {
        return undefined;
    }
    if (typeof value.run !== "number" || !Number.isInteger(value.run) || value.run < 0) {
        return undefined;
    }
    if (typeof value.kind !== "string" || value.kind === "") {
        return undefined;
    }
    if (typeof value.name !== "string" || value.name === "") {
        return undefined;
    }
    if (typeof value.runMs !== "number" || value.runMs < 0) {
        return undefined;
    }
    if (typeof value.gitMs !== "number" || value.gitMs < 0) {
        return undefined;
    }
    return {
        run: value.run,
        kind: value.kind,
        name: value.name,
        runMs: value.runMs,
        gitMs: value.gitMs,
    };
}

//
// Returns the value as a results line when it holds the fields results.jsonl holds, and undefined
// otherwise. The time is read back as a Date, because the line writes its time from one.
//
export function toResultsLine(value: unknown): IResultsLine | undefined {
    if (!isObject(value)) {
        return undefined;
    }
    if (typeof value.time !== "string" || Number.isNaN(Date.parse(value.time))) {
        return undefined;
    }
    if (typeof value.commit !== "string" || typeof value.machine !== "string" || typeof value.where !== "string" || typeof value.scenario !== "string") {
        return undefined;
    }
    if (value.repoSize !== undefined && typeof value.repoSize !== "string") {
        return undefined;
    }
    if (!isObject(value.timings)) {
        return undefined;
    }
    const timings: Record<string, ITimingSummary> = {};
    for (const [timing, summary] of Object.entries(value.timings)) {
        if (!isObject(summary) || typeof summary.medianMs !== "number" || typeof summary.p95Ms !== "number" || typeof summary.coldMs !== "number") {
            return undefined;
        }
        timings[timing] = {
            medianMs: summary.medianMs,
            p95Ms: summary.p95Ms,
            coldMs: summary.coldMs,
        };
    }
    let backendTimings: Record<string, IBackendTimingSummary> | undefined;
    if (value.backendTimings !== undefined) {
        if (!isObject(value.backendTimings)) {
            return undefined;
        }
        backendTimings = {};
        for (const [name, summary] of Object.entries(value.backendTimings)) {
            if (!isObject(summary) || !isObject(summary.runMs) || !isObject(summary.gitMs)
                || typeof summary.runMs.medianMs !== "number" || typeof summary.runMs.p95Ms !== "number"
                || typeof summary.gitMs.medianMs !== "number" || typeof summary.gitMs.p95Ms !== "number") {
                return undefined;
            }
            backendTimings[name] = {
                runMs: { medianMs: summary.runMs.medianMs, p95Ms: summary.runMs.p95Ms },
                gitMs: { medianMs: summary.gitMs.medianMs, p95Ms: summary.gitMs.p95Ms },
            };
        }
    }
    const line: IResultsLine = {
        time: new Date(value.time),
        commit: value.commit,
        machine: value.machine,
        where: value.where,
        scenario: value.scenario,
        timings: timings,
    };
    if (backendTimings !== undefined) {
        line.backendTimings = backendTimings;
    }
    if (value.repoSize !== undefined) {
        line.repoSize = value.repoSize;
    }
    if (value.resources !== undefined) {
        if (!isObject(value.resources) || typeof value.resources.peakMemoryKb !== "number" || typeof value.resources.cpuMs !== "number" || typeof value.resources.fileWatchers !== "number") {
            return undefined;
        }
        line.resources = {
            peakMemoryKb: value.resources.peakMemoryKb,
            cpuMs: value.resources.cpuMs,
            fileWatchers: value.resources.fileWatchers,
        };
    }
    if (value.idleMemoryKb !== undefined) {
        if (typeof value.idleMemoryKb !== "number") {
            return undefined;
        }
        line.idleMemoryKb = value.idleMemoryKb;
    }
    if (value.longTasks !== undefined) {
        if (typeof value.longTasks !== "number") {
            return undefined;
        }
        line.longTasks = value.longTasks;
    }
    return line;
}

//
// Runs the line command: sums the timings recorded in the timings file and prints the scenario's
// results line as JSON, for the scenario to append to the results file.
//
export async function runLineCommand(args: string[], io: ICliIo): Promise<number> {
    const names = ["scenario", "commit", "machine", "run-count", "timings-file"];
    const flags: Record<string, string> = {};
    const missing: string[] = [];
    for (const name of names) {
        const value = flagValue(args, name);
        if (value === undefined) {
            missing.push(`--${name}`);
        }
        else {
            flags[name] = value;
        }
    }
    if (missing.length > 0) {
        io.writeLine(`The line command is missing the flags ${missing.join(", ")}.`);
        return 2;
    }
    const runCountText = flags["run-count"];
    const runCount = Number.parseInt(runCountText, 10);
    if (!Number.isInteger(runCount) || runCount <= 0) {
        io.writeLine(`The line command's --run-count ${runCountText} is not a positive whole number.`);
        return 2;
    }
    let resources: IResources | undefined;
    const resourcesText = flagValue(args, "resources");
    if (resourcesText !== undefined) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(resourcesText);
        }
        catch {
            io.writeLine(`The line command's --resources ${resourcesText} is not valid JSON.`);
            return 2;
        }
        if (!isObject(parsed) || typeof parsed.peakMemoryKb !== "number" || typeof parsed.cpuMs !== "number" || typeof parsed.fileWatchers !== "number") {
            io.writeLine(`The line command's --resources ${resourcesText} is not a resources object.`);
            return 2;
        }
        resources = {
            peakMemoryKb: parsed.peakMemoryKb,
            cpuMs: parsed.cpuMs,
            fileWatchers: parsed.fileWatchers,
        };
    }
    let idleMemoryKb: number | undefined;
    const idleMemoryText = flagValue(args, "idle-memory-kb");
    if (idleMemoryText !== undefined) {
        const parsed = Number.parseInt(idleMemoryText, 10);
        if (!Number.isInteger(parsed) || parsed < 0) {
            io.writeLine(`The line command's --idle-memory-kb ${idleMemoryText} is not a whole number of kilobytes.`);
            return 2;
        }
        idleMemoryKb = parsed;
    }
    let longTasks: number | undefined;
    const longTasksText = flagValue(args, "long-tasks");
    if (longTasksText !== undefined) {
        const parsed = Number.parseInt(longTasksText, 10);
        if (!Number.isInteger(parsed) || parsed < 0) {
            io.writeLine(`The line command's --long-tasks ${longTasksText} is not a whole number of tasks.`);
            return 2;
        }
        longTasks = parsed;
    }
    const where = resolveWhere(io.env, flags["machine"]);
    if (where === undefined) {
        io.writeLine("The line command cannot work out where the run was made: it needs a machine id from --machine off GitHub Actions, and GitHub Actions runs need their GITHUB_WORKFLOW workflow name.");
        return 2;
    }
    const timingsFile = flags["timings-file"];
    let timingsText: string;
    try {
        timingsText = await io.readFile(timingsFile);
    }
    catch {
        io.writeLine(`The timings file ${timingsFile} could not be read.`);
        return 1;
    }
    const records = toTimingRecords(timingsText, timingsFile, io);
    if (records === undefined) {
        return 1;
    }
    //
    // The backend timings are optional: the scenario passes the file only when its runs recorded a
    // backend timing, so a scenario whose runs recorded none passes no file and the line holds no
    // backend timings.
    //
    let backendRecords: IBackendTimingRecord[] = [];
    const backendTimingsFile = flagValue(args, "backend-timings-file");
    if (backendTimingsFile !== undefined) {
        let backendText: string;
        try {
            backendText = await io.readFile(backendTimingsFile);
        }
        catch {
            io.writeLine(`The backend timings file ${backendTimingsFile} could not be read.`);
            return 1;
        }
        const parsedBackend = toBackendTimingRecords(backendText, backendTimingsFile, io);
        if (parsedBackend === undefined) {
            return 1;
        }
        backendRecords = parsedBackend;
    }
    const line = buildResultsLine({
        time: new Date(),
        commit: flags["commit"],
        machine: flags["machine"],
        where: where,
        scenario: flags["scenario"],
        repoSize: flagValue(args, "repo-size") ?? "",
        records: records,
        backendRecords: backendRecords,
        runCount: runCount,
        resources: resources,
        idleMemoryKb: idleMemoryKb,
        longTasks: longTasks,
    });
    io.writeLine(JSON.stringify(line));
    return 0;
}

//
// Returns the timing records in a timings file's text, or undefined after writing why the file is
// not usable: every line must be one timing record.
//
export function toTimingRecords(text: string, path: string, io: ICliIo): ITimingRecord[] | undefined {
    const records: ITimingRecord[] = [];
    const lines = text.split("\n").filter(line => line !== "");
    for (const [index, lineText] of lines.entries()) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(lineText);
        }
        catch {
            io.writeLine(`Line ${index + 1} of ${path} is not valid JSON.`);
            return undefined;
        }
        const record = toTimingRecord(parsed);
        if (record === undefined) {
            io.writeLine(`Line ${index + 1} of ${path} is not a timing record.`);
            return undefined;
        }
        records.push(record);
    }
    if (records.length === 0) {
        io.writeLine(`${path} holds no timing records.`);
        return undefined;
    }
    return records;
}

//
// Returns the backend timing records in a backend timings file's text, or undefined after writing
// why the file is not usable: every line must be one backend timing record. An empty file holds no
// records and is not a failure, because a scenario whose runs recorded no backend timing records
// none.
//
export function toBackendTimingRecords(text: string, path: string, io: ICliIo): IBackendTimingRecord[] | undefined {
    const records: IBackendTimingRecord[] = [];
    const lines = text.split("\n").filter(line => line !== "");
    for (const [index, lineText] of lines.entries()) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(lineText);
        }
        catch {
            io.writeLine(`Line ${index + 1} of ${path} is not valid JSON.`);
            return undefined;
        }
        const record = toBackendTimingRecord(parsed);
        if (record === undefined) {
            io.writeLine(`Line ${index + 1} of ${path} is not a backend timing record.`);
            return undefined;
        }
        records.push(record);
    }
    return records;
}

//
// Runs the check command: reads the results and budgets files, and for the latest line of each
// scenario and repo size made where the run was made, fails on every median over its budget, gives
// the budget 125% of the median would set for every timing with none, and warns about every median
// more than 10% slower than the run before it. The slowdown warning is left out in CI, which has
// no earlier result of its own to compare with. The name the results are checked under comes from
// --where when it is given, and from the environment otherwise: the workflow's name on GitHub
// Actions, the machine's id from --machine everywhere else.
//
export async function runCheckCommand(args: string[], io: ICliIo): Promise<number> {
    const names = ["results-file", "budgets-file", "scenarios"];
    const flags: Record<string, string> = {};
    const missing: string[] = [];
    for (const name of names) {
        const value = flagValue(args, name);
        if (value === undefined) {
            missing.push(`--${name}`);
        }
        else {
            flags[name] = value;
        }
    }
    if (missing.length > 0) {
        io.writeLine(`The check command is missing the flags ${missing.join(", ")}.`);
        return 2;
    }
    const whereFlag = flagValue(args, "where");
    let where: string;
    if (whereFlag !== undefined) {
        where = whereFlag;
    }
    else {
        const resolved = resolveWhere(io.env, flagValue(args, "machine") ?? "");
        if (resolved === undefined) {
            io.writeLine("The check command cannot work out where the run was made: give --where <id>, or --machine <id> off GitHub Actions, and GitHub Actions runs need their GITHUB_WORKFLOW workflow name.");
            return 2;
        }
        where = resolved;
    }
    const resultsFile = flags["results-file"];
    const budgetsFile = flags["budgets-file"];
    const scenarios = flags["scenarios"].split(",").filter(scenario => scenario !== "");
    if (scenarios.length === 0) {
        io.writeLine("The check command's --scenarios holds no scenario names.");
        return 2;
    }
    let resultsText: string;
    try {
        resultsText = await io.readFile(resultsFile);
    }
    catch {
        io.writeLine(`The results file ${resultsFile} could not be read.`);
        return 1;
    }
    let budgetsText: string;
    try {
        budgetsText = await io.readFile(budgetsFile);
    }
    catch {
        io.writeLine(`The budgets file ${budgetsFile} could not be read.`);
        return 1;
    }
    let parsedBudgets: unknown;
    try {
        parsedBudgets = JSON.parse(budgetsText);
    }
    catch {
        io.writeLine(`The budgets file ${budgetsFile} is not valid JSON.`);
        return 1;
    }
    if (!isObject(parsedBudgets)) {
        io.writeLine(`The budgets file ${budgetsFile} holds no JSON object.`);
        return 1;
    }
    const lines: IResultsLine[] = [];
    const resultLines = resultsText.split("\n").filter(line => line !== "");
    for (const [index, lineText] of resultLines.entries()) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(lineText);
        }
        catch {
            io.writeLine(`Line ${index + 1} of the results file ${resultsFile} is not valid JSON.`);
            return 1;
        }
        const line = toResultsLine(parsed);
        if (line === undefined) {
            io.writeLine(`Line ${index + 1} of the results file ${resultsFile} is not a results line.`);
            return 1;
        }
        if (line.where === where && scenarios.includes(line.scenario)) {
            lines.push(line);
        }
    }
    if (lines.length === 0) {
        io.writeLine(`The results file ${resultsFile} holds no line for ${where} and the scenarios ${scenarios.join(", ")}.`);
        return 1;
    }
    const latestByGroup = new Map<string, IResultsLine>();
    for (const line of lines) {
        latestByGroup.set(`${line.scenario} ${sizeKey(line)}`, line);
    }
    const latest = [...latestByGroup.values()];
    const violations = budgetViolations(latest, parsedBudgets, where);
    for (const violation of violations) {
        io.writeLine(violation);
    }
    for (const proposal of budgetProposals(latest, parsedBudgets, where)) {
        io.writeLine(proposal);
    }
    if (io.env["GITHUB_ACTIONS"] !== "true") {
        for (const warning of slownessWarnings(lines)) {
            io.writeLine(warning);
        }
    }
    if (violations.length > 0) {
        return 1;
    }
    return 0;
}

//
// Runs the trim command: reads the results file, drops every line the cap does not keep and writes
// the rest back as the text it was read as, so a run leaves the committed file within its bound
// whatever it recorded. It prints nothing when the file is already within the cap, because there is
// then nothing that changed and nothing for a reader of the run to act on.
//
export async function runTrimCommand(args: string[], io: ICliIo): Promise<number> {
    const resultsFile = flagValue(args, "results-file");
    if (resultsFile === undefined) {
        io.writeLine("The trim command is missing the flag --results-file.");
        return 2;
    }
    let resultsText: string;
    try {
        resultsText = await io.readFile(resultsFile);
    }
    catch {
        io.writeLine(`The results file ${resultsFile} could not be read.`);
        return 1;
    }
    const resultLines = resultsText.split("\n").filter(line => line !== "");
    const lines: IResultsLine[] = [];
    for (const [index, lineText] of resultLines.entries()) {
        let parsed: unknown;
        try {
            parsed = JSON.parse(lineText);
        }
        catch {
            io.writeLine(`Line ${index + 1} of the results file ${resultsFile} is not valid JSON.`);
            return 1;
        }
        const line = toResultsLine(parsed);
        if (line === undefined) {
            io.writeLine(`Line ${index + 1} of the results file ${resultsFile} is not a results line.`);
            return 1;
        }
        lines.push(line);
    }
    const kept = keptResultLinePositions(lines);
    if (kept.size === lines.length) {
        return 0;
    }
    const keptLines: string[] = [];
    for (const [index, lineText] of resultLines.entries()) {
        if (kept.has(index)) {
            keptLines.push(lineText);
        }
    }
    console.assert(keptLines.length === kept.size, `The ${kept.size} lines the cap kept were written back as ${keptLines.length}.`);
    try {
        await io.writeFile(resultsFile, `${keptLines.join("\n")}\n`);
    }
    catch {
        io.writeLine(`The results file ${resultsFile} could not be written.`);
        return 1;
    }
    io.writeLine(`Trimmed ${resultsFile} from ${lines.length} result lines to ${kept.size}.`);
    return 0;
}

//
// Runs the command line: the line command prints a results line, the check command checks the
// results against the budgets and the trim command keeps the results file within its cap. Returns
// the exit code: 0 when all is well, 1 for a failed check or an unreadable file, 2 for a bad
// command line.
//
export async function cliMain(argv: string[], io: ICliIo): Promise<number> {
    if (argv.length === 0) {
        io.writeLine("Usage: check-results.ts line --scenario <name> [--repo-size <size>] --commit <commit> --machine <id> --run-count <count> --timings-file <path> [--backend-timings-file <path>] [--resources <json>] [--idle-memory-kb <kb>] [--long-tasks <count>]");
        io.writeLine("       check-results.ts check [--where <id>] [--machine <id>] --results-file <path> --budgets-file <path> --scenarios <names>");
        io.writeLine("       check-results.ts trim --results-file <path>");
        return 2;
    }
    const command = argv[0];
    if (command === "line") {
        return runLineCommand(argv.slice(1), io);
    }
    if (command === "check") {
        return runCheckCommand(argv.slice(1), io);
    }
    if (command === "trim") {
        return runTrimCommand(argv.slice(1), io);
    }
    io.writeLine(`The command ${command} is not line, check or trim.`);
    return 2;
}