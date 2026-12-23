//
// A file path drawn with its directory muted and its name in the main text colour, so the eye finds
// the file name first, as the style guide's commit explorer draws paths.
//

import { JSX } from "react";

//
// What the file path shows.
//
export interface IFilePathProps {
    // The path of the file from the root of the repo.
    path: string;
}

//
// Shows the path, cut short with an ellipsis at the start of the directory when it is wider than
// its space, so the file name stays in view. Only once the directory has gone is the file name
// itself cut short at its end.
//
export function FilePath({ path }: IFilePathProps): JSX.Element {
    const slash = path.lastIndexOf("/");
    const directory = path.slice(0, slash + 1);
    const name = path.slice(slash + 1);
    return (
        <span className="flex min-w-0 whitespace-nowrap">
            {directory !== "" && (
                <span className="min-w-0 shrink-[1000] truncate text-left text-[var(--color-text-muted)] [direction:rtl]">
                    <bdi>{directory}</bdi>
                </span>
            )}
            <span className="min-w-0 truncate">{name}</span>
        </span>
    );
}

//
// A file path drawn as its file name alone, cut short with an ellipsis at its end when it is wider
// than its space, as the style guide's commit explorer draws a file's row in a tree, where the
// directory already shows in the tree's rows above.
//
export function FileName({ path }: IFilePathProps): JSX.Element {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return (
        <span className="min-w-0 truncate">
            {name}
        </span>
    );
}

//
// A file path drawn as two columns, the style guide's commit explorer's columns view of the
// changed files: the file's name first in a narrow column and its directory after it in a wider
// column in the muted text colour, each cut short with an ellipsis, the directory read right to
// left so the ends of the paths line up. A file at the root of the repo has no directory, so its
// directory column is empty.
//
export function FilePathColumns({ path }: IFilePathProps): JSX.Element {
    const slash = path.lastIndexOf("/");
    const directory = slash < 0 ? "" : path.slice(0, slash);
    const name = path.slice(slash + 1);
    return (
        <span className="grid min-w-0 grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-[var(--space-3)]">
            <span className="truncate">
                {name}
            </span>
            <span className="truncate text-left text-[var(--color-text-muted)] [direction:rtl]">
                <bdi>{directory}</bdi>
            </span>
        </span>
    );
}
