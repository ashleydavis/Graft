//
// Tests the tree keys: that each key names its action in either case, that a key held with Ctrl,
// Alt, Cmd or Shift and any other key name none, how Up and Down move the selection and when A
// collapses rather than expands.
//

import { isAllKeyCollapsing, ITreeKeyEvent, rowAfterMove, TREE_KEYS, treeKeyAction } from "../../lib/tree-keys";

//
// Makes a key press of `key` with no key held with it.
//
function keyPress(key: string): ITreeKeyEvent {
    return {
        key,
        ctrlKey: false,
        altKey: false,
        metaKey: false,
        shiftKey: false,
    };
}

describe("TREE_KEYS", () => {
    test("are E, F, U and A, as in the style guide", () => {
        expect(TREE_KEYS).toEqual({
            toggle: "e",
            focus: "f",
            parent: "u",
            all: "a",
        });
    });
});

describe("treeKeyAction", () => {
    test.each([
        ["ArrowUp", "up"],
        ["ArrowDown", "down"],
        [" ", "toggle"],
        ["e", "toggle"],
        ["E", "toggle"],
        ["f", "focus"],
        ["F", "focus"],
        ["u", "parent"],
        ["U", "parent"],
        ["a", "all"],
        ["A", "all"],
    ])("names the action of %p", (key, action) => {
        expect(treeKeyAction(keyPress(key))).toBe(action);
    });

    test("names no action for any other key", () => {
        expect(treeKeyAction(keyPress("x"))).toBeUndefined();
        expect(treeKeyAction(keyPress("Enter"))).toBeUndefined();
    });

    test.each(["ctrlKey", "altKey", "metaKey", "shiftKey"])("names no action for a tree key held with %s", modifier => {
        for (const key of ["ArrowUp", "ArrowDown", " ", "e", "f", "u", "a"]) {
            expect(treeKeyAction({
                ...keyPress(key),
                [modifier]: true,
            })).toBeUndefined();
        }
    });
});

describe("rowAfterMove", () => {
    const paths = ["one", "two", "three"];

    test("moves the selection up or down a row", () => {
        expect(rowAfterMove(paths, "two", -1)).toBe("one");
        expect(rowAfterMove(paths, "two", 1)).toBe("three");
    });

    test("stays on the first or last row at the ends", () => {
        expect(rowAfterMove(paths, "one", -1)).toBe("one");
        expect(rowAfterMove(paths, "three", 1)).toBe("three");
    });

    test("selects the first row with no row selected or a selected row that no longer shows", () => {
        expect(rowAfterMove(paths, undefined, 1)).toBe("one");
        expect(rowAfterMove(paths, undefined, -1)).toBe("one");
        expect(rowAfterMove(paths, "hidden", 1)).toBe("one");
    });

    test("selects no row in a tree with no rows", () => {
        expect(rowAfterMove([], undefined, 1)).toBeUndefined();
    });
});

describe("isAllKeyCollapsing", () => {
    test("collapses when any directory is open", () => {
        expect(isAllKeyCollapsing(["a", "b"], new Set(["b"]))).toBe(true);
    });

    test("expands when every directory is collapsed", () => {
        expect(isAllKeyCollapsing(["a", "b"], new Set(["elsewhere"]))).toBe(false);
    });
});
