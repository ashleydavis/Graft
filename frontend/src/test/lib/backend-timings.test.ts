//
// Tests the backend's performance timings the frontend keeps: that a backend timing record is picked
// out from the app's other events by its shape, that the records kept are returned oldest first, and
// that taking them clears them, so the next call returns only the records that are new.
//

import { IBackendTiming, isBackendTimingEvent, recordBackendTiming, takeBackendTimings } from "../../lib/backend-timings";

//
// A backend timing record the backend would send for a task.
//
function taskTiming(name: string, runMs: number, gitMs: number): IBackendTiming {
    return {
        type: "backend-timing",
        kind: "task",
        name,
        runMs,
        gitMs,
    };
}

beforeEach(() => {
    //
    // The records are kept in a module variable, so each test starts with none.
    //
    takeBackendTimings();
});

describe("isBackendTimingEvent", () => {
    test("is true for a backend timing record", () => {
        expect(isBackendTimingEvent(taskTiming("commits", 12, 8))).toBe(true);
    });

    test("is false for a message that is not an object", () => {
        expect(isBackendTimingEvent(null)).toBe(false);
        expect(isBackendTimingEvent("backend-timing")).toBe(false);
        expect(isBackendTimingEvent(42)).toBe(false);
        expect(isBackendTimingEvent(undefined)).toBe(false);
    });

    test("is false when the type is not backend-timing", () => {
        expect(isBackendTimingEvent({
            type: "git-command",
            kind: "task",
            name: "commits",
            runMs: 1,
            gitMs: 1,
        })).toBe(false);
        expect(isBackendTimingEvent({
            kind: "task",
            name: "commits",
            runMs: 1,
            gitMs: 1,
        })).toBe(false);
    });

    test("is false when a field is missing or of the wrong type", () => {
        expect(isBackendTimingEvent({
            type: "backend-timing",
            kind: "task",
            name: "commits",
            runMs: "12",
            gitMs: 8,
        })).toBe(false);
        expect(isBackendTimingEvent({
            type: "backend-timing",
            kind: "task",
            name: "commits",
            gitMs: 8,
        })).toBe(false);
        expect(isBackendTimingEvent({
            type: "backend-timing",
            kind: 1,
            name: "commits",
            runMs: 12,
            gitMs: 8,
        })).toBe(false);
        expect(isBackendTimingEvent({
            type: "backend-timing",
            kind: "task",
            name: 1,
            runMs: 12,
            gitMs: 8,
        })).toBe(false);
    });
});

describe("recordBackendTiming and takeBackendTimings", () => {
    test("returns the records kept, oldest first", () => {
        recordBackendTiming(taskTiming("commits", 12, 8));
        recordBackendTiming({
            type: "backend-timing",
            kind: "message",
            name: "zoom",
            runMs: 1,
            gitMs: 0,
        });
        expect(takeBackendTimings()).toEqual([
            {
                type: "backend-timing",
                kind: "task",
                name: "commits",
                runMs: 12,
                gitMs: 8,
            },
            {
                type: "backend-timing",
                kind: "message",
                name: "zoom",
                runMs: 1,
                gitMs: 0,
            },
        ]);
    });

    test("clears the records, so the next call returns only the records kept after it", () => {
        recordBackendTiming(taskTiming("commits", 12, 8));
        expect(takeBackendTimings()).toHaveLength(1);
        expect(takeBackendTimings()).toEqual([]);
    });

    test("returns an empty list when nothing was kept", () => {
        expect(takeBackendTimings()).toEqual([]);
    });
});