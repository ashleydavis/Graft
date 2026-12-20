//
// The scroll smoothness measurement the performance tests use: records the gaps between the web
// view's requestAnimationFrame callbacks over a period, and counts the frames the display dropped,
// so a scenario can time how smoothly a page scrolls. No scenario uses it yet; the scroll
// smoothness scenario, which comes with the features it scrolls, does.
//

//
// One measurement over a period.
//
export interface IFrameMeasurement {
    // The gap between each pair of consecutive requestAnimationFrame callbacks, in milliseconds,
    // oldest first: the time each frame took.
    frameTimesMs: number[];

    // How many of those gaps are longer than 1.5 frames at the display's refresh rate, which is what
    // a dropped frame is: the web view missed the frame it should have drawn.
    droppedFrames: number;
}

//
// The window members the measurement uses.
//
export interface IFrameWindow {
    requestAnimationFrame(callback: (timeMs: number) => void): number;
    setTimeout(callback: () => void, delayMs: number): number;
    clearTimeout(handle: number): void;
}

//
// How long past the period the measurement still waits for a frame before it ends: a second, so a
// window whose frames have stopped, such as a hidden one, still ends the measurement with the
// frames it got instead of never resolving.
//
const FRAME_STALL_MS = 1000;

//
// Returns the middle value of a sorted list of numbers, or the mean of the two middle ones when the
// list holds an even count, so one odd gap leaves the estimate of the frame period unchanged.
//
export function middleValue(sorted: number[]): number {
    console.assert(sorted.length > 0, "The middle value of an empty list was asked for.");
    const middle = Math.floor(sorted.length / 2);
    if (sorted.length % 2 === 1) {
        return sorted[middle];
    }
    return (sorted[middle - 1] + sorted[middle]) / 2;
}

//
// Records the gaps between requestAnimationFrame callbacks for periodMs milliseconds and returns
// them with the number of dropped frames. A gap counts as dropped when it is longer than 1.5 times
// the frame period. The web view has no API for the display's refresh rate, so the frame period is
// estimated as the middle gap: with frames mostly on time the middle gap is the refresh period.
//
export function recordFrameTimes(windowLike: IFrameWindow, periodMs: number): Promise<IFrameMeasurement> {
    console.assert(periodMs > 0, `The measurement period ${periodMs} is not positive.`);
    return new Promise<IFrameMeasurement>(resolve => {
        const times: number[] = [];
        let finished = false;
        function finish(): void {
            if (finished) {
                return;
            }
            finished = true;
            windowLike.clearTimeout(guardHandle);
            const gaps: number[] = [];
            for (let index = 1; index < times.length; index += 1) {
                const gap = times[index] - times[index - 1];
                console.assert(gap > 0, `The frame gap ${gap} is not positive.`);
                gaps.push(gap);
            }
            let droppedFrames = 0;
            if (gaps.length > 0) {
                const frameMs = middleValue([...gaps].sort((first, second) => first - second));
                for (const gap of gaps) {
                    if (gap > frameMs * 1.5) {
                        droppedFrames += 1;
                    }
                }
            }
            resolve({
                frameTimesMs: gaps,
                droppedFrames: droppedFrames,
            });
        }
        function step(timeMs: number): void {
            console.assert(typeof timeMs === "number", `The frame time ${timeMs} is not a number.`);
            times.push(timeMs);
            if (times.length > 1 && timeMs - times[0] >= periodMs) {
                finish();
                return;
            }
            windowLike.requestAnimationFrame(step);
        }
        const guardHandle = windowLike.setTimeout(finish, periodMs + FRAME_STALL_MS);
        windowLike.requestAnimationFrame(step);
    });
}