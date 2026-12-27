//
// Tests the performance results module on a fake of its outside world: the timings are summed into
// the median, the 95th percentile and the cold start, the results line is built with and without a
// repo size, the resources and the idle memory, the name results are kept under is the workflow's
// name in CI and the machine's id elsewhere, the budget check fails on a median over its budget
// and gives the budget 125% of the median would set for a timing with none, the slowdown warning is
// printed for a median more than 10% slower than the run before it and left out in CI, the results
// file is trimmed to the newest lines of each where, scenario and repo size. The command line
// parses its flags and reports bad files and bad flags.
//

import { budgetProposals, budgetViolations, buildResultsLine, cliMain, findBudget, flagValue, isObject, keptResultLinePositions, lineHeading, proposeBudget, resolveWhere, resultGroupKey, runCheckCommand, runLineCommand, runTrimCommand, sizeKey, slownessWarnings, summariseBackendTimings, summariseTimings, toBackendTimingRecord, toBackendTimingRecords, toResultsLine, toTimingRecord, toTimingRecords } from "./results";
import type { IBackendTimingRecord, IResultsLine, ITimingRecord } from "./results";

//
// The fake outside world the command line runs on: the files it can read, the files it writes back,
// the lines it prints and the environment it checks for CI.
//
interface IFakeIo {
    readFile(path: string): Promise<string>;
    writeFile(path: string, text: string): Promise<void>;
    writeLine(line: string): void;
    env: Record<string, string | undefined>;
    lines: string[];
    written: Record<string, string>;
}

//
// Builds the fake outside world over the given files and environment and returns it. The fake
// carries the lines it has printed and the files it has written so far. A file whose name the test
// gave as UNWRITABLE refuses to be written, the mock of a file system that will not take the write.
//
function makeIo(files: Record<string, string>, env: Record<string, string | undefined> = {}): IFakeIo {
    const io: IFakeIo = {
        lines: [],
        written: {},
        env: env,
        readFile(path: string): Promise<string> {
            if (Object.prototype.hasOwnProperty.call(files, path)) {
                return Promise.resolve(files[path]);
            }
            return Promise.reject(new Error(`The file ${path} does not exist.`));
        },
        writeFile(path: string, text: string): Promise<void> {
            if (path === "UNWRITABLE") {
                return Promise.reject(new Error("The file UNWRITABLE is read only."));
            }
            io.written[path] = text;
            return Promise.resolve();
        },
        writeLine(line: string): void {
            io.lines.push(line);
        },
    };
    return io;
}

//
// Builds one timing record.
//
function record(run: number, name: string, ms: number): ITimingRecord {
    return {
        run: run,
        name: name,
        ms: ms,
    };
}

//
// Builds one backend timing record for a task or a message.
//
function backendRecord(run: number, kind: string, name: string, runMs: number, gitMs: number): IBackendTimingRecord {
    return {
        run: run,
        kind: kind,
        name: name,
        runMs: runMs,
        gitMs: gitMs,
    };
}

//
// Returns the argument list with the --name flag's value replaced, or the flag added when the list
// does not have it, so a test can give one flag a bad value without repeating the flag.
//
function withFlag(args: string[], name: string, value: string): string[] {
    const index = args.indexOf(`--${name}`);
    if (index === -1) {
        return [...args, `--${name}`, value];
    }
    const copied = [...args];
    copied[index + 1] = value;
    return copied;
}

//
// Builds one results line for the checks, with one timing's median.
//
function line(scenario: string, repoSize: string | undefined, medianMs: number, where: string = "machine1"): IResultsLine {
    const built: IResultsLine = {
        time: new Date("2026-12-19T00:00:00Z"),
        commit: "abc123",
        machine: where,
        where: where,
        scenario: scenario,
        timings: {
            "welcome:shown": {
                medianMs: medianMs,
                p95Ms: medianMs,
                coldMs: medianMs,
            },
        },
    };
    if (repoSize !== undefined) {
        built.repoSize = repoSize;
    }
    return built;
}

//
// Builds the text of a results file whose startup lines on machine1 are more than the cap keeps,
// with one open-repo line on the large repo beside them, so a trim of it drops the oldest startup
// lines and leaves the open-repo line.
//
function resultsTextOverTheCap(): string {
    const lines: string[] = [];
    for (let run = 0; run < 7; run += 1) {
        lines.push(JSON.stringify(line("startup", undefined, 100 + run)));
    }
    lines.push(JSON.stringify(line("open-repo", "large", 200)));
    return `${lines.join("\n")}\n`;
}

describe("summariseTimings", () => {
    test("takes the warm-up run as the cold start and the median and 95th percentile (nearest rank) of the measured runs", () => {
        const records = [
            record(0, "welcome:shown", 900),
            record(1, "welcome:shown", 500),
            record(2, "welcome:shown", 100),
            record(3, "welcome:shown", 300),
            record(4, "welcome:shown", 200),
            record(5, "welcome:shown", 400),
        ];
        expect(summariseTimings(records, 5)).toEqual({
            medianMs: 300,
            p95Ms: 500,
            coldMs: 900,
        });
    });
});

describe("buildResultsLine", () => {
    test("holds the commit, the machine, the scenario and the timings in the order they were first recorded", () => {
        const built = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            where: "machine1",
            scenario: "startup",
            repoSize: "",
            records: [
                record(0, "splash:shown", 900),
                record(1, "splash:shown", 300),
                record(2, "splash:shown", 310),
                record(3, "splash:shown", 320),
                record(4, "splash:shown", 330),
                record(5, "splash:shown", 340),
                record(0, "welcome:shown", 800),
                record(1, "welcome:shown", 600),
                record(2, "welcome:shown", 610),
                record(3, "welcome:shown", 620),
                record(4, "welcome:shown", 630),
                record(5, "welcome:shown", 640),
            ],
            backendRecords: [],
            runCount: 5,
            resources: undefined,
            idleMemoryKb: undefined,
            longTasks: undefined,
        });
        expect(Object.keys(built.timings)).toEqual([
            "splash:shown",
            "welcome:shown",
        ]);
        expect(built.backendTimings).toBeUndefined();
        expect(built.where).toBe("machine1");
        expect(built.repoSize).toBeUndefined();
        expect(built.timings["splash:shown"].medianMs).toBe(320);
    });

    test("holds the repo size, the resources and the idle memory when the run has them", () => {
        const built = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            where: "machine1",
            scenario: "open-repo",
            repoSize: "large",
            records: [
                record(0, "repo-details:shown", 30),
                record(1, "repo-details:shown", 25),
                record(2, "repo-details:shown", 26),
                record(3, "repo-details:shown", 27),
                record(4, "repo-details:shown", 28),
                record(5, "repo-details:shown", 29),
            ],
            backendRecords: [],
            runCount: 5,
            resources: {
                peakMemoryKb: 500000,
                cpuMs: 1200,
                fileWatchers: 12,
            },
            idleMemoryKb: undefined,
            longTasks: undefined,
        });
        expect(built.repoSize).toBe("large");
        expect(built.resources).toEqual({
            peakMemoryKb: 500000,
            cpuMs: 1200,
            fileWatchers: 12,
        });
        expect(built.idleMemoryKb).toBeUndefined();
    });

    test("holds the idle memory when the run recorded it", () => {
        const built = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            where: "machine1",
            scenario: "startup",
            repoSize: "",
            records: [
                record(0, "welcome:shown", 800),
                record(1, "welcome:shown", 600),
                record(2, "welcome:shown", 610),
                record(3, "welcome:shown", 620),
                record(4, "welcome:shown", 630),
                record(5, "welcome:shown", 640),
            ],
            backendRecords: [],
            runCount: 5,
            resources: undefined,
            idleMemoryKb: 250000,
            longTasks: undefined,
        });
        expect(built.idleMemoryKb).toBe(250000);
    });

    test("holds the long task count when the scenario read it, and leaves it out when it did not", () => {
        const records = [
            record(0, "welcome:shown", 800),
            record(1, "welcome:shown", 600),
            record(2, "welcome:shown", 610),
            record(3, "welcome:shown", 620),
            record(4, "welcome:shown", 630),
            record(5, "welcome:shown", 640),
        ];
        const withCount = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            scenario: "startup",
            repoSize: "",
            records,
            runCount: 5,
            resources: undefined,
            idleMemoryKb: undefined,
            longTasks: 7,
        });
        expect(withCount.longTasks).toBe(7);
        const withoutCount = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            scenario: "startup",
            repoSize: "",
            records,
            runCount: 5,
            resources: undefined,
            idleMemoryKb: undefined,
            longTasks: undefined,
        });
        expect(withoutCount.longTasks).toBeUndefined();
    });

    test("holds the backend timings' median and 95th percentile of the run and git times per name, over the measured runs", () => {
        const built = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            scenario: "open-repo",
            repoSize: "small",
            records: [
                record(0, "commit-list:rows-shown", 30),
                record(1, "commit-list:rows-shown", 25),
                record(2, "commit-list:rows-shown", 26),
                record(3, "commit-list:rows-shown", 27),
                record(4, "commit-list:rows-shown", 28),
                record(5, "commit-list:rows-shown", 29),
            ],
            backendRecords: [
                backendRecord(0, "task", "commits", 99, 99),
                backendRecord(1, "task", "commits", 10, 5),
                backendRecord(2, "task", "commits", 12, 6),
                backendRecord(3, "task", "commits", 11, 5),
                backendRecord(4, "task", "commits", 13, 7),
                backendRecord(5, "task", "commits", 12, 6),
            ],
            runCount: 5,
            resources: undefined,
            idleMemoryKb: undefined,
        });
        expect(built.backendTimings).toEqual({
            commits: {
                runMs: { medianMs: 12, p95Ms: 13 },
                gitMs: { medianMs: 6, p95Ms: 7 },
            },
        });
    });

    test("leaves the backend timings out when a name was recorded in no measured run", () => {
        const built = buildResultsLine({
            time: new Date("2026-12-19T00:00:00Z"),
            commit: "abc123",
            machine: "machine1",
            scenario: "open-repo",
            repoSize: "small",
            records: [
                record(0, "commit-list:rows-shown", 30),
                record(1, "commit-list:rows-shown", 25),
                record(2, "commit-list:rows-shown", 26),
                record(3, "commit-list:rows-shown", 27),
                record(4, "commit-list:rows-shown", 28),
                record(5, "commit-list:rows-shown", 29),
            ],
            backendRecords: [
                backendRecord(0, "task", "commits", 99, 99),
            ],
            runCount: 5,
            resources: undefined,
            idleMemoryKb: undefined,
        });
        expect(built.backendTimings).toBeUndefined();
    });
});

describe("summariseBackendTimings", () => {
    test("is the median and 95th percentile of the run and git times over the measured runs, leaving the warm-up run out", () => {
        expect(summariseBackendTimings([
            backendRecord(0, "task", "commits", 99, 99),
            backendRecord(1, "task", "commits", 10, 5),
            backendRecord(2, "task", "commits", 20, 15),
            backendRecord(3, "task", "commits", 30, 25),
        ])).toEqual({
            runMs: { medianMs: 20, p95Ms: 30 },
            gitMs: { medianMs: 15, p95Ms: 25 },
        });
    });

    test("is undefined when the name was recorded in no measured run", () => {
        expect(summariseBackendTimings([
            backendRecord(0, "task", "commits", 99, 99),
        ])).toBeUndefined();
        expect(summariseBackendTimings([])).toBeUndefined();
    });
});

describe("resolveWhere", () => {
    test("returns the workflow's name when the run is on GitHub Actions", () => {
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "Release Linux",
        }, "machine1")).toBe("Release Linux");
    });

    test("returns the machine's id when the run is not on GitHub Actions", () => {
        expect(resolveWhere({}, "machine1")).toBe("machine1");
        expect(resolveWhere({
            GITHUB_ACTIONS: "false",
            GITHUB_WORKFLOW: "Release Linux",
        }, "machine1")).toBe("machine1");
    });

    test("returns undefined when GitHub Actions gives no workflow name and when there is no machine id", () => {
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
        }, "machine1")).toBeUndefined();
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "",
        }, "machine1")).toBeUndefined();
        expect(resolveWhere({}, "")).toBeUndefined();
    });
});

describe("resolveWhere", () => {
    test("returns the workflow's name when the run is on GitHub Actions", () => {
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "Release Linux",
        }, "machine1")).toBe("Release Linux");
    });

    test("returns the machine's id when the run is not on GitHub Actions", () => {
        expect(resolveWhere({}, "machine1")).toBe("machine1");
        expect(resolveWhere({
            GITHUB_ACTIONS: "false",
            GITHUB_WORKFLOW: "Release Linux",
        }, "machine1")).toBe("machine1");
    });

    test("returns undefined when GitHub Actions gives no workflow name and when there is no machine id", () => {
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
        }, "machine1")).toBeUndefined();
        expect(resolveWhere({
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "",
        }, "machine1")).toBeUndefined();
        expect(resolveWhere({}, "")).toBeUndefined();
    });
});

describe("proposeBudget", () => {
    test("is 125% of the median, rounded up to a whole millisecond", () => {
        expect(proposeBudget(400)).toBe(500);
        expect(proposeBudget(333)).toBe(417);
    });
});

describe("sizeKey", () => {
    test("is none for a scenario that opens no repo and the size itself otherwise", () => {
        expect(sizeKey(line("startup", undefined, 100))).toBe("none");
        expect(sizeKey(line("open-repo", "large", 100))).toBe("large");
    });
});

describe("resultGroupKey", () => {
    test("holds the where, the scenario and the repo size, so each machine's and each workflow's lines are capped on their own", () => {
        expect(resultGroupKey(line("startup", undefined, 100))).toBe("machine1 startup none");
        expect(resultGroupKey(line("open-repo", "large", 100, "machine2"))).toBe("machine2 open-repo large");
    });
});

describe("keptResultLinePositions", () => {
    test("keeps every line while each where, scenario and repo size holds no more lines than the cap", () => {
        const lines = [
            line("startup", undefined, 100),
            line("startup", undefined, 101),
            line("open-repo", "large", 102),
        ];
        expect([...keptResultLinePositions(lines)]).toEqual([0, 1, 2]);
    });

    test("keeps only the newest lines of the group that is over the cap and keeps the other groups whole", () => {
        const lines: IResultsLine[] = [];
        for (let run = 0; run < 7; run += 1) {
            lines.push(line("startup", undefined, 100 + run));
        }
        lines.push(line("open-repo", "large", 200));
        lines.push(line("startup", undefined, 300, "machine2"));
        expect([...keptResultLinePositions(lines)]).toEqual([2, 3, 4, 5, 6, 7, 8]);
    });

    test("keeps nothing for a results file with no lines", () => {
        expect([...keptResultLinePositions([])]).toEqual([]);
    });
});

describe("findBudget", () => {
    const budgets = {
        machine1: {
            startup: {
                none: {
                    "welcome:shown": 500,
                },
            },
        },
    };

    test("returns the budget when the where, the scenario, the repo size and the timing all have one", () => {
        expect(findBudget(budgets, "machine1", line("startup", undefined, 100), "welcome:shown")).toBe(500);
    });

    test("returns undefined at the first level that has no budget", () => {
        expect(findBudget(budgets, "machine2", line("startup", undefined, 100), "welcome:shown")).toBeUndefined();
        expect(findBudget(budgets, "machine1", line("open-repo", "large", 100), "welcome:shown")).toBeUndefined();
        expect(findBudget(budgets, "machine1", line("startup", "large", 100), "welcome:shown")).toBeUndefined();
        expect(findBudget(budgets, "machine1", line("startup", undefined, 100), "splash:shown")).toBeUndefined();
    });

    test("returns undefined at the first level that holds something other than a plain object or a number", () => {
        expect(findBudget({ machine1: "text" }, "machine1", line("startup", undefined, 100), "welcome:shown")).toBeUndefined();
        expect(findBudget({ machine1: { startup: "text" } }, "machine1", line("startup", undefined, 100), "welcome:shown")).toBeUndefined();
        expect(findBudget({ machine1: { startup: { none: "text" } } }, "machine1", line("startup", undefined, 100), "welcome:shown")).toBeUndefined();
        expect(findBudget({ machine1: { startup: { none: { "welcome:shown": "500" } } } }, "machine1", line("startup", undefined, 100), "welcome:shown")).toBeUndefined();
    });
});

describe("lineHeading", () => {
    test("names the scenario and the repo size, or that the scenario opens no repo", () => {
        expect(lineHeading(line("open-repo", "large", 100))).toBe("open-repo, large repo");
        expect(lineHeading(line("startup", undefined, 100))).toBe("startup, no repo");
    });
});

describe("budgetViolations", () => {
    const budgets = {
        machine1: {
            startup: {
                none: {
                    "welcome:shown": 500,
                },
            },
        },
    };

    test("returns one message naming the scenario, the repo size, the timing, the median and the budget for a median over its budget", () => {
        const violations = budgetViolations([line("startup", undefined, 600)], budgets, "machine1");
        expect(violations).toEqual([
            "startup, no repo welcome:shown: the median 600 ms is over its budget of 500 ms.",
        ]);
    });

    test("returns nothing for a median under its budget or a timing with no budget", () => {
        expect(budgetViolations([line("startup", undefined, 500)], budgets, "machine1")).toEqual([]);
        expect(budgetViolations([line("open-repo", "large", 900)], budgets, "machine1")).toEqual([]);
    });
});

describe("budgetProposals", () => {
    const budgets = {
        machine1: {
            startup: {
                none: {
                    "welcome:shown": 500,
                },
            },
        },
    };

    test("gives the budget 125% of the median would set for a timing with no budget", () => {
        const proposals = budgetProposals([line("open-repo", "large", 400)], budgets, "machine1");
        expect(proposals).toEqual([
            "open-repo, large repo welcome:shown has no budget; 125% of its median 400 ms would be 500 ms.",
        ]);
    });

    test("returns nothing for a timing that has a budget", () => {
        expect(budgetProposals([line("startup", undefined, 400)], budgets, "machine1")).toEqual([]);
    });
});

describe("slownessWarnings", () => {
    test("warns about a median more than 10% slower than the run before it", () => {
        const warnings = slownessWarnings([
            line("startup", undefined, 500),
            line("startup", undefined, 600),
        ]);
        expect(warnings).toEqual([
            "startup, no repo welcome:shown is 20% slower than the last run: 600 ms after 500 ms.",
        ]);
    });

    test("stays quiet for a median within 10% of the run before it", () => {
        expect(slownessWarnings([
            line("startup", undefined, 500),
            line("startup", undefined, 550),
        ])).toEqual([]);
    });

    test("stays quiet for a single line, a different scenario and a timing with no earlier run", () => {
        expect(slownessWarnings([line("startup", undefined, 600)])).toEqual([]);
        expect(slownessWarnings([
            line("startup", undefined, 500),
            line("open-repo", "small", 600),
        ])).toEqual([]);
        const first = line("startup", undefined, 500);
        const second = line("startup", undefined, 600);
        second.timings = {
            "splash:shown": {
                medianMs: 600,
                p95Ms: 600,
                coldMs: 600,
            },
        };
        expect(slownessWarnings([first, second])).toEqual([]);
    });

    test("stays quiet when the run before it had a median of 0", () => {
        expect(slownessWarnings([
            line("startup", undefined, 0),
            line("startup", undefined, 10),
        ])).toEqual([]);
    });
});

describe("flagValue", () => {
    test("returns the value of the flag and undefined when the flag is absent", () => {
        expect(flagValue(["--scenario", "startup", "--run-count", "5"], "scenario")).toBe("startup");
        expect(flagValue(["--scenario", "startup"], "run-count")).toBeUndefined();
    });
});

describe("isObject", () => {
    test("is true for plain objects and false for null and other values", () => {
        expect(isObject({})).toBe(true);
        expect(isObject(null)).toBe(false);
        expect(isObject([])).toBe(false);
        expect(isObject("text")).toBe(false);
    });
});

describe("toTimingRecord", () => {
    test("returns the record when it holds the run, the name and the milliseconds the scenarios record", () => {
        expect(toTimingRecord({
            run: 1,
            name: "welcome:shown",
            ms: 12.5,
        })).toEqual({
            run: 1,
            name: "welcome:shown",
            ms: 12.5,
        });
    });

    test("returns undefined for values that are not timing records", () => {
        expect(toTimingRecord(null)).toBeUndefined();
        expect(toTimingRecord({
            run: 1.5,
            name: "welcome:shown",
            ms: 10,
        })).toBeUndefined();
        expect(toTimingRecord({
            run: -1,
            name: "welcome:shown",
            ms: 10,
        })).toBeUndefined();
        expect(toTimingRecord({
            run: 1,
            name: "",
            ms: 10,
        })).toBeUndefined();
        expect(toTimingRecord({
            run: 1,
            name: "welcome:shown",
            ms: -1,
        })).toBeUndefined();
    });
});

describe("toBackendTimingRecord", () => {
    test("returns the record when it holds the run, what was timed, its name and the two times", () => {
        expect(toBackendTimingRecord({
            run: 1,
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        })).toEqual({
            run: 1,
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        });
    });

    test("returns undefined for values that are not backend timing records", () => {
        expect(toBackendTimingRecord(null)).toBeUndefined();
        expect(toBackendTimingRecord({
            run: 1.5,
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        })).toBeUndefined();
        expect(toBackendTimingRecord({
            run: -1,
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        })).toBeUndefined();
        expect(toBackendTimingRecord({
            run: 1,
            kind: "",
            name: "commits",
            runMs: 12,
            gitMs: 8,
        })).toBeUndefined();
        expect(toBackendTimingRecord({
            run: 1,
            kind: "task",
            name: "",
            runMs: 12,
            gitMs: 8,
        })).toBeUndefined();
        expect(toBackendTimingRecord({
            run: 1,
            kind: "task",
            name: "commits",
            runMs: -1,
            gitMs: 8,
        })).toBeUndefined();
        expect(toBackendTimingRecord({
            run: 1,
            kind: "task",
            name: "commits",
            runMs: 12,
            gitMs: "8",
        })).toBeUndefined();
    });
});

describe("toResultsLine", () => {
    const valid = {
        time: "2026-12-19T00:00:00.000Z",
        commit: "abc123",
        machine: "machine1",
        where: "machine1",
        scenario: "startup",
        timings: {
            "welcome:shown": {
                medianMs: 100,
                p95Ms: 110,
                coldMs: 120,
            },
        },
    };

    test("returns the line with its time as a Date, and the repo size, the resources, the idle memory and the long task count when the line has them", () => {
        const built = toResultsLine({
            ...valid,
            repoSize: "large",
            resources: {
                peakMemoryKb: 1000,
                cpuMs: 200,
                fileWatchers: 3,
            },
            idleMemoryKb: 4000,
            longTasks: 7,
        });
        expect(built?.time).toEqual(new Date("2026-12-19T00:00:00.000Z"));
        expect(built?.repoSize).toBe("large");
        expect(built?.resources).toEqual({
            peakMemoryKb: 1000,
            cpuMs: 200,
            fileWatchers: 3,
        });
        expect(built?.idleMemoryKb).toBe(4000);
        expect(built?.longTasks).toBe(7);
    });

    test("returns the line with the backend timings when the line has them", () => {
        const built = toResultsLine({
            ...valid,
            backendTimings: {
                commits: {
                    runMs: { medianMs: 12, p95Ms: 13 },
                    gitMs: { medianMs: 6, p95Ms: 7 },
                },
            },
        });
        expect(built?.backendTimings).toEqual({
            commits: {
                runMs: { medianMs: 12, p95Ms: 13 },
                gitMs: { medianMs: 6, p95Ms: 7 },
            },
        });
    });

    test("returns undefined for values that are not results lines", () => {
        expect(toResultsLine(null)).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            time: "not a time",
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            commit: 7,
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            repoSize: 7,
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            timings: "not timings",
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            timings: {
                "welcome:shown": {
                    medianMs: "100",
                    p95Ms: 110,
                    coldMs: 120,
                },
            },
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            resources: {
                peakMemoryKb: 1000,
            },
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            idleMemoryKb: "4000",
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            longTasks: "7",
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            backendTimings: "not backend timings",
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            backendTimings: {
                commits: {
                    runMs: { medianMs: "12", p95Ms: 13 },
                    gitMs: { medianMs: 6, p95Ms: 7 },
                },
            },
        })).toBeUndefined();
        expect(toResultsLine({
            ...valid,
            backendTimings: {
                commits: {
                    runMs: { medianMs: 12, p95Ms: 13 },
                },
            },
        })).toBeUndefined();
    });
});

describe("toBackendTimingRecords", () => {
    const io = makeIo({});

    test("returns the records in the file's order", () => {
        expect(toBackendTimingRecords("{\"run\":0,\"kind\":\"task\",\"name\":\"commits\",\"runMs\":1,\"gitMs\":1}\n{\"run\":1,\"kind\":\"task\",\"name\":\"commits\",\"runMs\":2,\"gitMs\":2}\n", "backend-timings.jsonl", io)).toEqual([
            {
                run: 0,
                kind: "task",
                name: "commits",
                runMs: 1,
                gitMs: 1,
            },
            {
                run: 1,
                kind: "task",
                name: "commits",
                runMs: 2,
                gitMs: 2,
            },
        ]);
    });

    test("returns an empty list for a file with no records", () => {
        expect(toBackendTimingRecords("", "backend-timings.jsonl", io)).toEqual([]);
        expect(toBackendTimingRecords("\n\n", "backend-timings.jsonl", io)).toEqual([]);
    });

    test("returns undefined for a line that is not valid JSON or not a backend timing record", () => {
        expect(toBackendTimingRecords("not JSON\n", "backend-timings.jsonl", io)).toBeUndefined();
        expect(toBackendTimingRecords("{\"run\":1}\n", "backend-timings.jsonl", io)).toBeUndefined();
        expect(io.lines).toContain("Line 1 of backend-timings.jsonl is not valid JSON.");
    });
});

describe("toTimingRecords", () => {
    const io = makeIo({});

    test("returns the records in the file's order", () => {
        expect(toTimingRecords("{\"run\":0,\"name\":\"a:b\",\"ms\":1}\n{\"run\":1,\"name\":\"a:b\",\"ms\":2}\n", "timings.jsonl", io)).toEqual([
            {
                run: 0,
                name: "a:b",
                ms: 1,
            },
            {
                run: 1,
                name: "a:b",
                ms: 2,
            },
        ]);
        expect(io.lines).toEqual([]);
    });

    test("returns undefined and writes why for a file with bad JSON, a bad record or no records", () => {
        expect(toTimingRecords("not JSON\n", "timings.jsonl", io)).toBeUndefined();
        expect(toTimingRecords("{\"run\":1}\n", "timings.jsonl", io)).toBeUndefined();
        expect(toTimingRecords("\n\n", "timings.jsonl", io)).toBeUndefined();
        expect(io.lines).toEqual([
            "Line 1 of timings.jsonl is not valid JSON.",
            "Line 1 of timings.jsonl is not a timing record.",
            "timings.jsonl holds no timing records.",
        ]);
    });
});

describe("runLineCommand", () => {
    const timings = [
        record(0, "splash:shown", 900),
        record(1, "splash:shown", 300),
        record(2, "splash:shown", 310),
        record(3, "splash:shown", 320),
        record(4, "splash:shown", 330),
        record(5, "splash:shown", 340),
    ].map(timingRecord => JSON.stringify(timingRecord)).join("\n");

    const baseArgs = [
        "line",
        "--scenario", "startup",
        "--commit", "abc123",
        "--machine", "machine1",
        "--run-count", "5",
        "--timings-file", "timings.jsonl",
    ];

    test("prints the results line as JSON, with the repo size, the resources, the idle memory and the long task count when given", async () => {
        const io = makeIo({
            "timings.jsonl": timings,
        });
        const exitCode = await runLineCommand([
            ...baseArgs.slice(1),
            "--repo-size", "small",
            "--resources", "{\"peakMemoryKb\":1000,\"cpuMs\":200,\"fileWatchers\":3}",
            "--idle-memory-kb", "4000",
            "--long-tasks", "7",
        ], io);
        expect(exitCode).toBe(0);
        const printed = JSON.parse(io.lines[0]) as IResultsLine;
        expect(printed.scenario).toBe("startup");
        expect(printed.repoSize).toBe("small");
        expect(printed.resources).toEqual({
            peakMemoryKb: 1000,
            cpuMs: 200,
            fileWatchers: 3,
        });
        expect(printed.idleMemoryKb).toBe(4000);
        expect(printed.longTasks).toBe(7);
        expect(printed.timings["splash:shown"].medianMs).toBe(320);
    });

    test("prints the results line without the optional fields when they are not given", async () => {
        const io = makeIo({
            "timings.jsonl": timings,
        });
        const exitCode = await runLineCommand(baseArgs.slice(1), io);
        expect(exitCode).toBe(0);
        const printed = JSON.parse(io.lines[0]) as IResultsLine;
        expect(printed.repoSize).toBeUndefined();
        expect(printed.resources).toBeUndefined();
        expect(printed.idleMemoryKb).toBeUndefined();
        expect(printed.longTasks).toBeUndefined();
        expect(printed.backendTimings).toBeUndefined();
    });

    test("prints the backend timings summed from the backend timings file when it is given", async () => {
        const io = makeIo({
            "timings.jsonl": timings,
            "backend-timings.jsonl": [
                backendRecord(0, "task", "commits", 99, 99),
                backendRecord(1, "task", "commits", 10, 5),
                backendRecord(2, "task", "commits", 20, 15),
                backendRecord(3, "task", "commits", 30, 25),
            ].map(backendTiming => JSON.stringify(backendTiming)).join("\n"),
        });
        const exitCode = await runLineCommand([
            ...baseArgs.slice(1),
            "--backend-timings-file", "backend-timings.jsonl",
        ], io);
        expect(exitCode).toBe(0);
        const printed = JSON.parse(io.lines[0]) as IResultsLine;
        expect(printed.backendTimings).toEqual({
            commits: {
                runMs: { medianMs: 20, p95Ms: 30 },
                gitMs: { medianMs: 15, p95Ms: 25 },
            },
        });
    });

    test("exits with 1 for an unreadable backend timings file and for a file with a bad record", async () => {
        const unreadableBackend = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--backend-timings-file", "backend-timings.jsonl",
        ], unreadableBackend)).toBe(1);
        expect(unreadableBackend.lines[0]).toContain("could not be read");

        const badBackend = makeIo({
            "timings.jsonl": timings,
            "backend-timings.jsonl": "{\"run\":1}\n",
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--backend-timings-file", "backend-timings.jsonl",
        ], badBackend)).toBe(1);
    });

    test("records the machine's id as where off GitHub Actions and the workflow's name on it", async () => {
        const local = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand(baseArgs.slice(1), local)).toBe(0);
        expect((JSON.parse(local.lines[0]) as IResultsLine).where).toBe("machine1");

        const inCi = makeIo({
            "timings.jsonl": timings,
        }, {
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "Release Linux",
        });
        expect(await runLineCommand(baseArgs.slice(1), inCi)).toBe(0);
        const printed = JSON.parse(inCi.lines[0]) as IResultsLine;
        expect(printed.where).toBe("Release Linux");
        expect(printed.machine).toBe("machine1");
    });

    test("exits with 2 when the run has no name to record where it was made under", async () => {
        const inCi = makeIo({
            "timings.jsonl": timings,
        }, {
            GITHUB_ACTIONS: "true",
        });
        expect(await runLineCommand(baseArgs.slice(1), inCi)).toBe(2);
        expect(inCi.lines[0]).toContain("cannot work out where the run was made");

        const noMachine = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand(withFlag(baseArgs.slice(1), "machine", ""), noMachine)).toBe(2);
        expect(noMachine.lines[0]).toContain("cannot work out where the run was made");
    });

    test("exits with 2 for missing flags, a bad run count, bad resources, a bad idle memory and a bad long task count", async () => {
        const missing = makeIo({});
        expect(await runLineCommand(["line", "--scenario", "startup"], missing)).toBe(2);
        expect(missing.lines[0]).toContain("missing the flags");

        const badCount = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand(withFlag(baseArgs.slice(1), "run-count", "many"), badCount)).toBe(2);

        const badResources = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--resources", "not JSON",
        ], badResources)).toBe(2);

        const wrongResources = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--resources", "{\"peakMemoryKb\":1}",
        ], wrongResources)).toBe(2);

        const badIdle = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--idle-memory-kb", "lots",
        ], badIdle)).toBe(2);

        const badLongTasks = makeIo({
            "timings.jsonl": timings,
        });
        expect(await runLineCommand([
            ...baseArgs.slice(1),
            "--long-tasks", "lots",
        ], badLongTasks)).toBe(2);
        expect(badLongTasks.lines[0]).toContain("--long-tasks lots is not a whole number of tasks");
    });

    test("exits with 1 for an unreadable timings file and for a file with bad or no records", async () => {
        const unreadable = makeIo({});
        expect(await runLineCommand(baseArgs.slice(1), unreadable)).toBe(1);
        expect(unreadable.lines[0]).toContain("could not be read");

        const badJson = makeIo({
            "timings.jsonl": "not JSON\n",
        });
        expect(await runLineCommand(baseArgs.slice(1), badJson)).toBe(1);

        const noRecords = makeIo({
            "timings.jsonl": "\n",
        });
        expect(await runLineCommand(baseArgs.slice(1), noRecords)).toBe(1);
    });
});

describe("runCheckCommand", () => {
    const results = [
        JSON.stringify(line("startup", undefined, 400)),
        JSON.stringify(line("open-repo", "large", 30)),
    ].join("\n");
    const baseArgs = [
        "check",
        "--where", "machine1",
        "--results-file", "results.jsonl",
        "--budgets-file", "budgets.json",
        "--scenarios", "startup,open-repo",
    ];
    const baseArgsWithoutWhere = [
        "check",
        "--results-file", "results.jsonl",
        "--budgets-file", "budgets.json",
        "--scenarios", "startup,open-repo",
    ];

    test("passes and prints the proposed budgets for the timings with no budget", async () => {
        const io = makeIo({
            "results.jsonl": results,
            "budgets.json": "{}",
        });
        const exitCode = await runCheckCommand(baseArgs.slice(1), io);
        expect(exitCode).toBe(0);
        expect(io.lines).toContain("startup, no repo welcome:shown has no budget; 125% of its median 400 ms would be 500 ms.");
        expect(io.lines).toContain("open-repo, large repo welcome:shown has no budget; 125% of its median 30 ms would be 38 ms.");
    });

    test("fails with a non-zero exit naming the scenario, the repo size, the timing, the median and the budget", async () => {
        const io = makeIo({
            "results.jsonl": results,
            "budgets.json": JSON.stringify({
                machine1: {
                    startup: {
                        none: {
                            "welcome:shown": 300,
                        },
                    },
                },
            }),
        });
        const exitCode = await runCheckCommand(baseArgs.slice(1), io);
        expect(exitCode).toBe(1);
        expect(io.lines).toContain("startup, no repo welcome:shown: the median 400 ms is over its budget of 300 ms.");
    });

    test("warns about a median more than 10% slower than the last run, and only when the run is not in CI", async () => {
        const slowerResults = [
            JSON.stringify(line("startup", undefined, 400)),
            JSON.stringify(line("startup", undefined, 500)),
        ].join("\n");
        const budgets = JSON.stringify({
            machine1: {
                startup: {
                    none: {
                        "welcome:shown": 600,
                    },
                },
            },
        });
        const local = makeIo({
            "results.jsonl": slowerResults,
            "budgets.json": budgets,
        });
        expect(await runCheckCommand(baseArgs.slice(1), local)).toBe(0);
        expect(local.lines).toEqual([
            "startup, no repo welcome:shown is 25% slower than the last run: 500 ms after 400 ms.",
        ]);

        const inCi = makeIo({
            "results.jsonl": slowerResults,
            "budgets.json": budgets,
        }, {
            GITHUB_ACTIONS: "true",
        });
        expect(await runCheckCommand(baseArgs.slice(1), inCi)).toBe(0);
        expect(inCi.lines).toEqual([]);
    });

    test("works out where the run was made from the machine's id off GitHub Actions and from the workflow's name on it, when no --where is given", async () => {
        const resultsOneLine = JSON.stringify(line("startup", undefined, 400));
        const budgets = JSON.stringify({
            machine1: {
                startup: {
                    none: {
                        "welcome:shown": 300,
                    },
                },
            },
            "Release Linux": {
                startup: {
                    none: {
                        "welcome:shown": 600,
                    },
                },
            },
        });
        const local = makeIo({
            "results.jsonl": resultsOneLine,
            "budgets.json": budgets,
        });
        expect(await runCheckCommand([...baseArgsWithoutWhere.slice(1), "--machine", "machine1"], local)).toBe(1);
        expect(local.lines).toContain("startup, no repo welcome:shown: the median 400 ms is over its budget of 300 ms.");

        const inCi = makeIo({
            "results.jsonl": JSON.stringify(line("startup", undefined, 400, "Release Linux")),
            "budgets.json": budgets,
        }, {
            GITHUB_ACTIONS: "true",
            GITHUB_WORKFLOW: "Release Linux",
        });
        expect(await runCheckCommand([...baseArgsWithoutWhere.slice(1), "--machine", "machine1"], inCi)).toBe(0);
        expect(inCi.lines).toEqual([]);
    });

    test("exits with 2 when no --where is given and the run has no name to be checked under", async () => {
        const io = makeIo({});
        expect(await runCheckCommand(baseArgsWithoutWhere.slice(1), io)).toBe(2);
        expect(io.lines[0]).toContain("cannot work out where the run was made");
    });

    test("exits with 2 for missing flags and for no scenario names", async () => {
        const missing = makeIo({});
        expect(await runCheckCommand(["check"], missing)).toBe(2);
        expect(missing.lines[0]).toContain("missing the flags");

        const noScenarios = makeIo({});
        expect(await runCheckCommand(withFlag(baseArgs.slice(1), "scenarios", ""), noScenarios)).toBe(2);
    });

    test("exits with 1 for unreadable or broken files and for no line where the run was made", async () => {
        const unreadable = makeIo({});
        expect(await runCheckCommand(baseArgs.slice(1), unreadable)).toBe(1);

        const unreadableBudgets = makeIo({
            "results.jsonl": results,
        });
        expect(await runCheckCommand(baseArgs.slice(1), unreadableBudgets)).toBe(1);
        expect(unreadableBudgets.lines[0]).toContain("The budgets file budgets.json could not be read.");

        const badBudgetsJson = makeIo({
            "results.jsonl": results,
            "budgets.json": "not JSON",
        });
        expect(await runCheckCommand(baseArgs.slice(1), badBudgetsJson)).toBe(1);

        const budgetsNotObject = makeIo({
            "results.jsonl": results,
            "budgets.json": "[]",
        });
        expect(await runCheckCommand(baseArgs.slice(1), budgetsNotObject)).toBe(1);

        const badResultLine = makeIo({
            "results.jsonl": "not JSON\n",
            "budgets.json": "{}",
        });
        expect(await runCheckCommand(baseArgs.slice(1), badResultLine)).toBe(1);

        const brokenResultLine = makeIo({
            "results.jsonl": "{\"time\":\"2026-12-19T00:00:00Z\"}\n",
            "budgets.json": "{}",
        });
        expect(await runCheckCommand(baseArgs.slice(1), brokenResultLine)).toBe(1);

        const otherWhere = makeIo({
            "results.jsonl": JSON.stringify(line("startup", undefined, 400, "machine2")),
            "budgets.json": "{}",
        });
        expect(await runCheckCommand(baseArgs.slice(1), otherWhere)).toBe(1);
        expect(otherWhere.lines[0]).toContain("holds no line for machine1");
    });
});

describe("runTrimCommand", () => {
    test("writes back the text of the lines the cap keeps and prints how many it dropped", async () => {
        const text = resultsTextOverTheCap();
        const io = makeIo({
            "results.jsonl": text,
        });
        expect(await runTrimCommand(["--results-file", "results.jsonl"], io)).toBe(0);
        expect(io.lines).toEqual(["Trimmed results.jsonl from 8 result lines to 6."]);
        expect(io.written["results.jsonl"]).toBe(text.split("\n").slice(2).join("\n"));
    });

    test("writes nothing and prints nothing when every group is already within the cap", async () => {
        const io = makeIo({
            "results.jsonl": `${JSON.stringify(line("startup", undefined, 100))}\n`,
        });
        expect(await runTrimCommand(["--results-file", "results.jsonl"], io)).toBe(0);
        expect(io.written).toEqual({});
        expect(io.lines).toEqual([]);
    });

    test("exits with 2 when the results file flag is missing", async () => {
        const io = makeIo({});
        expect(await runTrimCommand([], io)).toBe(2);
        expect(io.lines).toEqual(["The trim command is missing the flag --results-file."]);
    });

    test("exits with 1 for an unreadable file, a broken line and a file it cannot write", async () => {
        const unreadable = makeIo({});
        expect(await runTrimCommand(["--results-file", "results.jsonl"], unreadable)).toBe(1);
        expect(unreadable.lines[0]).toContain("The results file results.jsonl could not be read.");

        const badJson = makeIo({
            "results.jsonl": "not JSON\n",
        });
        expect(await runTrimCommand(["--results-file", "results.jsonl"], badJson)).toBe(1);
        expect(badJson.lines[0]).toContain("Line 1 of the results file results.jsonl is not valid JSON.");

        const brokenLine = makeIo({
            "results.jsonl": "{\"time\":\"2026-12-19T00:00:00Z\"}\n",
        });
        expect(await runTrimCommand(["--results-file", "results.jsonl"], brokenLine)).toBe(1);
        expect(brokenLine.lines[0]).toContain("Line 1 of the results file results.jsonl is not a results line.");

        const readOnly = makeIo({
            UNWRITABLE: resultsTextOverTheCap(),
        });
        expect(await runTrimCommand(["--results-file", "UNWRITABLE"], readOnly)).toBe(1);
        expect(readOnly.lines[0]).toContain("The results file UNWRITABLE could not be written.");
        expect(readOnly.written).toEqual({});
    });
});

describe("cliMain", () => {
    test("prints the usage and exits with 2 for no command, and with 2 for an unknown command", async () => {
        const none = makeIo({});
        expect(await cliMain([], none)).toBe(2);
        expect(none.lines[0]).toContain("Usage:");

        const unknown = makeIo({});
        expect(await cliMain(["summarise"], unknown)).toBe(2);
        expect(unknown.lines[0]).toContain("The command summarise is not line, check or trim.");
    });

    test("runs the line command, the check command and the trim command", async () => {
        const timings = [
            record(0, "a:b", 10),
            record(1, "a:b", 11),
            record(2, "a:b", 12),
            record(3, "a:b", 13),
            record(4, "a:b", 14),
            record(5, "a:b", 15),
        ].map(timingRecord => JSON.stringify(timingRecord)).join("\n");
        const io = makeIo({
            "timings.jsonl": timings,
        });
        expect(await cliMain([
            "line",
            "--scenario", "startup",
            "--commit", "abc123",
            "--machine", "machine1",
            "--run-count", "5",
            "--timings-file", "timings.jsonl",
        ], io)).toBe(0);

        io.lines = [];
        const files: Record<string, string> = {
            "timings.jsonl": timings,
        };
        const checkIo = makeIo(files);
        expect(await cliMain([
            "check",
            "--where", "machine1",
            "--results-file", "results.jsonl",
            "--budgets-file", "budgets.json",
            "--scenarios", "startup",
        ], checkIo)).toBe(1);

        const trimIo = makeIo({
            "results.jsonl": resultsTextOverTheCap(),
        });
        expect(await cliMain([
            "trim",
            "--results-file", "results.jsonl",
        ], trimIo)).toBe(0);
        expect(trimIo.lines).toEqual(["Trimmed results.jsonl from 8 result lines to 6."]);
    });
});