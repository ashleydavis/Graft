//
// The button whose action takes time: while the action runs it is disabled and shows a spinner
// naming the work under way, as the style guide's Spinner section draws short work inside a
// disabled button. It comes as a contained button with text and as a square icon button, as the
// style guide's toolbar draws its Git actions.
//

import { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Button, CircularProgress, IconButton } from "@mui/material";
import { JSX } from "react";

//
// What the spinner inside a progress button shows and how a smoke test finds it.
//
export interface IButtonSpinnerProps {
    // The data-id of the button the spinner is inside. The spinner's is this with "-spinner"
    // after it.
    buttonDataId: string;

    // The work under way, such as "Committing", which the spinner's aria-label names so a screen
    // reader says what is under way.
    runningText: string;
}

//
// Shows the 14 pixel spinner in the text colour that both kinds of progress button show while
// their action runs, as the style guide's Spinner section has it, so they match in the light and
// dark themes.
//
export function ButtonSpinner({ buttonDataId, runningText }: IButtonSpinnerProps): JSX.Element {
    return <CircularProgress data-id={`${buttonDataId}-spinner`} size={14} color="inherit" aria-label={runningText} />;
}

//
// What the progress button shows and what it reports.
//
export interface IProgressButtonProps {
    // The button's data-id, which names its spinner's data-id too, for the smoke tests.
    dataId: string;

    // What the button shows while its action is not running.
    text: string;

    // What the button shows while its action runs, naming the work, such as "Committing". The
    // spinner's aria-label names the work with it too, so a screen reader says what is under way.
    runningText: string;

    // Whether the button's action is running, so the button shows the spinner and is disabled.
    isRunning: boolean;

    // Whether the button is disabled while its action is not running, because it cannot act yet.
    isDisabled: boolean;

    // Whether the button fills the width of its container.
    fullWidth: boolean;

    // Called when the user clicks the button.
    onClick(): void;
}

//
// Shows a contained MaterialUI button with its text, or, while its action runs, disabled with a
// 14 pixel spinner in the text colour as its start icon and the running text, as the style guide's
// Spinner section has it. The theme's disabled button colours come from the style guide's tokens in
// light and dark, and the spinner takes the button's text colour, so it matches in both.
//
export function ProgressButton({ dataId, text, runningText, isRunning, isDisabled, fullWidth, onClick }: IProgressButtonProps): JSX.Element {
    if (isRunning) {
        return (
            <Button
                data-id={dataId}
                variant="contained"
                fullWidth={fullWidth}
                disabled={true}
                startIcon={<ButtonSpinner buttonDataId={dataId} runningText={runningText} />}
            >
                {runningText}
            </Button>
        );
    }
    return (
        <Button data-id={dataId} variant="contained" fullWidth={fullWidth} disabled={isDisabled} onClick={onClick}>
            {text}
        </Button>
    );
}

//
// What the progress icon button shows and what it reports.
//
export interface IProgressIconButtonProps {
    // The button's data-id, which names its spinner's data-id too, for the smoke tests.
    dataId: string;

    // The button's name, such as "Pull", which its aria-label gives while its action is not
    // running.
    label: string;

    // The icon the button shows while its action is not running.
    icon: IconDefinition;

    // The work under way, such as "Pulling", which the button's and the spinner's aria-labels give
    // while the action runs, so a screen reader says what is under way.
    runningText: string;

    // Whether the button's action is running, so the button shows the spinner and is disabled.
    isRunning: boolean;

    // Called when the user clicks the button.
    onClick(): void;
}

//
// Shows a small square MaterialUI icon button with its icon, as the style guide's toolbar draws a
// Git action, or, while its action runs, disabled with the spinner in place of the icon, so the
// button keeps its size and place in the toolbar.
//
export function ProgressIconButton({ dataId, label, icon, runningText, isRunning, onClick }: IProgressIconButtonProps): JSX.Element {
    if (isRunning) {
        return (
            <IconButton data-id={dataId} aria-label={runningText} size="small" disabled={true}>
                <ButtonSpinner buttonDataId={dataId} runningText={runningText} />
            </IconButton>
        );
    }
    return (
        <IconButton data-id={dataId} aria-label={label} size="small" onClick={onClick}>
            <FontAwesomeIcon icon={icon} />
        </IconButton>
    );
}
