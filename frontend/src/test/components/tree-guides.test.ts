//
// Tests a row's tree lines and the directory toggle: that each piece of tree line draws its lines,
// that a directory's column draws its branch and its line down only when they join something and
// that the toggle shows a minus or a plus with its tooltip and calls onToggle on a click without
// passing the click on to the row.
//

import { fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { DirectoryToggle, GuideLines, ToggleLines, TreeGuides } from "../../components/tree-guides";
import { TreeGuide } from "../../lib/tree-rows";

//
// Returns the data-line of each line drawn in the container, in order.
//
function drawnLines(container: HTMLElement): string[] {
    return [...container.querySelectorAll("[data-line]")].map(line => {
        // The selector matches only elements with a data-line, so the attribute is always there.
        return line.getAttribute("data-line") as string;
    });
}

describe("GuideLines", () => {
    test.each<[TreeGuide, string[]]>([
        ["none", []],
        ["line", ["down"]],
        ["tee", ["down", "branch"]],
        ["corner", ["down", "branch"]],
    ])("draws the lines of %p", (guide, lines) => {
        const { container } = render(createElement(GuideLines, {
            guide,
        }));
        expect(drawnLines(container)).toEqual(lines);
    });

    test("runs a corner's line from the top to the middle and a junction's the whole way down", () => {
        const corner = render(createElement(GuideLines, {
            guide: "corner",
        }));
        expect(corner.container.querySelector("[data-line=\"down\"]")?.classList.contains("bottom-1/2")).toBe(true);
        const tee = render(createElement(GuideLines, {
            guide: "tee",
        }));
        expect(tee.container.querySelector("[data-line=\"down\"]")?.classList.contains("bottom-0")).toBe(true);
    });

    test("draws in the control border colour", () => {
        const { container } = render(createElement(GuideLines, {
            guide: "tee",
        }));
        for (const line of container.querySelectorAll("[data-line]")) {
            expect(line.classList.contains("border-[var(--color-border-control)]")).toBe(true);
        }
    });
});

describe("ToggleLines", () => {
    test.each<[boolean, boolean, string[]]>([
        [false, false, []],
        [true, false, ["branch"]],
        [false, true, ["down"]],
        [true, true, ["branch", "down"]],
    ])("with columns %p and open %p draws %p", (hasColumns, isOpen, lines) => {
        const { container } = render(createElement(ToggleLines, {
            hasColumns,
            isOpen,
        }));
        expect(drawnLines(container)).toEqual(lines);
    });
});

describe("TreeGuides", () => {
    test("draws one column per piece of tree line, and one more for a directory's toggle", () => {
        const onToggle = jest.fn();
        const { container } = render(createElement(TreeGuides, {
            guides: ["line", "corner"],
            directory: {
                dataId: "toggle",
                path: "docs",
                isOpen: true,
                onToggle,
            },
        }));
        expect([...container.querySelectorAll("[data-guide]")].map(column => column.getAttribute("data-guide"))).toEqual(["line", "corner"]);
        expect(container.querySelector("[data-id=\"toggle\"]")).not.toBeNull();
    });

    test("draws no toggle for a file", () => {
        const { container } = render(createElement(TreeGuides, {
            guides: ["tee"],
            directory: undefined,
        }));
        expect(container.querySelector("button")).toBeNull();
    });
});

describe("DirectoryToggle", () => {
    test("shows a minus while the directory is open, with the collapse tooltip and its keys", async () => {
        render(createElement(DirectoryToggle, {
            dataId: "toggle",
            path: "docs",
            isOpen: true,
            onToggle: jest.fn(),
        }));
        const toggle = screen.getByLabelText("Collapse docs");
        expect(toggle.getAttribute("aria-expanded")).toBe("true");
        expect(toggle.querySelector("svg[data-icon=\"minus\"]")).not.toBeNull();
        fireEvent.mouseOver(toggle);
        expect(await screen.findByText("Collapse the directory")).toBeTruthy();
        expect(screen.getByText("Key: Space or E")).toBeTruthy();
    });

    test("shows a plus while the directory is collapsed, with the expand tooltip", async () => {
        render(createElement(DirectoryToggle, {
            dataId: "toggle",
            path: "docs",
            isOpen: false,
            onToggle: jest.fn(),
        }));
        const toggle = screen.getByLabelText("Expand docs");
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
        expect(toggle.querySelector("svg[data-icon=\"plus\"]")).not.toBeNull();
        fireEvent.mouseOver(toggle);
        expect(await screen.findByText("Expand the directory")).toBeTruthy();
    });

    test("calls onToggle on a click and keeps it from reaching the row", () => {
        const onToggle = jest.fn();
        const onRowClick = jest.fn();
        const { container } = render(createElement("div", {
            onClick: onRowClick,
        }, createElement(DirectoryToggle, {
            dataId: "toggle",
            path: "docs",
            isOpen: true,
            onToggle,
        })));
        fireEvent.click(screen.getByLabelText("Collapse docs"));
        expect(onToggle).toHaveBeenCalledTimes(1);
        expect(onRowClick).not.toHaveBeenCalled();
    });
});
