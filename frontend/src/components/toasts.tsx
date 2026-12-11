//
// The error toasts: ToastProvider keeps the toasts on screen and draws them at the bottom left of
// the window, and useToasts gives any component inside it showError, so every part of the frontend
// shows a failed Git operation's error the same way, as the style guide's toasts are drawn.
//

import { faXmark } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { Alert, IconButton, Slide, Stack } from "@mui/material";
import { createContext, JSX, ReactNode, useCallback, useContext, useRef, useState } from "react";
import { IToast, toastsWithNew, toastsWithout } from "../lib/toasts";
import { CopyButton } from "./copy-button";
import { LabelTooltip } from "./tooltip";

//
// What useToasts gives a component: the way to show an error toast.
//
export interface IToasts {
    // Shows an error toast with the text, under the toasts already on screen.
    showError(text: string): void;
}

//
// Logs the error a component tried to show outside ToastProvider, so the error is still reported
// and the console names the fix.
//
export function logToastOutsideProvider(text: string): void {
    console.error(`An error toast was shown outside ToastProvider, so it is logged here instead: ${text} Render the component inside ToastProvider.`);
}

//
// The context ToastProvider fills. Outside a ToastProvider, showError logs the error with
// logToastOutsideProvider, so the error is never lost.
//
export const ToastsContext = createContext<IToasts>({
    showError: logToastOutsideProvider,
});

//
// Reads the way to show an error toast, for a component inside ToastProvider.
//
export function useToasts(): IToasts {
    return useContext(ToastsContext);
}

//
// What ToastProvider is given: the app inside it.
//
export interface IToastProviderProps {
    // The app, which shows toasts with useToasts.
    children: ReactNode;
}

//
// Keeps the toasts on screen for the components inside it and draws them after its children, so
// they float over the page. Each toast gets the next number as its id and stays until its Dismiss
// button closes it or a new toast past TOAST_LIMIT pushes it out.
//
export function ToastProvider({ children }: IToastProviderProps): JSX.Element {
    const nextIdRef = useRef(1);
    const [toasts, setToasts] = useState<IToast[]>([]);
    const closeToast = useCallback((id: number) => setToasts(current => toastsWithout(current, id)), []);

    function showError(text: string): void {
        const id = nextIdRef.current;
        nextIdRef.current = id + 1;
        setToasts(current => toastsWithNew(current, {
            id,
            text,
        }));
    }

    return (
        <ToastsContext.Provider value={{
            showError,
        }}>
            {children}
            <ToastStack toasts={toasts} onClose={closeToast} />
        </ToastsContext.Provider>
    );
}

//
// What the toast stack shows and what it reports.
//
export interface IToastStackProps {
    // The toasts on screen, oldest first.
    toasts: IToast[];

    // Called with the id of a toast that closes.
    onClose(id: number): void;
}

//
// Draws the toasts at the bottom left of the window, oldest at the top and each new one under it,
// 360 pixels wide at most with the overlay shadow, as the style guide's toast stack is drawn. The
// area over the page lets clicks through, so only the toasts themselves take them.
//
export function ToastStack({ toasts, onClose }: IToastStackProps): JSX.Element {
    return (
        <div data-id="toasts" aria-live="polite" className="pointer-events-none fixed bottom-[var(--space-4)] left-[var(--space-4)] right-[var(--space-4)] z-[1400]">
            <Stack
                spacing={1}
                sx={{
                    width: "360px",
                    maxWidth: "100%",
                    "& .MuiAlert-root": {
                        boxShadow: "var(--shadow-overlay)",
                    },
                }}
            >
                {toasts.map(toast => (
                    <div key={toast.id} className="pointer-events-auto">
                        <ErrorToast toast={toast} onClose={onClose} />
                    </div>
                ))}
            </Stack>
        </div>
    );
}

//
// What an error toast shows and what it reports.
//
export interface IErrorToastProps {
    // The toast to show.
    toast: IToast;

    // Called with the toast's id when it closes.
    onClose(id: number): void;
}

//
// Draws one toast as the style guide's error message: an error Alert with its icon, a Dismiss
// button and a Copy button below it, sliding up into place. The buttons are 16 pixels apart, so a
// click meant for Copy lands on Copy. It never closes itself, so the user has time to read git's
// error and copy it out. Copy puts the whole text on the clipboard, and the text can also be
// selected with the mouse. The text keeps its line breaks, so git's output reads as git wrote it,
// and scrolls when it is long, so a long hook output stays inside the toast's 160 pixel height.
//
export function ErrorToast({ toast, onClose }: IErrorToastProps): JSX.Element {
    return (
        <Slide direction="up" in={true} appear={true}>
            <div>
                <Alert
                    data-id="error-toast"
                    severity="error"
                    action={(
                        <Stack direction="column" className="gap-[var(--space-4)]">
                            <LabelTooltip label="Dismiss" placement="right">
                                <IconButton data-id="error-toast-dismiss" aria-label="Dismiss" size="small" onClick={() => onClose(toast.id)}>
                                    <FontAwesomeIcon icon={faXmark} />
                                </IconButton>
                            </LabelTooltip>
                            <CopyButton dataId="error-toast-copy" text={toast.text} label="Copy" placement="right" />
                        </Stack>
                    )}
                >
                    <span data-id="error-toast-text" className="block max-h-[160px] overflow-auto whitespace-pre-wrap">{toast.text}</span>
                </Alert>
            </div>
        </Slide>
    );
}
