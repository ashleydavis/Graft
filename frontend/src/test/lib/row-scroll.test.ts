//
// Tests working out where a scrolling area scrolls to so that a row shows: up or down by as much as
// the row sits outside the area, and not at all for a row in view.
//

import { scrollTopShowingRow } from "../../lib/row-scroll";

describe("scrollTopShowingRow", () => {
    test("scrolls up by as much as the row sits above the area", () => {
        expect(scrollTopShowingRow(300, {
            top: 80,
            bottom: 120,
        }, {
            top: 100,
            bottom: 400,
        })).toBe(280);
    });

    test("scrolls down by as much as the row sits below the area", () => {
        expect(scrollTopShowingRow(300, {
            top: 390,
            bottom: 430,
        }, {
            top: 100,
            bottom: 400,
        })).toBe(330);
    });

    test("leaves the scroll as it is when the row is in view, including on the area's edges", () => {
        expect(scrollTopShowingRow(300, {
            top: 100,
            bottom: 400,
        }, {
            top: 100,
            bottom: 400,
        })).toBe(300);
    });
});
