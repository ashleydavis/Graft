//
// The button whose action takes time: while the action runs it is disabled and shows a spinner
// before text naming the work under way, as the style guide's Spinner section draws short work
// inside a disabled button.
//

import { Button, CircularProgress } from "@mui/material";
import { JSX } from "react";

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
                startIcon={<CircularProgress data-id={`${dataId}-spinner`} size={14} color="inherit" aria-label={runningText} />}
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
