//
// The performance marks: named moments, such as the welcome page being shown, that Graft records
// in test mode so the performance tests can time what a user waits on. Graft records them with
// the web view's own performance.mark, and the perf-marks test command hands them to the
// performance tests.
//

//
// One recorded mark, as the perf-marks test command returns it.
//
export interface IPerfMark {
    // The mark's name, written <feature>:<step>, such as "welcome:shown".
    name: string;

    // When the mark was recorded, in milliseconds since the Unix epoch, so the performance tests
    // can compare it with a time from outside the web view, such as when the process started.
    epochMs: number;
}

//
// Returns whether the page's query string puts Graft in test mode, which the native app does only
// when Graft was started with --remote-control, so marks are recorded only while the performance
// tests or smoke tests drive it.
//
export function isTestMode(search: string): boolean {
    if (search !== "") console.assert(search.startsWith("?"), `The query string ${search} does not start with "?".`);
    console.assert(!search.includes("#"), `The query string ${search} holds the page's fragment.`);
    return new URLSearchParams(search).get("testMode") === "1";
}

//
// Records a mark with the name, written <feature>:<step>, only when Graft is in test mode, so a
// user's Graft keeps no marks.
//
export function recordPerfMark(name: string): void {
    console.assert(name.includes(":"), `The performance mark ${name} is not named <feature>:<step>.`);
    console.assert(name === name.trim(), `The performance mark "${name}" has spaces at its ends.`);
    if (isTestMode(window.location.search)) {
        performance.mark(name);
    }
}

//
// Returns every mark recorded since the last call, oldest first, with its time since the Unix
// epoch, and clears them, so each call returns only the marks that are new.
//
export function takePerfMarks(): IPerfMark[] {
    const marks = performance.getEntriesByType("mark").map(entry => ({
        name: entry.name,
        epochMs: performance.timeOrigin + entry.startTime,
    }));
    console.assert(marks.every(mark => mark.epochMs >= performance.timeOrigin), "A performance mark is dated before the page's time origin.");
    performance.clearMarks();
    console.assert(performance.getEntriesByType("mark").length === 0, "The performance marks were not cleared.");
    return marks;
}
