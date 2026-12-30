//
// The file pane of a changed file in the working tree: the column that opens to the right of the
// changes pane when a file is clicked there, with the file's staged or unstaged diff in the file
// diff card the commit's file pane uses, with a file tooltip on its title that names which of the
// two the diff shows.
//

import { JSX, ReactNode, useEffect, useState } from "react";
import { useToasts } from "../../../components/toasts";
import { codeField, CopyTip } from "../../../components/tooltip";
import { readWorkingFileDiff } from "../../../lib/file-diff";
import { IWorkingFile } from "../../../lib/working-changes";
import { IStatusTip, statusColorClass, statusTip } from "./commit-details-pane";
import { FileDiffCard } from "./file-pane";

//
// What the working file pane is given and what it reports.
//
export interface IWorkingFilePaneProps {
    // The repo the file is in.
    repoPath: string;

    // The changed file, as the list it is in gives it.
    file: IWorkingFile;

    // Whether the file is in the staged list, so its staged changes show, or in the unstaged list,
    // so its unstaged changes show.
    isStaged: boolean;

    // Whether the pane is the repo explorer's active pane, which its border shows.
    isActive: boolean;

    // Whether the pane is maximised, filling the repo explorer, which its maximise button shows.
    isMaximised: boolean;

    // Called when the user clicks the pane's maximise button.
    onToggleMaximise(): void;

    // Whether the pane is collapsed into a narrow strip, which the pane draws in its place.
    isCollapsed: boolean;

    // Called when the user clicks the collapse button or the strip's restore button.
    onToggleCollapse(): void;

    // Called when the user closes the pane.
    onClose(): void;
}

//
// Reads the file's staged or unstaged diff with the working file diff task and shows it in the
// file diff card. Each read of the changes gives it a new file object, so it stays drawn and reads
// the diff afresh after every stage and unstage. It drops the result of the read it started before,
// so only the diff it shows now lands. When it could not be read, the card shows why and an error
// toast shows it as well.
//
export function WorkingFilePane({ repoPath, file, isStaged, isActive, isMaximised, onToggleMaximise, isCollapsed, onToggleCollapse, onClose }: IWorkingFilePaneProps): JSX.Element {
    const [diff, setDiff] = useState<string | undefined>(undefined);
    const [error, setError] = useState<string | undefined>(undefined);
    const { showError } = useToasts();

    useEffect(() => {
        let isCurrent = true;
        setDiff(undefined);
        setError(undefined);
        readWorkingFileDiff({
            taskId: `working-file-diff-${Date.now()}-${Math.random()}`,
            repoPath,
            path: file.path,
            isStaged,
            status: file.status,
        }, result => {
            if (!isCurrent) {
                return;
            }
            if (result.ok) {
                setDiff(result.value);
            }
            else {
                setError(result.error.message);
                showError(result.error.message);
            }
        });
        return () => {
            isCurrent = false;
        };
    }, [repoPath, file, isStaged]);

    return <FileDiffCard repoPath={repoPath} path={file.path} tip={pinButton => <WorkingFileTip file={file} isStaged={isStaged} pinButton={pinButton} />} diff={diff} error={error} isActive={isActive} isMaximised={isMaximised} onToggleMaximise={onToggleMaximise} isCollapsed={isCollapsed} onToggleCollapse={onToggleCollapse} onClose={onClose} />;
}

//
// Names a working file's change type and describes what it means, for its tooltip: "Untracked" for
// an untracked file, whose status is "?", and the change type's name otherwise, as a commit's
// changed file names it.
//
export function workingStatusTip(status: string): IStatusTip {
    if (status === "?") {
        return {
            title: "Untracked",
            detail: "Git does not track the file yet.",
        };
    }
    return statusTip(status);
}

//
// Writes the sentence the tooltip shows for which change of the file the diff shows: the staged
// change or the unstaged change, so the user can tell the two diffs of one file apart.
//
export function shownChangeText(isStaged: boolean): string {
    if (isStaged) {
        return "The diff shows the staged change.";
    }
    return "The diff shows the unstaged change.";
}

//
// What a working file's tooltip shows.
//
export interface IWorkingFileTipProps {
    // The changed file.
    file: IWorkingFile;

    // Whether the diff shows the file's staged change, rather than its unstaged change.
    isStaged: boolean;

    // The pinnable tooltip's pin button, which shows at the end of the first line.
    pinButton: ReactNode;
}

//
// Shows a working file's tooltip as the style guide's file tooltip lays it out: its change type
// letter in its colour, the change type's name or "Untracked" and the pin button on the first line,
// what the change type means and whether the diff shows the staged or the unstaged change under
// it, then its path with a button that copies it.
//
export function WorkingFileTip({ file, isStaged, pinButton }: IWorkingFileTipProps): JSX.Element {
    const tip = workingStatusTip(file.status);
    return (
        <span className="flex flex-col gap-1">
            <span className="flex items-center gap-2">
                <span className={`font-[family-name:var(--font-mono)] font-[var(--weight-bold)] ${statusColorClass(file.status)}`}>{file.status}</span>
                <span className="flex-1 font-[var(--weight-bold)]">{tip.title}</span>
                {pinButton}
            </span>
            <span className="text-[length:var(--text-xs)] font-[var(--weight-normal)] opacity-80">{tip.detail}</span>
            <span className="text-[length:var(--text-xs)] font-[var(--weight-normal)] opacity-80">{shownChangeText(isStaged)}</span>
            <CopyTip fields={[codeField("Path", file.path)]} action={undefined} />
        </span>
    );
}
