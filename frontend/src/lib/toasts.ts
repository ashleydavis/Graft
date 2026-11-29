//
// The list of toasts on screen: adds a new toast under the ones already there and takes a closed
// toast out, so ToastProvider keeps the list with plain functions the unit tests call.
//

//
// One toast on screen.
//
export interface IToast {
    // A number unique to the toast, for React's key and for closing it.
    id: number;

    // The error text the toast shows, with its line breaks.
    text: string;
}

//
// The most toasts on screen at once. Each failed Git operation adds one, so the limit keeps the
// stack short when several operations fail in a row. The oldest goes first, because the newest is
// the one the user just caused.
//
export const TOAST_LIMIT = 5;

//
// Adds the toast at the end of the list, so ToastProvider draws it under the toasts already
// there, and drops the oldest toasts beyond TOAST_LIMIT.
//
export function toastsWithNew(toasts: IToast[], toast: IToast): IToast[] {
    const next = [...toasts, toast];
    return next.slice(Math.max(0, next.length - TOAST_LIMIT));
}

//
// Takes the toast with the id out of the list, when its Dismiss button is clicked or its time is
// up, and leaves the others as they were.
//
export function toastsWithout(toasts: IToast[], id: number): IToast[] {
    return toasts.filter(toast => toast.id !== id);
}
