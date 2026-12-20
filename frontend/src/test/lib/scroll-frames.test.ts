//
// Tests the scroll smoothness measurement on a fake window whose frames and guard timer the test
// fires itself: the gaps between requestAnimationFrame callbacks are returned in order, a gap just
// over 1.5 frames at the display's refresh rate counts as dropped and one just under does not, the
// middle gap estimates the frame period for even and odd counts alike, and the measurement ends
// when the period has passed or when the frames stop and the guard timer fires.
//

import { middleValue, recordFrameTimes } from "../../lib/scroll-frames";
import type { IFrameWindow } from "../../lib/scroll-frames";

//
// A fake window whose frames and guard timer the test fires itself.
//
interface IFakeFrameWindow extends IFrameWindow {
    deliver(timeMs: number): void;
    fireGuard(): void;
}

//
// Builds the fake window, and returns it with the ways to fire its callbacks.
//
function makeFakeWindow(): IFakeFrameWindow {
    let frameCallback: ((timeMs: number) => void) | undefined;
    let guardCallback: (() => void) | undefined;
    const fake: IFakeFrameWindow = {
        requestAnimationFrame(callback: (timeMs: number) => void): number {
            frameCallback = callback;
            return 1;
        },
        setTimeout(callback: () => void): number {
            guardCallback = callback;
            return 2;
        },
        clearTimeout(): void {
            //
            // Only the guard timer is a timer here: a real window's clearTimeout leaves pending
            // animation frames alone, so the fake does too.
            //
            guardCallback = undefined;
        },
        deliver(timeMs: number): void {
            expect(frameCallback).not.toBeUndefined();
            frameCallback?.(timeMs);
        },
        fireGuard(): void {
            expect(guardCallback).not.toBeUndefined();
            guardCallback?.();
        },
    };
    return fake;
}

describe("middleValue", () => {
    test("returns the middle value of an odd count and the mean of the two middle ones of an even count", () => {
        expect(middleValue([10, 20, 30])).toBe(20);
        expect(middleValue([10, 10, 20, 20])).toBe(15);
    });
});

describe("recordFrameTimes", () => {
    test("returns the gaps between the callbacks in order, with the dropped frames counted", async () => {
        const fake = makeFakeWindow();
        const measurement = recordFrameTimes(fake, 100);
        //
        // Ten gaps of 10 ms and one of 15.5 ms: the middle gap is 10 ms, so the refresh period is
        // 10 ms and a gap over 15 ms is dropped. The 15.5 ms gap is the one dropped frame.
        //
        for (const time of [0, 10, 20, 35.5, 45.5, 55.5, 65.5, 75.5, 85.5, 95.5, 105.5]) {
            fake.deliver(time);
        }
        expect(await measurement).toEqual({
            frameTimesMs: [10, 10, 15.5, 10, 10, 10, 10, 10, 10, 10],
            droppedFrames: 1,
        });
        //
        // A frame that arrives after the measurement ended changes nothing: the measurement is
        // finished once, and the second ending does nothing.
        //
        fake.deliver(115.5);
    });

    test("leaves a gap just under 1.5 frames uncounted", async () => {
        const fake = makeFakeWindow();
        const measurement = recordFrameTimes(fake, 100);
        //
        // The 14.9375 ms gap is just under 1.5 frames at the 10 ms period, and the sixteenths are
        // exact in binary floating point, so the gaps come out exact.
        //
        for (const time of [0, 10, 20, 34.9375, 44.9375, 54.9375, 64.9375, 74.9375, 84.9375, 94.9375, 104.9375]) {
            fake.deliver(time);
        }
        expect(await measurement).toEqual({
            frameTimesMs: [10, 10, 14.9375, 10, 10, 10, 10, 10, 10, 10],
            droppedFrames: 0,
        });
    });

    test("estimates the frame period as the middle gap when the count is even", async () => {
        const fake = makeFakeWindow();
        const measurement = recordFrameTimes(fake, 50);
        //
        // Four gaps, two of 10 ms and two of 20 ms: the middle of the sorted gaps is 15 ms, so the
        // frame period is estimated as 15 ms and a gap over 22.5 ms would be dropped. None is.
        //
        for (const time of [0, 10, 20, 40, 60]) {
            fake.deliver(time);
        }
        expect(await measurement).toEqual({
            frameTimesMs: [10, 10, 20, 20],
            droppedFrames: 0,
        });
    });

    test("ends the measurement when the frames stop and the guard timer fires, with the gaps it got", async () => {
        const fake = makeFakeWindow();
        const measurement = recordFrameTimes(fake, 100);
        fake.deliver(0);
        fake.deliver(10);
        fake.fireGuard();
        expect(await measurement).toEqual({
            frameTimesMs: [10],
            droppedFrames: 0,
        });
    });

    test("ends the measurement with no gaps when only one frame came", async () => {
        const fake = makeFakeWindow();
        const measurement = recordFrameTimes(fake, 100);
        fake.deliver(0);
        fake.fireGuard();
        expect(await measurement).toEqual({
            frameTimesMs: [],
            droppedFrames: 0,
        });
    });
});