//
// Keeps the directory browser's state for the repo explorer page: which directory it looks at,
// the directories read inside it and why one could not be read. It reads each directory through
// the backend's list directory task and keeps the directory browsed to in Graft's state file.
//

import { useEffect, useRef, useState } from "react";
import { listDirectory } from "../../../lib/directories";
import { browsedDirectoryStateKey, browserStateAfterListing, browserStateAfterOpenedListing, browserStateAfterVisit, IDirectoryBrowserState, initialDirectoryBrowserState } from "../../../lib/directory-browser";

//
// The directory browser's state and the calls that change it, which useDirectoryBrowser gives.
//
export interface IDirectoryBrowser {
    // What the browser holds.
    state: IDirectoryBrowserState;

    // Goes into the directory at the full path, or the home directory for undefined, and reads it.
    goTo(path: string | undefined): void;

    // Reads the directory at the full path, which the user opened in the tree, so the directories
    // inside it show under it.
    openDirectory(path: string): void;
}

//
// Makes an id for a list directory task that no other task shares.
//
export function listDirectoryTaskId(): string {
    return `list-directory-${Date.now()}-${Math.random()}`;
}

//
// Keeps the directory browser's state. When it first runs it starts in the directory browsed to
// last, kept in Graft's state file, with the backend listing the home directory in its place when
// it has gone, or in the home directory when none is kept or the state file cannot be read. Each
// directory it goes into and reads is kept in the state file, so the next start shows it again. A
// failed read or write of the state file is logged, and the browser keeps working.
//
export function useDirectoryBrowser(): IDirectoryBrowser {
    const [state, setState] = useState(initialDirectoryBrowserState);

    //
    // The number of the latest visit, counted here as well as in the state, so a visit started
    // before React has drawn the last one still gets a number of its own.
    //
    const visitRef = useRef(initialDirectoryBrowserState.visit);

    //
    // Goes into the directory and reads it, listing the home directory in its place when it has
    // gone and listsHomeWhenMissing is true.
    //
    function visit(path: string | undefined, listsHomeWhenMissing: boolean): void {
        visitRef.current += 1;
        const visitNumber = visitRef.current;
        setState(browserStateAfterVisit(visitNumber));
        listDirectory({
            taskId: listDirectoryTaskId(),
            path,
            listsHomeWhenMissing,
        }, result => {
            setState(current => browserStateAfterListing(current, visitNumber, result));
            if (!result.ok) {
                return;
            }
            window.ziggy.setState(browsedDirectoryStateKey, result.value.path).catch(error => {
                console.error(`Graft could not save the directory browsed to in its state file at ${browsedDirectoryStateKey}: ${String(error)}. The directory browser starts in the directory last saved there next time.`);
            });
        });
    }

    useEffect(() => {
        window.ziggy.getState(browsedDirectoryStateKey)
            .then(kept => {
                if (typeof kept === "string") {
                    visit(kept, true);
                    return;
                }
                visit(undefined, false);
            })
            .catch(error => {
                console.error(`Graft could not read the directory browsed to last from its state file at ${browsedDirectoryStateKey}: ${String(error)}. The directory browser starts in the home directory.`);
                visit(undefined, false);
            });
    }, []);

    function openDirectory(path: string): void {
        const visitNumber = visitRef.current;
        listDirectory({
            taskId: listDirectoryTaskId(),
            path,
            listsHomeWhenMissing: false,
        }, result => {
            setState(current => browserStateAfterOpenedListing(current, visitNumber, result));
        });
    }

    return {
        state,
        goTo: path => visit(path, false),
        openDirectory,
    };
}
