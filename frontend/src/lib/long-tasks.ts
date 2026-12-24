//
// The long task counting the performance tests use: in test mode, counts the tasks that blocked
// the UI thread for longer than 50 milliseconds, so every performance scenario can report how
// much of its run kept the page from drawing. The web view reports long tasks through a
// PerformanceObserver of the "longtask" entry type where it supports one; where it does not, the
// count comes from a timer that measures its own lateness, because a timer whose gap between two
// ticks is longer than its interval plus the threshold means a task blocked the UI thread for
// about that long. docs/performance-tests.md explains how each system web view counts them.
//

//
// A task that blocked the UI thread for longer than this, in milliseconds, is a long task: the
// number the performance tests report, and the threshold the PerformanceObserver's longtask entry
// type reports tasks against itself.
//
export const LONG_TASK_THRESHOLD_MS = 50;

//
// The gap between two ticks of the timer fallback, in milliseconds. The timer counts a gap longer
// than this plus LONG_TASK_THRESHOLD_MS as one blocked task, so a task that blocked the UI thread
// for just over 50 ms delays the next tick past the gap and is counted.
//
export const LONG_TASK_TIMER_INTERVAL_MS = 50;

//
// How the count was made: "long-task-observer" where the web view reports long tasks itself, and
// "timer" where the timer fallback counts them.
//
export type LongTaskMethod = "long-task-observer" | "timer";

//
// The count and the method, as the long-tasks test command returns them.
//
export interface ILongTaskReport {
    // How many tasks blocked the UI thread for longer than 50 ms since the last call.
    count: number;

    // How the count was made.
    method: LongTaskMethod;
}

//
// One task the web view's PerformanceObserver reported, with how long it blocked the UI thread.
//
export interface IPerformanceObserverEntry {
    // How long the task blocked the UI thread, in milliseconds.
    duration: number;
}

//
// The list of tasks a PerformanceObserver's callback is given.
//
export interface IPerformanceObserverList {
    // The tasks reported since the last call.
    getEntries(): IPerformanceObserverEntry[];
}

//
// The long task observer the web view makes, started on the entry types it is given.
//
export interface ILongTaskObserver {
    // Starts watching the entry types, as PerformanceObserver.observe takes them.
    observe(options: { entryTypes: string[] }): void;
}

//
// The web view's PerformanceObserver constructor, in the part the counting uses: it makes an
// observer whose callback is given the reported tasks, and lists the entry types it supports, or
// undefined where the web view reports none.
//
export interface IPerformanceObserverConstructor {
    new(callback: (list: IPerformanceObserverList) => void): ILongTaskObserver;
    supportedEntryTypes: readonly string[] | undefined;
}

//
// The web view's clock, in the part the counting uses: the time the timer fallback measures its
// own lateness against.
//
export interface IPerformanceClock {
    // The current time in milliseconds since the page's time origin.
    now(): number;
}

//
// The raw window the counting runs on, so the tests can give a fake: the web view's
// PerformanceObserver, its clock and its timers.
//
export interface ILongTaskWindow {
    // The web view's PerformanceObserver constructor, or undefined where the web view has none.
    PerformanceObserver: IPerformanceObserverConstructor | undefined;

    // The web view's clock.
    performance: IPerformanceClock;

    // The web view's interval timer, which the timer fallback runs on.
    setInterval(callback: () => void, intervalMs: number): number;

    // Clears an interval timer.
    clearInterval(handle: number): void;
}

//
// The counter the counting runs on: take() returns the count and the method since the last call
// and clears the count, so each performance run reports the tasks its own run blocked on.
//
export interface ILongTaskCounter {
    // Returns the count and the method since the last call, then clears the count.
    take(): ILongTaskReport;
}

//
// Starts counting the tasks that blocked the UI thread for longer than 50 ms on the window, and
// returns the counter the performance tests read. Where the window's PerformanceObserver supports
// the "longtask" entry type the observer's entries are counted, each task over the threshold
// counting as one; where it does not, the timer fallback counts: a gap between two of its ticks
// longer than its interval plus the threshold means a task blocked the UI thread for about that
// long, and counts as one. The count starts at zero and runs for as long as the page is open.
//
export function startLongTaskCounting(win: ILongTaskWindow): ILongTaskCounter {
    let count = 0;
    let method: LongTaskMethod = "timer";
    let observer: ILongTaskObserver | undefined;
    if (win.PerformanceObserver !== undefined) {
        const supportedEntryTypes = win.PerformanceObserver.supportedEntryTypes;
        if (supportedEntryTypes !== undefined && supportedEntryTypes.includes("longtask")) {
            observer = new win.PerformanceObserver(list => {
                for (const entry of list.getEntries()) {
                    if (entry.duration > LONG_TASK_THRESHOLD_MS) {
                        count += 1;
                    }
                }
            });
            observer.observe({
                entryTypes: ["longtask"],
            });
        }
    }
    if (observer !== undefined) {
        method = "long-task-observer";
    }
    else {
        let lastTickMs = win.performance.now();
        win.setInterval(() => {
            const nowMs = win.performance.now();
            const gapMs = nowMs - lastTickMs;
            lastTickMs = nowMs;
            if (gapMs > LONG_TASK_TIMER_INTERVAL_MS + LONG_TASK_THRESHOLD_MS) {
                count += 1;
            }
        }, LONG_TASK_TIMER_INTERVAL_MS);
    }
    return {
        take(): ILongTaskReport {
            const report = {
                count,
                method,
            };
            count = 0;
            return report;
        },
    };
}

//
// Works out the result of the long-tasks test command: the count and the method since the last
// call, as JSON text, because a result's value is text.
//
export function takeLongTaskResult(counter: ILongTaskCounter): { ok: boolean; value: string } {
    const report = counter.take();
    return {
        ok: true,
        value: JSON.stringify(report),
    };
}
