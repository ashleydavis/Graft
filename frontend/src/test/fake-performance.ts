//
// A fake of the web view's performance marks, because jsdom has no performance.mark. It puts
// mark, getEntriesByType and clearMarks on window.performance, records the marks in a list a test
// reads, and puts the page in or out of test mode through its query string.
//

//
// A mark the fake recorded.
//
export interface IFakeMark {
    // The mark's name.
    name: string;

    // The time since the page's time origin the fake gave it, in milliseconds.
    startTime: number;
}

//
// The fake's recorded marks, which a test reads.
//
export interface IFakePerformance {
    // Every mark recorded and not cleared, oldest first.
    marks: IFakeMark[];
}

//
// The time the fake gives the first mark, after the page's time origin, in milliseconds. The
// fake adds the same again for each later mark, so each mark has a time of its own.
//
export const FAKE_MARK_STEP_MS = 10;

//
// Installs the fake on window.performance, puts the page in test mode when testMode is true and
// out of it otherwise, and returns the fake's recorded marks.
//
export function installFakePerformance(testMode: boolean): IFakePerformance {
    if (testMode) {
        window.history.replaceState({}, "", "/?testMode=1");
    }
    else {
        window.history.replaceState({}, "", "/");
    }
    const fake: IFakePerformance = {
        marks: [],
    };
    Object.defineProperty(window.performance, "mark", {
        configurable: true,
        value(name: string): void {
            fake.marks.push({
                name,
                startTime: FAKE_MARK_STEP_MS * (fake.marks.length + 1),
            });
        },
    });
    Object.defineProperty(window.performance, "getEntriesByType", {
        configurable: true,
        value(type: string): IFakeMark[] {
            expect(type).toBe("mark");
            return [...fake.marks];
        },
    });
    Object.defineProperty(window.performance, "clearMarks", {
        configurable: true,
        value(): void {
            fake.marks = [];
        },
    });
    return fake;
}

//
// Takes the page out of test mode, as every other test expects it.
//
export function leaveTestMode(): void {
    window.history.replaceState({}, "", "/");
}
