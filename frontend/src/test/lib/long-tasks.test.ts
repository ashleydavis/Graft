//
// Tests the long task counting on a fake window whose PerformanceObserver, clock and timers the
// test drives itself: the observer's entries are counted where the web view supports the longtask
// entry type and tasks at or under 50 ms are not counted, the observer is started on the longtask
// entry type, the timer fallback counts gaps between its ticks longer than its interval plus the
// threshold where the web view has no usable observer, take() returns the count and the method
// since the last call and clears the count, and the long-tasks command's result holds the report
// as JSON.
//

import { ILongTaskWindow, LONG_TASK_TIMER_INTERVAL_MS, LONG_TASK_THRESHOLD_MS, startLongTaskCounting, takeLongTaskResult } from "../../lib/long-tasks";

//
// A fake window whose observer callback and timer tick the test fires itself, and whose clock the
// test sets itself.
//
interface IFakeLongTaskWindow extends ILongTaskWindow {
    // Fires the observer's callback with the given task durations.
    deliver(durationsMs: number[]): void;

    // Fires one tick of the timer fallback.
    tick(): void;

    // Sets the clock's reading.
    setNow(nowMs: number): void;

    // The entry types the observer was started on, or undefined before it is started.
    observedEntryTypes: string[] | undefined;
}

//
// Builds the fake window. The PerformanceObserver it holds supports the entry types given, or is
// undefined when types is undefined, as a web view with no PerformanceObserver is.
//
function makeFakeLongTaskWindow(types: readonly string[] | undefined): IFakeLongTaskWindow {
    let observerCallback: ((list: { getEntries(): { duration: number }[] }) => void) | undefined;
    let tickCallback: (() => void) | undefined;
    let nowMs = 0;
    const fake: IFakeLongTaskWindow = {
        PerformanceObserver: types === undefined ? undefined : class FakeObserver {
            static supportedEntryTypes = types;

            constructor(callback: (list: { getEntries(): { duration: number }[] }) => void) {
                observerCallback = callback;
            }

            observe(options: { entryTypes: string[] }): void {
                //
                // The fake records the entry types the counting starts the observer on, so a test
                // can check they are the longtask entry type. The test fires the callback itself.
                //
                fake.observedEntryTypes = options.entryTypes;
            }
        },
        performance: {
            now(): number {
                return nowMs;
            },
        },
        setInterval(callback: () => void): number {
            tickCallback = callback;
            return 1;
        },
        clearInterval(): void {
            tickCallback = undefined;
        },
        observedEntryTypes: undefined,
        deliver(durationsMs: number[]): void {
            expect(observerCallback).not.toBeUndefined();
            observerCallback?.({
                getEntries(): { duration: number }[] {
                    return durationsMs.map(duration => ({ duration }));
                },
            });
        },
        tick(): void {
            expect(tickCallback).not.toBeUndefined();
            tickCallback?.();
        },
        setNow(nextNowMs: number): void {
            nowMs = nextNowMs;
        },
    };
    return fake;
}

describe("startLongTaskCounting", () => {
    test("counts the observer's entries over the threshold where the web view supports the longtask entry type", () => {
        const fake = makeFakeLongTaskWindow(["longtask", "mark"]);
        const counter = startLongTaskCounting(fake);
        fake.deliver([51, 50, 120]);
        const report = counter.take();
        expect(report.count).toBe(2);
        expect(report.method).toBe("long-task-observer");
    });

    test("starts the observer on the longtask entry type", () => {
        const fake = makeFakeLongTaskWindow(["longtask"]);
        startLongTaskCounting(fake);
        expect(fake.observedEntryTypes).toEqual(["longtask"]);
    });

    test("counts nothing from observer entries at or under the threshold", () => {
        const fake = makeFakeLongTaskWindow(["longtask"]);
        const counter = startLongTaskCounting(fake);
        fake.deliver([LONG_TASK_THRESHOLD_MS, 10]);
        expect(counter.take().count).toBe(0);
    });

    test("clears the count on take, so each call reports the tasks since the last", () => {
        const fake = makeFakeLongTaskWindow(["longtask"]);
        const counter = startLongTaskCounting(fake);
        fake.deliver([60]);
        expect(counter.take().count).toBe(1);
        expect(counter.take().count).toBe(0);
        fake.deliver([60, 60]);
        expect(counter.take().count).toBe(2);
    });

    test("counts the timer's late ticks where the web view has no PerformanceObserver", () => {
        const fake = makeFakeLongTaskWindow(undefined);
        const counter = startLongTaskCounting(fake);
        //
        // The first tick lands on time: the gap from the clock's reading at the start is one
        // interval, which is not over the interval plus the threshold.
        //
        fake.setNow(LONG_TASK_TIMER_INTERVAL_MS);
        fake.tick();
        expect(counter.take().count).toBe(0);
        //
        // The next tick is 60 ms late, so a task blocked the UI thread for about that long.
        //
        fake.setNow(LONG_TASK_TIMER_INTERVAL_MS * 2 + 60);
        fake.tick();
        expect(counter.take().count).toBe(1);
    });

    test("does not count a tick within the interval plus the threshold", () => {
        const fake = makeFakeLongTaskWindow(undefined);
        const counter = startLongTaskCounting(fake);
        fake.setNow(LONG_TASK_TIMER_INTERVAL_MS);
        fake.tick();
        fake.setNow(LONG_TASK_TIMER_INTERVAL_MS * 2 + LONG_TASK_THRESHOLD_MS);
        fake.tick();
        expect(counter.take().count).toBe(0);
    });

    test("falls back to the timer where the web view's PerformanceObserver does not support longtask", () => {
        const fake = makeFakeLongTaskWindow(["mark", "measure"]);
        const counter = startLongTaskCounting(fake);
        expect(counter.take().method).toBe("timer");
    });
});

describe("takeLongTaskResult", () => {
    test("returns the count and the method since the last call as JSON", () => {
        const fake = makeFakeLongTaskWindow(["longtask"]);
        const counter = startLongTaskCounting(fake);
        fake.deliver([60]);
        expect(takeLongTaskResult(counter)).toEqual({
            ok: true,
            value: JSON.stringify({
                count: 1,
                method: "long-task-observer",
            }),
        });
        expect(takeLongTaskResult(counter)).toEqual({
            ok: true,
            value: JSON.stringify({
                count: 0,
                method: "long-task-observer",
            }),
        });
    });
});
