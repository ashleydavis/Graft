//
// Tests how far the repo explorer page scrolls sideways to bring a pane into view: by the least
// distance for a pane cut off on the left or the right, to the left edge of a pane wider than the
// area and not at all for a pane already in view. It also tests that the page scrolls towards a
// near pane only as far as keeps the whole pane in view and which panes it shows after a pane
// opens or closes. It calls paneScrollDistance, paneScrollTarget and paneScrollEdge with the edges
// of panes and of a 640 pixel area and checks the distance, the pane and the edge they return. It
// calls panesShown with the explorer's state before and after a change and checks which panes it
// shows.
//

import { panesShown, paneScrollDistance, paneScrollEdge, paneScrollTarget } from "../../lib/pane-scroll";
import { initialRepoExplorerState } from "../../lib/repo-explorer";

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

describe("paneScrollTarget", () => {
    //
    // The scrolling area the panes are drawn in, 640 pixels wide, beside a 260 pixel sidebar.
    //
    const area = {
        left: 260,
        right: 900,
    };

    test("scrolls the near pane's right edge into view when the whole pane stays in view", () => {
        expect(paneScrollTarget({
            left: 400,
            right: 600,
        }, {
            left: 700,
            right: 1000,
        }, area)).toEqual({
            isNearPane: true,
            inline: "end",
        });
    });

    test("brings the whole pane's left edge to the area's left edge when it and the near pane do not both fit", () => {
        expect(paneScrollTarget({
            left: 300,
            right: 600,
        }, {
            left: 700,
            right: 1100,
        }, area)).toEqual({
            isNearPane: false,
            inline: "start",
        });
        expect(paneScrollTarget({
            left: 100,
            right: 400,
        }, {
            left: 500,
            right: 800,
        }, area)).toEqual({
            isNearPane: false,
            inline: "start",
        });
    });

    test("scrolls a pane given as both the whole pane and the near pane by the least amount", () => {
        const pane = {
            left: 100,
            right: 400,
        };
        expect(paneScrollTarget(pane, pane, area)).toEqual({
            isNearPane: true,
            inline: "start",
        });
    });

    test("scrolls the whole pane's right edge into view when it sits past the area's right edge", () => {
        expect(paneScrollTarget({
            left: 800,
            right: 1000,
        }, {
            left: 300,
            right: 500,
        }, area)).toEqual({
            isNearPane: false,
            inline: "end",
        });
    });

    test("leaves the page where it is when both panes are in view", () => {
        expect(paneScrollTarget({
            left: 300,
            right: 500,
        }, {
            left: 600,
            right: 800,
        }, area)).toBeUndefined();
    });
});

describe("panesShown", () => {
    //
    // The explorer with the commit pane, the commit details pane and the file pane open and the
    // commit details pane active.
    //
    const filePaneOpen = {
        ...initialRepoExplorerState,
        activePaneIndex: 2,
        openLink: "commits",
        openHash: "abc123",
        openPath: "notes.txt",
    };

    test("shows the whole last pane and as much of the active pane as fits when a pane opens", () => {
        expect(panesShown({
            ...filePaneOpen,
            openPath: undefined,
        }, filePaneOpen)).toBe("last-then-active");
    });

    test("shows the whole last pane when a pane opens as another closes, as a click on another commit does", () => {
        expect(panesShown(filePaneOpen, {
            ...filePaneOpen,
            activePaneIndex: 1,
            openHash: "def456",
            openPath: undefined,
        })).toBe("last-then-active");
    });

    test("shows the whole last pane when the Branches pane opens in place of the panes before it", () => {
        expect(panesShown(filePaneOpen, {
            ...initialRepoExplorerState,
            openList: "branches",
        })).toBe("last-then-active");
    });

    test("shows the whole active pane and as much of the last pane as fits when panes only close", () => {
        expect(panesShown(filePaneOpen, {
            ...filePaneOpen,
            activePaneIndex: 1,
            openPath: undefined,
        })).toBe("active-then-last");
    });

    test("shows only the active pane when no pane opens or closes", () => {
        expect(panesShown(filePaneOpen, {
            ...filePaneOpen,
            activePaneIndex: 1,
        })).toBe("active");
    });
});

describe("paneScrollEdge", () => {
    //
    // The scrolling area the panes are drawn in, 640 pixels wide, beside a 260 pixel sidebar.
    //
    const area = {
        left: 260,
        right: 900,
    };

    test("brings the left edge to the area's left edge for a pane past the area's left edge", () => {
        expect(paneScrollEdge({
            left: 100,
            right: 400,
        }, area)).toBe("start");
    });

    test("brings the left edge to the area's left edge for a pane wider than the area", () => {
        expect(paneScrollEdge({
            left: 400,
            right: 1200,
        }, area)).toBe("start");
    });

    test("brings the right edge to the area's right edge for a pane past the area's right edge", () => {
        expect(paneScrollEdge({
            left: 700,
            right: 1000,
        }, area)).toBe("end");
    });
});
