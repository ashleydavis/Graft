//
// The backend's performance timings: how long each message and each task ran and how long its `git`
// commands ran. The backend records them only in test mode and sends each as an event of the app's
// own, which the layout receives through window.ziggy.onEvent, and the perf-marks test command
// hands them to the performance tests beside the frontend's marks.
//

//
// One backend timing record, as the backend sends it and the perf-marks test command returns it. The
// type names the record, as every event of the app's own does, so the layout can pick these out from
// the app's other events.
//
export interface IBackendTiming {
    // What the record is: "backend-timing".
    type: string;

    // What was timed: a task or a message.
    kind: string;

    // The task type or the message's name.
    name: string;

    // How long the handler ran, in whole milliseconds.
    runMs: number;

    // The total time the `git` commands ran, in whole milliseconds.
    gitMs: number;
}

//
// The records kept since the last call, oldest first. It is a module variable because the records
// arrive as events between the perf-marks calls, which are not part of any component, so there is no
// React state to keep them in. The backend sends them only in test mode, so this stays empty outside
// it, and takeBackendTimings empties it, so each call returns only the records that are new.
//
let keptTimings: IBackendTiming[] = [];

//
// Returns whether the data an app event carries is a backend timing record, so the layout keeps the
// records and leaves the app's other events alone.
//
export function isBackendTimingEvent(value: unknown): value is IBackendTiming {
    if (typeof value !== "object") {
        return false;
    }
    if (value === null) {
        return false;
    }
    if (Reflect.get(value, "type") !== "backend-timing") {
        return false;
    }
    if (typeof Reflect.get(value, "kind") !== "string") {
        return false;
    }
    if (typeof Reflect.get(value, "name") !== "string") {
        return false;
    }
    if (typeof Reflect.get(value, "runMs") !== "number") {
        return false;
    }
    return typeof Reflect.get(value, "gitMs") === "number";
}

//
// Keeps a backend timing record the backend sent, for the perf-marks test command to return.
//
export function recordBackendTiming(timing: IBackendTiming): void {
    keptTimings.push(timing);
}

//
// Returns every backend timing kept since the last call, oldest first, and clears them, so each call
// returns only the records that are new.
//
export function takeBackendTimings(): IBackendTiming[] {
    const taken = keptTimings;
    keptTimings = [];
    return taken;
}