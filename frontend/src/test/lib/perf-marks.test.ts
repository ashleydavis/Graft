//
// Tests the performance marks: on a fake of window.performance, checks a mark is recorded only in
// test mode, that the marks are returned oldest first with their time since the Unix epoch and
// that taking them clears them, so the next call returns only new marks.
//

import { isTestMode, recordPerfMark, takePerfMarks } from "../../lib/perf-marks";
import { FAKE_MARK_STEP_MS, installFakePerformance, leaveTestMode } from "../fake-performance";

afterEach(() => {
    leaveTestMode();
});

describe("isTestMode", () => {
    test("is true when the query string has testMode=1", () => {
        expect(isTestMode("?testMode=1")).toBe(true);
    });

    test("is false when testMode is anything else or missing", () => {
        expect(isTestMode("?testMode=0")).toBe(false);
        expect(isTestMode("")).toBe(false);
    });
});

describe("recordPerfMark", () => {
    test("records a mark with the name in test mode", () => {
        const fake = installFakePerformance(true);
        recordPerfMark("welcome:shown");
        expect(fake.marks.map(mark => mark.name)).toEqual([
            "welcome:shown",
        ]);
    });

    test("records nothing outside test mode", () => {
        const fake = installFakePerformance(false);
        recordPerfMark("welcome:shown");
        expect(fake.marks).toEqual([]);
    });
});

describe("takePerfMarks", () => {
    test("returns the marks oldest first with their time since the Unix epoch", () => {
        installFakePerformance(true);
        recordPerfMark("open-repo:clicked");
        recordPerfMark("repo-details:shown");
        expect(takePerfMarks()).toEqual([
            {
                name: "open-repo:clicked",
                epochMs: performance.timeOrigin + FAKE_MARK_STEP_MS,
            },
            {
                name: "repo-details:shown",
                epochMs: performance.timeOrigin + (FAKE_MARK_STEP_MS * 2),
            },
        ]);
    });

    test("clears the marks, so the next call returns only marks recorded after it", () => {
        const fake = installFakePerformance(true);
        recordPerfMark("open-repo:clicked");
        takePerfMarks();
        expect(fake.marks).toEqual([]);
        expect(takePerfMarks()).toEqual([]);
    });
});
