//
// Makes the sample tree the Tree view page shows, so the user can try out the tree view in the
// running app before any page shows a tree of their own files, from file and directory items
// named after the last part of their paths.
//

import { ITreeItem } from "./tree-rows";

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
// Makes the Tree view page's sample tree, laid out like a small project, so every part of the tree
// view shows: directories nested a few deep with guide lines down beside them, files at the top
// beside directories, runs of directories that each hold only the next one ("backend/src/lib" and
// "frontend/src"), which show as one row, and a directory holding only files. The items are given
// out of order, so the page shows the tree view putting each directory's subdirectories before
// its files, both in name order.
//
export function sampleProjectTree(): ITreeItem[] {
    return [
        sampleFile("README.md"),
        sampleDirectory("frontend", [
            sampleDirectory("frontend/src", [
                sampleFile("frontend/src/main.tsx"),
                sampleDirectory("frontend/src/pages", [
                    sampleDirectory("frontend/src/pages/help", [
                        sampleFile("frontend/src/pages/help/index.tsx"),
                    ]),
                    sampleDirectory("frontend/src/pages/about", [
                        sampleFile("frontend/src/pages/about/index.tsx"),
                    ]),
                ]),
                sampleDirectory("frontend/src/components", [
                    sampleFile("frontend/src/components/tree-view.tsx"),
                    sampleFile("frontend/src/components/tree-row.tsx"),
                    sampleFile("frontend/src/components/tip.tsx"),
                ]),
                sampleDirectory("frontend/src/lib", [
                    sampleFile("frontend/src/lib/tree-rows.ts"),
                    sampleFile("frontend/src/lib/tree-keys.ts"),
                ]),
            ]),
        ]),
        sampleFile("LICENSE"),
        sampleDirectory("backend", [
            sampleDirectory("backend/src", [
                sampleDirectory("backend/src/lib", [
                    sampleFile("backend/src/lib/git.zig"),
                    sampleFile("backend/src/lib/actions.zig"),
                ]),
            ]),
        ]),
        sampleDirectory("docs", [
            sampleFile("docs/setup.md"),
            sampleDirectory("docs/spec", [
                sampleFile("docs/spec/index.md"),
                sampleDirectory("docs/spec/tree-view", [
                    sampleFile("docs/spec/tree-view/index.md"),
                    sampleFile("docs/spec/tree-view/detail.md"),
                ]),
            ]),
            sampleFile("docs/architecture.md"),
        ]),
        sampleFile("package.json"),
    ];
}
