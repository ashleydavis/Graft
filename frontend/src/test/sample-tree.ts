//
// A sample tree for the tree view's tests: a directory with a subdirectory and a file, a run of
// directories that each hold only the next one and files at the top, given out of order so the
// tests check the tree sorts them. Also makes the file and directory items the tests build their
// own trees from.
//

import { ITreeItem } from "../lib/tree-rows";

//
// Makes a file item at `path`, named after the last part of the path, as the tree view reads a
// file.
//
export function sampleFile(path: string): ITreeItem {
    return {
        path,
        name: path.slice(path.lastIndexOf("/") + 1),
        isDirectory: false,
        items: [],
    };
}

//
// Makes a directory item at `path` holding `items`, named after the last part of the path, as
// the tree view reads a directory.
//
export function sampleDirectory(path: string, items: ITreeItem[]): ITreeItem {
    return {
        path,
        name: path.slice(path.lastIndexOf("/") + 1),
        isDirectory: true,
        items,
    };
}

//
// Makes the sample tree:
//
//   README.md
//   docs/README.md
//   docs/spec/index.md
//   frontend/src/components/tree-view.tsx
//   frontend/src/components/tip.tsx
//   LICENSE
//   goals.md
//
// Each call makes new items, so a test can change them without touching another test's.
//
export function sampleTree(): ITreeItem[] {
    return [
        sampleFile("README.md"),
        sampleDirectory("frontend", [
            sampleDirectory("frontend/src", [
                sampleDirectory("frontend/src/components", [
                    sampleFile("frontend/src/components/tree-view.tsx"),
                    sampleFile("frontend/src/components/tip.tsx"),
                ]),
            ]),
        ]),
        sampleFile("LICENSE"),
        sampleDirectory("docs", [
            sampleFile("docs/README.md"),
            sampleDirectory("docs/spec", [
                sampleFile("docs/spec/index.md"),
            ]),
        ]),
        sampleFile("goals.md"),
    ];
}
