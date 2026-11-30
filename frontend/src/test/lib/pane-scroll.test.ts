//
// Tests how far the repo explorer page scrolls sideways to bring a pane into view: by the least
// distance for a pane cut off on the left or the right, to the left edge of a pane wider than the
// area and not at all for a pane already in view. It calls paneScrollDistance with the edges of a
// pane and of a 640 pixel area and checks the distance it returns.
//

import { paneScrollDistance } from "../../lib/pane-scroll";

describe("paneScrollDistance", () => {
    //
    // The scrolling area the panes are drawn in, 640 pixels wide, beside a 260 pixel sidebar.
    //
    const area = {
        left: 260,
        right: 900,
    };

    test("scrolls left by as much as a pane cut off on the left sits past the area's left edge", () => {
        expect(paneScrollDistance({
            left: 100,
            right: 400,
        }, area)).toBe(-160);
    });

    test("scrolls right by as much as a pane cut off on the right sits past the area's right edge", () => {
        expect(paneScrollDistance({
            left: 700,
            right: 1000,
        }, area)).toBe(100);
    });

    test("brings the left edge of a pane wider than the area to the area's left edge", () => {
        expect(paneScrollDistance({
            left: 400,
            right: 1200,
        }, area)).toBe(140);
        expect(paneScrollDistance({
            left: 100,
            right: 1000,
        }, area)).toBe(-160);
    });

    test("leaves a pane already in view where it is", () => {
        expect(paneScrollDistance({
            left: 300,
            right: 800,
        }, area)).toBe(0);
        expect(paneScrollDistance(area, area)).toBe(0);
    });
});
