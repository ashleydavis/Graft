//
// Tests the file path: checks that a path in a directory shows its directory muted before its
// name and that a path at the root shows its name alone.
//

import { render } from "@testing-library/react";
import { createElement } from "react";
import { FileName, FilePath, FilePathColumns } from "../../../../pages/repo-explorer/components/file-path";

describe("FilePath", () => {
    test("shows the directory muted before the file name", () => {
        const { container } = render(createElement(FilePath, {
            path: "docs/spec/notes.txt",
        }));
        const path = container.firstElementChild;
        expect(path?.textContent).toBe("docs/spec/notes.txt");
        expect(path?.firstElementChild?.textContent).toBe("docs/spec/");
        expect(path?.firstElementChild?.className).toContain("text-[var(--color-text-muted)]");
    });

    test("shows a file at the root by its name alone", () => {
        const { container } = render(createElement(FilePath, {
            path: "README.md",
        }));
        const path = container.firstElementChild;
        expect(path?.children.length).toBe(1);
        expect(path?.textContent).toBe("README.md");
    });
});

describe("FileName", () => {
    test("shows the file's name alone, without its directories", () => {
        const { container } = render(createElement(FileName, {
            path: "docs/spec/notes.txt",
        }));
        expect(container.firstElementChild?.textContent).toBe("notes.txt");
    });

    test("shows a file at the root by its name alone", () => {
        const { container } = render(createElement(FileName, {
            path: "README.md",
        }));
        expect(container.firstElementChild?.textContent).toBe("README.md");
    });
});

describe("FilePathColumns", () => {
    test("shows the file's name in the first column and its directory in the muted second", () => {
        const { container } = render(createElement(FilePathColumns, {
            path: "docs/spec/notes.txt",
        }));
        const columns = container.firstElementChild;
        expect(columns?.children.length).toBe(2);
        expect(columns?.firstElementChild?.textContent).toBe("notes.txt");
        expect(columns?.lastElementChild?.textContent).toBe("docs/spec");
        expect(columns?.lastElementChild?.className).toContain("text-[var(--color-text-muted)]");
    });

    test("leaves the directory column empty for a file at the root of the repo", () => {
        const { container } = render(createElement(FilePathColumns, {
            path: "README.md",
        }));
        const columns = container.firstElementChild;
        expect(columns?.firstElementChild?.textContent).toBe("README.md");
        expect(columns?.lastElementChild?.textContent).toBe("");
    });
});
