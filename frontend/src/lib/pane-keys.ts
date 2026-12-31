//
// The repo explorer's panes and the keys that work in each, with what each key does there. The
// keyboard shortcuts overlay lists a pane's keys from here and the repo explorer page takes the
// keys it handles from here, so a key and its description sit in one place.
//

import { PaneOrPage } from "./active-pane";

//
// One key that works in a pane and what it does there.
//
export interface IPaneKey {
    // The key as KeyboardEvent.key names it, such as "ArrowUp", which the repo explorer page
    // matches.
    eventKey: string;

    // The key as the overlay shows it, such as "Up".
    keys: string;

    // What the key does in the pane, such as "Open the commit above".
    label: string;
}

//
// The keys that maximise and collapse a pane, which work in every pane, so every pane lists them
// last. The key is the lower case letter, which the repo explorer matches in either case.
//
const PANE_SIZE_KEYS: IPaneKey[] = [
    {
        eventKey: "m",
        keys: "M",
        label: "Maximise the pane or put the panes back",
    },
    {
        eventKey: "c",
        keys: "C",
        label: "Collapse the pane or restore it",
    },
];

//
// Makes the keys that move the selection a page at a time and to the first and last item in a pane
// that lists items, given what each does there.
//
function listJumpKeys(pageUpLabel: string, pageDownLabel: string, firstLabel: string, lastLabel: string): IPaneKey[] {
    return [
        {
            eventKey: "PageUp",
            keys: "Page Up",
            label: pageUpLabel,
        },
        {
            eventKey: "PageDown",
            keys: "Page Down",
            label: pageDownLabel,
        },
        {
            eventKey: "Home",
            keys: "Home",
            label: firstLabel,
        },
        {
            eventKey: "End",
            keys: "End",
            label: lastLabel,
        },
    ];
}

//
// The keys of every pane, written once, in the order the overlay lists them. Each pane lists only
// the keys that do something in it, as docs/spec/repo-explorer/keys/detail.md describes them, so the
// overlay lists what each key does in the active pane. A page or pane with no entry has no keys of
// its own.
//
export const PANE_KEYS: Partial<Record<PaneOrPage, IPaneKey[]>> = {
    "directory-browser-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Select the directory above, opening it when it is a repo",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Select the directory below, opening it when it is a repo",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected repo or go into the selected directory",
        },
        {
            eventKey: "Backspace",
            keys: "Backspace",
            label: "Go up a directory",
        },
        {
            eventKey: "e",
            keys: "E",
            label: "Open or close the selected directory",
        },
        {
            eventKey: " ",
            keys: "Space",
            label: "Open or close the selected directory",
        },
        {
            eventKey: "f",
            keys: "F",
            label: "Focus the tree on the selected directory",
        },
        {
            eventKey: "u",
            keys: "U",
            label: "Select the directory above the selected one",
        },
        {
            eventKey: "a",
            keys: "A",
            label: "Expand or collapse every directory",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the repo details pane active",
        },
    ],
    "repo-details-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Open the link above",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Open the link below",
        },
        ...listJumpKeys("Open the first link", "Open the last link", "Open the first link", "Open the last link"),
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the directory browser pane active",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the pane to the right active",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected link's pane",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the rightmost pane, or the repo when no other pane is open",
        },
        ...PANE_SIZE_KEYS,
    ],
    "branches-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Open the branch above",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Open the branch below",
        },
        ...listJumpKeys("Open the branch a page above", "Open the branch a page below", "Open the first branch", "Open the last branch"),
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the repo details pane active",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the commit pane active",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected branch's commits",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the rightmost pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "commit-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Open the commit above",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Open the commit below",
        },
        ...listJumpKeys("Open the commit a page above", "Open the commit a page below", "Open the first commit", "Open the last commit read"),
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the pane to the left active",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the commit details pane active",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected commit's details",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the rightmost pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "commit-details-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Open the row above",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Open the row below",
        },
        ...listJumpKeys("Open the row a page above", "Open the row a page below", "Open the first row", "Open the last row"),
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the commit pane active",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the file pane active",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected file's diff",
        },
        {
            eventKey: "t",
            keys: "T",
            label: "Show the files as full paths, file name and directory, or a tree",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the rightmost pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "file-pane": [
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the commit details pane active",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the file pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "changes-pane": [
        {
            eventKey: "ArrowUp",
            keys: "Up",
            label: "Open the changed file above",
        },
        {
            eventKey: "ArrowDown",
            keys: "Down",
            label: "Open the changed file below",
        },
        ...listJumpKeys("Open the changed file a page above", "Open the changed file a page below", "Open the first changed file", "Open the last changed file"),
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the repo details pane active",
        },
        {
            eventKey: "ArrowRight",
            keys: "Right",
            label: "Make the file pane active",
        },
        {
            eventKey: "Enter",
            keys: "Enter",
            label: "Open the selected file's diff",
        },
        {
            eventKey: "t",
            keys: "T",
            label: "Show the files as full paths, file name and directory, or a tree",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the rightmost pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "working-file-pane": [
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the changes pane active",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the file pane",
        },
        ...PANE_SIZE_KEYS,
    ],
    "tag-pane": [
        {
            eventKey: "ArrowLeft",
            keys: "Left",
            label: "Make the repo details pane active",
        },
        {
            eventKey: "Escape",
            keys: "Escape",
            label: "Close the tag pane",
        },
        ...PANE_SIZE_KEYS,
    ],
};

