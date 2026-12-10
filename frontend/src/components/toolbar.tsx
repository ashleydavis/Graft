//
// The toolbar: the row of Git actions along the top of the window, under the top bar, while a repo
// is open, with the Pull and Push buttons, and the handlers of the Pull and Push actions their
// shortcuts run.
//

import { faArrowDown, faArrowUp } from "@fortawesome/free-solid-svg-icons";
import { Paper, Toolbar as MuiToolbar } from "@mui/material";
import { JSX, ReactElement, useEffect, useRef, useState } from "react";
import type { IActionInfo } from "ziggy";
import { findShortcutKeys, PULL_ACTION, PUSH_ACTION, runToolbarTask, ToolbarTaskType } from "../lib/toolbar";
import { ProgressIconButton } from "./progress-button";
import { useRepo } from "./repo-context";
import { useToasts } from "./toasts";
import { LabelTooltip, ShortcutTooltip } from "./tooltip";

//
// Logs that the toolbar could not read Ziggy's action list, with what still works, because the
// list only gives the keys its tooltips show.
//
export function reportActionListFailure(error: unknown): void {
    console.error(`Graft could not read its action list for the toolbar's tooltips: ${String(error)}. The tooltips show each button's name without its key, and the keys still pull and push.`);
}

//
// What a toolbar button's tooltip shows and wraps.
//
export interface IToolbarTooltipProps {
    // What the button does, such as "Pull".
    label: string;

    // The keys that do the same, as the platform shows them, or undefined while they are not known.
    keys: string | undefined;

    // The data-id of the tooltip's content, so a test can read it.
    dataId: string;

    // The button the tooltip is for.
    children: ReactElement;
}

//
// Shows the button's name with its keys after it, as the style guide's tooltip with a shortcut
// does, or its name alone while the keys are not known. The button sits in a span, which takes the
// tooltip's events, because a disabled button takes none and the button is disabled while its
// action runs.
//
export function ToolbarTooltip({ label, keys, dataId, children }: IToolbarTooltipProps): JSX.Element {
    const target = <span className="inline-flex">{children}</span>;
    if (keys === undefined) {
        return (
            <LabelTooltip label={label} placement="bottom">
                {target}
            </LabelTooltip>
        );
    }
    return (
        <ShortcutTooltip label={label} shortcut={keys} dataId={dataId}>
            {target}
        </ShortcutTooltip>
    );
}

//
// What the toolbar is given: where the Git commands panel looks for commands.
//
export interface IToolbarProps {
    // The pane or page the Git commands panel shows the commands of, which the pull and push tasks
    // are queued under, so the panel lists their commands at once.
    gitCommandsSource: string;
}

//
// Shows the toolbar while a repo is open, as the style guide's toolbar is drawn: a dense
// MaterialUI toolbar in an outlined panel across the window, with the Pull button (a down arrow)
// and the Push button (an up arrow). Each is a progress icon button, which shows a spinner and is
// disabled while its task runs, with a tooltip naming it and its keys, read from Ziggy's action
// list. While no repo is open it shows nothing. It registers the handlers of the Pull and Push
// actions for as long as the window is open, whether or not a repo is open, because Ziggy refuses
// to run an action with no handler. A key does what its button's click does, and while no repo is
// open or its task already runs it leaves Graft as it was. Each task runs git in the open repo and
// is queued under the source the Git commands panel shows. When it ends, the repo explorer reads
// the commits again, and a failure shows git's error text in an error toast. It sits inside the
// layout's toasts, which show the error.
//
export function Toolbar({ gitCommandsSource }: IToolbarProps): JSX.Element | null {
    const { repoPath, countSync } = useRepo();
    const { showError } = useToasts();
    const [isPulling, setIsPulling] = useState(false);
    const [isPushing, setIsPushing] = useState(false);
    const [actions, setActions] = useState<IActionInfo[]>([]);

    useEffect(() => {
        window.ziggy.listActions()
            .then(setActions)
            .catch(reportActionListFailure);
    }, []);

    //
    // Runs the pull or push task in the open repo, with its button showing the spinner until the
    // task ends. Then it counts the sync, so the repo explorer reads the commits again, and shows
    // git's error text in an error toast when the task failed. A cancelled task shows no toast,
    // because the user cancelled it. With no repo open, or with the task already running, it does
    // nothing.
    //
    function runTask(taskType: ToolbarTaskType, isRunning: boolean, setRunning: (isRunning: boolean) => void): void {
        if (repoPath === undefined) {
            return;
        }
        if (isRunning) {
            return;
        }
        setRunning(true);
        runToolbarTask({
            taskId: `${taskType}-${Date.now()}-${Math.random()}`,
            taskType,
            repoPath,
            source: gitCommandsSource,
        }, result => {
            setRunning(false);
            countSync();
            if (!result.ok) {
                if (result.error.name === "TaskFailed") {
                    showError(result.error.message);
                }
            }
        });
    }

    //
    // Pulls the open repo, for the Pull button and the Pull action's shortcut.
    //
    function pull(): void {
        runTask(PULL_ACTION, isPulling, setIsPulling);
    }

    //
    // Pushes the open repo, for the Push button and the Push action's shortcut.
    //
    function push(): void {
        runTask(PUSH_ACTION, isPushing, setIsPushing);
    }

    //
    // The latest render's pull and push, which the action handlers call. The handlers are
    // registered once, when the toolbar is first shown, so they reach the open repo, the source
    // and whether a task runs through this rather than being registered again on every change.
    //
    const latestRef = useRef({ pull, push });
    latestRef.current = { pull, push };

    useEffect(() => {
        window.ziggy.registerAction(PULL_ACTION, () => latestRef.current.pull());
        window.ziggy.registerAction(PUSH_ACTION, () => latestRef.current.push());
        return () => {
            window.ziggy.removeAction(PULL_ACTION);
            window.ziggy.removeAction(PUSH_ACTION);
        };
    }, []);

    if (repoPath === undefined) {
        return null;
    }
    return (
        <Paper data-id="toolbar" variant="outlined" square={true} className="shrink-0 border-x-0 border-t-0">
            <MuiToolbar variant="dense" disableGutters={true} role="toolbar" aria-label="Repository actions" className="gap-[var(--space-1)] px-[var(--space-2)]">
                <ToolbarTooltip label="Pull" keys={findShortcutKeys(actions, PULL_ACTION)} dataId="toolbar-pull-tooltip">
                    <ProgressIconButton dataId="toolbar-pull" label="Pull" icon={faArrowDown} runningText="Pulling" isRunning={isPulling} onClick={pull} />
                </ToolbarTooltip>
                <ToolbarTooltip label="Push" keys={findShortcutKeys(actions, PUSH_ACTION)} dataId="toolbar-push-tooltip">
                    <ProgressIconButton dataId="toolbar-push" label="Push" icon={faArrowUp} runningText="Pushing" isRunning={isPushing} onClick={push} />
                </ToolbarTooltip>
            </MuiToolbar>
        </Paper>
    );
}
