//
// Keeps the view Graft's file lists show, the way the commit details pane's changed files and the
// changes pane's lists show them, saves it in Graft's state file as it changes and reads it back as
// the repo explorer opens, so every file list shows the one view and the next run of Graft starts
// with it.
//

import { useEffect, useRef, useState } from "react";
import { DEFAULT_FILE_LIST_VIEW, FileListView, nextFileListView, savedFileListView } from "../../../lib/file-list-view";

//
// The key path in Graft's state file of the view the file lists show, such as "tree". Every change
// writes it and Graft reads it as it starts.
//
export const fileListViewStateKey = "fileList.view";

//
// The view the file lists show and the calls that change it, for the repo explorer page to give the
// file lists, their view controls and the T key.
//
export interface IFileListView {
    // The view the file lists show.
    view: FileListView;

    // Moves the view to the next one in the order T moves through, for T and the view controls.
    cycleView(): void;

    // Sets the view the file lists show, for the view controls' buttons.
    setView(view: FileListView): void;
}

//
// Writes the view at its key path in Graft's state file, so the next run of Graft shows its file
// lists at it. A failed write is logged with what to expect, and the lists keep the view on screen.
//
export function saveFileListView(view: FileListView): void {
    window.ziggy.setState(fileListViewStateKey, view).catch(error => {
        console.error(`Graft could not save the view of its file lists in its state file at ${fileListViewStateKey}: ${String(error)}. The lists keep their view until Graft closes, and the next run shows the view the file holds.`);
    });
}

//
// Reads the view saved in Graft's state file when the component that calls it is first shown, and
// returns it with the calls that change it. Until the read ends the lists show the tree. A view the
// user picks before the read ends is kept, because it is newer than the saved one. A failed read is
// logged with what to expect, and the lists show the tree, while the view controls and the T key
// still change and save the view.
//
export function useFileListView(): IFileListView {
    const [view, setViewState] = useState<FileListView>(DEFAULT_FILE_LIST_VIEW);
    const isChanged = useRef(false);

    useEffect(() => {
        let isRemoved = false;
        window.ziggy.getState(fileListViewStateKey)
            .then(value => {
                if (isRemoved) {
                    return;
                }
                if (isChanged.current) {
                    return;
                }
                setViewState(savedFileListView(value));
            })
            .catch(error => {
                console.error(`Graft could not read the view of its file lists saved in its state file at ${fileListViewStateKey}: ${String(error)}. The lists show the tree, and the view controls and the T key still change and save the view.`);
            });
        return () => {
            isRemoved = true;
        };
    }, []);

    function changeView(next: FileListView): void {
        isChanged.current = true;
        setViewState(next);
        saveFileListView(next);
    }

    function cycleView(): void {
        changeView(nextFileListView(view));
    }

    return {
        view,
        cycleView,
        setView: changeView,
    };
}
